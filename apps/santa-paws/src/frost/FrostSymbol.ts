// A layered frost symbol: Blender-rendered art layers stacked in PixiJS, animated with GSAP.
//
//   art            the whole symbol in its rest state
//     back         bg, env, idle snow, rear walls, frost
//     letterGroup  shadow, letter, highlights, win glow, light sweep
//     frontGroup   snow, front rim, rim glow
//     cracks       crack glow + crack core (drawn during a win)
//   pieces         the shattered fragments (built from snapshots of the art at the start of a win)
//
// States: spawn, idle, land, anticipate, win (recognise -> crack -> break -> shatter -> aftermath), reset.
// Every state returns a GSAP timeline the reel system can await. Nothing here reads or changes game results.
import { releaseSnapshot, takeSnapshot } from './snapshots';
import { AkitaRig } from './akitaRig';
import { GlobeSnow } from './globeSnow';
import { gsap } from 'gsap';
import { Container, Graphics, MeshSimple, Rectangle, Sprite, Texture, type RenderTexture, type Renderer } from 'pixi.js';

import type { FrostAtlas, FrostLayer } from './assets';
import { LOOK, QUALITY, WIN, type Quality, type QualityProfile } from './config';
import { centroid, crackNetwork, scatter, voronoi, type CrackEdge, type Poly, type Pt } from './fracture';
import type { FxTextures } from './fxTextures';
import type { ParticleField } from './particles';
import { mulberry32, pick, signed, type Rng } from './rng';

/** Shared by every symbol on a board: the effects layer above the board, its particles and textures. */
export type FrostFx = {
	renderer: Renderer;
	layer: Container;
	particles: ParticleField;
	tex: FxTextures;
	quality: Quality;
};

type Piece = { mesh: MeshSimple; kind: 'chunk' | 'shard'; c: Pt };

type Flake = { s: Sprite; vy: number; phase: number; sway: number };

export type FrostSymbolOptions = {
	atlas: FrostAtlas;
	fx: FrostFx;
	/** cell size in pixels */
	size: number;
	/** varies idle timing and every shatter */
	seed?: number;
};

/** the Christmas Star's own look: warm candy-heart glow, sugar sparkles, gingerbread / icing / candy crumbs */
/** the Bone's motion: the bell's idle sway and the happy wag (radians) */
const BONE_LOOK = { bellSway: 0.09, wag: 0.05 };

/** the Bell's idle rock (radians) and the gold of its shards */
/** colours of the Akita house's debris: red wood, deep blue tinsel, snow, gold trim */
const AKITA_LOOK = { debris: [0xb3221c, 0x8a1712, 0x1c3cc8, 0x2a52ff, 0xf2f6ff, 0xffc94a] as number[] };

const BELL_LOOK = { rock: 0.035, shardTints: [0xfff1a8, 0xffd23a, 0xffb000, 0xd88a00] as number[] };

/** the Teddy Bear (H2): idle motion (radians / scale), his win sparkles (violet, gold, pink, white) and what he
 * breaks into (plush brown, cream stuffing, violet tinsel, gold) */
const TEDDY_LOOK = {
	breathe: 0.014,
	pomSway: 0.08,
	bellSway: 0.07,
	sparkles: [0xc9a2ff, 0xffe08a, 0xffa6d8, 0xffffff] as number[],
	glow: 0x9a5cff,
	debris: [0xc77a2e, 0xe9a352, 0x8e3fd6, 0xb57bff, 0xffd23a] as number[],
	stuffing: [0xfff8ee, 0xfdf1dc, 0xffffff] as number[],
};

/**
 * The Christmas Gift (H7): idle rattle, the win's timings (seconds) and moves (fractions of the cell), and colours.
 * The win: anticipation 0-0.18, the lid springs off 0.18-0.4, the robot springs out 0.3-0.75, celebration 0.75-1.2.
 */
const GIFT_LOOK = {
	t: { open: 0.18, reveal: 0.3, celebrate: 0.75, end: 1.2 },
	/** where the lid rests while the robot is out: up and to the right of the box, tilted (cell fractions, radians) */
	lidAside: { x: 0.26, y: -0.28, rotation: 0.5, scale: 0.86 },
	/** how far past his rest the robot overshoots on the way out, and the small bounce after it */
	overshoot: 0.07,
	bounce: 0.018,
	chestTint: 0xffd36b,
	sparkles: [0xffffff, 0xffe9b0, 0xffd27a, 0xfff4cc] as number[],
	debris: [0x0f9a3a, 0x0b7a2e, 0xffcc33, 0xffe07a, 0xd8202c, 0xe9eef5] as number[],
};

/**
 * The Christmas Snow Globe (H5): its win's timings (seconds), the glass's opacity (the glass painting is drawn over the
 * scene; lower it if a re-exported glass is too hazy) and colours. The win: shake 0-0.35, the snow whirls 0.12-0.55
 * and drifts down after, the tree sways 0.3-0.95, a sparkle on the star and a glint across the glass 0.6-1.1, settled
 * by 1.5.
 */
const GLOBE_LOOK = {
	t: { swirl: 0.12, sway: 0.3, sparkle: 0.6, settle: 0.95, end: 1.5 },
	glassAlpha: 1,
	/** flakes in the pool and how many drift while idle, by atlas tier */
	flakes: { hd: 16, sd: 10 },
	idleFlakes: { hd: 4, sd: 3 },
	starTints: [0xffffff, 0xffe9b0, 0xffd27a, 0xffc84a] as number[],
	debris: [0xdff3ff, 0xbfe3ff, 0xffffff, 0xd8202c, 0xffcc33, 0x1f8a3a] as number[],
};

const STAR_LOOK = {
	heartTint: 0xffa040,
	breathe: 0.22,
	sparkleTints: [0xffffff, 0xffe9b0, 0xffd27a] as number[],
	crumbTints: [0x8a4a1c, 0xa65a24, 0x6e3812, 0xfff6ec, 0xd8202a] as number[],
};

export class FrostSymbol extends Container {
	readonly size: number;
	readonly layers = {} as Record<FrostLayer, Sprite>;
	readonly art = new Container();
	private back = new Container();
	private letterGroup = new Container();
	private frontGroup = new Container();
	private flakes = new Container();
	private sweepBox = new Container();
	private sweepBand: Sprite;
	private sweepMask: Sprite;
	private frontGlow: Sprite;
	private glints: Sprite[] = [];
	private crackGlow = new Graphics();
	private crackCore = new Graphics();
	private pieces = new Container();
	private shards = new Container();
	private chunks = new Container();
	private core: Sprite;

	private q: QualityProfile;
	private rng: Rng;
	private seed: number;
	private wins = 0;
	private idleOn = false;
	private idleTweens: gsap.core.Animation[] = [];
	private flakeList: Flake[] = [];
	private flakeTick?: () => void;
	private active?: gsap.core.Timeline;
	private pieceList: Piece[] = [];
	private snapshots: Texture[] = [];
	private cracks: CrackEdge[] = [];
	private _cleared = false;

	constructor(private o: FrostSymbolOptions) {
		super();
		this.size = o.size;
		this.seed = o.seed ?? Math.floor(Math.random() * 1e9);
		this.rng = mulberry32(this.seed);
		this.q = QUALITY[o.fx.quality];
		this.label = `frost-${o.atlas.id}`;
		const W = this.size * o.atlas.view;
		const t = o.atlas.textures;
		const sprite = (layer: FrostLayer) => {
			const s = new Sprite(t[layer]);
			s.anchor.set(0.5);
			s.setSize(W, W);
			s.label = layer;
			this.layers[layer] = s;
			return s;
		};

		this.back.addChild(sprite('bg'), sprite('env'), this.flakes, sprite('rear'), sprite('frost'));
		this.sweepBand = new Sprite(o.fx.tex.sweep);
		this.sweepBand.anchor.set(0.5);
		this.sweepBand.setSize(W * 0.3, W * 1.4);
		this.sweepBand.rotation = 0.35;
		this.sweepBand.blendMode = 'add';
		this.sweepBand.alpha = 0.55;
		this.sweepMask = new Sprite(t.letter);
		this.sweepMask.anchor.set(0.5);
		this.sweepMask.setSize(W, W);
		this.sweepBox.addChild(this.sweepBand, this.sweepMask);
		this.sweepBox.visible = false;
		this.letterGroup.addChild(sprite('shadow'), sprite('letter'), sprite('core'), sprite('deco'), sprite('trim'), sprite('spec'), sprite('glow'), this.sweepBox);
		// layers that swing or bounce on their own pivot (the Bone's bow and bell)
		if (o.atlas.id === 'AKITA') {
			this.doorLight.texture = o.fx.tex.dot;
			this.doorLight.anchor.set(0.5);
			this.doorLight.setSize(W * 0.55, W * 0.55);
			this.doorLight.position.set(0, W * 0.08);
			this.doorLight.tint = 0xffc25a;
			this.doorLight.blendMode = 'add';
			this.doorLight.alpha = 0.2;
			this.letterGroup.addChildAt(this.doorLight, this.letterGroup.getChildIndex(this.layers.core));
		}
		// the Bell swings as a whole from the top of its ring
		const swing = o.atlas.anchors.swing;
		if (swing) {
			this.letterHome = { x: (swing[0] - 0.5) * W, y: (swing[1] - 0.5) * W };
			this.letterGroup.pivot.set(this.letterHome.x, this.letterHome.y);
			this.letterGroup.position.set(this.letterHome.x, this.letterHome.y);
		if (this.akitaHome) {
			const d = this.layers.core;
			gsap.killTweensOf([d, d.scale, this.doorLight, this.layers.trim]);
			d.position.set(this.akitaHome.x, this.akitaHome.y);
			d.scale.set(this.akitaHome.sx, this.akitaHome.sy);
			d.rotation = 0;
			d.mask = null;
			if (this.akitaIndex >= 0) {
				this.letterGroup.removeChild(d);
				this.letterGroup.addChildAt(d, this.akitaIndex);
				this.akitaIndex = -1;
			}
			d.tint = 0xffffff;
			d.alpha = 1;
			d.visible = true;
			this.doorLight.alpha = 0.2;
			this.akitaHome = undefined;
		}
		if (this.rig) {
			gsap.killTweensOf(this.rig.p);
			this.rig.reset();
		}
		}
		for (const [layer, [ax, ay]] of Object.entries(o.atlas.anchors)) {
			const sp = this.layers[layer as FrostLayer];
			if (!sp) continue;
			sp.anchor.set(ax, ay);
			sp.position.set((ax - 0.5) * W, (ay - 0.5) * W);
		}
		// the Santa Akita: his picture becomes a bendable mesh (akitaRig.ts) in a box that takes the sprite's place
		if (o.atlas.id === 'AKITA' && o.atlas.rig) {
			const sp = this.layers.core;
			const rig = new AkitaRig(t.core, o.atlas.rig, o.atlas.tier);
			const box = new Container();
			box.position.copyFrom(sp.position);
			rig.mesh.scale.set(W / rig.tilePx);
			rig.mesh.position.set(-W / 2 + rig.crop[0] * W - sp.x, -W / 2 + rig.crop[1] * W - sp.y);
			box.addChild(rig.mesh);
			this.letterGroup.addChildAt(box, this.letterGroup.getChildIndex(sp));
			this.letterGroup.removeChild(sp);
			sp.destroy();
			this.layers.core = box as unknown as Sprite;
			this.rig = rig;
			this.rigTick = () => rig.update();
			gsap.ticker.add(this.rigTick);
		}
		if (o.atlas.id === 'GIFT') this.buildGift(W);
		if (o.atlas.id === 'GLOBE') this.buildGlobe(W);
		this.layers.spec.blendMode = 'add';
		this.layers.glow.blendMode = 'add';
		this.layers.glow.alpha = 0;
		this.frontGlow = new Sprite(t.front);
		this.frontGlow.anchor.set(0.5);
		this.frontGlow.setSize(W, W);
		this.frontGlow.blendMode = 'add';
		this.frontGlow.alpha = 0;
		this.frontGroup.addChild(sprite('snow'), sprite('front'), this.frontGlow);
		for (let i = 0; i < 2; i++) {
			const g = new Sprite(o.fx.tex.sparkle);
			g.anchor.set(0.5);
			g.blendMode = 'add';
			g.visible = false;
			this.glints.push(g);
		}
		this.crackGlow.blendMode = 'add';
		this.art.addChild(this.back, this.letterGroup, this.frontGroup, ...this.glints, this.crackGlow, this.crackCore);

		this.core = new Sprite(o.fx.tex.dot);
		this.core.anchor.set(0.5);
		this.core.blendMode = 'add';
		this.core.tint = LOOK.coreTint;
		this.core.alpha = 0;
		this.pieces.addChild(this.shards, this.core, this.chunks);
		this.pieces.visible = false;
		this.addChild(this.art, this.pieces);
		this.buildFlakes();
	}

