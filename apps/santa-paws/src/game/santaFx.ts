// Santa Paws effects: textures from the santa_* spritesheets, a particle layer, the shard pile under the reels,
// and the per-cell win state that carries a symbol's end pose (snow cap, broken, Santa hat...) from the reel board
// to the tumble board. Frontend only: nothing here reads or changes the math.
import * as PIXI from 'pixi.js';
import { gsap, registerGsapPixi } from 'animations-gsap';

import { stateApp } from './stateApp';
import { SHARDS, SYMBOL_ART_SIZE } from './santaArt';

registerGsapPixi();
export { gsap };

export const tex = (key: string) => (stateApp.loadedAssets?.[key] as PIXI.Texture | undefined) ?? PIXI.Texture.EMPTY;
export const rand = (a: number, b: number) => a + Math.random() * (b - a);
export const wait = (seconds: number) => new Promise<void>((resolve) => gsap.delayedCall(seconds, resolve));

/** A centred sprite whose longest side is `size`. */
export const sprite = (key: string, size?: number, parent?: PIXI.Container) => {
	const s = new PIXI.Sprite(tex(key));
	s.anchor.set(0.5);
	if (size) s.scale.set(size / Math.max(s.texture.width, s.texture.height, 1));
	parent?.addChild(s);
	return s;
};

// ---------------------------------------------------------------------------------------------- web font
let fontLoading: Promise<void> | undefined;
export const SANTA_FONT = 'HennyPenny, Georgia, serif';
export const loadSantaFont = () => {
	if (fontLoading || typeof FontFace === 'undefined') return fontLoading;
	const url = new URL('../../assets/santa/HennyPenny-Regular.ttf', import.meta.url).href;
	fontLoading = new FontFace('HennyPenny', `url(${url})`)
		.load()
		.then((face) => void document.fonts.add(face))
		.catch(() => undefined);
	return fontLoading;
};

// ---------------------------------------------------------------------------------------------- per-cell win state
// key: `${reel}:${row}` in the padded board's rows (row 1 = top visible row)
export type CellFx = {
	tier?: number; // number of reels in the win this cell paid in (3..6)
	broken?: boolean; // 5-6 of a kind: filled with snow and broke
	exitIndex?: number; // order in the paw run that clears the winners
	exitCount?: number;
};
export const cellFx = new Map<string, CellFx>();
export const cellKey = (reel: number, row: number) => `${reel}:${row}`;
export const setCellFx = (key: string, patch: CellFx) => cellFx.set(key, { ...cellFx.get(key), ...patch });

// ---------------------------------------------------------------------------------------------- layers
// The fx layer and pile layer live in the main layout (SantaFxLayer.svelte), so everything scales with the board.
let fxLayer: PIXI.Container | undefined;
let pile: ShardPile | undefined;

export const registerFxLayer = (layer: PIXI.Container, pileLayer: PIXI.Container, pileArea: () => PileArea) => {
	fxLayer = layer;
	pile = new ShardPile(pileLayer, pileArea);
	const ticker = stateApp.pixiApplication?.ticker;
	const update = (t: PIXI.Ticker) => particles.update(Math.min(t.deltaMS, 50) / 1000);
	ticker?.add(update);
	return () => {
		ticker?.remove(update);
		particles.clear();
		fxLayer = undefined;
		pile = undefined;
	};
};

/** A display object's centre in fx-layer (main layout) coordinates. */
export const toFx = (node: PIXI.Container) => (fxLayer ? fxLayer.toLocal(node.getGlobalPosition()) : { x: 0, y: 0 });
/** How big one board cell is in fx-layer units (the board and fx layer share the main layout, so 1:1 with SYMBOL_SIZE). */
const fxScaleOf = (node: PIXI.Container) => {
	if (!fxLayer) return 1;
	const a = fxLayer.toLocal(node.toGlobal({ x: 0, y: 0 }));
	const b = fxLayer.toLocal(node.toGlobal({ x: 100, y: 0 }));
	return Math.hypot(b.x - a.x, b.y - a.y) / 100;
};

