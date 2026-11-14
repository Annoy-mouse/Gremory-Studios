// The Christmas tree Scatter symbol: layered Blender art (art/scatter) assembled in PixiJS and animated with GSAP.
//
//   ScatterTree (this)          positioned at the cell centre
//     glow                      warm light behind the tree (additive)
//     body                      pivots at the foot of the pot: landing squash, bounces, gentle idle breathing
//       tree                    boughs, snow, pot
//       garland, garlandShine   bead garland + an additive copy that shimmers
//       decor                   candy canes
//       baubles[]               each bauble on its own pivot (its cap) so it sways and swings
//       lights, bulbGlows[]     bulb layer + one additive glow per visible bulb (twinkle, chase patterns)
//       letter                  the S (pulse, glow, light sweep masked to the S)
//       star                    rays, glow, star (shimmer, flare)
//       magic                   spiral of golden lights used by the bonus celebration
//
// Particles (snow, sparkles, golden dust) go to the shared effects layer (fx.layer) so they can leave the cell.
// Never cracks, breaks or falls: it lights up. All game decisions are made outside; this only plays states.
import { gsap } from 'gsap';
import { Container, Sprite } from 'pixi.js';

import type { FrostFx } from '../frost';
import { QUALITY, type QualityProfile } from '../frost/config';
import type { ParticleField } from '../frost/particles';
import { mulberry32, pick, type Range, type Rng } from '../frost/rng';
import type { ScatterAtlas } from './assets';
import { CELEBRATE, SCATTER } from './config';

export type ScatterTreeOptions = {
	atlas: ScatterAtlas;
	fx: FrostFx;
	/** the cell size in pixels (the tree is drawn to fit it; star and sparkles may overhang) */
	size: number;
	seed?: number;
};

export type ScatterState = 'idle' | 'landing' | 'excited' | 'anticipating' | 'celebrating';

type Pt = { x: number; y: number };

export class ScatterTree extends Container {
	readonly size: number;
	state: ScatterState = 'idle';
	private q: QualityProfile;
	private rng: Rng;
	private U: number; // pixels per cell unit (the cell spans -1..1)
	private glow: Sprite;
	private body = new Container();
	private garlandShine: Sprite;
	private baubles: Container[] = [];
	private bulbGlows: Sprite[] = [];
	private letter = new Container();
	private letterGlow: Sprite;
	private sweepBox = new Container();
	private sweepBand: Sprite;
	private sweepMask: Sprite;
	private star = new Container();
	private starGlow: Sprite;
	private rays: Sprite;
	private magic = new Container();
	private magicDots: Sprite[] = [];
	private idleOn = false;
	private idleTweens: (gsap.core.Tween | gsap.core.Timeline)[] = [];
	private active?: gsap.core.Timeline;
	private loop?: gsap.core.Timeline;
	private baseY = 0;
	/** the art layers by name, for previews (Storybook layer toggles) */
	readonly layers: Record<string, Container[]> = {};