	/** which symbol this is (its atlas) */
	get id() {
		return this.o.atlas.id;
	}

	/** the Christmas Star (H4): gingerbread cookie with a glowing candy heart */
	get isStar() {
		return this.o.atlas.id === 'STAR';
	}

	/** the Christmas Dog Bone (H6): gingerbread bone with a bow and a bell that swing on their own */
	get isBone() {
		return this.o.atlas.id === 'BONE';
	}

	/** the Christmas Bell (H3): a gold bell that swings from its ring, with a bow and holly */
	get isBell() {
		return this.o.atlas.id === 'BELL';
	}

	/** the Teddy Bear (H2): sits in the snow hugging his gift; rocks and hops from where he sits, his pompom swings and the
	 * jingle bell on his scarf rings on its own */
	get isTeddy() {
		return this.o.atlas.id === 'TEDDY';
	}

	/** the Christmas Gift (H7): a closed present; when it connects the lid springs off and a wind-up robot pops out */
	get isGift() {
		return this.o.atlas.id === 'GIFT';
	}

	/** the Gift's parts: robot (a container holding the robot sprite and its chest glow, masked to the box's opening),
	 * lid, rest positions and how far the robot sinks to be hidden in the box */
	private gift?: {
		robot: Container;
		chest: Sprite;
		mask: Graphics;
		lid: Sprite;
		lidHome: { x: number; y: number };
		robotHome: { x: number; y: number };
		hidden: number;
		rim: number;
		chestAt: { x: number; y: number };
		open: boolean;
	};

	/**
	 * The Gift's rig, from the atlas (build_layers.py / layout.json): the robot is moved into its own container with a
	 * chest glow, pivoted at his base in the box and masked to everything above the box's front edge (the mask's bottom
	 * is hidden by the lip, and the front wall layer is drawn over him), so he can only ever appear from inside the
	 * opening. At rest he sits below the front edge, fully hidden, and the lid is closed.
	 */
	private buildGift(W: number) {
		const a = this.o.atlas.anchors;
		const sp = this.layers.core;
		const robot = new Container();
		robot.label = 'gift-robot';
		robot.position.copyFrom(sp.position);
		sp.position.set(0, 0);
		const i = this.letterGroup.getChildIndex(sp);
		this.letterGroup.removeChild(sp);
		robot.addChild(sp);
		const chest = new Sprite(this.o.fx.tex.dot);
		chest.anchor.set(0.5);
		chest.blendMode = 'add';
		chest.tint = GIFT_LOOK.chestTint;
		chest.alpha = 0;
		const chestAt = { x: (a.chest[0] - 0.5) * W - robot.x, y: (a.chest[1] - 0.5) * W - robot.y };
		chest.position.set(chestAt.x, chestAt.y);
		chest.setSize(W * 0.32, W * 0.32);
		robot.addChild(chest);
		this.letterGroup.addChildAt(robot, i);
		// the opening: everything above the front edge (and far above the tile, for the overshoot)
		const rim = (a.rim[1] - 0.5) * W;
		const mask = new Graphics().rect(-W * 1.5, -W * 2, W * 3, W * 2 + rim).fill(0xffffff);
		this.letterGroup.addChild(mask);
		robot.mask = mask;
		const top = (a.robotTop[1] - 0.5) * W;
		const lid = this.layers.trim;
		this.gift = {
			robot,
			chest,
			mask,
			lid,
			lidHome: { x: lid.x, y: lid.y },
			robotHome: { x: robot.x, y: robot.y },
			hidden: rim - top + this.S * 0.03,
			rim,
			chestAt,
			open: false,
		};
		this.layers.core = robot as unknown as Sprite;
		this.closeGiftNow();
	}

	/** the Gift back to its closed rest pose at once: lid on, robot hidden in the box, glows off, normal layer order */
	private closeGiftNow() {
		const G = this.gift;
		if (!G) return;
		gsap.killTweensOf([G.robot, G.robot.scale, G.lid, G.lid.scale, G.chest, this.layers.shadow]);
		G.robot.position.set(G.robotHome.x, G.robotHome.y + G.hidden);
		G.robot.scale.set(1);
		G.robot.rotation = 0;
		G.robot.visible = false;
		G.robot.mask = G.mask;
		G.chest.alpha = 0;
		G.lid.position.set(G.lidHome.x, G.lidHome.y);
		G.lid.scale.set(this.lidScale.x, this.lidScale.y);
		G.lid.rotation = 0;
		G.lid.alpha = 1;
		this.layers.shadow.alpha = 1;
		// drawn in its usual place (under the frame) again
		if (this.letterGroup.parent === this.art && this.art.getChildIndex(this.letterGroup) !== 1) this.art.addChildAt(this.letterGroup, 1);
		G.open = false;
	}

	/** the lid sprite's own scale at rest (it is sized to the tile) */
	private get lidScale() {
		const W = this.S * this.o.atlas.view;
		const t = this.layers.trim.texture;
		return { x: W / t.width, y: W / t.height };
	}

	/** where the robot's chest is now (symbol pixels), for sparkles */
	private giftChest() {
		const G = this.gift!;
		return this.toLocal(G.robot.toGlobal({ x: G.chestAt.x, y: G.chestAt.y }));
	}

	/** the middle of the box's opening (symbol pixels), for the sparkles that burst out when the lid comes off */
	private giftOpening() {
		const G = this.gift!;
		return this.toLocal(this.letterGroup.toGlobal({ x: 0, y: G.rim - this.S * 0.08 }));
	}

	/** true while the Gift's robot is out of the box (after its win, until it closes or shatters) */
	get isOpen() {
		return !!this.gift?.open;
	}

	/**
	 * The Gift's own 'connected' moment (~1.2 s, one timeline):
	 *   anticipation (0-0.18)  the present squashes and shakes as if something moves inside; the lid rattles on its own
	 *   opening (0.18-0.4)     the lid springs up, tilts and moves aside; a restrained burst of gold from inside
	 *   reveal (0.3-0.75)      the robot springs up out of the box past his rest, then settles with a smaller bounce
	 *   celebration (0.75-1.2) a playful whole-body wobble and tilt, a warm pulse on his chest, a few sparkles
	 * It ends with the robot out and the lid aside. The game then shatters the symbol as usual (win()) if it is removed;
	 * if it stays, close() puts the robot back and the lid on. While it plays, the symbol's art draws above the frame
	 * so the lid and robot are never cut off by it. Labels: anticipate, open, reveal, celebrate, end.
	 */
	giftConnect(): gsap.core.Timeline {
		const G = this.gift!;
		const wasOpen = G.open;
		this.killActive();
		// interrupted part-way (a close cut short, a recycled cell): start again from the closed present
		if (!wasOpen) this.closeGiftNow();
		gsap.killTweensOf([this.letterGroup, this.letterGroup.scale, G.robot, G.robot.scale, G.lid, G.lid.scale, G.chest]);
		const S = this.S;
		const g = this.letterGroup;
		const lid = G.lid;
		const robot = G.robot;
		const ls = this.lidScale;
		const home = G.robotHome;
		const T = GIFT_LOOK.t;
		const t = this.o.fx.tex;
		const tl = gsap.timeline();
		tl.addLabel('anticipate', 0).addLabel('open', T.open).addLabel('reveal', T.reveal).addLabel('celebrate', T.celebrate);
		// over the frame while it plays (closeGiftNow / reset put it back)
		tl.call(() => {
			this.art.addChildAt(this.letterGroup, this.art.getChildIndex(this.frontGroup));
		}, [], 0);
		// 1. anticipation: squash and shake from the base; the lid rattles out of step
		tl.to(g.scale, { x: 1.05, y: 0.93, duration: 0.07, ease: 'power2.out' }, 0)
			.to(g.scale, { x: 0.98, y: 1.03, duration: 0.06, ease: 'sine.inOut' }, 0.07)
			.to(g.scale, { x: 1.04, y: 0.95, duration: 0.05, ease: 'sine.inOut' }, 0.13);
		[-0.045, 0.045, -0.035, 0.03].forEach((rot, i) => tl.to(g, { rotation: rot, duration: 0.045, ease: 'sine.inOut' }, i * 0.045));
		[
			[-S * 0.018, 0.06],
			[-S * 0.004, -0.05],
			[-S * 0.022, 0.07],
			[-S * 0.006, -0.04],
		].forEach(([y, rot], i) => tl.to(lid, { y: G.lidHome.y + y, rotation: rot, duration: 0.045, ease: 'sine.inOut' }, i * 0.045));
		// 2. opening: the box springs back up as the lid flies up, tilts and moves aside
		const A = GIFT_LOOK.lidAside;
		tl.to(g, { rotation: 0, duration: 0.3, ease: 'elastic.out(1, 0.5)' }, 'open')
			.to(g.scale, { x: 1, y: 1, duration: 0.4, ease: 'elastic.out(1.1, 0.45)' }, 'open')
			.to(lid, { y: G.lidHome.y + A.y * S - S * 0.06, duration: 0.14, ease: 'power3.out' }, 'open')
			.to(lid, { x: G.lidHome.x + A.x * S, duration: 0.22, ease: 'power2.out' }, 'open')
			.to(lid, { rotation: A.rotation, duration: 0.22, ease: 'back.out(2)' }, 'open')
			.to(lid.scale, { x: ls.x * A.scale, y: ls.y * A.scale, duration: 0.22, ease: 'power2.out' }, 'open')
			.to(lid, { y: G.lidHome.y + A.y * S, duration: 0.22, ease: 'sine.inOut' }, 'open+=0.14')
			.to(this.layers.shadow, { alpha: 0.35, duration: 0.2 }, 'open')
			.call(() => {
				const p = this.giftOpening();
				this.burst(p.x, p.y, { texture: t.sparkle, count: 8, spreadX: S * 0.22, spreadY: S * 0.03, speed: [S * 0.5, S * 1.1], angle: [-130, -50], drag: 2.4, life: [0.35, 0.65], scale: [S * 0.0013, S * 0.0025], blend: 'add', spin: [90, 260], tint: GIFT_LOOK.sparkles });
			}, [], 'open+=0.02');
		// 3. reveal: from inside the box, past his rest (stretched), back down (squashed), a smaller bounce, settled
		tl.set(robot, { visible: true }, 'reveal')
			.fromTo(robot, { y: home.y + G.hidden }, { y: home.y - S * GIFT_LOOK.overshoot, duration: 0.2, ease: 'power3.out', immediateRender: false }, 'reveal')
			.fromTo(robot.scale, { x: 0.9, y: 1.12 }, { x: 0.96, y: 1.06, duration: 0.2, ease: 'power2.out', immediateRender: false }, 'reveal')
			.to(robot, { y: home.y + S * GIFT_LOOK.bounce, duration: 0.12, ease: 'power2.in' }, 'reveal+=0.2')
			.to(robot.scale, { x: 1.07, y: 0.93, duration: 0.12, ease: 'power2.in' }, 'reveal+=0.2')
			.to(robot, { y: home.y - S * GIFT_LOOK.bounce * 0.8, duration: 0.07, ease: 'sine.out' }, 'reveal+=0.32')
			.to(robot.scale, { x: 1, y: 1, duration: 0.13, ease: 'sine.out' }, 'reveal+=0.32')
			.to(robot, { y: home.y, duration: 0.06, ease: 'sine.in' }, 'reveal+=0.39');
		// 4. celebration: a playful wobble and tilt from his base, a warm pulse on his chest, a few sparkles
		tl.to(robot, { rotation: -0.09, duration: 0.09, ease: 'sine.out' }, 'celebrate')
			.to(robot, { rotation: 0.08, duration: 0.11, ease: 'sine.inOut' }, '>')
			.to(robot, { rotation: -0.05, duration: 0.1, ease: 'sine.inOut' }, '>')
			.to(robot, { rotation: 0.025, duration: 0.08, ease: 'sine.inOut' }, '>')
			.to(robot, { rotation: 0, duration: 0.07, ease: 'sine.in' }, '>')
			.to(robot.scale, { x: 1.03, y: 1.03, duration: 0.12, ease: 'sine.out', yoyo: true, repeat: 1 }, 'celebrate')
			.fromTo(G.chest, { alpha: 0 }, { alpha: 0.55, duration: 0.12, ease: 'power2.out', immediateRender: false }, 'celebrate')
			.to(G.chest, { alpha: 0.18, duration: 0.15, ease: 'sine.inOut' }, 'celebrate+=0.12')
			.to(G.chest, { alpha: 0.4, duration: 0.08, ease: 'sine.inOut' }, '>')
			.to(G.chest, { alpha: 0, duration: 0.1, ease: 'sine.in' }, '>')
			.to(this.frontGlow, { alpha: 0.3, duration: 0.15, yoyo: true, repeat: 1 }, 'celebrate')
			.call(() => {
				const p = this.giftChest();
				this.burst(p.x, p.y, { texture: t.sparkle, count: 5, spreadX: S * 0.18, spreadY: S * 0.16, speed: [S * 0.15, S * 0.4], drag: 2, life: [0.35, 0.6], scale: [S * 0.0011, S * 0.002], blend: 'add', spin: [90, 220], tint: GIFT_LOOK.sparkles });
			}, [], 'celebrate+=0.05')
			.addLabel('end', T.end)
			.set({}, {}, T.end)
			.call(() => {
				G.open = true;
			}, [], T.end);
		// already open (a rapid repeat win): skip straight to the celebration
		if (wasOpen) {
			tl.seek('celebrate', false);
			G.open = true;
		}
		this.active = tl;
		return tl;
	}

