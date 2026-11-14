// A Christmas bauble (Multiplier Wild or Wild - the same bauble, only the lettering differs): hangs on its string, lands, spins like a globe, reveals its value, pulses,
// holds until the game is done with it, then falls off the bottom of the screen. It never breaks.
//
//   Bauble (cell centre)
//     hang      pivot at the top of the string: the swing and the landing bounce happen here
//       string, body (shader mesh: paint + travelling gold pattern + lettering), spec (gloss), cap
//
// The value and colour are given by the caller (the game result picks the value; colour is decoration only).
// Every state returns a GSAP timeline or promise the game can await. Nothing here changes any game outcome.
import { gsap } from 'gsap';
import { Container, Mesh, MeshGeometry, Rectangle, Sprite, Texture, type Shader } from 'pixi.js';

import type { BaubleAtlas, BaubleColour, BaubleFace } from './assets';
import { BAUBLE } from './config';
import { createBaubleShader, uniformsOf, type BaubleUniforms } from './shader';
import type { FrostFx } from '../frost';
import { mulberry32, type Rng } from '../frost/rng';

export type BaubleOptions = {
	atlas: BaubleAtlas;
	/** shared effects layer (sparkles, and where a falling bauble goes so it can leave the board) */
	fx: FrostFx;
	/** cell size in pixels */
	size: number;
	colour: BaubleColour;
	/** a multiplier value, or 'WILD' */
	value: BaubleFace;
	seed?: number;
	/** y (relative to the cell centre) where the string starts; it is cut off above this and the swing pivots here.
	 *  Default: the top of the art frame. */
	stringTop?: number;
};

const TWO_PI = Math.PI * 2;

export class Bauble extends Container {
	readonly size: number;
	readonly hang = new Container();
	private body: Mesh<MeshGeometry, Shader>;
	private u: BaubleUniforms;
	private spec: Sprite;
	private cap: Sprite;
	private string: Sprite;
	private rng: Rng;
	private active?: gsap.core.Timeline;
	private swing?: gsap.core.Tween;
	private _colour: BaubleColour;
	private _value: BaubleFace;
	private _state: 'hidden' | 'landing' | 'held' | 'falling' | 'gone' = 'held';
	private topY: number;

	constructor(private o: BaubleOptions) {
		super();
		this.size = o.size;
		this.rng = mulberry32(o.seed ?? Math.floor(Math.random() * 1e9));
		this.label = 'bauble';
		const a = o.atlas;
		const W = o.size * a.geometry.view;
		this.topY = Math.max(-W / 2, o.stringTop ?? -W / 2);
		// the hang container's origin is the top of the string; children are drawn relative to the frame centre
		this.hang.position.set(0, this.topY);
		const frame = new Container();
		frame.position.set(0, -this.topY);
		const sprite = (t: typeof a.cap, add = false) => {
			const s = new Sprite(t);
			s.anchor.set(0.5);
			s.setSize(W, W);
			if (add) s.blendMode = 'add';
			return s;
		};
		this.string = sprite(a.string);
		// cut the string off above stringTop (keeps it inside its own cell)
		const cut = (this.topY + W / 2) / W; // fraction of the frame above the string top
		if (cut > 0) {
			const f = a.string.frame;
			this.string.texture = new Texture({ source: a.string.source, frame: new Rectangle(f.x, f.y + f.height * cut, f.width, f.height * (1 - cut)) });
			this.string.anchor.set(0.5, 0);
			this.string.setSize(W, W * (1 - cut));
			this.string.position.set(0, this.topY);
		}
		this.cap = sprite(a.cap);
		this.spec = sprite(a.spec, true);
		this.spec.alpha = BAUBLE.sheen; // the paint render already has its highlights; this is a light extra sheen
		const shader = createBaubleShader({ body: a.body, pattern: a.pattern, text: a.text });
		const h = W / 2;
		const geometry = new MeshGeometry({
			positions: new Float32Array([-h, -h, h, -h, h, h, -h, h]),
			uvs: new Float32Array([0, 0, 1, 0, 1, 1, 0, 1]),
			indices: new Uint32Array([0, 1, 2, 0, 2, 3]),
		});
		this.body = new Mesh({ geometry, shader });
		this.u = uniformsOf(shader);
		const g = a.geometry;
		this.u.uSphere.set([0.5, 0.5 - g.centreY / (2 * g.view), g.radius / (2 * g.view)]);
		this.u.uTextSpan.set([(g.textLon * Math.PI) / 180, (g.textLat * Math.PI) / 180]);
		frame.addChild(this.string, this.body, this.spec, this.cap);
		this.hang.addChild(frame);
		this.addChild(this.hang);
		this._colour = o.colour;
		this._value = o.value;
		this.applyLook();
		this.faceFront();
	}