	constructor(private o: ScatterTreeOptions) {
		super();
		this.size = o.size;
		this.U = o.size / 2;
		this.q = QUALITY[o.fx.quality];
		this.rng = mulberry32(o.seed ?? Math.floor(Math.random() * 1e9));
		this.label = 'scatter-tree';
		const { textures: t, meta } = o.atlas;
		const U = this.U;
		const fxt = o.fx.tex;
		const at = (name: string, parent: Container, origin: Pt = { x: 0, y: 0 }) => {
			const f = meta.frames[name];
			const s = new Sprite(t[name]);
			s.anchor.set(0.5);
			s.position.set(f.cx * U - origin.x, -f.cy * U - origin.y);
			s.setSize(f.w * U, f.h * U);
			parent.addChild(s);
			return s;
		};

		// warm glow behind the tree
		this.glow = new Sprite(fxt.dot);
		this.glow.anchor.set(0.5);
		this.glow.position.set(0, -0.05 * U);
		this.glow.setSize(2.4 * U, 2.6 * U);
		this.glow.tint = SCATTER.glowTint;
		this.glow.blendMode = 'add';
		this.glow.alpha = 0;
		this.addChild(this.glow, this.body);

		// the body pivots at the foot of the pot
		const tf = meta.frames.tree;
		this.baseY = -(tf.cy - tf.h / 2) * U;
		this.body.pivot.set(0, this.baseY);
		this.body.position.set(0, this.baseY);

		this.layers.tree = [at('tree', this.body)];
		const garland = at('garland', this.body);
		this.garlandShine = at('garland', this.body);
		this.garlandShine.blendMode = 'add';
		this.garlandShine.alpha = 0;
		this.layers.garland = [garland, this.garlandShine];
		this.layers.decor = meta.frames.decor ? [at('decor', this.body)] : [];

		// baubles hang from their caps
		for (const b of meta.baubles) {
			const c = new Container();
			c.position.set(b.x * U, -b.top * U);
			at(b.frame, c, { x: b.x * U, y: -b.top * U });
			this.body.addChild(c);
			this.baubles.push(c);
		}

		this.layers.baubles = this.baubles;
		this.layers.lights = [at('lights', this.body)];
		for (const l of meta.lights) {
			const g = new Sprite(fxt.dot);
			g.anchor.set(0.5);
			g.position.set(l.x * U, -l.y * U);
			g.setSize(0.2 * U, 0.2 * U);
			g.tint = l.colour;
			g.blendMode = 'add';
			g.alpha = 0.35;
			this.body.addChild(g);
			this.bulbGlows.push(g);
		}

		// the S
		const lf = meta.frames.letter;
		this.letter.position.set(lf.cx * U, -lf.cy * U);
		at('letter', this.letter, { x: lf.cx * U, y: -lf.cy * U });
		this.letterGlow = at('letter', this.letter, { x: lf.cx * U, y: -lf.cy * U });
		this.letterGlow.blendMode = 'add';
		this.letterGlow.alpha = 0;
		this.sweepBand = new Sprite(fxt.sweep);
		this.sweepBand.anchor.set(0.5);
		this.sweepBand.setSize(lf.w * U * 0.35, lf.h * U * 1.5);
		this.sweepBand.rotation = 0.35;
		this.sweepBand.blendMode = 'add';
		this.sweepBand.alpha = 0.6;
		this.sweepMask = at('letter', this.sweepBox, { x: lf.cx * U, y: -lf.cy * U });
		this.sweepBox.addChild(this.sweepBand);
		this.sweepBox.visible = false;
		this.letter.addChild(this.sweepBox);
		this.body.addChild(this.letter);
		this.layers.lights.push(...this.bulbGlows);
		this.layers.letter = [this.letter];

		// the star
		const sf = meta.frames.star;
		this.star.position.set(sf.cx * U, -sf.cy * U);
		this.rays = new Sprite(fxt.sparkle);
		this.rays.anchor.set(0.5);
		this.rays.setSize(1.3 * U, 1.3 * U);
		this.rays.tint = 0xffe08a;
		this.rays.blendMode = 'add';
		this.rays.alpha = 0;
		this.starGlow = new Sprite(fxt.dot);
		this.starGlow.anchor.set(0.5);
		this.starGlow.setSize(0.9 * U, 0.9 * U);
		this.starGlow.tint = 0xffd060;
		this.starGlow.blendMode = 'add';
		this.starGlow.alpha = 0.25;
		this.star.addChild(this.rays, this.starGlow);
		at('star', this.star, { x: sf.cx * U, y: -sf.cy * U });
		this.body.addChild(this.star);
		this.layers.star = [this.star];
		this.layers.glow = [this.glow];

		// golden lights for the celebration spiral
		for (let i = 0; i < 12; i++) {
			const d = new Sprite(i % 3 === 0 ? fxt.sparkle : fxt.dot);
			d.anchor.set(0.5);
			d.blendMode = 'add';
			d.tint = SCATTER.gold[i % 3];
			d.visible = false;
			this.magic.addChild(d);
			this.magicDots.push(d);
		}
		this.body.addChild(this.magic);
	}