	/**
	 * The Gift stays on the board after its win: the robot ducks back into the box, the lid drops back on with a small
	 * bounce, and everything is exactly at rest again (~0.45 s). undefined if the Gift is not open.
	 */
	close(): gsap.core.Timeline | undefined {
		const G = this.gift;
		if (!G || (!G.open && !G.robot.visible)) return undefined;
		this.killActive();
		gsap.killTweensOf([G.robot, G.robot.scale, G.lid, G.lid.scale, G.chest]);
		const S = this.S;
		const ls = this.lidScale;
		const tl = gsap.timeline({ onComplete: () => this.closeGiftNow() });
		tl.to(G.robot, { y: G.robotHome.y - S * 0.02, duration: 0.07, ease: 'sine.out' }, 0)
			.to(G.robot, { y: G.robotHome.y + G.hidden, rotation: 0, duration: 0.2, ease: 'power2.in' }, 0.07)
			.to(G.robot.scale, { x: 1, y: 1, duration: 0.2 }, 0.07)
			.to(G.chest, { alpha: 0, duration: 0.1 }, 0)
			.to(G.lid, { x: G.lidHome.x, rotation: 0, duration: 0.24, ease: 'power2.inOut' }, 0.1)
			.to(G.lid.scale, { x: ls.x, y: ls.y, duration: 0.24, ease: 'power2.inOut' }, 0.1)
			.to(G.lid, { y: G.lidHome.y - S * 0.03, duration: 0.16, ease: 'power2.out' }, 0.1)
			.to(G.lid, { y: G.lidHome.y, duration: 0.1, ease: 'power2.in' }, 0.26)
			.to(G.lid, { y: G.lidHome.y - S * 0.008, duration: 0.05, ease: 'sine.out', yoyo: true, repeat: 1 }, 0.36)
			.to(this.layers.shadow, { alpha: 1, duration: 0.2 }, 0.2);
		this.active = tl;
		return tl;
	}

	/** the Christmas Snow Globe (H5): a tree in a glass dome on a red-and-gold pedestal, with snow that swirls inside */
	get isGlobe() {
		return this.o.atlas.id === 'GLOBE';
	}

	/** the Globe's parts: the whole globe (pivoted at the bottom of the pedestal), the masked interior (snow behind,
	 * platform, tree, snow in front), the glass, the glint across the glass and the snow */
	private globe?: {
		box: Container;
		tree: Sprite;
		glass: Sprite;
		glint: Container;
		band: Sprite;
		masks: Graphics[];
		snow: GlobeSnow;
		idle: number;
		r: number;
		dome: { x: number; y: number };
	};
	private globeTick?: () => void;

	/**
	 * The Globe's rig, from the atlas (build_layers.py / layout.json): the assembled globe ('letter') is hidden and its
	 * pieces drawn instead - pedestal, then the interior (snow behind, snow platform, tree, snow in front) masked to the
	 * dome's inner circle cut flat at its base ring, then the glass on top. The tree is pivoted at its trunk in the snow;
	 * the whole globe at the bottom of the pedestal.
	 */
	private buildGlobe(W: number) {
		const a = this.o.atlas.anchors;
		const parts = this.o.atlas.parts;
		const at = (k: string) => ({ x: (a[k][0] - 0.5) * W, y: (a[k][1] - 0.5) * W });
		const base = at('base');
		const box = new Container();
		box.label = 'globe';
		box.pivot.set(base.x, base.y);
		box.position.set(base.x, base.y);
		const piece = (name: string) => {
			const sp = new Sprite(parts[name]);
			sp.anchor.set(a[name][0], a[name][1]);
			sp.setSize(W, W);
			sp.position.set((a[name][0] - 0.5) * W, (a[name][1] - 0.5) * W);
			sp.label = name;
			return sp;
		};
		// the dome's inside: a circle cut flat just above the glass's base ring
		const dome = at('domeC');
		const r = at('domeEdge').x - dome.x;
		const cut = at('cut').y;
		const domeShape = () => {
			const g = new Graphics();
			const pts: number[] = [];
			for (let i = 0; i <= 48; i++) {
				const ang = (i / 48) * Math.PI * 2;
				pts.push(dome.x + Math.cos(ang) * r, Math.min(cut, dome.y + Math.sin(ang) * r));
			}
			return g.poly(pts).fill(0xffffff);
		};
		const tier = this.o.atlas.tier;
		const S = this.S;
		const snow = new GlobeSnow(this.globeFlake(), { cx: dome.x, cy: dome.y, r: r * 0.96, floor: at('floor').y }, GLOBE_LOOK.flakes[tier], S * 0.055, this.rng);
		const interior = new Container();
		interior.label = 'globe-interior';
		const tree = piece('tree');
		interior.addChild(snow.back, piece('platform'), tree, snow.front);
		const mask = domeShape();
		interior.mask = mask;
		const glass = piece('glass');
		glass.alpha = GLOBE_LOOK.glassAlpha;
		// the glint: a soft band of light that crosses the glass (masked to the dome; only shown while it runs)
		const glint = new Container();
		glint.label = 'globe-glint';
		const band = new Sprite(this.o.fx.tex.sweep);
		band.anchor.set(0.5);
		band.setSize(r * 0.5, r * 2.6);
		band.rotation = 0.5;
		band.blendMode = 'add';
		band.tint = 0xfff4d6;
		band.position.set(dome.x, dome.y);
		const glintMask = domeShape();
		glint.addChild(band);
		glint.mask = glintMask;
		glint.visible = false;
		box.addChild(piece('pedestal'), interior, mask, glass, glint, glintMask);
		const letter = this.layers.letter;
		this.letterGroup.addChildAt(box, this.letterGroup.getChildIndex(letter) + 1);
		letter.visible = false; // the assembled globe stays as the shadow / glow source and the light sweep's mask
		this.globe = { box, tree, glass, glint, band, masks: [mask, glintMask], snow, idle: GLOBE_LOOK.idleFlakes[tier], r, dome };
		snow.reset(this.globe.idle);
		this.globeTick = () => snow.update(Math.min(0.05, gsap.ticker.deltaRatio() / 60));
		gsap.ticker.add(this.globeTick);
	}

	/** the snowflake texture: cut from the atlas once and shared by every Globe using that atlas */
	private globeFlake(): Texture {
		const atlas = this.o.atlas as FrostAtlas & { flake?: Texture };
		if (!atlas.flake) {
			const t = atlas.parts.flake;
			const f = t.frame;
			const [bx, by, bw, bh] = atlas.boxes.flake;
			atlas.flake = new Texture({ source: t.source, frame: new Rectangle(f.x + bx * f.width, f.y + by * f.width, bw * f.width, bh * f.width) });
		}
		return atlas.flake;
	}

	/** the Globe back at rest at once: its pose, the tree, the glass and the glint; the snow calm (and, if `snow`,
	 * every flake back where it started) */
	private restGlobe(snow = true) {
		const G = this.globe;
		if (!G) return;
		gsap.killTweensOf([G.box, G.box.scale, G.tree, G.glass, G.band, G.snow.p]);
		G.box.rotation = 0;
		G.box.scale.set(1);
		G.tree.rotation = 0;
		G.glass.alpha = GLOBE_LOOK.glassAlpha;
		G.glint.visible = false;
		G.band.position.set(G.dome.x, G.dome.y);
		if (snow) G.snow.reset(G.idle);
		else {
			G.snow.p.swirl = 0;
			G.snow.p.count = G.idle;
		}
	}

	/**
	 * The Globe's own 'connected' moment (~1.5 s, one timeline; labels shake, swirl, sway, sparkle, settle, end):
	 *   shake (0-0.35)       a small squash and a quick side-to-side shake from the bottom of the pedestal
	 *   swirl (0.12-0.55)    every flake joins in and the snow whirls round the glass at mixed speeds, sizes and spins
	 *   sway (0.3-0.95)      the tree sways from its trunk, springy but planted, dying away as the globe settles
	 *   sparkle (0.6-1.1)    a golden sparkle at the star and a glint across the glass
	 *   settle (0.95-1.5)    the snow drifts down and thins back to the idle few; the globe exactly at rest
	 * The game then shatters it like the others, or it stays and its snow keeps drifting.
	 */
	globeConnect(): gsap.core.Timeline {
		const G = this.globe!;
		this.killActive();
		this.restGlobe(false);
		const S = this.S;
		const T = GLOBE_LOOK.t;
		const t = this.o.fx.tex;
		const tl = gsap.timeline({ onComplete: () => this.restGlobe(false) });
		tl.addLabel('shake', 0).addLabel('swirl', T.swirl).addLabel('sway', T.sway).addLabel('sparkle', T.sparkle).addLabel('settle', T.settle);
		// 1. a small squash from the base, then a quick shake that dies away
		tl.to(G.box.scale, { x: 1.05, y: 0.93, duration: 0.1, ease: 'power2.in' }, 0)
			.to(G.box.scale, { x: 0.98, y: 1.03, duration: 0.12, ease: 'power2.out' }, 0.1)
			.to(G.box.scale, { x: 1, y: 1, duration: 0.5, ease: 'elastic.out(1, 0.5)' }, 0.22);
		[-0.055, 0.06, -0.05, 0.035, -0.02].forEach((rot, i) => tl.to(G.box, { rotation: rot, duration: 0.06, ease: 'sine.inOut' }, 0.05 + i * 0.06));
		tl.to(G.box, { rotation: 0, duration: 0.2, ease: 'sine.out' }, 0.35);
		// 2. the snow: every flake joins in and whirls, then calms and drifts down, thinning to the idle few
		tl.to(G.snow.p, { count: G.snow.total, duration: 0.15, ease: 'none' }, 'swirl')
			.to(G.snow.p, { swirl: 1, duration: 0.18, ease: 'power2.out' }, 'swirl')
			.to(G.snow.p, { swirl: 0, duration: 0.6, ease: 'sine.inOut' }, 0.55)
			.to(G.snow.p, { count: G.idle, duration: 0.4, ease: 'none' }, 1.1);
		// 3. the tree sways from its trunk, a beat behind the shake, smaller each time
		[0.085, -0.065, 0.04, -0.02, 0.008, 0].forEach((rot, i) => tl.to(G.tree, { rotation: rot, duration: 0.1 + i * 0.012, ease: 'sine.inOut' }, i ? '>' : 'sway'));
		// 4. a golden sparkle at the star, a glint across the glass, a touch of light on the frame
		tl.call(() => {
			const p = this.toLocal(G.box.toGlobal({ x: (this.o.atlas.anchors.star[0] - 0.5) * S * this.o.atlas.view, y: (this.o.atlas.anchors.star[1] - 0.5) * S * this.o.atlas.view }));
			this.burst(p.x, p.y, { texture: t.sparkle, count: 6, spreadX: S * 0.04, spreadY: S * 0.04, speed: [S * 0.15, S * 0.45], drag: 2.2, life: [0.35, 0.6], scale: [S * 0.0012, S * 0.0024], blend: 'add', spin: [90, 260], tint: GLOBE_LOOK.starTints });
		}, [], 'sparkle')
			.set(G.glint, { visible: true }, 'sparkle+=0.05')
			.fromTo(G.band, { x: G.dome.x - G.r * 1.3 }, { x: G.dome.x + G.r * 1.3, duration: 0.45, ease: 'power1.inOut', immediateRender: false }, 'sparkle+=0.05')
			.set(G.glint, { visible: false }, 'sparkle+=0.5')
			.to(this.frontGlow, { alpha: 0.25, duration: 0.18, yoyo: true, repeat: 1 }, 'sparkle')
			.set({}, {}, T.end)
			.addLabel('end', T.end);
		this.active = tl;
		return tl;
	}

	/** the Santa Akita (H1, top symbol): retreats into his doghouse before it shatters - never shattered himself */
	get isAkita() {
		return this.o.atlas.id === 'AKITA';
	}