// ---------------------------------------------------------------------------------------------- particles
type Particle = {
	s: PIXI.Sprite;
	vx: number;
	vy: number;
	vr: number;
	gravity: number;
	life: number;
	max: number;
	fade: boolean;
	onLand?: (s: PIXI.Sprite) => void;
	floor?: (x: number) => number;
};

type SpawnOptions = Partial<Omit<Particle, 's' | 'max'>> & { scale?: number; blend?: PIXI.BLEND_MODES };

const particles = {
	items: [] as Particle[],
	spawn(key: string, x: number, y: number, o: SpawnOptions = {}): PIXI.Sprite | undefined {
		if (!fxLayer) return undefined;
		const s = sprite(key, undefined, fxLayer);
		s.position.set(x, y);
		s.scale.set(o.scale ?? 1);
		if (o.blend) s.blendMode = o.blend;
		const { scale: _scale, blend: _blend, ...rest } = o;
		const life = o.life ?? 1;
		this.items.push({ s, vx: 0, vy: 0, vr: 0, gravity: 1400, fade: true, ...rest, life, max: life });
		return s;
	},
	burst(key: string, x: number, y: number, n = 12, speed = 380, o: SpawnOptions = {}) {
		for (let i = 0; i < n; i++) {
			const a = Math.random() * Math.PI * 2;
			const v = speed * rand(0.4, 1);
			this.spawn(key, x, y, { vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.3, vr: rand(-6, 6), life: rand(0.5, 1), scale: rand(0.35, 0.8), ...o });
		}
	},
	update(dt: number): void {
		for (let i = this.items.length - 1; i >= 0; i--) {
			const p = this.items[i];
			p.vy += p.gravity * dt;
			p.s.x += p.vx * dt;
			p.s.y += p.vy * dt;
			p.s.rotation += p.vr * dt;
			if (p.onLand && p.floor && p.vy > 0 && p.s.y >= p.floor(p.s.x)) {
				this.items.splice(i, 1);
				p.onLand(p.s);
				continue;
			}
			p.life -= dt;
			if (p.fade) p.s.alpha = Math.max(0, Math.min(1, p.life / (p.max * 0.4)));
			if (p.life <= 0) {
				p.s.destroy();
				this.items.splice(i, 1);
			}
		}
	},
	clear() {
		this.items.forEach((p) => p.s.destroy());
		this.items = [];
	},
};
export const burst = particles.burst.bind(particles);

// ---------------------------------------------------------------------------------------------- shard pile
export type PileArea = { left: number; right: number; floor: number; maxHeight: number };