	/** show or hide one art layer (previews) */
	setLayerVisible(name: string, on: boolean) {
		for (const c of this.layers[name] ?? []) c.visible = on;
	}

	// ------------------------------------------------------------------ helpers
	private get particles(): ParticleField {
		return this.o.fx.particles;
	}

	private fxPoint(x: number, y: number) {
		return this.o.fx.layer.toLocal(this.body.toGlobal({ x, y }));
	}

	private get fxScale() {
		const p0 = this.fxPoint(0, 0);
		const p1 = this.fxPoint(this.size, 0);
		return Math.hypot(p1.x - p0.x, p1.y - p0.y) / this.size;
	}

	/** emit particles from a point in body pixels; sizes and speeds are in cell pixels */
	private burst(x: number, y: number, opts: Omit<Parameters<ParticleField['emit']>[0], 'x' | 'y'>) {
		if (!this.parent) return;
		const p = this.fxPoint(x, y);
		const k = this.fxScale;
		const m = (v: Range) => (typeof v === 'number' ? v * k : ([v[0] * k, v[1] * k] as const));
		this.particles.emit({
			...opts,
			x: p.x,
			y: p.y,
			spreadX: (opts.spreadX ?? 0) * k,
			spreadY: (opts.spreadY ?? 0) * k,
			speed: m(opts.speed),
			gravity: (opts.gravity ?? 0) * k,
			scale: m(opts.scale),
			owner: this,
		});
	}

	private get starPt(): Pt {
		return { x: this.star.x, y: this.star.y };
	}

	private get letterPt(): Pt {
		return { x: this.letter.x, y: this.letter.y };
	}

	private sparkles(p: Pt, count: number, spread: number, speed: Range, life: Range = [0.5, 0.9]) {
		const S = this.size;
		const t = this.o.fx.tex;
		this.burst(p.x, p.y, {
			texture: t.sparkle,
			count,
			spreadX: S * spread,
			spreadY: S * spread,
			speed,
			drag: 2.2,
			life,
			scale: [S * 0.0014, S * 0.0028],
			blend: 'add',
			spin: [80, 260],
			tint: SCATTER.gold,
		});
	}

	/** lights sorted left to right, for chase patterns */
	private get lightsByX() {
		return [...this.bulbGlows].sort((a, b) => a.x - b.x);
	}