	/** warm light in the Akita's doorway */
	private doorLight = new Sprite();
	private akitaHome?: { x: number; y: number; sx: number; sy: number };
	/** the Akita's bendable picture and its pose */
	private rig?: AkitaRig;
	/** the Akita's walk-off clip (the symbol's window) and where he sits among the layers */
	private akitaMask?: Graphics;
	private akitaIndex = -1;
	private rigTick?: () => void;

	/** where the letter group sits at rest (the Bell's group is pivoted at its ring) */
	private letterHome = { x: 0, y: 0 };

	/** true after a win has destroyed the symbol (the cell is empty until reset / spawn) */
	get cleared() {
		return this._cleared;
	}

	// ------------------------------------------------------------------ helpers

	private get S() {
		return this.size;
	}

	/** a point in this symbol (pixels) converted to the effects layer */
	private fxPoint(x: number, y: number) {
		return this.o.fx.layer.toLocal(this.toGlobal({ x, y }));
	}

	private get particles() {
		return this.o.fx.particles;
	}

	private get fxScale() {
		// particle textures are 64 px; scale them relative to the cell, including any board scaling
		const p0 = this.fxPoint(0, 0);
		const p1 = this.fxPoint(this.S, 0);
		return Math.hypot(p1.x - p0.x, p1.y - p0.y) / this.S;
	}

	private burst(x: number, y: number, opts: Omit<Parameters<ParticleField['emit']>[0], 'x' | 'y'>) {
		const p = this.fxPoint(x, y);
		const k = this.fxScale;
		this.particles.emit({
			...opts,
			x: p.x,
			y: p.y,
			spreadX: (opts.spreadX ?? 0) * k,
			spreadY: (opts.spreadY ?? 0) * k,
			speed: typeof opts.speed === 'number' ? opts.speed * k : [opts.speed[0] * k, opts.speed[1] * k],
			gravity: (opts.gravity ?? 0) * k,
			scale: typeof opts.scale === 'number' ? opts.scale * k : [opts.scale[0] * k, opts.scale[1] * k],
			owner: this,
		});
	}

	// ------------------------------------------------------------------ idle

	private buildFlakes() {
		const half = (this.S / 2) * LOOK.inner;
		for (let i = 0; i < this.q.idleSnow; i++) {
			const s = new Sprite(this.o.fx.tex.dot);
			s.anchor.set(0.5);
			const depth = this.rng();
			s.scale.set(((0.05 + depth * 0.07) * this.S) / 64);
			s.alpha = 0;
			s.position.set((this.rng() * 2 - 1) * half, (this.rng() * 2 - 1) * half);
			this.flakes.addChild(s);
			this.flakeList.push({ s, vy: this.S * (0.03 + depth * 0.06), phase: this.rng() * 6.28, sway: this.S * (0.01 + this.rng() * 0.02) });
		}
	}