	get colour() {
		return this._colour;
	}
	get value() {
		return this._value;
	}
	get state() {
		return this._state;
	}
	/** 'wild' or 'multiplier' (gameplay function; the art and animation are identical) */
	get kind() {
		return this._value === 'WILD' ? ('wild' as const) : ('multiplier' as const);
	}

	/** change the colour (decoration) and/or the value shown (from the game result) */
	setLook(colour: BaubleColour, value: BaubleFace) {
		this._colour = colour;
		this._value = value;
		this.applyLook();
	}

	private applyLook() {
		const a = this.o.atlas;
		this.u.uPaintRect.set(a.rect('body', `paint_${this._colour}`));
		this.u.uGoldRect.set(a.rect('body', 'gold'));
		this.u.uPatRect.set(a.rect('pattern', this._colour));
		this.u.uTextRect.set(a.rect('text', String(this._value)));
	}

	private faceFront() {
		this.u.uRot = 0;
		this.u.uTextScale = 1;
		this.u.uShine = -1;
		this.u.uGlow = 0;
	}

	private fxPoint(x: number, y: number) {
		return this.o.fx.layer.toLocal(this.toGlobal({ x, y }));
	}

	private fxScale() {
		const a = this.fxPoint(0, 0);
		const b = this.fxPoint(this.size, 0);
		return Math.hypot(b.x - a.x, b.y - a.y) / this.size;
	}

	private sparkle(count: number, spread = 0.3, y = 0) {
		const S = this.size;
		const p = this.fxPoint(0, y * S);
		const k = this.fxScale();
		this.o.fx.particles.emit({
			texture: this.o.fx.tex.sparkle,
			x: p.x,
			y: p.y,
			count,
			spreadX: S * spread * k,
			spreadY: S * spread * 0.8 * k,
			speed: [S * 0.05 * k, S * 0.25 * k],
			life: [0.35, 0.7],
			scale: [S * 0.0012 * k, S * 0.0024 * k],
			blend: 'add',
			tint: [0xffffff, 0xfff1c2, 0xffe08a],
			spin: [60, 200],
			owner: this,
		});
	}

	private kill() {
		this.active?.kill();
		this.active = undefined;
		this.swing?.kill();
		this.swing = undefined;
		gsap.killTweensOf([this.hang, this.hang.scale, this.u, this.spec]);
	}

	// ------------------------------------------------------------------ hold (idle on its string)

	/** gentle sway while it waits for the game; the value stays front-facing and readable */
	hold() {
		this.swing?.kill();
		const r = this.rng;
		this.hang.rotation = 0;
		this.swing = gsap.to(this.hang, {
			rotation: BAUBLE.holdSway * (r() < 0.5 ? -1 : 1),
			duration: BAUBLE.holdPeriod * (0.85 + r() * 0.3),
			ease: 'sine.inOut',
			yoyo: true,
			repeat: -1,
			delay: r() * 0.4,
		});
		this._state = 'held';
	}

	// ------------------------------------------------------------------ land -> spin -> reveal -> heartbeat

	/**
	 * The landing sequence (~1.15 s): drop in with a little bounce, spin fast like a globe with the value hidden,
	 * slow down so the value turns into view, a light sweep across the lettering, then a two-beat heartbeat.
	 * Resolves settled and readable; the bauble then holds (sways) until `release()`.
	 */
	land(): gsap.core.Timeline {
		const tl = this.landTimeline();
		tl.play();
		return tl;
	}