class ShardPile {
	bin = 6;
	surface: number[] = [];
	resting: PIXI.Sprite[] = [];
	area: PileArea;
	constructor(
		public layer: PIXI.Container,
		private getArea: () => PileArea,
	) {
		this.area = getArea();
		this.reset();
	}
	reset() {
		this.area = this.getArea();
		const bins = Math.max(1, Math.ceil((this.area.right - this.area.left) / this.bin));
		this.surface = Array(bins).fill(this.area.floor);
	}
	idx(x: number) {
		return Math.max(0, Math.min(this.surface.length - 1, Math.floor((x - this.area.left) / this.bin)));
	}
	heightAt(x: number) {
		return this.surface[this.idx(x)];
	}
	/** Highest point of the pile (smallest y), or the floor when it's empty. */
	top() {
		return Math.min(this.area.floor, ...this.surface);
	}
	/** Removes every piece at once and flattens the pile. */
	clear() {
		for (const s of this.resting) {
			gsap.killTweensOf(s);
			s.destroy();
		}
		this.resting = [];
		this.layer.removeChildren().forEach((c) => c.destroy());
		this.reset();
	}
	settle(s: PIXI.Sprite) {
		let i = this.idx(s.x);
		for (let k = 0; k < 12; k++) {
			const here = this.surface[i];
			const l = this.surface[i - 1] ?? -1;
			const r = this.surface[i + 1] ?? -1;
			if (l > here + 4 && l >= r) i--;
			else if (r > here + 4) i++;
			else break;
		}
		const h = Math.max(6, Math.min(s.width, s.height) * 0.55);
		const top = this.surface[i];
		if (top < this.area.floor - this.area.maxHeight) {
			gsap.to(s, { alpha: 0, duration: 0.4, onComplete: () => s.destroy() });
			return;
		}
		s.position.set(this.area.left + i * this.bin + this.bin / 2 + rand(-2, 2), top - h * 0.5);
		s.alpha = 1;
		this.layer.addChild(s);
		const span = Math.max(1, Math.round((Math.max(s.width, s.height) * 0.45) / this.bin));
		for (let j = i - span; j <= i + span; j++) {
			if (j < 0 || j >= this.surface.length) continue;
			const fall = Math.abs(j - i) / (span + 1);
			this.surface[j] = Math.min(this.surface[j], top - h * (0.7 - fall * 0.5));
		}
		this.resting.push(s);
		if (this.resting.length > 360) {
			const old = this.resting.shift()!;
			gsap.to(old, { alpha: 0, duration: 0.6, onComplete: () => old.destroy() });
		}
	}
}

/** Wild / Multiplier Wild smashes: its pieces fly out and pile up below the reels, in the ornament's colours. */
export const shatter = (node: PIXI.Container, artKey: string, artSize: number) => {
	if (!fxLayer || !pile) return;
	const { x, y } = toFx(node);
	const k = (artSize / SYMBOL_ART_SIZE) * fxScaleOf(node);
	const area = pile.area;
	particles.burst('sp_sparkle', x, y, 8, 300, { gravity: 200, blend: 'add', life: 0.6, scale: 0.5 });
	for (const p of SHARDS[artKey] ?? []) {
		const s = particles.spawn(p.frame, x + p.dx * k, y + p.dy * k, {
			vx: p.dx * rand(3, 6) + rand(-90, 90),
			vy: p.dy * rand(2, 4) - rand(220, 420),
			vr: rand(-9, 9),
			gravity: 1500,
			life: 99,
			fade: false,
			scale: k * rand(0.75, 0.95),
			floor: (px) => pile!.heightAt(Math.max(area.left, Math.min(area.right, px))) - 4,
			onLand: (sp) => {
				sp.x = Math.max(area.left + 3, Math.min(area.right - 3, sp.x));
				pile!.settle(sp);
			},
		});
		if (s) s.rotation = rand(-0.5, 0.5);
	}
};

export const snowBreak = (node: PIXI.Container) => {
	const { x, y } = toFx(node);
	const k = fxScaleOf(node);
	for (let i = 0; i < 10; i++) {
		const a = rand(-Math.PI, 0);
		const v = rand(160, 380) * k;
		particles.spawn(i % 2 ? 'sp_snow_chunk' : 'sp_snow_ball', x + rand(-30, 30) * k, y + rand(-30, 30) * k, {
			vx: Math.cos(a) * v, vy: Math.sin(a) * v, vr: rand(-6, 6), life: rand(0.6, 1), scale: rand(0.6, 1.1) * k, gravity: 1100,
		});
	}
	particles.burst('sp_snowflake', x, y, 10, 220 * k, { gravity: 90, scale: 0.28 * k, life: 1.1 });
};

export const snowPuff = (node: PIXI.Container) => {
	const { x, y } = toFx(node);
	const k = fxScaleOf(node);
	particles.burst('sp_snow_ball', x, y, 7, 200 * k, { gravity: 150, life: 0.6, scale: 0.8 * k });
	particles.burst('sp_snowflake', x, y, 5, 160 * k, { gravity: 60, scale: 0.25 * k, life: 0.9 });
};