	// ------------------------------------------------------------------ idle
	startIdle() {
		if (this.idleOn) return;
		this.idleOn = true;
		const r = this.rng;
		const T = this.idleTweens;
		const U = this.U;
		// fairy lights: each bulb twinkles on its own rhythm
		for (const g of this.bulbGlows) {
			g.alpha = 0.3;
			T.push(
				gsap.to(g, {
					alpha: pick(r, [0.65, 1]),
					duration: pick(r, [0.35, 1.1]),
					yoyo: true,
					repeat: -1,
					repeatDelay: pick(r, [0.2, 2.2]),
					delay: pick(r, [0, 2]),
					ease: 'sine.inOut',
				}),
			);
		}
		// baubles sway very gently
		for (const b of this.baubles) {
			b.rotation = -SCATTER.baubleSway * pick(r, [0.5, 1]);
			T.push(gsap.to(b, { rotation: SCATTER.baubleSway * pick(r, [0.5, 1]), duration: pick(r, [1.4, 2.3]), yoyo: true, repeat: -1, ease: 'sine.inOut', delay: pick(r, [0, 1]) }));
		}
		// the tree breathes: a whisper of sway in the boughs
		T.push(gsap.to(this.body.skew, { x: 0.012, duration: 2.6, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: pick(r, [0, 1.5]) }));
		// garland reflections
		T.push(gsap.to(this.garlandShine, { alpha: 0.35, duration: 1.4, yoyo: true, repeat: -1, repeatDelay: pick(r, [1.5, 3]), ease: 'sine.inOut' }));

		const every = (range: readonly [number, number], fn: () => void) => {
			const next = () => {
				T.push(
					gsap.delayedCall(pick(r, range), () => {
						if (!this.idleOn) return;
						fn();
						next();
					}),
				);
			};
			next();
		};
		// the star shimmers now and then
		every(SCATTER.starEvery, () => {
			const tl = gsap.timeline();
			tl.to(this.starGlow, { alpha: 0.75, duration: 0.25, ease: 'power2.out' })
				.to(this.star.scale, { x: 1.08, y: 1.08, duration: 0.25, ease: 'power2.out' }, 0)
				.to(this.rays, { alpha: 0.35, rotation: '+=0.5', duration: 0.5, ease: 'sine.out' }, 0)
				.to([this.starGlow], { alpha: 0.25, duration: 0.6, ease: 'sine.inOut' }, 0.3)
				.to(this.star.scale, { x: 1, y: 1, duration: 0.6, ease: 'sine.inOut' }, 0.3)
				.to(this.rays, { alpha: 0, duration: 0.5 }, 0.45);
			if (this.q.idleSparkle) this.sparkles(this.starPt, 2, 0.08, [U * 0.1, U * 0.3]);
			T.push(tl);
		});
		// a refined light sweep across the S
		if (this.q.idleSweep) every(SCATTER.sweepEvery, () => this.sweep(0.9));
		// tiny snowflakes drifting down past the tree, and a rare magic sparkle
		if (this.q.idleSnow) {
			every([0.5, 1.3], () =>
				this.burst((r() * 2 - 1) * U * 0.9, -U * 1.05, {
					texture: this.o.fx.tex.snow,
					count: 1,
					speed: [U * 0.05, U * 0.12],
					angle: [80, 100],
					life: [2.4, 3.4],
					scale: [this.size * 0.0005, this.size * 0.0009],
					alpha: [0.6, 0.9],
					fadeIn: 0.2,
					spin: [20, 60],
				}),
			);
		}
		if (this.q.idleSparkle) {
			every([3, 7], () => {
				const g = this.bulbGlows[Math.floor(r() * this.bulbGlows.length)];
				if (g) this.sparkles({ x: g.x, y: g.y }, 1, 0.02, [U * 0.05, U * 0.15], [0.5, 0.8]);
			});
		}
	}

	stopIdle() {
		this.idleOn = false;
		for (const t of this.idleTweens) t.kill();
		this.idleTweens = [];
		this.sweepBox.visible = false;
		this.sweepBox.mask = null;
	}

	/** a band of light glides across the S (masked to the S only while it runs) */
	private sweep(duration: number) {
		const W = this.o.atlas.meta.frames.letter.w * this.U;
		this.sweepBox.visible = true;
		this.sweepBox.mask = this.sweepMask;
		const tl = gsap.timeline({
			onComplete: () => {
				this.sweepBox.visible = false;
				this.sweepBox.mask = null;
			},
		});
		tl.fromTo(this.sweepBand, { x: -W * 0.75 }, { x: W * 0.75, duration, ease: 'power1.inOut' });
		this.idleTweens.push(tl);
		return tl;
	}

	// ------------------------------------------------------------------ states
	private killActive() {
		this.active?.kill();
		this.active = undefined;
	}

	private killLoop() {
		this.loop?.kill();
		this.loop = undefined;
	}

	/** back to the resting look */
	private settleTo(duration: number) {
		const tl = gsap.timeline();
		tl.to(this.glow, { alpha: 0, duration }, 0)
			.to(this.letterGlow, { alpha: 0, duration }, 0)
			.to(this.letter.scale, { x: 1, y: 1, duration, ease: 'sine.inOut' }, 0)
			.to(this.starGlow, { alpha: 0.25, duration }, 0)
			.to(this.rays, { alpha: 0, duration }, 0)
			.to(this.star.scale, { x: 1, y: 1, duration }, 0)
			.to(this.body.scale, { x: 1, y: 1, duration, ease: 'sine.out' }, 0)
			.to(this.bulbGlows, { alpha: 0.35, duration }, 0)
			.to(this.garlandShine, { alpha: 0, duration }, 0);
		return tl;
	}