	/**
	 * The landing sequence as a paused timeline, identical for every bauble (WILD or multiplier): same turns, same
	 * direction, same easing - no random offsets. The director (director.ts) adds several to one master timeline so
	 * baubles in the same group spin, slow, reveal and beat together.
	 */
	landTimeline(): gsap.core.Timeline {
		this.kill();
		this.visible = true;
		this.hang.alpha = 1;
		this._state = 'landing';
		const S = this.size;
		const T = BAUBLE.time;
		const turns = BAUBLE.spinTurns;
		const dir = 1;
		this.faceFront();
		this.u.uRot = dir * (turns * TWO_PI + Math.PI); // start with the value on the far side
		const tl = gsap.timeline({ paused: true, onComplete: () => this.hold() });
		tl.addLabel('land', 0).addLabel('spin', T.spin).addLabel('slow', T.slow).addLabel('reveal', T.reveal).addLabel('heartbeat', T.heartbeat);

		// 1. landing: drop in, the string takes the weight (a small stretch), a playful bounce
		tl.fromTo(this.hang, { y: this.topY - S * BAUBLE.dropFrom }, { y: this.topY, duration: T.spin, ease: 'power2.in' }, 0)
			.to(this.hang.scale, { y: 1.05, x: 0.97, duration: 0.07, ease: 'power1.out' }, T.spin)
			.to(this.hang.scale, { y: 1, x: 1, duration: 0.45, ease: 'elastic.out(1, 0.4)' }, T.spin + 0.07)
			.fromTo(this.spec, { alpha: BAUBLE.sheen * 2.2 }, { alpha: BAUBLE.sheen, duration: 0.3, ease: 'power2.out' }, T.spin);

		// 2-3. the globe spin: fast at first, easing out so the value rotates into view and settles front-facing
		tl.to(this.u, { uRot: 0, duration: T.reveal + 0.08 - T.spin, ease: 'power3.out' }, 'spin');
		// secondary swing from the impact, settling out
		tl.fromTo(this.hang, { rotation: dir * BAUBLE.landSwing }, { rotation: 0, duration: 1.0, ease: 'elastic.out(1, 0.35)' }, 'spin');

		// 4. reveal: a festive light sweep across the lettering and a few sparkles
		tl.fromTo(this.u, { uShine: -0.4 }, { uShine: 1.4, duration: 0.3, ease: 'power1.inOut' }, 'reveal')
			.fromTo(this.u, { uGlow: 0.25 }, { uGlow: 0, duration: 0.3, ease: 'power2.out' }, 'reveal')
			.call(() => this.sparkle(5), [], 'reveal');

		// 5. heartbeat
		tl.add(this.heartbeatTimeline(), 'heartbeat');
		this.active = tl;
		return tl;
	}

	heartbeatTimeline() {
		const tl = gsap.timeline();
		const H = BAUBLE.heartbeat;
		tl.to(this.u, { uTextScale: H.first, duration: 0.07, ease: 'power2.out' })
			.to(this.u, { uTextScale: 1, duration: 0.09, ease: 'power2.in' })
			.to(this.u, { uTextScale: H.second, duration: 0.06, ease: 'power2.out' })
			.to(this.u, { uTextScale: 1, duration: 0.11, ease: 'sine.inOut' })
			.fromTo(this.u, { uGlow: 0.12 }, { uGlow: 0, duration: 0.25, ease: 'power2.out' }, 0)
			.call(() => this.sparkle(2, 0.2), [], 0.02);
		return tl;
	}

	/** the heartbeat alone (e.g. when the game applies this multiplier) */
	heartbeat() {
		const tl = this.heartbeatTimeline();
		return tl;
	}

	/** show settled and readable straight away (no animation) */
	showSettled() {
		this.kill();
		this.visible = true;
		this.hang.alpha = 1;
		this.hang.position.set(0, this.topY);
		this.hang.scale.set(1);
		this.faceFront();
		this.hold();
	}