export const sparkles = (node: PIXI.Container, n = 8) => {
	const { x, y } = toFx(node);
	particles.burst('sp_sparkle', x, y, n, 200 * fxScaleOf(node), { gravity: 0, blend: 'add', life: 0.7, scale: 0.35 });
};

/** Two paw prints across a cell (the dog running over the winners). */
export const pawPrints = (node: PIXI.Container, direction: 1 | -1) => {
	if (!fxLayer) return;
	const { x, y } = toFx(node);
	const k = fxScaleOf(node);
	[-1, 1].forEach((step, i) => {
		const s = sprite('sp_paw', 34 * k, fxLayer);
		s.position.set(x + step * direction * 22 * k, y + (i ? 9 : -9) * k);
		s.rotation = direction * Math.PI / 2;
		s.scale.set(s.scale.x * 0.3);
		const target = (34 * k) / Math.max(s.texture.width, 1);
		gsap.to(s.scale, { x: target, y: target, duration: 0.1, delay: i * 0.06, ease: 'back.out(3)' });
		gsap.to(s, { alpha: 0, duration: 0.45, delay: 0.5 + i * 0.06, onComplete: () => s.destroy() });
	});
};

export const confetti = (x: number, y: number) => {
	particles.burst('sp_paper_green', x, y, 16, 480, { gravity: 900, life: 1.4, scale: 1.2 });
	particles.burst('sp_paper_gold', x, y, 8, 440, { gravity: 900, life: 1.4, scale: 1.2 });
};

/** Spawn a sprite at an fx-layer position (used by the gift sequence). */
export const fxSprite = (key: string, size: number) => (fxLayer ? sprite(key, size, fxLayer) : undefined);
export const fxLayerRef = () => fxLayer;

// ---------------------------------------------------------------------------------------------- tree lights
// The tree is part of the backyard (Background.svelte); the scene asks it to light up through this hook.
let treeLightsImpl: ((duration: number) => void) | undefined;
export const registerTreeLights = (fn: (duration: number) => void) => {
	treeLightsImpl = fn;
	return () => {
		if (treeLightsImpl === fn) treeLightsImpl = undefined;
	};
};
/** The tree's lights come on in a cascade, twinkle, then go off. */
export const treeLights = (duration = 2.4) => treeLightsImpl?.(duration);

// ---------------------------------------------------------------------------------------------- pile clean-up
/** True when smashed ornament pieces are lying under the reels. */
export const pileHasPieces = () => !!pile && pile.resting.length > 0;
/** The pile's area (fx-layer coordinates), for the dog to walk to. */
export const pileBounds = () => pile?.area;

/**
 * Snow kicked over the ornament pile. Each kick() throws snow from (x, y) onto a stretch of the pile and builds up a
 * drift over it; finish() lets the drift cover everything, removes the pieces underneath, then the drift melts away.
 */
