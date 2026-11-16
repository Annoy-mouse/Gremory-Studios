// The string of bulbs round the reel frame (FRAME_LIGHTS, from art/build_art.py), lit from code.
//   idle      a few bulbs glow softly and twinkle
//   1 Scatter the lights run round the frame and stay on low, with a slow chase      (the build-up starts)
//   2 Scatters they run round again, brighter, the chase speeds up and the frame glows (anticipation)
//   3+        every bulb flashes and blazes                                            (the bonus is in)
// Each Scatter landing also flashes every bulb. Lives in BoardFrame.svelte, in board units from the board's centre.
import * as PIXI from 'pixi.js';

import { FRAME_LIGHTS } from './santaArt';
import { gsap, tex } from './santaFx';

export type LightsMode = 'idle' | 'build1' | 'build2' | 'blaze';

type Bulb = { halo: PIXI.Sprite; core: PIXI.Sprite; level: number; s0: number };

const LEVEL: Record<LightsMode, number> = { idle: 0.18, build1: 0.5, build2: 0.78, blaze: 1 };
const CHASE: Record<LightsMode, number> = { idle: 0, build1: 0.3, build2: 0.11, blaze: 0.06 };

const glowSprite = (size: number, tint: number, parent: PIXI.Container) => {
	const s = new PIXI.Sprite(tex('sp_glow'));
	s.anchor.set(0.5);
	s.width = s.height = size;
	s.tint = tint;
	s.blendMode = 'add';
	s.alpha = 0;
	parent.addChild(s);
	return s;
};

export class FrameLights extends PIXI.Container {
	private bulbs: Bulb[] = [];
	private mode: LightsMode = 'idle';
	private step = 0;
	private loops: gsap.core.Tween[] = [];

	constructor() {
		super();
		for (const l of FRAME_LIGHTS) {
			const tint = new PIXI.Color(l.color).toNumber();
			const halo = glowSprite(96, tint, this);
			const core = glowSprite(30, 0xffffff, this);
			halo.position.set(l.x, l.y);
			core.position.set(l.x, l.y);
			this.bulbs.push({ halo, core, level: 0, s0: halo.scale.x });
		}
		this.setMode('idle');
	}

	private show(b: Bulb, level: number, duration = 0.25) {
		b.level = level;
		gsap.to(b.halo, { alpha: level, duration, overwrite: 'auto' });
		gsap.to(b.core, { alpha: level * 0.8, duration, overwrite: 'auto' });
	}

	private stopLoops() {
		this.loops.forEach((t) => t.kill());
		this.loops = [];
	}

	setMode(mode: LightsMode) {
		const rank = { idle: 0, build1: 1, build2: 2, blaze: 3 };
		if (mode !== 'idle' && rank[mode] < rank[this.mode]) return; // the build-up only goes up within a spin
		this.mode = mode;
		this.stopLoops();
		const n = this.bulbs.length;
		if (!n) return;
		const level = LEVEL[mode];
		if (mode === 'idle') {
			// soft random twinkle
			this.bulbs.forEach((b) => this.show(b, 0, 0.6));
			this.loops.push(
				gsap.to({}, {
					duration: 0.35, repeat: -1, onRepeat: () => {
						const b = this.bulbs[Math.floor(Math.random() * n)];
						this.show(b, level * (0.5 + Math.random()), 0.5);
						gsap.delayedCall(0.8 + Math.random(), () => this.mode === 'idle' && this.show(b, 0, 0.8));
					},
				}),
			);
			return;
		}
		// run round the frame from the top centre, then hold and chase
		const sweep = mode === 'build1' ? 0.7 : 0.45;
		this.bulbs.forEach((b, i) => this.loops.push(gsap.delayedCall((i / n) * sweep, () => this.show(b, level, 0.12))));
		this.loops.push(
			gsap.to({}, {
				duration: CHASE[mode], repeat: -1, delay: sweep, onRepeat: () => {
					this.step = (this.step + 1) % 3;
					this.bulbs.forEach((b, i) => {
						const on = mode === 'blaze' ? Math.random() < 0.85 : i % 3 === this.step;
						this.show(b, on ? Math.min(1, level * 1.25) : level * 0.55, CHASE[mode] * 0.8);
					});
				},
			}),
		);
	}

	/** A Scatter landed: every bulb flashes, then the build-up steps up. */
	scatterLanded(count: number) {
		this.bulbs.forEach((b) => {
			gsap.fromTo(b.core, { alpha: 1 }, { alpha: b.level * 0.8, duration: 0.5, overwrite: 'auto' });
			gsap.fromTo(b.halo, { alpha: 1 }, { alpha: b.level, duration: 0.6, overwrite: 'auto' });
			gsap.fromTo(b.halo.scale, { x: b.s0 * 1.6, y: b.s0 * 1.6 }, { x: b.s0, y: b.s0, duration: 0.5, overwrite: 'auto' });
		});
		this.setMode(count >= 3 ? 'blaze' : count === 2 ? 'build2' : 'build1');
	}

	get current() {
		return this.mode;
	}

	destroy(options?: Parameters<PIXI.Container['destroy']>[0]) {
		this.stopLoops();
		gsap.killTweensOf(this.bulbs.flatMap((b) => [b.halo, b.core, b.halo.scale]));
		super.destroy(options);
	}
}
