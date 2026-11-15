// Snow inside the Snow Globe (H5): a small fixed pool of snowflake sprites, some behind the tree and some in front of
// it, moved by a tiny simulation that GSAP drives through two numbers: `swirl` (0 calm .. 1 shaken: the flakes whirl
// round the inside of the glass and are thrown up) and `count` (how many flakes are showing). Calm flakes sink slowly
// and are recycled at the top. Everything stays inside the dome (the interior is masked to it as well). No allocation
// per frame; flakes beyond `count` are hidden and skipped.
import { Container, Sprite, type Texture } from 'pixi.js';

import type { Rng } from './rng';

type Flake = {
	s: Sprite;
	x: number;
	y: number;
	vx: number;
	vy: number;
	spin: number;
	/** 0 far .. 1 near: speed, size and brightness */
	depth: number;
	phase: number;
	size: number;
	/** its brightness when showing */
	alpha: number;
	/** where it starts (reset puts it back exactly) */
	x0: number;
	y0: number;
};

export type GlobeArea = { cx: number; cy: number; r: number; floor: number };

export class GlobeSnow {
	readonly back = new Container();
	readonly front = new Container();
	readonly p = { swirl: 0, count: 0 };
	private flakes: Flake[] = [];
	private time = 0;

	/**
	 * @param tex   the snowflake texture
	 * @param area  the dome's inside (symbol px): centre, radius, and the snow's surface (flakes settle above it)
	 * @param total how many flakes the pool holds (half behind the tree, half in front)
	 * @param size  a flake's size at depth 1 (px)
	 */
	constructor(tex: Texture, private area: GlobeArea, total: number, size: number, rng: Rng) {
		this.back.label = 'globe-snow-back';
		this.front.label = 'globe-snow-front';
		for (let i = 0; i < total; i++) {
			const depth = i % 2 ? 0.55 + rng() * 0.45 : rng() * 0.5; // odd ones in front (nearer, bigger)
			const s = new Sprite(tex);
			s.anchor.set(0.5);
			const sz = size * (0.45 + depth * 0.65) * (0.8 + rng() * 0.4);
			s.setSize(sz, sz);
			s.visible = false;
			(i % 2 ? this.front : this.back).addChild(s);
			const a = rng() * Math.PI * 2;
			const d = Math.sqrt(rng()) * area.r * 0.8;
			const x0 = area.cx + Math.cos(a) * d;
			const y0 = Math.min(area.floor - size, area.cy + Math.sin(a) * d * 0.9);
			this.flakes.push({ s, x: x0, y: y0, vx: 0, vy: 0, spin: (rng() * 2 - 1) * 1.5, depth, phase: rng() * 6.28, size: sz, alpha: 0.65 + depth * 0.35, x0, y0 });
		}
		this.place();
	}

	get total() {
		return this.flakes.length;
	}

	/** every flake back where it started, at rest; calm and the given number showing */
	reset(count: number) {
		this.p.swirl = 0;
		this.p.count = count;
		this.time = 0;
		this.flakes.forEach((f, i) => {
			f.x = f.x0;
			f.y = f.y0;
			f.vx = 0;
			f.vy = 0;
			f.s.rotation = f.phase;
			f.s.alpha = i < count ? f.alpha : 0;
			f.s.visible = i < count;
		});
		this.place();
	}

	/** step the snow by dt seconds */
	update(dt: number) {
		const A = this.area;
		const { swirl } = this.p;
		const n = Math.round(this.p.count);
		this.time += dt;
		const t = this.time;
		for (let i = 0; i < this.flakes.length; i++) {
			const f = this.flakes[i];
			// flakes joining fade in, flakes leaving fade out (and then rest, hidden)
			const target = i < n ? f.alpha : 0;
			const a = f.s.alpha + Math.sign(target - f.s.alpha) * Math.min(Math.abs(target - f.s.alpha), dt * 3);
			f.s.alpha = a;
			if (a <= 0 && target === 0) {
				f.s.visible = false;
				continue;
			}
			f.s.visible = true;
			const dx = f.x - A.cx;
			const dy = f.y - A.cy;
			const d = Math.hypot(dx, dy) || 1;
			const speed = A.r * (0.6 + f.depth * 0.9);
			// shaken: whirl round the centre (alternate flakes against the flow, for depth) and lift; calm: sink slowly
			const dir = i % 3 === 0 ? -1 : 1;
			const tx = (-dy / d) * dir;
			const ty = (dx / d) * dir;
			const wobble = Math.sin(t * 2.3 + f.phase);
			const ax = tx * speed * 2.2 * swirl + wobble * A.r * 0.25;
			const ay = ty * speed * 2.2 * swirl - A.r * 1.1 * swirl * (0.5 + 0.5 * Math.sin(t * 3 + f.phase)) + A.r * 0.18 * (1 - swirl);
			const drag = 2.2 + 2 * (1 - swirl);
			f.vx += (ax - f.vx * drag) * dt;
			f.vy += (ay - f.vy * drag) * dt;
			f.x += f.vx * dt + Math.sin(t * 1.3 + f.phase) * A.r * 0.02 * dt;
			f.y += f.vy * dt;
			// stay inside the glass: pushed back in from the wall, and out of the snow
			const ex = f.x - A.cx;
			const ey = f.y - A.cy;
			const ed = Math.hypot(ex, ey);
			const lim = A.r - f.size * 0.5;
			if (ed > lim) {
				f.x = A.cx + (ex / ed) * lim;
				f.y = A.cy + (ey / ed) * lim;
				f.vx *= -0.3;
				f.vy *= -0.3;
			}
			if (f.y > A.floor - f.size * 0.3) {
				if (swirl < 0.05) {
					// settled: recycled near the top so the calm snow keeps falling
					f.y = A.cy - A.r * (0.55 + 0.3 * Math.abs(Math.sin(f.phase + t)));
					f.x = A.cx + Math.sin(f.phase * 3.7 + t) * A.r * 0.5;
					f.vx = 0;
					f.vy = 0;
				} else {
					f.y = A.floor - f.size * 0.3;
					f.vy = -Math.abs(f.vy) * 0.5;
				}
			}
			f.s.rotation += f.spin * dt * (0.4 + swirl * 2.5);
		}
		this.place();
	}

	private place() {
		for (const f of this.flakes) if (f.s.visible) f.s.position.set(f.x, f.y);
	}

	destroy() {
		this.back.destroy({ children: true });
		this.front.destroy({ children: true });
	}
}