export const startPileBurial = () => {
	if (!pile || !fxLayer) return undefined;
	const p = pile;
	const { left, right, floor } = p.area;
	const top = Math.min(p.top() - 14, floor - 26);
	// the drift: shaded snow clumps heaped along the pile (bigger and further back in the middle), so it has depth
	const mound = new PIXI.Container();
	const shadow = new PIXI.Graphics().ellipse((left + right) / 2, floor + 6, (right - left) / 2 + 30, 10).fill({ color: 0x1b2747, alpha: 0.35 });
	mound.addChild(shadow);
	const lumps: { s: PIXI.Sprite; at: number; s0: number }[] = [];
	const span = right - left + 40;
	const rows = 3;
	for (let row = 0; row < rows; row++) {
		const n = Math.max(5, Math.round(span / (34 - row * 4)));
		for (let i = 0; i < n; i++) {
			const t = (i + rand(-0.3, 0.3)) / (n - 1);
			const x = left - 20 + t * span;
			const bulge = Math.sin(Math.PI * Math.min(1, Math.max(0, t))) ** 0.6; // higher in the middle
			const y = floor - 4 - row * (floor - top) * 0.36 * bulge - rand(0, 6);
			const size = (48 + row * 6) * (0.75 + bulge * 0.45) * rand(0.85, 1.15);
			const s = sprite(`sp_snow_clump_${Math.floor(rand(0, 4))}`, size, mound);
			s.position.set(x, y);
			s.rotation = rand(-0.4, 0.4);
			s.tint = row === 0 ? 0xe6eefc : 0xffffff; // the front row is a touch in its own shadow
			lumps.push({ s, at: t, s0: s.scale.x });
			s.scale.set(0);
		}
	}
	// back rows first, front row last (in front)
	mound.children.sort((a, b) => (a === shadow ? -1 : b === shadow ? 1 : a.y - b.y));
	shadow.alpha = 0;
	fxLayer.parent?.addChild(mound); // layer order: pile pieces < snow drift < flying particles
	fxLayer.parent?.setChildIndex(mound, fxLayer.parent.getChildIndex(fxLayer));
	let covered = 0;
	/** Grows the drift where the snow has landed so far (up to `amount` of the clumps, left to right). */
	const grow = (amount: number, delay: number) => {
		lumps.forEach((l) => {
			if (l.at > amount + 0.04 || l.s.scale.x > 0) return;
			gsap.to(l.s.scale, { x: l.s0, y: l.s0, duration: 0.35, delay: delay + rand(0, 0.15), ease: 'back.out(2.2)' });
		});
		gsap.to(shadow, { alpha: Math.min(1, amount * 1.4), duration: 0.4, delay });
	};
	const puff = (x: number, y: number) => {
		const m = particles.spawn('sp_snow_mist', x, y, { gravity: -20, vx: rand(-25, 25), life: 0.6, scale: rand(0.22, 0.34) });
		if (m) {
			m.alpha = 0.7;
			gsap.to(m.scale, { x: m.scale.x * 1.7, y: m.scale.y * 1.7, duration: 0.6 });
		}
	};
	return {
		/** One kick: snow arcs from (x, y) onto [from, to] and the drift grows by `amount` (0..1). */
		kick(x: number, y: number, from: number, to: number, amount: number) {
			puff(x, y);
			for (let i = 0; i < 16; i++) {
				const tx = rand(from, to);
				const ty = floor - rand(0, floor - top);
				const t = rand(0.42, 0.66);
				const g = 1500;
				const big = i % 4 === 0;
				particles.spawn(`sp_snow_clump_${i % 4}`, x + rand(-8, 8), y + rand(-6, 6), {
					vx: (tx - x) / t, vy: (ty - y - 0.5 * g * t * t) / t, vr: rand(-5, 5), gravity: g, life: t,
					scale: big ? rand(0.42, 0.55) : rand(0.16, 0.32),
					floor: () => ty, onLand: (s) => {
						puff(s.x, s.y);
						particles.burst('sp_snow_clump_1', s.x, s.y, 3, 120, { gravity: 900, life: 0.35, scale: 0.1 });
						s.destroy();
					},
				});
			}
			// powder: fine flakes drifting off the kick
			particles.burst('sp_snowflake', x, y, 7, 160, { gravity: 50, scale: 0.2, life: 1 });
			covered = Math.min(1, covered + amount);
			grow(covered, 0.35);
		},
		/** Covers whatever is left, removes the pieces, and melts the drift away. Resolves when it's gone. */
		async finish() {
			grow(1, 0);
			await wait(0.5);
			p.clear();
			await wait(0.5);
			// the drift slumps and melts: clumps sink and shrink, front row last
			lumps.forEach((l) =>
				gsap.to(l.s, { y: l.s.y + 14, alpha: 0, duration: 0.8, delay: rand(0, 0.4) + l.at * 0.2, ease: 'power2.in' }),
			);
			await gsap.to(shadow, { alpha: 0, duration: 1.2 });
			mound.destroy({ children: true });
		},
	};
};