	/** gentle life while nothing happens: snow, parallax, highlights, glimmers. Each symbol has its own timing. */
	startIdle() {
		if (this.idleOn || this._cleared) return;
		this.idleOn = true;
		const r = this.rng;
		const S = this.S;
		const half = (S / 2) * LOOK.inner;
		const T = this.idleTweens;
		// snow drifting inside the cube; flakes fade out near the walls (no mask needed)
		let time = r() * 100;
		this.flakeTick = () => {
			const dt = gsap.ticker.deltaRatio() / 60;
			time += dt;
			for (const f of this.flakeList) {
				f.s.y += f.vy * dt;
				if (f.s.y > half) f.s.y -= half * 2;
				const x = f.s.x + Math.sin(time * 0.9 + f.phase) * f.sway * dt;
				f.s.x = x > half ? x - half * 2 : x < -half ? x + half * 2 : x;
				const edge = Math.min(half - Math.abs(f.s.x), half - Math.abs(f.s.y)) / (half * 0.25);
				f.s.alpha = 0.75 * Math.max(0, Math.min(1, edge));
			}
		};
		gsap.ticker.add(this.flakeTick);
		// parallax: the inside drifts against the letter, so the cube feels deep
		T.push(gsap.to(this.back, { x: S * 0.006, y: S * 0.004, duration: pick(r, [4, 6]), ease: 'sine.inOut', yoyo: true, repeat: -1, delay: -r() * 4 }));
		if (!this.isBell && !this.isTeddy && !this.isGift && !this.isGlobe) T.push(gsap.to(this.letterGroup, { y: this.letterHome.y - S * 0.006, duration: pick(r, [2.6, 3.6]), ease: 'sine.inOut', yoyo: true, repeat: -1, delay: -r() * 3 }));
		T.push(gsap.to(this.layers.spec, { alpha: 0.65, duration: pick(r, [2.2, 3.4]), ease: 'sine.inOut', yoyo: true, repeat: -1, delay: -r() * 3 }));
		if (this.isStar) {
			// the Star's candy heart breathes: its glow swells and settles, warm light washing over the cookie
			const glow = this.layers.glow;
			glow.tint = STAR_LOOK.heartTint;
			T.push(gsap.fromTo(glow, { alpha: 0 }, { alpha: STAR_LOOK.breathe, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: -r() * 1.6 }));
			T.push(gsap.fromTo(this.layers.core, { alpha: 0.85 }, { alpha: 1, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
		}
		// occasional events at random intervals
		const every = (min: number, max: number, fn: () => void) => {
			const next = () => {
				T.push(
					gsap.delayedCall(pick(r, [min, max]), () => {
						if (!this.idleOn) return;
						fn();
						next();
					}),
				);
			};
			next();
		};
		if (this.isAkita && this.rig) {
			// the Akita is alive: he breathes and pants, blinks, flicks an ear, sways his tail and wags it in happy bursts,
			// and now and then cocks his head at the player; the lantern light flickers
			const P = this.rig.p;
			T.push(gsap.fromTo(P, { breathe: -1 }, { breathe: 1, duration: 1.5, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
			T.push(gsap.fromTo(P, { pant: 0 }, { pant: 1, duration: 0.3, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
			T.push(gsap.fromTo(P, { tail: -0.06 }, { tail: 0.06, duration: 1.2, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
			T.push(gsap.fromTo(this.doorLight, { alpha: 0.18 }, { alpha: 0.3, duration: 0.9, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
			const blink = () => gsap.timeline().to(P, { blink: 1, duration: 0.06, ease: 'power2.in' }).to(P, { blink: 1, duration: 0.05 }).to(P, { blink: 0, duration: 0.1, ease: 'power2.out' });
			every(2.2, 4.6, () => {
				const tl = blink();
				if (r() < 0.25) tl.add(blink(), '+=0.1');
				T.push(tl);
			});
			every(3.5, 6.5, () =>
				T.push(gsap.timeline().to(P, { wag: 0.3, duration: 0.08, ease: 'sine.out' }).to(P, { wag: -0.3, duration: 0.11, ease: 'sine.inOut', yoyo: true, repeat: 5 }).to(P, { wag: 0, duration: 0.2, ease: 'sine.out' })),
			);
			every(4, 8, () => {
				const dir = r() < 0.5 ? -1 : 1;
				T.push(gsap.timeline().to(P, { tilt: 0.14 * dir, nod: -0.025, duration: 0.42, ease: 'back.out(2)' }).to(P, { tilt: 0, nod: 0, duration: 0.5, ease: 'sine.inOut' }, '+=0.8'));
			});
			every(2.8, 6, () => {
				const k = r() < 0.5 ? 'earL' : 'earR';
				T.push(gsap.timeline().to(P, { [k]: 0.32, duration: 0.05, ease: 'power2.out' }).to(P, { [k]: 0, duration: 0.45, ease: 'elastic.out(1.2, 0.3)' }));
			});
		}
		if (this.isBell) {
			// the bell rocks gently from its ring; the holly on its bow breathes; now and then sparkles drift from its mouth
			const g = this.letterGroup;
			T.push(gsap.fromTo(g, { rotation: -BELL_LOOK.rock }, { rotation: BELL_LOOK.rock, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
			T.push(gsap.to(this.layers.deco.scale, { x: this.layers.deco.scale.x * 1.04, y: this.layers.deco.scale.y * 1.04, duration: 1.2, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
			every(4, 8, () => {
				const m = this.bellMouth();
				this.burst(m.x, m.y, { texture: this.o.fx.tex.sparkle, count: 3, spreadX: this.S * 0.12, spreadY: this.S * 0.03, speed: [this.S * 0.1, this.S * 0.3], angle: [60, 120], drag: 1.5, life: [0.5, 0.9], scale: [this.S * 0.0012, this.S * 0.002], blend: 'add', spin: [60, 160], tint: STAR_LOOK.sparkleTints });
			});
		}
		if (this.isTeddy) {
			// the bear breathes (growing up from where he sits), his pompom and jingle bell sway out of step; now and then he
			// gives a happy little rock - the pompom swinging after him - or the bell jingles with a twinkle
			const g = this.letterGroup;
			const pom = this.layers.deco;
			const bell = this.layers.core;
			T.push(gsap.fromTo(g.scale, { x: 1, y: 1 }, { x: 1 - TEDDY_LOOK.breathe * 0.3, y: 1 + TEDDY_LOOK.breathe, duration: 1.7, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: -r() * 1.7 }));
			T.push(gsap.fromTo(pom, { rotation: -TEDDY_LOOK.pomSway }, { rotation: TEDDY_LOOK.pomSway, duration: 1.9, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: -r() * 1.9 }));
			T.push(gsap.fromTo(bell, { rotation: -TEDDY_LOOK.bellSway }, { rotation: TEDDY_LOOK.bellSway, duration: 1.3, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: -r() * 1.3 }));
			every(3.5, 7, () => {
				const dir = r() < 0.5 ? -1 : 1;
				T.push(
					gsap
						.timeline()
						.to(g, { rotation: 0.05 * dir, duration: 0.16, ease: 'sine.out' })
						.to(g, { rotation: -0.035 * dir, duration: 0.2, ease: 'sine.inOut' })
						.to(g, { rotation: 0, duration: 0.5, ease: 'elastic.out(1, 0.45)' }),
				);
			});
			every(5, 9, () => {
				T.push(
					gsap
						.timeline()
						.to(bell, { rotation: 0.3, duration: 0.07, ease: 'power2.out' })
						.to(bell, { rotation: -0.22, duration: 0.09, ease: 'sine.inOut' })
						.to(bell, { rotation: 0.12, duration: 0.09, ease: 'sine.inOut' })
						.to(bell, { rotation: 0, duration: 0.3, ease: 'elastic.out(1, 0.4)' }),
				);
				const p = this.teddyBell();
				this.burst(p.x, p.y, { texture: this.o.fx.tex.sparkle, count: 2, spreadX: this.S * 0.04, spreadY: this.S * 0.03, speed: [this.S * 0.08, this.S * 0.22], drag: 1.5, life: [0.45, 0.8], scale: [this.S * 0.001, this.S * 0.0018], blend: 'add', spin: [60, 160], tint: TEDDY_LOOK.sparkles });
			});
		}
		if (this.isGlobe && this.globe) {
			// a few flakes drift down inside the glass (the snow runs all the time); now and then a soft eddy stirs them
			const snow = this.globe.snow;
			every(6, 10, () => T.push(gsap.timeline().to(snow.p, { swirl: 0.12, duration: 0.5, ease: 'sine.out' }).to(snow.p, { swirl: 0, duration: 1.2, ease: 'sine.in' })));
		}
		if (this.isGift && this.gift) {
			// something moves inside: now and then the lid gives a little hop and rattle
			const lid = this.gift.lid;
			const home = this.gift.lidHome;
			every(4, 8, () => {
				if (this.gift?.open) return;
				const dir = r() < 0.5 ? -1 : 1;
				T.push(
					gsap
						.timeline()
						.to(lid, { y: home.y - this.S * 0.016, rotation: 0.035 * dir, duration: 0.06, ease: 'power2.out' })
						.to(lid, { y: home.y, rotation: -0.02 * dir, duration: 0.07, ease: 'power2.in' })
						.to(lid, { y: home.y - this.S * 0.007, rotation: 0.012 * dir, duration: 0.05, ease: 'sine.out' })
						.to(lid, { y: home.y, rotation: 0, duration: 0.06, ease: 'sine.in' }),
				);
			});
		}
		if (this.isBone) {
			// the bell sways on its bow; now and then the bone gives a happy little wag
			const bell = this.layers.deco;
			T.push(gsap.fromTo(bell, { rotation: -BONE_LOOK.bellSway }, { rotation: BONE_LOOK.bellSway, duration: 1.3, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
			T.push(gsap.to(this.layers.core.scale, { x: this.layers.core.scale.x * 1.03, y: this.layers.core.scale.y * 1.03, duration: 1.1, ease: 'sine.inOut', yoyo: true, repeat: -1 }));
			every(3.5, 7, () => {
				const g = this.letterGroup;
				T.push(gsap.timeline().to(g, { rotation: -BONE_LOOK.wag, duration: 0.1, ease: 'sine.out' }).to(g, { rotation: BONE_LOOK.wag, duration: 0.14, ease: 'sine.inOut' }).to(g, { rotation: 0, duration: 0.3, ease: 'elastic.out(1, 0.4)' }));
			});
		}
		if (this.q.idleSweep) every(4, 9, () => this.sweep());
		if (this.q.idleSparkle) {
			every(1.6, 4, () => this.glint(this.frostPoint(), 0.16));
			every(5, 11, () => {
				const cx = signed(r) * S * 0.47;
				const cy = signed(r) * S * 0.47;
				this.glint({ x: cx, y: cy }, 0.24);
			});
			every(10, 20, () =>
				this.burst((r() * 2 - 1) * S * 0.3, S * 0.3, {
					texture: this.o.fx.tex.sparkle,
					count: 2,
					speed: [S * 0.15, S * 0.3],
					angle: [-110, -70],
					life: [1.2, 1.8],
					scale: [S * 0.0016, S * 0.0026],
					tint: LOOK.magicTint,
					blend: 'add',
					fadeIn: 0.3,
					spin: [40, 120],
				}),
			);
		}
	}

	stopIdle() {
		this.idleOn = false;
		for (const t of this.idleTweens) t.kill();
		this.idleTweens = [];
		if (this.flakeTick) gsap.ticker.remove(this.flakeTick);
		this.flakeTick = undefined;
		gsap.set(this.back, { x: 0, y: 0 });
		gsap.set(this.letterGroup, { x: this.letterHome.x, y: this.letterHome.y });
		this.layers.spec.alpha = 1;
		this.sweepBox.visible = false;
		this.sweepBox.mask = null;
		for (const g of this.glints) g.visible = false;
	}

	/** a random point in the frosty border zone inside the cube */
	private frostPoint(): Pt {
		const S = this.S;
		const a = (this.rng() * 2 - 1) * S * 0.4;
		const b = signed(this.rng) * S * (0.33 + this.rng() * 0.07);
		return this.rng() < 0.5 ? { x: a, y: b } : { x: b, y: a };
	}

	private glint(p: Pt, size: number) {
		const g = this.glints.find((x) => !x.visible);
		if (!g) return;
		g.visible = true;
		g.position.set(p.x, p.y);
		g.rotation = this.rng() * 0.6;
		const s = (size * this.S) / 96;
		const tl = gsap.timeline({ onComplete: () => (g.visible = false) });
		tl.fromTo(g.scale, { x: 0, y: 0 }, { x: s, y: s, duration: 0.25, ease: 'back.out(3)' })
			.to(g, { rotation: '+=0.6', duration: 0.7, ease: 'none' }, 0)
			.to(g.scale, { x: 0, y: 0, duration: 0.45, ease: 'power2.in' }, 0.3);
		this.idleTweens.push(tl);
	}

	/** a band of light glides across the letter (masked to the letter only while it runs) */
	private sweep() {
		const W = this.S * this.o.atlas.view;
		this.sweepBox.visible = true;
		this.sweepBox.mask = this.sweepMask;
		const tl = gsap.timeline({
			onComplete: () => {
				this.sweepBox.visible = false;
				this.sweepBox.mask = null;
			},
		});
		tl.fromTo(this.sweepBand, { x: -W * 0.6 }, { x: W * 0.6, duration: 0.9, ease: 'power1.inOut' });
		this.idleTweens.push(tl);
	}

	// ------------------------------------------------------------------ spawn and landing

	private killActive() {
		this.active?.kill();
		this.active = undefined;
	}

	/** appear in an empty cell (after a win cleared it) */
	spawn() {
		this.reset();
		const S = this.S;
		const tl = gsap.timeline();
		tl.fromTo(this.art, { alpha: 0, y: -S * 0.12 }, { alpha: 1, y: 0, duration: 0.3, ease: 'power2.out' })
			.fromTo(this.art.scale, { x: 0.7, y: 0.7 }, { x: 1, y: 1, duration: 0.45, ease: 'back.out(2.2)' }, 0)
			.fromTo(this.layers.glow, { alpha: 0.35 }, { alpha: 0, duration: 0.5, ease: 'power2.out' }, 0.05)
			.call(() =>
				this.burst(0, S * 0.1, {
					texture: this.o.fx.tex.sparkle,
					count: 5,
					spreadX: S * 0.35,
					spreadY: S * 0.35,
					speed: [S * 0.05, S * 0.2],
					life: [0.4, 0.8],
					scale: [S * 0.0012, S * 0.0022],
					blend: 'add',
					tint: 0xffffff,
				}),
			);
		this.active = tl;
		return tl;
	}

	/** reel stop: drop in, squash, settle; the snow lags a moment behind; a puff of snow dust */
	land() {
		this.killActive();
		// a Gift always lands closed (a recycled cell may still be open from its last win)
		if (this.gift) this.closeGiftNow();
		const S = this.S;
		const a = this.art;
		const keepBottom = () => (a.y = (1 - a.scale.y) * S * 0.5);
		const tl = gsap.timeline();
		// a soft settle: the symbol already eases into place as it drops (the reel's SOFT_SETTLE), so the landing is
		// only a gentle squash and recovery - no extra drop or springy bounce
		tl.to(a.scale, { x: 1.025, y: LOOK.landSquash, duration: 0.12, ease: 'sine.out', onUpdate: keepBottom })
			.to(a.scale, { x: 1, y: 1, duration: 0.38, ease: 'sine.inOut', onUpdate: keepBottom })
			.fromTo(this.layers.snow, { y: -S * 0.01 }, { y: 0, duration: 0.4, ease: 'sine.out' }, 0.08)
			.fromTo(this.layers.glow, { alpha: 0 }, { alpha: this.isStar ? 0.45 : 0.18, duration: 0.05, yoyo: true, repeat: 1 }, 0.1)
			.call(
				() =>
					this.burst(0, S * 0.47, {
						texture: this.o.fx.tex.snow,
						count: 7,
						spreadX: S * 0.4,
						spreadY: S * 0.02,
						speed: [S * 0.15, S * 0.45],
						angle: [-170, -10],
						gravity: S * 1.5,
						drag: 2.5,
						life: [0.35, 0.6],
						scale: [S * 0.0012, S * 0.0024],
						scaleEnd: 1.6,
						alpha: [0.5, 0.85],
					}),
				[],
				0.1,
			);
		if (this.globe) {
			// the Globe: the tree nods with the impact and the snow is stirred a little
			const G = this.globe;
			this.restGlobe(false);
			tl.to(G.tree, { rotation: 0.04, duration: 0.07, ease: 'power2.out' }, 0.1)
				.to(G.tree, { rotation: 0, duration: 0.5, ease: 'elastic.out(1, 0.35)' }, 0.17)
				.to(G.snow.p, { swirl: 0.25, duration: 0.1, ease: 'power2.out' }, 0.1)
				.to(G.snow.p, { swirl: 0, duration: 0.8, ease: 'sine.in' }, 0.2);
		}
		if (this.isGift && this.gift && !this.gift.open) {
			// the Gift: the lid lifts a touch on impact and drops back on
			const lid = this.gift.lid;
			const y0 = this.gift.lidHome.y;
			tl.to(lid, { y: y0 - S * 0.02, duration: 0.07, ease: 'power2.out' }, 0.1).to(lid, { y: y0, duration: 0.25, ease: 'bounce.out' }, 0.17);
		}
		if (this.isTeddy) {
			// the Teddy: his pompom and jingle bell flop with the landing
			const pom = this.layers.deco;
			const bell = this.layers.core;
			tl.to(pom, { rotation: -0.22, duration: 0.08, ease: 'power2.out' }, 0.1)
				.to(pom, { rotation: 0, duration: 0.6, ease: 'elastic.out(1, 0.3)' }, 0.18)
				.to(bell, { rotation: 0.2, duration: 0.07, ease: 'power2.out' }, 0.1)
				.to(bell, { rotation: 0, duration: 0.5, ease: 'elastic.out(1, 0.35)' }, 0.17);
		}
		if (this.rig) {
			// the Akita: his head bobs with the landing, ears perk, a quick happy wag
			const P = this.rig.p;
			tl.to(P, { nod: 0.06, duration: 0.08, ease: 'power2.in' }, 0.1)
				.to(P, { nod: 0, duration: 0.45, ease: 'elastic.out(1, 0.4)' }, 0.18)
				.to(P, { earL: -0.28, earR: -0.28, duration: 0.07, ease: 'power2.out' }, 0.12)
				.to(P, { earL: 0, earR: 0, duration: 0.45, ease: 'elastic.out(1, 0.35)' }, 0.2)
				.to(P, { wag: 0.3, duration: 0.06 }, 0.14)
				.to(P, { wag: -0.3, duration: 0.09, ease: 'sine.inOut', yoyo: true, repeat: 3 }, 0.2)
				.to(P, { wag: 0, duration: 0.15 }, 0.56);
		}
		this.active = tl;
		return tl;
	}

	// ------------------------------------------------------------------ win

	/**
	 * The Santa Akita's win (the top symbol), ~1.25 s, then the game shatters the house (`win()`):
	 *   recognition (0-0.35)  the house lights up warm, he does a happy little wiggle, the bell jingles
	 *   retreat (0.35-0.9)    he lowers, shuffles back and disappears into the dark of his doghouse
	 *   build-up (0.9-1.25)   light pours from the empty doorway, the house trembles, snow shakes loose
	 * He is fully hidden before anything breaks, and never becomes a fragment (the shatter snapshot is taken with him
	 * hidden). reset() brings him back for the next spin.
	 */
	akitaConnect(): gsap.core.Timeline {
		// the Santa Akita's win moment (~0.85 s): ears shoot up, a happy blink, he cocks his head at the player, a little
		// hop and frantic wagging, the house lights up - then the game shatters the whole symbol like the others
		this.killActive();
		const S = this.S;
		const dog = this.layers.core;
		const home = { x: dog.x, y: dog.y, sx: dog.scale.x, sy: dog.scale.y };
		this.akitaHome = home;
		const P = this.rig?.p ?? { tilt: 0, nod: 0, blink: 0, earL: 0, earR: 0, wag: 0 };
		const t = this.o.fx.tex;
		const tl = gsap.timeline();
		tl.to(P, { earL: -0.32, earR: -0.32, duration: 0.07, ease: 'power2.out' }, 0)
			.to(P, { blink: 1, duration: 0.06, ease: 'power2.in' }, 0.05)
			.to(P, { blink: 0, duration: 0.1, ease: 'power2.out' }, 0.16)
			.to(P, { blink: 0.55, duration: 0.1, ease: 'sine.out' }, 0.4)
			.to(P, { blink: 0, duration: 0.15, ease: 'sine.in' }, 0.65)
			.to(P, { tilt: 0.14, nod: -0.035, duration: 0.14, ease: 'back.out(3)' }, 0)
			.to(P, { tilt: -0.07, duration: 0.14, ease: 'sine.inOut' }, 0.17)
			.to(P, { tilt: 0, nod: 0, duration: 0.2, ease: 'sine.inOut' }, 0.33)
			.to(P, { wag: 0.38, duration: 0.05 }, 0)
			.to(P, { wag: -0.38, duration: 0.065, ease: 'sine.inOut', yoyo: true, repeat: 9 }, 0.05)
			.to(P, { wag: 0, duration: 0.1 }, 0.72)
			.to(P, { earL: 0, earR: 0, duration: 0.3, ease: 'elastic.out(1, 0.4)' }, 0.55)
			.to(dog, { y: home.y - S * 0.035, duration: 0.1, ease: 'power2.out', yoyo: true, repeat: 1 }, 0.05)
			.to(dog.scale, { x: home.sx * 1.03, y: home.sy * 0.95, duration: 0.06, yoyo: true, repeat: 1 }, 0.25)
			.to(this.frontGlow, { alpha: 0.5, duration: 0.15, yoyo: true, repeat: 1 }, 0)
			.fromTo(this.doorLight, { alpha: 0.25 }, { alpha: 0.6, duration: 0.2, yoyo: true, repeat: 1 }, 0)
			.call(() => this.burst(0, -S * 0.1, { texture: t.sparkle, count: 7, spreadX: S * 0.3, spreadY: S * 0.2, speed: [S * 0.3, S * 0.7], drag: 2, life: [0.4, 0.7], scale: [S * 0.0014, S * 0.0026], blend: 'add', spin: [90, 240], tint: STAR_LOOK.sparkleTints }), [], 0.05)
			.set({}, {}, 0.85);
		this.active = tl;
		return tl;
	}

	/** where the bell's mouth is (symbol pixels), for sparkles shaken out of it */
	private bellMouth() {
		const g = this.letterGroup;
		const p = g.toGlobal({ x: g.pivot.x, y: g.pivot.y + this.S * 0.55 });
		return this.toLocal(p);
	}

	/**
	 * The Bell's own 'connected' moment (~1 s): it rings - swinging hard from its ring and swinging back smaller each
	 * time, each swing throwing golden sparkles out of its mouth; the bow flutters and the holly shivers. Ends at rest.
	 */
	bellConnect(): gsap.core.Timeline {
		this.killActive();
		const S = this.S;
		const g = this.letterGroup;
		const holly = this.layers.deco;
		const bow = this.layers.core;
		const hs = { x: holly.scale.x, y: holly.scale.y };
		const bs = { x: bow.scale.x, y: bow.scale.y };
		const t = this.o.fx.tex;
		const tl = gsap.timeline();
		tl.to(g.scale, { x: 1.08, y: 1.08, duration: 0.12, ease: 'back.out(3)' }, 0).to(g.scale, { x: 1, y: 1, duration: 0.5, ease: 'elastic.out(1, 0.45)' }, 0.75);
		let at = 0;
		[0.34, -0.3, 0.24, -0.17, 0.1, -0.05, 0].forEach((rot, i) => {
			const d = 0.11 + i * 0.012;
			tl.to(g, { rotation: rot, duration: d, ease: 'sine.inOut' }, at);
			if (i < 4) {
				tl.call(
					() => {
						const m = this.bellMouth();
						this.burst(m.x, m.y, { texture: t.sparkle, count: 5 - i, spreadX: S * 0.12, spreadY: S * 0.03, speed: [S * 0.5, S * 1.0], angle: rot > 0 ? [140, 200] : [-20, 40], drag: 2.2, life: [0.35, 0.65], scale: [S * 0.0014, S * 0.0026], blend: 'add', spin: [90, 260], tint: STAR_LOOK.sparkleTints });
					},
					[],
					at + d,
				);
			}
			at += d;
		});
		tl.to(bow.scale, { x: bs.x * 1.12, y: bs.y * 0.9, duration: 0.08, ease: 'power2.out', yoyo: true, repeat: 3 }, 0.04)
			.to(holly, { rotation: 0.12, duration: 0.06, ease: 'sine.inOut', yoyo: true, repeat: 5 }, 0.06)
			.to(holly.scale, { x: hs.x * 1.1, y: hs.y * 1.1, duration: 0.1, yoyo: true, repeat: 1 }, 0.06)
			.to(this.frontGlow, { alpha: 0.35, duration: 0.15, yoyo: true, repeat: 1 }, 0)
			.call(() => this.sweep(), [], 0.1);
		this.active = tl;
		return tl;
	}

	/** where the Teddy's jingle bell hangs (symbol pixels), for its sparkles */
	private teddyBell() {
		const bell = this.layers.core;
		const p = this.toLocal(bell.toGlobal({ x: 0, y: 0 }));
		return { x: p.x, y: p.y + this.S * 0.05 };
	}

	/**
	 * The Teddy Bear's own 'connected' moment (~1 s): he crouches into the snow, hops up hugging his gift and gives a happy
	 * wiggle in the air, lands with a squash and a puff of snow, then rocks side to side. His pompom swings after every
	 * move, the jingle bell on his scarf rings (gold sparkles), a violet glow and sparkles burst around him, and light
	 * glides over him. Ends at rest, ready to shatter.
	 */
	teddyConnect(): gsap.core.Timeline {
		this.killActive();
		const S = this.S;
		const g = this.letterGroup;
		const pom = this.layers.deco;
		const bell = this.layers.core;
		const glow = this.layers.glow;
		const home = this.letterHome;
		const t = this.o.fx.tex;
		const tl = gsap.timeline();
		glow.tint = TEDDY_LOOK.glow;
		tl.addLabel('crouch', 0)
			.addLabel('hop', 0.11)
			.addLabel('fall', 0.3)
			.addLabel('land', 0.43)
			// 1. crouch: he squashes down into the snow (scaled from where he sits; the snow is the frame's layer, so it stays put)
			.to(g.scale, { x: 1.08, y: 0.88, duration: 0.11, ease: 'power2.in' }, 'crouch')
			.to(g, { rotation: 0, duration: 0.11, ease: 'power2.out' }, 'crouch')
			// 2. hop: up and stretched, a happy wiggle hugging his gift at the top
			.to(g, { y: home.y - S * 0.06, duration: 0.19, ease: 'power2.out' }, 'hop')
			.to(g.scale, { x: 0.95, y: 1.09, duration: 0.12, ease: 'power2.out' }, 'hop')
			.to(g.scale, { x: 1.03, y: 0.98, duration: 0.1, ease: 'sine.inOut' }, 'hop+=0.12')
			.to(g, { rotation: -0.09, duration: 0.08, ease: 'sine.out' }, 'hop+=0.04')
			.to(g, { rotation: 0.07, duration: 0.1, ease: 'sine.inOut' }, 'hop+=0.12')
			// 3. fall and land: down quickly, a squash and a puff of snow
			.to(g, { y: home.y, duration: 0.13, ease: 'power2.in' }, 'fall')
			.to(g, { rotation: 0, duration: 0.13, ease: 'sine.inOut' }, 'fall')
			.to(g.scale, { x: 0.97, y: 1.04, duration: 0.13, ease: 'power1.in' }, 'fall')
			.to(g.scale, { x: 1.1, y: 0.87, duration: 0.06, ease: 'power2.out' }, 'land')
			.to(g.scale, { x: 1, y: 1, duration: 0.5, ease: 'elastic.out(1.1, 0.4)' }, 'land+=0.06')
			// 4. a happy rock side to side, settling
			.to(g, { rotation: 0.07, duration: 0.11, ease: 'sine.out' }, 'land+=0.08')
			.to(g, { rotation: -0.05, duration: 0.12, ease: 'sine.inOut' }, '>')
			.to(g, { rotation: 0.025, duration: 0.11, ease: 'sine.inOut' }, '>')
			.to(g, { rotation: 0, duration: 0.18, ease: 'sine.inOut' }, '>');
		// the pompom swings after him: out as he rises, flung over as he drops, swinging down to rest
		[
			[-0.3, 0.1, 'power2.out'],
			[0.42, 0.16, 'sine.inOut'],
			[-0.34, 0.14, 'sine.inOut'],
			[0.22, 0.12, 'sine.inOut'],
			[-0.12, 0.12, 'sine.inOut'],
			[0.05, 0.11, 'sine.inOut'],
			[0, 0.12, 'sine.out'],
		].forEach(([rot, d, ease], i) => tl.to(pom, { rotation: rot as number, duration: d as number, ease: ease as string }, i ? '>' : 'hop'));
		// the jingle bell rings: hard swings that die away, a twinkle of gold on the first few
		let at = 0.13;
		[0.45, -0.4, 0.32, -0.24, 0.15, -0.07, 0].forEach((rot, i) => {
			const d = 0.075 + i * 0.008;
			tl.to(bell, { rotation: rot, duration: d, ease: 'sine.inOut' }, at);
			if (i < 3) {
				tl.call(
					() => {
						const p = this.teddyBell();
						this.burst(p.x, p.y, { texture: t.sparkle, count: 3 - i, spreadX: S * 0.03, spreadY: S * 0.03, speed: [S * 0.3, S * 0.7], drag: 2.4, life: [0.3, 0.55], scale: [S * 0.0011, S * 0.002], blend: 'add', spin: [90, 260], tint: STAR_LOOK.sparkleTints });
					},
					[],
					at + d,
				);
			}
			at += d;
		});
		// light: a violet glow around him at the top of the hop, the frame lights up, a sweep of light, sparkles
		tl.fromTo(glow, { alpha: 0 }, { alpha: 0.2, duration: 0.14, ease: 'power2.out' }, 'hop')
			.to(glow, { alpha: 0, duration: 0.5, ease: 'sine.inOut' }, 'land')
			.to(this.frontGlow, { alpha: 0.4, duration: 0.16, yoyo: true, repeat: 1 }, 'hop')
			.call(() => this.sweep(), [], 'hop+=0.02')
			.call(() => this.burst(0, -S * 0.12, { texture: t.sparkle, count: 10, spreadX: S * 0.3, spreadY: S * 0.25, speed: [S * 0.35, S * 0.9], drag: 2.2, life: [0.45, 0.85], scale: [S * 0.0015, S * 0.0029], blend: 'add', spin: [90, 260], tint: TEDDY_LOOK.sparkles }), [], 'hop+=0.05')
			.call(
				() =>
					this.burst(0, S * 0.4, {
						texture: t.snow,
						count: 8,
						spreadX: S * 0.32,
						spreadY: S * 0.02,
						speed: [S * 0.2, S * 0.55],
						angle: [-170, -10],
						gravity: S * 1.6,
						drag: 2.4,
						life: [0.35, 0.65],
						scale: [S * 0.0013, S * 0.0026],
						scaleEnd: 1.6,
						alpha: [0.55, 0.9],
					}),
				[],
				'land',
			)
			.set({}, {}, 1.0);
		this.active = tl;
		return tl;
	}

	/** the symbol's own connected moment (Star, Bone, Bell, Akita, Teddy); undefined for symbols that just pulse */
	connect(): gsap.core.Timeline | undefined {
		if (this.isAkita) return this.akitaConnect();
		if (this.isTeddy) return this.teddyConnect();
		if (this.isGift) return this.giftConnect();
		if (this.isGlobe) return this.globeConnect();
		if (this.isBell) return this.bellConnect();
		if (this.isBone) return this.boneConnect();
		if (this.isStar) return this.starConnect();
		return undefined;
	}


	/**
	 * The Bone's own 'connected' moment (~0.9 s): the cookie pops forward and wags like a happy tail, the bow bounces,
	 * and the bell rings - swinging hard on its bow and settling - with golden sparkles. Ends settled, ready to shatter.
	 */
	boneConnect(): gsap.core.Timeline {
		this.killActive();
		const S = this.S;
		const g = this.letterGroup;
		const bell = this.layers.deco;
		const bow = this.layers.core;
		const bs = { x: bow.scale.x, y: bow.scale.y };
		const t = this.o.fx.tex;
		const tl = gsap.timeline();
		tl.addLabel('pop', 0)
			.to(g.scale, { x: 1.12, y: 1.12, duration: 0.14, ease: 'back.out(3)' }, 'pop')
			.to(g.scale, { x: 1, y: 1, duration: 0.45, ease: 'elastic.out(1, 0.45)' }, 0.5)
			// wag, wag, wag
			.to(g, { rotation: -0.11, duration: 0.09, ease: 'sine.out' }, 'pop')
			.to(g, { rotation: 0.11, duration: 0.12, ease: 'sine.inOut', yoyo: true, repeat: 3 }, '>')
			.to(g, { rotation: 0, duration: 0.3, ease: 'elastic.out(1, 0.4)' }, '>')
			// the bow bounces
			.to(bow.scale, { x: bs.x * 1.25, y: bs.y * 0.85, duration: 0.09, ease: 'power2.out' }, 0.05)
			.to(bow.scale, { x: bs.x, y: bs.y, duration: 0.5, ease: 'elastic.out(1.2, 0.35)' }, 0.14)
			// ding-a-ling: the bell swings hard and rings down
			.to(bell, { rotation: 0.65, duration: 0.08, ease: 'power2.out' }, 0.04);
		[-0.55, 0.45, -0.35, 0.25, -0.14, 0.06, 0].forEach((rot) => tl.to(bell, { rotation: rot, duration: 0.09, ease: 'sine.inOut' }, '>'));
		tl.to(this.frontGlow, { alpha: 0.4, duration: 0.15, yoyo: true, repeat: 1 }, 'pop')
			.call(() => this.sweep(), [], 0.08)
			.call(
				() => {
					const bx = (bell.x / this.S) * this.S;
					this.burst(bx, bell.y + S * 0.06, { texture: t.sparkle, count: 9, spreadX: S * 0.06, spreadY: S * 0.05, speed: [S * 0.4, S * 0.9], drag: 2.2, life: [0.4, 0.75], scale: [S * 0.0014, S * 0.0028], blend: 'add', spin: [90, 260], tint: STAR_LOOK.sparkleTints });
				},
				[],
				0.06,
			);
		this.active = tl;
		return tl;
	}


	/**
	 * The Star's own 'connected' moment (~0.9 s): the cookie pops forward and does a happy wobble, its candy heart
	 * flares, light glides over the icing, sugar sparkles and crumbs fly. Ends settled, ready to shatter.
	 */
	starConnect(): gsap.core.Timeline {
		this.killActive();
		const S = this.S;
		const g = this.letterGroup;
		const glow = this.layers.glow;
		const t = this.o.fx.tex;
		const tl = gsap.timeline();
		glow.tint = STAR_LOOK.heartTint;
		tl.addLabel('pop', 0)
			.to(g.scale, { x: 1.16, y: 1.16, duration: 0.16, ease: 'back.out(3)' }, 'pop')
			.to(g, { rotation: -0.16, duration: 0.12, ease: 'power2.out' }, 'pop')
			.to(g, { rotation: 0.12, duration: 0.14, ease: 'sine.inOut' }, '>')
			.to(g, { rotation: 0, duration: 0.42, ease: 'elastic.out(1.2, 0.35)' }, '>')
			.to(g.scale, { x: 1, y: 1, duration: 0.4, ease: 'elastic.out(1, 0.45)' }, 0.42)
			.fromTo(glow, { alpha: 0.2 }, { alpha: 0.5, duration: 0.12, ease: 'power2.out' }, 'pop')
			.to(glow, { alpha: 0.25, duration: 0.55, ease: 'sine.inOut' }, 0.3)
			.to(this.frontGlow, { alpha: 0.45, duration: 0.15, yoyo: true, repeat: 1 }, 'pop')
			.call(() => this.sweep(), [], 0.08)
			.call(
				() => {
					this.burst(0, -S * 0.08, { texture: t.sparkle, count: 10, spreadX: S * 0.32, spreadY: S * 0.32, speed: [S * 0.4, S * 1.0], drag: 2.2, life: [0.4, 0.8], scale: [S * 0.0016, S * 0.003], blend: 'add', spin: [90, 260], tint: STAR_LOOK.sparkleTints });
					this.burst(0, -S * 0.08, { texture: t.dot, count: 8, spreadX: S * 0.25, spreadY: S * 0.25, speed: [S * 0.3, S * 0.7], gravity: S * 2.2, drag: 1, life: [0.4, 0.7], scale: [S * 0.0007, S * 0.0013], alpha: [0.85, 1], tint: STAR_LOOK.crumbTints });
				},
				[],
				0.06,
			);
		this.active = tl;
		return tl;
	}


	/** the recognition pulse alone, looping (for near-wins / previews) */
	anticipate() {
		this.killActive();
		const tl = gsap.timeline({ repeat: -1, yoyo: true });
		this.layers.glow.tint = LOOK.winTint;
		tl.to(this.layers.glow, { alpha: 0.55, duration: 0.45, ease: 'sine.inOut' }, 0)
			.to(this.art.scale, { x: LOOK.recogniseScale, y: LOOK.recogniseScale, duration: 0.45, ease: 'sine.inOut' }, 0)
			.to(this.frontGlow, { alpha: 0.5, duration: 0.45, ease: 'sine.inOut' }, 0);
		this.active = tl;
		return tl;
	}

	/**
	 * The full connected-win sequence, 0 -> ~1.05 s:
	 * recognise (0) -> crack (0.15) -> break (0.35) -> shatter (0.5) -> aftermath (0.75) -> cleared.
	 * Labels let previews stop at any stage (e.g. `tl.tweenTo('break')`).
	 */
	win(): gsap.core.Timeline {
		this.stopIdle();
		this.killActive();
		this.resetVisual();
		// an open Gift: the glow is the closed present's outline (lid on), so it would light up empty air - leave it off
		if (this.gift?.open) this.layers.glow.visible = false;
		const S = this.S;
		const r = mulberry32(this.seed + ++this.wins * 7919);
		const { chunkC, cracks, impacts } = this.prepareFracture(r);
		this.cracks = cracks;
		const glow = this.layers.glow;
		const fxt = this.o.fx.tex;
		const crack = { p: 0 };
		const shake = { amp: 0 };

		const tl = gsap.timeline({ onComplete: () => this.finishWin() });
		tl.addLabel('recognise', 0)
			.addLabel('crack', WIN.crack)
			.addLabel('break', WIN.break)
			.addLabel('shatter', WIN.shatter)
			.addLabel('aftermath', WIN.aftermath);

		// 1. recognition: the letter lights up, the icy edges catch light, a small anticipating lift
		tl.set(glow, { tint: LOOK.winTint }, 0)
			.to(glow, { alpha: 0.4, duration: 0.08, ease: 'power2.out' }, 0)
			.to(glow, { alpha: 0.2, duration: 0.07, ease: 'power1.in' }, 0.08)
			.to(this.frontGlow, { alpha: 0.5, duration: 0.1, ease: 'power2.out' }, 0)
			.to(this.art.scale, { x: LOOK.recogniseScale, y: LOOK.recogniseScale, duration: 0.15, ease: 'back.out(3)' }, 0)
			.call(() => this.burst(0, 0, { texture: fxt.sparkle, count: 4, spreadX: S * 0.3, spreadY: S * 0.35, speed: [S * 0.05, S * 0.15], life: [0.25, 0.45], scale: [S * 0.0014, S * 0.0024], blend: 'add' }), [], 0.02);

		// 2. cracks race out from the impact points; light leaks through; the symbol trembles
		tl.to(crack, { p: 1, duration: WIN.break - WIN.crack, ease: 'power1.in', onUpdate: () => this.drawCracks(crack.p) }, 'crack')
			.to(shake, {
				amp: S * LOOK.crackShake,
				duration: WIN.break - WIN.crack,
				ease: 'power2.in',
				onUpdate: () => this.art.position.set((r() * 2 - 1) * shake.amp, (r() * 2 - 1) * shake.amp),
			}, 'crack')
			.to(glow, { tint: 0xffffff, alpha: 0.36, duration: 0.2, ease: 'power2.in' }, 'crack')
			.call(() => this.crackPuffs(impacts, 0.4), [], 'crack+=0.05')
			.call(() => this.crackPuffs(impacts, 1), [], 'crack+=0.14');

		// 3. major break: swap to the real pieces, they part along the cracks, light floods out of the gaps
		tl.call(() => this.showPieces(), [], 'break')
			.fromTo(this.core, { alpha: 0 }, { alpha: 0.85, duration: 0.06, ease: 'power2.out' }, 'break')
			.fromTo(this.core.scale, { x: (S * 0.25) / 64, y: (S * 0.25) / 64 }, { x: (S * 0.85) / 64, y: (S * 0.85) / 64, duration: 0.2, ease: 'power2.out' }, 'break')
			.to(this.core, { alpha: 0, duration: 0.22, ease: 'power2.in' }, 'shatter')
			.call(() => this.snowThrow(), [], 'break');
		for (const p of this.pieceList) {
			const dx = p.c.x - (p.kind === 'chunk' ? chunkC.x : 0);
			const dy = p.c.y - (p.kind === 'chunk' ? chunkC.y : 0);
			const d = Math.max(1, Math.hypot(dx, dy));
			const sep = S * LOOK.separation * (p.kind === 'chunk' ? 0.6 : 1) * (0.6 + r() * 0.8);
			tl.to(p.mesh, { x: p.c.x + (dx / d) * sep, y: p.c.y + (dy / d) * sep, rotation: (r() * 2 - 1) * 0.12, duration: 0.15, ease: 'power2.out' }, 'break');
		}

		// 4. full shatter: heavy letter chunks, fast spinning shards, each with its own physics
		const k = S;
		for (const p of this.pieceList) {
			const heavy = p.kind === 'chunk';
			const dx = p.c.x - (heavy ? chunkC.x : 0);
			const dy = p.c.y - (heavy ? chunkC.y : 0);
			const angle = (Math.atan2(dy, dx) * 180) / Math.PI + (r() * 2 - 1) * 25;
			const up = angle > 0 && angle < 180 ? -25 : 0; // pieces in the lower half are thrown less downward
			const speed = pick(r, heavy ? LOOK.chunkSpeed : LOOK.shardSpeed) * k;
			const life = (heavy ? 0.6 : 0.5) + r() * 0.15;
			const toward = r() < 0.5;
			tl.to(p.mesh, {
				physics2D: { velocity: speed, angle: angle + up, gravity: LOOK.gravity * k * (heavy ? 1.1 : 0.9) },
				rotation: `+=${(r() * 2 - 1) * (heavy ? 2.4 : 9)}`,
				duration: life,
				ease: 'none',
			}, 'shatter')
				.to(p.mesh.scale, { x: heavy ? 1.18 : toward ? 1.25 : 0.6, y: heavy ? 1.18 : toward ? 1.25 : 0.6, duration: life, ease: 'power1.out' }, 'shatter')
				.to(p.mesh, { alpha: 0, duration: heavy ? 0.28 : 0.22, ease: 'power1.in' }, `shatter+=${life - (heavy ? 0.28 : 0.22)}`);
		}
		tl.call(() => this.shatterBurst(), [], 'shatter');

		// 5. aftermath: dust settles, last sparkles fade, the cell is left clean
		tl.call(() => this.aftermath(), [], 'aftermath').set({}, {}, WIN.end);
		this.active = tl;
		return tl;
	}

	/** Snapshot the art, cut it into pieces (hidden until the break), and lay out the cracks. */
	private prepareFracture(r: Rng) {
		const S = this.S;
		const W = S * this.o.atlas.view;
		const h = W / 2;
		// the pieces are small and fly apart fast: 1.25x is plenty, and renders far quicker than 2x on high-DPI screens
		const res = Math.min(1.25, this.o.atlas.tile / W);
		const renderer = this.o.fx.renderer;
		const frame = new Rectangle(-h, -h, W, W);
		this.clearPieces(); // last win's pieces and snapshots
		this.art.scale.set(1);
		this.art.position.set(0, 0);
		const snap = () => takeSnapshot(renderer, this.art, frame, res);
		// the cube without the letter, then the letter alone
		this.letterGroup.visible = false;
		const caseTex = snap();
		this.letterGroup.visible = true;
		this.back.visible = false;
		this.frontGroup.visible = false;
		this.layers.shadow.visible = false;
		const letterTex = snap();
		this.back.visible = true;
		this.frontGroup.visible = true;
		this.layers.shadow.visible = true;
		this.snapshots.push(caseTex, letterTex);

		// the Gift's robot and lid (moved aside) and the tall Globe reach the edges of the tile: their chunks cover the whole tile
		const lb = this.isGift || this.isGlobe ? { x0: -1.12, y0: -1.12, x1: 1.12, y1: 1.12 } : LOOK.letterBox;
		const lbox = { x0: (lb.x0 * S) / 2, y0: (lb.y0 * S) / 2, x1: (lb.x1 * S) / 2, y1: (lb.y1 * S) / 2 };
		const cbox = { x0: -h, y0: -h, x1: h, y1: h };
		const chunkSeeds = scatter(r, this.q.letterChunks, lbox, S * 0.15);
		const shardSeeds = scatter(r, this.q.caseShards, cbox, S * 0.1, (p) => 0.35 + 0.65 * (Math.max(Math.abs(p.x), Math.abs(p.y)) / h));
		const chunkCells = voronoi(chunkSeeds, lbox);
		const shardCells = voronoi(shardSeeds, cbox);
		const add = (cells: Poly[], tex: Texture, kind: Piece['kind'], parent: Container) => {
			for (const poly of cells) {
				if (poly.length < 3) continue;
				const c = centroid(poly);
				const n = poly.length;
				const vertices = new Float32Array((n + 1) * 2);
				const uvs = new Float32Array((n + 1) * 2);
				vertices[0] = 0;
				vertices[1] = 0;
				uvs[0] = (c.x + h) / W;
				uvs[1] = (c.y + h) / W;
				poly.forEach((p, i) => {
					vertices[(i + 1) * 2] = p.x - c.x;
					vertices[(i + 1) * 2 + 1] = p.y - c.y;
					uvs[(i + 1) * 2] = (p.x + h) / W;
					uvs[(i + 1) * 2 + 1] = (p.y + h) / W;
				});
				const indices = new Uint32Array(n * 3);
				for (let i = 0; i < n; i++) {
					indices[i * 3] = 0;
					indices[i * 3 + 1] = i + 1;
					indices[i * 3 + 2] = ((i + 1) % n) + 1;
				}
				const mesh = new MeshSimple({ texture: tex, vertices, uvs, indices });
				mesh.position.set(c.x, c.y);
				parent.addChild(mesh);
				this.pieceList.push({ mesh, kind, c });
			}
		};
		add(shardCells, caseTex, 'shard', this.shards);
		add(chunkCells, letterTex, 'chunk', this.chunks);

		const impacts = chunkSeeds.slice(0, 3);
		const cracks = [
			...crackNetwork(chunkCells, lbox, impacts, r, S * 0.012),
			// cube cracks: only inside the cube itself (the snapshot box is larger than the cell)
			...crackNetwork(shardCells, cbox, impacts, r, S * 0.01)
				.filter((e) => e.pts.every((q) => Math.abs(q.x) < S * 0.49 && Math.abs(q.y) < S * 0.49))
				.map((e) => ({ ...e, start: Math.min(0.9, e.start + 0.2), weight: e.weight * 0.7 })),
		];
		const chunkC = centroid([
			{ x: lbox.x0, y: lbox.y0 },
			{ x: lbox.x1, y: lbox.y0 },
			{ x: lbox.x1, y: lbox.y1 },
			{ x: lbox.x0, y: lbox.y1 },
		]);
		return { chunkC, cracks, impacts };
	}

	/** trace every crack grown so far (p = 0..1 through the crack stage) into a Graphics path */
	private traceCracks(g: Graphics, p: number) {
		for (const e of this.cracks) {
			const k = Math.max(0, Math.min(1, (p - e.start) / e.span));
			if (k <= 0) continue;
			const upto = k * (e.pts.length - 1);
			g.moveTo(e.pts[0].x, e.pts[0].y);
			for (let i = 1; i <= Math.ceil(upto); i++) {
				const a = e.pts[i - 1];
				const b = e.pts[i];
				const f = Math.min(1, upto - (i - 1));
				g.lineTo(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f);
			}
		}
	}

	private drawCracks(p: number) {
		const S = this.S;
		this.crackCore.clear();
		this.traceCracks(this.crackCore, p);
		this.crackCore.stroke({ width: S * LOOK.crackWidth, color: 0xffffff, alpha: 0.95, cap: 'round', join: 'round' });
		this.crackGlow.clear();
		if (this.q.crackGlow) {
			this.traceCracks(this.crackGlow, p);
			this.crackGlow.stroke({ width: S * LOOK.crackGlowWidth, color: LOOK.crackTint, alpha: 0.25 + 0.3 * p, cap: 'round', join: 'round' });
		}
	}

	private crackPuffs(impacts: Pt[], amount: number) {
		const S = this.S;
		const t = this.o.fx.tex;
		for (const c of impacts) {
			this.burst(c.x, c.y, { texture: t.dot, count: 4 * amount, speed: [S * 0.2, S * 0.6], life: [0.25, 0.5], drag: 3, scale: [S * 0.0008, S * 0.0016], scaleEnd: 2, alpha: [0.5, 0.8], tint: 0xe8f6ff });
			this.burst(c.x, c.y, { texture: t.shard, count: 2 * amount, speed: [S * 0.6, S * 1.2], gravity: S * 6, life: [0.3, 0.5], scale: [S * 0.0012, S * 0.002], spin: [300, 700] });
		}
	}

	private showPieces() {
		this.pieces.visible = true;
		this.pieces.scale.copyFrom(this.art.scale);
		this.pieces.position.copyFrom(this.art.position);
		this.art.visible = false;
		this.crackCore.clear();
		this.crackGlow.clear();
	}

	private snowThrow() {
		const S = this.S;
		this.burst(0, -S * 0.38, {
			texture: this.o.fx.tex.snow,
			count: 9,
			spreadX: S * 0.35,
			spreadY: S * 0.06,
			speed: [S * 0.8, S * 1.8],
			angle: [-160, -20],
			gravity: S * 7,
			drag: 0.8,
			life: [0.5, 0.8],
			scale: [S * 0.0016, S * 0.003],
			scaleEnd: 1.3,
			spin: [60, 200],
		});
	}

	private shatterBurst() {
		const S = this.S;
		const t = this.o.fx.tex;
		// tiny glass-like ice glints
		this.burst(0, 0, { texture: t.shard, count: 26, spreadX: S * 0.3, spreadY: S * 0.3, speed: [S * 1.5, S * 4], gravity: S * 6, drag: 0.6, life: [0.4, 0.75], scale: [S * 0.0009, S * 0.0019], spin: [400, 1100], blend: 'add', tint: [0xffffff, 0xd6f0ff, 0xbfe3ff] });
		// the Star also breaks into gingerbread crumbs, icing chips and candy shards
		// the Akita's house is the game's biggest shatter: red wood, blue tinsel, snow and gold
		if (this.isAkita) {
			this.burst(0, 0, { texture: t.shard, count: 34, spreadX: S * 0.35, spreadY: S * 0.35, speed: [S * 1.4, S * 3.8], gravity: S * 7, drag: 0.5, life: [0.5, 0.9], scale: [S * 0.0013, S * 0.0026], spin: [300, 900], tint: AKITA_LOOK.debris });
			this.burst(0, 0, { texture: t.sparkle, count: 16, spreadX: S * 0.2, spreadY: S * 0.2, speed: [S * 0.8, S * 1.8], drag: 1.8, life: [0.5, 0.9], scale: [S * 0.0018, S * 0.0034], blend: 'add', spin: [90, 300], tint: STAR_LOOK.sparkleTints });
		}
		// the Bell also breaks into gold shards
		if (this.isBell) this.burst(0, 0, { texture: t.shard, count: 22, spreadX: S * 0.3, spreadY: S * 0.3, speed: [S * 1.2, S * 3.4], gravity: S * 7, drag: 0.5, life: [0.45, 0.8], scale: [S * 0.0011, S * 0.0022], spin: [300, 900], blend: 'add', tint: BELL_LOOK.shardTints });
		// the Globe breaks into glass, red and gold pedestal and green tree pieces
		if (this.isGlobe) this.burst(0, -S * 0.05, { texture: t.shard, count: 24, spreadX: S * 0.32, spreadY: S * 0.32, speed: [S * 1.2, S * 3.4], gravity: S * 7, drag: 0.5, life: [0.45, 0.8], scale: [S * 0.0011, S * 0.0024], spin: [300, 900], tint: GLOBE_LOOK.debris });
		// the Gift breaks into green and red box pieces, gold ribbon and silver tinsel
		if (this.isGift) this.burst(0, 0, { texture: t.shard, count: 24, spreadX: S * 0.3, spreadY: S * 0.3, speed: [S * 1.2, S * 3.4], gravity: S * 7, drag: 0.5, life: [0.45, 0.8], scale: [S * 0.0011, S * 0.0024], spin: [300, 900], tint: GIFT_LOOK.debris });
		// the Teddy bursts into plush, violet tinsel and gold, and soft stuffing that floats down slowly
		if (this.isTeddy) {
			this.burst(0, 0, { texture: t.shard, count: 22, spreadX: S * 0.3, spreadY: S * 0.3, speed: [S * 1.2, S * 3.4], gravity: S * 7, drag: 0.5, life: [0.45, 0.8], scale: [S * 0.0011, S * 0.0022], spin: [300, 900], tint: TEDDY_LOOK.debris });
			this.burst(0, -S * 0.05, { texture: t.dot, count: 14, spreadX: S * 0.25, spreadY: S * 0.25, speed: [S * 0.5, S * 1.2], gravity: S * 0.5, drag: 2.6, life: [0.7, 1.1], scale: [S * 0.0018, S * 0.0034], scaleEnd: 1.4, alpha: [0.8, 1], tint: TEDDY_LOOK.stuffing });
		}
		if (this.isStar || this.isBone) this.burst(0, -S * 0.05, { texture: t.shard, count: 22, spreadX: S * 0.3, spreadY: S * 0.3, speed: [S * 1.2, S * 3.2], gravity: S * 7, drag: 0.5, life: [0.45, 0.8], scale: [S * 0.0011, S * 0.0022], spin: [300, 900], tint: STAR_LOOK.crumbTints });
		// fine snow powder, soft and slow
		this.burst(0, 0, { texture: t.dot, count: 20, spreadX: S * 0.35, spreadY: S * 0.35, speed: [S * 0.4, S * 1.3], drag: 2.2, gravity: S * 0.6, life: [0.6, 1.0], scale: [S * 0.0015, S * 0.003], scaleEnd: 2.2, alpha: [0.35, 0.6], tint: 0xf2f8ff });
		// sparkles
		this.burst(0, 0, { texture: t.sparkle, count: 9, spreadX: S * 0.3, spreadY: S * 0.3, speed: [S * 0.6, S * 1.6], drag: 2, life: [0.4, 0.8], scale: [S * 0.0015, S * 0.003], blend: 'add', spin: [90, 240] });
		// light streaks thrown outward
		if (this.q.streaks) this.burst(0, 0, { texture: t.streak, count: this.q.streaks / this.particles.density, speed: [S * 3, S * 5], drag: 4, life: [0.2, 0.35], scale: [S * 0.004, S * 0.006], blend: 'add', stretch: true, tint: LOOK.crackTint });
		// cold shockwave
		if (this.q.shockwave) {
			const p = this.fxPoint(0, 0);
			const ring = new Sprite(t.ring);
			ring.anchor.set(0.5);
			ring.blendMode = 'add';
			ring.tint = LOOK.crackTint;
			ring.position.copyFrom(p);
			this.o.fx.layer.addChild(ring);
			const k = this.fxScale;
			gsap.fromTo(ring.scale, { x: (S * 0.3 * k) / 128, y: (S * 0.3 * k) / 128 }, { x: (S * 1.9 * k) / 128, y: (S * 1.9 * k) / 128, duration: 0.45, ease: 'power2.out' });
			gsap.fromTo(ring, { alpha: 0.85 }, { alpha: 0, duration: 0.45, ease: 'power1.in', onComplete: () => ring.destroy() });
		}
	}

	private aftermath() {
		const S = this.S;
		const t = this.o.fx.tex;
		this.burst(0, 0, { texture: t.dot, count: 10, spreadX: S * 0.45, spreadY: S * 0.3, speed: [S * 0.02, S * 0.08], gravity: S * 0.25, life: [0.5, 0.9], scale: [S * 0.0006, S * 0.0012], alpha: [0.4, 0.7], tint: 0xeaf6ff });
		this.burst(0, 0, { texture: t.sparkle, count: 4, spreadX: S * 0.4, spreadY: S * 0.4, speed: [S * 0.02, S * 0.06], life: [0.4, 0.7], scale: [S * 0.001, S * 0.0018], blend: 'add' });
	}

	private finishWin() {
		this.clearPieces();
		this.pieces.visible = false;
		this._cleared = true;
		this.active = undefined;
	}

	// ------------------------------------------------------------------ reset / cleanup

	private clearPieces() {
		for (const p of this.pieceList) {
			gsap.killTweensOf([p.mesh, p.mesh.scale]);
			p.mesh.destroy();
		}
		this.pieceList = [];
		// snapshots go back to the pool (never destroyed: see snapshots.ts); the atlas textures are shared and stay
		for (const t of this.snapshots) releaseSnapshot(t as RenderTexture);
		this.snapshots = [];
	}

	private resetVisual() {
		gsap.killTweensOf([this.art, this.art.scale, this.layers.glow, this.layers.snow, this.frontGlow, this.core, this.core.scale]);
		this.art.visible = true;
		this.art.alpha = 1;
		this.art.position.set(0, 0);
		this.art.scale.set(1);
		this.layers.glow.alpha = 0;
		this.layers.glow.visible = true;
		this.layers.snow.y = 0;
		this.frontGlow.alpha = 0;
		this.crackCore.clear();
		this.crackGlow.clear();
		this.core.alpha = 0;
		this.pieces.visible = false;
	}

	/** stop everything and return to the rest pose (idle restarts if it was running) */
	reset() {
		const wasIdle = this.idleOn;
		this.killActive();
		this.stopIdle();
		gsap.killTweensOf([this.letterGroup, this.letterGroup.scale, this.layers.deco, this.layers.core, this.layers.core.scale]);
		this.letterGroup.rotation = 0;
		if (this.isTeddy) this.layers.core.rotation = 0;
		this.closeGiftNow();
		this.restGlobe();
		this.letterGroup.scale.set(1);
		this.letterGroup.position.set(this.letterHome.x, this.letterHome.y);
		this.layers.deco.rotation = 0;
		this.clearPieces();
		this.particles.clearOwner(this);
		this.resetVisual();
		this._cleared = false;
		if (wasIdle) this.startIdle();
	}

	override destroy(options?: Parameters<Container['destroy']>[0]) {
		if (this.rigTick) gsap.ticker.remove(this.rigTick);
		if (this.rig) gsap.killTweensOf(this.rig.p);
		if (this.globeTick) gsap.ticker.remove(this.globeTick);
		if (this.globe) this.restGlobe();
		if (this.gift) gsap.killTweensOf([this.gift.robot, this.gift.robot.scale, this.gift.lid, this.gift.lid.scale, this.gift.chest, this.layers.shadow]);
		this.killActive();
		this.stopIdle();
		this.clearPieces();
		this.particles.clearOwner(this);
		super.destroy(options ?? { children: true });
	}
}
