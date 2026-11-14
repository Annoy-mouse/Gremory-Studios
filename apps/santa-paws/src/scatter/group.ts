// Moments that involve several Scatter trees at once.
import { gsap } from 'gsap';
import { Sprite } from 'pixi.js';

import type { FrostFx } from '../frost';
import { CELEBRATE, SCATTER } from './config';
import type { ScatterTree } from './ScatterTree';

/**
 * Golden energy travels from tree to tree (left to right, as given), each tree waking as it arrives, then all
 * celebrate together. `level` = the number of Scatters (3..6). Resolves when every tree has settled.
 */
export const celebrateTrees = async (trees: ScatterTree[], level: number, fx: FrostFx) => {
	const tasks: Promise<void>[] = [];
	trees.forEach((t, i) => tasks.push(t.celebrate(level, i * CELEBRATE.treeStagger)));
	// comets: a bright spark with a trail from each star to the next
	for (let i = 0; i < trees.length - 1; i++) {
		tasks.push(comet(trees[i], trees[i + 1], fx, 0.08 + i * CELEBRATE.treeStagger));
	}
	await Promise.all(tasks);
};

const comet = (from: ScatterTree, to: ScatterTree, fx: FrostFx, delay: number) =>
	new Promise<void>((resolve) => {
		const head = new Sprite(fx.tex.sparkle);
		head.anchor.set(0.5);
		head.blendMode = 'add';
		head.tint = SCATTER.gold[0];
		head.visible = false;
		fx.layer.addChild(head);
		const a = fx.layer.toLocal(from.globalStar());
		const b = fx.layer.toLocal(to.globalStar());
		const size = from.size;
		const k = Math.hypot(fx.layer.toLocal(from.toGlobal({ x: size, y: 0 })).x - fx.layer.toLocal(from.toGlobal({ x: 0, y: 0 })).x, 0) / size || 1;
		head.setSize(size * 0.35 * k, size * 0.35 * k);
		const lift = Math.max(size * 0.5, Math.hypot(b.x - a.x, b.y - a.y) * 0.25);
		const p = { t: 0 };
		gsap.to(p, {
			t: 1,
			duration: 0.32,
			delay,
			ease: 'sine.inOut',
			onStart: () => (head.visible = true),
			onUpdate: () => {
				const x = a.x + (b.x - a.x) * p.t;
				const y = a.y + (b.y - a.y) * p.t - Math.sin(Math.PI * p.t) * lift;
				head.position.set(x, y);
				head.rotation += 0.3;
				fx.particles.emit({
					texture: fx.tex.dot,
					x,
					y,
					count: 2,
					spreadX: size * 0.03 * k,
					spreadY: size * 0.03 * k,
					speed: [0, size * 0.1 * k],
					life: [0.25, 0.45],
					scale: [size * 0.0008 * k, size * 0.0014 * k],
					scaleEnd: 0.2,
					alpha: [0.7, 1],
					blend: 'add',
					tint: SCATTER.gold,
					owner: from,
				});
			},
			onComplete: () => {
				head.destroy();
				resolve();
			},
		});
	});

/** a second Scatter landed and the game says a third is still possible: every landed tree anticipates together */
export const anticipateTrees = (trees: ScatterTree[]) => trees.forEach((t) => t.anticipate());

/** no bonus: all trees settle */
export const calmTrees = (trees: ScatterTree[]) => Promise.all(trees.map((t) => t.calm()));