	// ------------------------------------------------------------------ release: fall off the tree

	/**
	 * Drop away like an ornament falling off a tree: a small release tilt, then gravity (constant acceleration)
	 * carries it past the bottom of the screen, spinning a little. It moves to the effects layer so it is not
	 * clipped at its cell or the board mask. Resolves once it is off-screen and cleaned up. Never breaks.
	 */
	release(): Promise<void> {
		const tl = this.fallTimeline();
		if (!tl) return Promise.resolve();
		return new Promise((resolve) => {
			tl.eventCallback('onComplete', () => {
				this.finishFall();
				resolve();
			});
			tl.play();
		});
	}

	/**
	 * The fall as a paused timeline (undefined if it is already falling or gone). Every bauble uses the same gravity
	 * (BAUBLE.fall.gravity, constant acceleration from rest), so baubles released together start on the same frame and
	 * accelerate identically; one higher up simply travels further. `side` (+1 / -1) is the tilt direction; the
	 * director alternates it so a group doesn't all lean the same way. Call finishFall() when it completes
	 * (release() and the director do).
	 */
	fallTimeline(side: 1 | -1 = 1): gsap.core.Timeline | undefined {
		if (this._state === 'falling' || this._state === 'gone') return undefined;
		this.kill();
		this._state = 'falling';
		const fx = this.o.fx;
		const k = this.fxScale();
		const S = this.size;
		// move the hanging part to the effects layer, keeping where it is on screen
		const p = fx.layer.toLocal(this.hang.getGlobalPosition());
		const rot = this.hang.rotation;
		this.removeChild(this.hang);
		fx.layer.addChild(this.hang);
		this.hang.position.copyFrom(p);
		this.hang.scale.set(k);
		this.hang.rotation = rot;
		const screenBottom = fx.layer.toLocal({ x: 0, y: fx.renderer.screen.height }).y;
		const distance = screenBottom - p.y + S * k * 0.5;
		// same gravity for every bauble: the time follows from the distance (no per-bauble clamping)
		const t = Math.min(BAUBLE.fall.max, Math.sqrt((2 * distance) / (BAUBLE.fall.gravity * S * k)));
		{
			const tl = gsap.timeline({ paused: true });
			// release: the string lets go, a small tilt and a sparkle
			tl.to(this.hang, { rotation: rot + side * 0.14, duration: BAUBLE.fall.release, ease: 'power1.out' }, 0)
				.call(() => this.sparkle(3, 0.15, -0.35), [], 0)
				// gravity: power2.in is constant acceleration from rest
				.to(this.hang, { y: p.y + distance, duration: t, ease: 'power2.in' }, BAUBLE.fall.release * 0.6)
				.to(this.hang, { x: p.x + side * S * k * 0.12, rotation: rot + side * 0.55, duration: t, ease: 'power1.in' }, BAUBLE.fall.release * 0.6)
				.to(this.u, { uRot: side * 0.9, duration: t, ease: 'power1.in' }, BAUBLE.fall.release * 0.6);
			this.active = tl;
			return tl;
		}
	}

	finishFall() {
		this.active = undefined;
		this.hang.parent?.removeChild(this.hang);
		this.addChild(this.hang);
		this.hang.position.set(0, this.topY);
		this.hang.rotation = 0;
		this.hang.scale.set(1);
		this.faceFront();
		this.visible = false;
		this._state = 'gone';
		this.o.fx.particles.clearOwner(this);
	}

	/** stop everything and show it settled again (e.g. reuse from a pool) */
	reset() {
		this.kill();
		if (this.hang.parent !== this) {
			this.hang.parent?.removeChild(this.hang);
			this.addChild(this.hang);
		}
		this.showSettled();
	}

	override destroy(options?: Parameters<Container['destroy']>[0]) {
		this.kill();
		this.o.fx.particles.clearOwner(this);
		if (this.hang.parent && this.hang.parent !== this) this.hang.parent.removeChild(this.hang);
		this.hang.destroy({ children: true });
		super.destroy(options ?? { children: true });
	}
}