	/**
	 * The Scatter lands. `order` is how many Scatters have landed this spin including this one: the first is a small,
	 * satisfying bounce; the second (and later) lands harder and the tree stays lit (call `anticipate` if the game
	 * says another Scatter can still land).
	 */
	land(order = 1): Promise<void> {
		this.killActive();
		this.killLoop();
		this.state = 'landing';
		this.startIdle();
		const strong = order >= 2;
		const [sx, sy] = strong ? SCATTER.landSquashStrong : SCATTER.landSquash;
		const U = this.U;
		const S = this.size;
		const tl = gsap.timeline();
		tl.addLabel('impact', 0)
			.fromTo(this.body.scale, { x: sx, y: sy }, { x: 1, y: 1, duration: 0.55, ease: 'elastic.out(1.1, 0.4)' }, 'impact')
			.to(this.letterGlow, { alpha: strong ? 0.9 : 0.6, duration: 0.08 }, 'impact')
			.to(this.letterGlow, { alpha: strong ? 0.35 : 0, duration: 0.5, ease: 'sine.out' }, 'impact+=0.12')
			.fromTo(this.starGlow, { alpha: 1 }, { alpha: strong ? 0.7 : 0.25, duration: 0.6, ease: 'sine.out' }, 'impact')
			.fromTo(this.star.scale, { x: 1.25, y: 1.25 }, { x: 1, y: 1, duration: 0.5, ease: 'back.out(3)' }, 'impact')
			.fromTo(this.rays, { alpha: strong ? 0.8 : 0.5, rotation: 0 }, { alpha: strong ? 0.35 : 0, rotation: 0.7, duration: 0.7, ease: 'sine.out' }, 'impact');
		// ornaments swing with a delay: secondary motion
		this.baubles.forEach((b, i) => {
			const kick = SCATTER.baubleKick * (strong ? 1.3 : 1) * (i % 2 ? 1 : -1);
			tl.to(b, { rotation: kick, duration: 0.12, ease: 'power2.out' }, 0.05 + i * 0.015).to(b, { rotation: 0, duration: 0.9, ease: 'elastic.out(1.2, 0.3)' }, '>');
		});
		// selected lights brighten in a quick ripple from the centre out
		const byDist = [...this.bulbGlows].sort((a, b) => Math.abs(a.x) - Math.abs(b.x));
		byDist.forEach((g, i) => tl.to(g, { alpha: 1, duration: 0.08 }, 0.03 * i).to(g, { alpha: strong ? 0.7 : 0.35, duration: 0.4 }, '>'));
		tl.call(() => {
			this.sparkles(this.letterPt, strong ? 7 : 4, 0.18, [S * 0.25, S * 0.6]);
			this.sparkles(this.starPt, strong ? 5 : 3, 0.05, [S * 0.2, S * 0.45]);
			// a puff of snow shaken off the boughs
			this.burst(0, -U * 0.1, {
				texture: this.o.fx.tex.snow,
				count: strong ? 6 : 3,
				spreadX: S * 0.35,
				spreadY: S * 0.25,
				speed: [S * 0.05, S * 0.2],
				angle: [60, 120],
				gravity: S * 0.6,
				life: [0.6, 1],
				scale: [S * 0.0006, S * 0.0011],
				alpha: [0.7, 1],
			});
		}, [], 0.02);
		if (strong) {
			tl.add(this.sweep(0.6), 0.1);
			tl.to(this.glow, { alpha: 0.35, duration: 0.3 }, 0).to(this.glow, { alpha: 0.18, duration: 0.6 }, '>');
		}
		this.active = tl;
		return new Promise((resolve) =>
			tl.eventCallback('onComplete', () => {
				this.state = strong ? 'excited' : 'idle';
				resolve();
			}),
		);
	}

