// One pooled particle field for all frost effects. Sprites are reused (no allocation after warm-up), simulated on
// the shared ticker, and drawn in the effects layer above the board so bursts may leave their cell.
import { Container, Sprite, Ticker, type Texture } from 'pixi.js';

import { pick, type Range, type Rng } from './rng';

export type EmitOptions = {
	texture: Texture;
	x: number;
	y: number;
	count: number;
	/** random spawn offset around (x, y) */
	spreadX?: number;
	spreadY?: number;
	/** pixels per second */
	speed: Range;
	/** degrees: 0 = right, -90 = up */
	angle?: Range;
	/** seconds */
	life: Range;
	/** pixels per second squared, down */
	gravity?: number;
	/** fraction of velocity lost per second */
	drag?: number;
	/** sprite scale at the start */
	scale: Range;
	/** scale multiplier reached at the end of life */
	scaleEnd?: number;
	alpha?: Range;
	/** fraction of life spent fading in */
	fadeIn?: number;
	tint?: number | readonly number[];
	/** degrees per second */
	spin?: Range;
	blend?: 'add' | 'normal';
	/** point along the velocity and stretch with speed (light streaks) */
	stretch?: boolean;
	/** who owns these particles, so they can be cleared together */
	owner?: object;
};

type Particle = {
	s: Sprite;
	vx: number;
	vy: number;
	g: number;
	drag: number;
	spin: number;
	life: number;
	age: number;
	a: number;
	sc: number;
	scEnd: number;
	fadeIn: number;
	stretch: boolean;
	owner?: object;
};

export class ParticleField {
	readonly container = new Container();
	/** global multiplier on counts (the quality profile's `particles`) */
	density = 1;
	private free: Sprite[] = [];
	private live: Particle[] = [];
	private tick = (t: Ticker) => this.update(Math.min(t.deltaMS / 1000, 0.05));

	constructor(private rng: Rng) {
		this.container.label = 'frost-particles';
		Ticker.shared.add(this.tick);
	}

	get count() {
		return this.live.length;
	}

	emit(o: EmitOptions) {
		const n = Math.round(o.count * this.density);
		const r = this.rng;
		for (let i = 0; i < n; i++) {
			const s = this.free.pop() ?? this.container.addChild(new Sprite());
			s.texture = o.texture;
			s.anchor.set(0.5);
			s.blendMode = o.blend === 'add' ? 'add' : 'normal';
			s.tint = o.tint === undefined ? 0xffffff : typeof o.tint === 'number' ? o.tint : o.tint[Math.floor(r() * o.tint.length)];
			s.visible = true;
			s.alpha = 0;
			const ang = (pick(r, o.angle ?? [0, 360]) * Math.PI) / 180;
			const sp = pick(r, o.speed);
			s.position.set(o.x + (r() * 2 - 1) * (o.spreadX ?? 0), o.y + (r() * 2 - 1) * (o.spreadY ?? 0));
			s.rotation = r() * Math.PI * 2;
			const sc = pick(r, o.scale);
			s.scale.set(sc);
			this.live.push({
				s,
				vx: Math.cos(ang) * sp,
				vy: Math.sin(ang) * sp,
				g: o.gravity ?? 0,
				drag: o.drag ?? 0,
				spin: ((pick(r, o.spin ?? 0) * Math.PI) / 180) * (r() < 0.5 ? -1 : 1),
				life: Math.max(0.05, pick(r, o.life)),
				age: 0,
				a: pick(r, o.alpha ?? 1),
				sc,
				scEnd: o.scaleEnd ?? 1,
				fadeIn: o.fadeIn ?? 0.08,
				stretch: !!o.stretch,
				owner: o.owner,
			});
		}
	}

	private update(dt: number) {
		const live = this.live;
		for (let i = live.length - 1; i >= 0; i--) {
			const p = live[i];
			p.age += dt;
			const k = p.age / p.life;
			if (k >= 1) {
				this.recycle(i);
				continue;
			}
			const damp = Math.max(0, 1 - p.drag * dt);
			p.vx *= damp;
			p.vy = p.vy * damp + p.g * dt;
			const s = p.s;
			s.x += p.vx * dt;
			s.y += p.vy * dt;
			const sc = p.sc * (1 + (p.scEnd - 1) * k);
			if (p.stretch) {
				s.rotation = Math.atan2(p.vy, p.vx);
				s.scale.set(sc * (0.6 + Math.min(2.5, Math.hypot(p.vx, p.vy) / 400)), sc);
			} else {
				s.rotation += p.spin * dt;
				s.scale.set(sc);
			}
			s.alpha = p.a * Math.min(1, k / p.fadeIn) * Math.min(1, (1 - k) / 0.45);
		}
	}

	private recycle(i: number) {
		const p = this.live[i];
		p.s.visible = false;
		this.free.push(p.s);
		const last = this.live.pop()!;
		if (i < this.live.length) this.live[i] = last;
	}

	/** remove every particle that belongs to `owner` (when a symbol is reset or destroyed) */
	clearOwner(owner: object) {
		for (let i = this.live.length - 1; i >= 0; i--) if (this.live[i].owner === owner) this.recycle(i);
	}

	clear() {
		for (let i = this.live.length - 1; i >= 0; i--) this.recycle(i);
	}

	destroy() {
		Ticker.shared.remove(this.tick);
		this.live = [];
		this.free = [];
		this.container.destroy({ children: true });
	}
}