	/** the bonus might still come: a rhythmic, building glow until `calm` or `celebrate` is called */
	anticipate() {
		if (this.state === 'anticipating') return;
		this.killActive();
		this.killLoop();
		this.state = 'anticipating';
		this.startIdle();
		const S = this.size;
		const U = this.U;
		const P = SCATTER.pulsePeriod;
		const lights = this.lightsByX;
		const tl = gsap.timeline({ repeat: -1 });
		tl.to(this.letter.scale, { x: SCATTER.pulse, y: SCATTER.pulse, duration: P, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0)
			.to(this.letterGlow, { alpha: 0.75, duration: P, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 0)
			.to(this.starGlow, { alpha: 1, duration: P, yoyo: true, repeat: 1 }, 0)
			.to(this.rays, { alpha: 0.65, rotation: '+=0.6', duration: P * 2, ease: 'none' }, 0)
			.to(this.glow, { alpha: 0.42, duration: P, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0);
		// lights chase left to right, in time with the pulse
		lights.forEach((g, i) => tl.fromTo(g, { alpha: 0.35 }, { alpha: 1, duration: 0.12, yoyo: true, repeat: 1 }, (i / lights.length) * P * 2));
		// golden light drifting upwards
		tl.call(
			() =>
				this.burst(0, -U * 0.2, {
					texture: this.o.fx.tex.dot,
					count: 3,
					spreadX: S * 0.32,
					spreadY: S * 0.3,
					speed: [S * 0.2, S * 0.45],
					angle: [-100, -80],
					drag: 0.6,
					life: [0.7, 1.1],
					scale: [S * 0.0006, S * 0.0012],
					alpha: [0.6, 0.95],
					blend: 'add',
					tint: SCATTER.gold,
					fadeIn: 0.25,
				}),
			[],
			0,
		);
		this.loop = tl;
	}

	/** no bonus this time: the magic settles softly back to the idle tree */
	calm(): Promise<void> {
		this.killLoop();
		this.killActive();
		const tl = this.settleTo(0.6);
		this.active = tl;
		return new Promise((resolve) =>
			tl.eventCallback('onComplete', () => {
				this.state = 'idle';
				resolve();
			}),
		);
	}

	/**
	 * The bonus is confirmed (3 or more Scatters): the tree wakes up with Christmas magic. `level` = the number of
	 * Scatters; more Scatters make a richer celebration (decoration only). Resolves when the tree has settled.
	 */
	celebrate(level = 3, delay = 0): Promise<void> {
		this.killLoop();
		this.killActive();
		this.state = 'celebrating';
		this.startIdle();
		const S = this.size;
		const U = this.U;
		const C = CELEBRATE;
		const rich = Math.min(3, Math.max(0, level - 3)); // 0 for 3 Scatters .. 3 for 6
		const fxt = this.o.fx.tex;
		const tl = gsap.timeline({ delay });
		tl.addLabel('confirm', C.confirm)
			.addLabel('awaken', C.awaken)
			.addLabel('buildup', C.buildup)
			.addLabel('grand', C.grand)
			.addLabel('settle', C.settle);

		// STAGE 1 - confirmation: everything lights up at once
		tl.to(this.glow, { alpha: 0.55, duration: 0.18, ease: 'power2.out' }, 'confirm')
			.to(this.starGlow, { alpha: 1, duration: 0.12 }, 'confirm')
			.fromTo(this.star.scale, { x: 1, y: 1 }, { x: 1.35, y: 1.35, duration: 0.2, ease: 'back.out(3)' }, 'confirm')
			.to(this.letter.scale, { x: 1.1, y: 1.1, duration: 0.14, ease: 'power2.out' }, 'confirm')
			.to(this.letterGlow, { alpha: 0.9, duration: 0.14 }, 'confirm')
			.fromTo(this.body.scale, { x: 1.06, y: 0.9 }, { x: 1, y: 1, duration: 0.5, ease: 'elastic.out(1.1, 0.35)' }, 'confirm')
			.call(() => this.sparkles(this.letterPt, 6 + rich * 2, 0.15, [S * 0.3, S * 0.7]), [], 'confirm');

		// STAGE 2 - awakening: lights race on, ornaments swing, snow tumbles from the boughs, the boughs bounce
		const lights = this.lightsByX;
		lights.forEach((g, i) => tl.fromTo(g, { alpha: 0.2 }, { alpha: 1, duration: 0.06 }, `awaken+=${(i / lights.length) * 0.22}`));
		this.baubles.forEach((b, i) => {
			const swing = 0.32 * (i % 2 ? 1 : -1);
			tl.to(b, { rotation: swing, duration: 0.15, ease: 'power2.out' }, `awaken+=${i * 0.02}`).to(b, { rotation: -swing * 0.5, duration: 0.3, ease: 'sine.inOut' }, '>').to(b, { rotation: 0, duration: 0.9, ease: 'elastic.out(1, 0.3)' }, '>');
		});
		tl.to(this.body.scale, { y: 1.05, x: 0.98, duration: 0.12, ease: 'power2.out', yoyo: true, repeat: 3 }, 'awaken')
			.to(this.garlandShine, { alpha: 0.85, duration: 0.15, yoyo: true, repeat: 3 }, 'awaken')
			.to(this.letter.scale, { x: 1, y: 1, duration: 0.3, ease: 'sine.inOut' }, 'awaken')
			.call(
				() => {
					for (const row of [-0.55, -0.15, 0.25]) {
						this.burst(0, -row * U, {
							texture: fxt.snow,
							count: 4 + rich,
							spreadX: S * 0.38 * (1 - row * 0.4),
							spreadY: S * 0.03,
							speed: [S * 0.05, S * 0.2],
							angle: [70, 110],
							gravity: S * 0.9,
							life: [0.6, 1.0],
							scale: [S * 0.0006, S * 0.0012],
							alpha: [0.8, 1],
							spin: [30, 90],
						});
					}
					this.sparkles(this.starPt, 5 + rich * 2, 0.04, [S * 0.4, S * 0.8], [0.5, 0.9]);
				},
				[],
				'awaken+=0.05',
			);

		// STAGE 3 - buildup: a spiral of golden light climbs around the tree, the star sends out rays
		tl.to(this.rays, { alpha: 0.9, rotation: '+=1.6', duration: 0.9, ease: 'sine.inOut' }, 'buildup')
			.to(this.rays.scale, { x: this.rays.scale.x * 1.35, y: this.rays.scale.y * 1.35, duration: 0.5, ease: 'sine.out' }, 'buildup')
			.to(this.letter.scale, { x: 1.16, y: 1.16, duration: 0.18, ease: 'power2.out' }, 'buildup+=0.2')
			.to(this.letter.scale, { x: 1, y: 1, duration: 0.25, ease: 'back.out(2)' }, 'buildup+=0.38')
			.to(this.letterGlow, { alpha: 1, duration: 0.18 }, 'buildup+=0.2')
			.to(this.glow, { alpha: 0.75, duration: 0.35, ease: 'sine.inOut' }, 'buildup');
		this.magicDots.forEach((d, i) => {
			const p = { t: 0 };
			const off = (i / this.magicDots.length) * Math.PI * 2;
			const sz = (i % 3 === 0 ? 0.32 : 0.16) * U;
			tl.fromTo(
				p,
				{ t: 0 },
				{
					t: 1,
					duration: 0.85,
					ease: 'sine.inOut',
					onStart: () => (d.visible = true),
					onUpdate: () => {
						const y = 0.95 - 1.8 * (1 - p.t); // climbs from the pot to the star (cell units, y up)
						const r = 0.15 + 0.7 * (1 - p.t) * (1 - p.t * 0.2);
						const a = off + p.t * Math.PI * 4;
						const front = Math.cos(a);
						d.position.set(Math.sin(a) * r * U, -y * U + (front * 0.04 * U));
						d.alpha = (0.35 + 0.65 * Math.max(0, front)) * Math.sin(Math.PI * p.t) * 1.2;
						d.setSize(sz * (0.7 + 0.3 * front), sz * (0.7 + 0.3 * front));
					},
					onComplete: () => (d.visible = false),
				},
				`buildup+=${i * 0.012}`,
			);
		});

		// STAGE 4 - the grand celebration: star burst, golden stars and swirling snow, lights blinking in turn
		tl.to(this.star.scale, { x: 1.55, y: 1.55, duration: 0.16, ease: 'power3.out' }, 'grand')
			.to(this.star.scale, { x: 1, y: 1, duration: 0.6, ease: 'elastic.out(1, 0.4)' }, 'grand+=0.18')
			.fromTo(this.body.scale, { x: 1.05, y: 0.93 }, { x: 1, y: 1, duration: 0.6, ease: 'elastic.out(1.1, 0.35)' }, 'grand')
			.call(
				() => {
					this.sparkles(this.starPt, 10 + rich * 4, 0.05, [S * 0.7, S * 1.4], [0.6, 1.1]);
					this.sparkles(this.letterPt, 8 + rich * 3, 0.2, [S * 0.4, S * 1.0], [0.6, 1.0]);
					this.burst(0, 0, {
						texture: fxt.dot,
						count: 10 + rich * 4,
						spreadX: S * 0.3,
						spreadY: S * 0.45,
						speed: [S * 0.4, S * 1.0],
						drag: 1.8,
						life: [0.6, 1.0],
						scale: [S * 0.0008, S * 0.0016],
						alpha: [0.7, 1],
						blend: 'add',
						tint: SCATTER.gold,
					});
					// snow swirling around the tree
					this.burst(0, 0, {
						texture: fxt.snow,
						count: 8 + rich * 3,
						spreadX: S * 0.5,
						spreadY: S * 0.5,
						speed: [S * 0.25, S * 0.6],
						drag: 1.2,
						gravity: S * 0.25,
						life: [0.8, 1.3],
						scale: [S * 0.0005, S * 0.001],
						alpha: [0.7, 1],
						spin: [60, 200],
					});
				},
				[],
				'grand',
			);
		lights.forEach((g, i) => tl.to(g, { alpha: i % 2 ? 0.3 : 1, duration: 0.1, yoyo: true, repeat: 3 + rich }, 'grand'));
		if (rich >= 2) tl.add(this.sweep(0.5), 'grand+=0.1');

		// STAGE 5 - settle (the tree stays lit a little until the game moves on)
		tl.add(this.settleTo(0.5), 'settle');
		tl.to(this.glow, { alpha: 0.15, duration: 0.3 }, 'settle+=0.5');
		this.active = tl;
		return new Promise((resolve) =>
			tl.eventCallback('onComplete', () => {
				this.state = 'idle';
				resolve();
			}),
		);
	}

	/** the end state of the celebration, for snapping (and for a skipped or fast-forwarded celebration) */
	finishNow() {
		this.active?.progress(1);
		this.killLoop();
	}

	reset() {
		this.killActive();
		this.killLoop();
		this.stopIdle();
		this.o.fx.particles.clearOwner(this);
		gsap.killTweensOf([this.body, this.body.scale, this.body.skew, this.letter.scale, this.star.scale, this.rays, this.rays.scale, this.glow, this.starGlow, this.letterGlow, this.garlandShine, ...this.bulbGlows, ...this.baubles]);
		this.body.scale.set(1);
		this.body.skew.set(0);
		this.letter.scale.set(1);
		this.star.scale.set(1);
		this.glow.alpha = 0;
		this.letterGlow.alpha = 0;
		this.starGlow.alpha = 0.25;
		this.rays.alpha = 0;
		this.garlandShine.alpha = 0;
		for (const g of this.bulbGlows) g.alpha = 0.35;
		for (const b of this.baubles) b.rotation = 0;
		for (const d of this.magicDots) d.visible = false;
		this.state = 'idle';
	}

	/** stars and letter centres in global coordinates (for golden energy travelling between trees) */
	globalStar() {
		return this.body.toGlobal(this.starPt);
	}

	globalLetter() {
		return this.body.toGlobal(this.letterPt);
	}

	override destroy() {
		this.reset();
		super.destroy({ children: true });
	}
}

