// Slot feature animations: Scatters, Wilds, multipliers, bonus transitions, highlights, screen shake, big-win text.
import type { Container } from 'pixi.js';

import { resolve, restPose, timeline, type AnimationOptions } from './core';

/** Scatters waiting for the last reel: throb and flash, forever by default. Pass every Scatter on screen. */
export const scatterAnticipation = (targets: Container | Container[], options?: AnimationOptions) => {
	const o = resolve({ duration: 0.5, ease: 'sine.inOut', repeat: -1, yoyo: true }, options);
	const list = Array.isArray(targets) ? targets : [targets];
	const tl = timeline(o);
	for (const t of list) {
		const p = restPose(t);
		const s = 1 + 0.12 * o.intensity;
		tl.to(t, { pixi: { scaleX: p.scaleX * s, scaleY: p.scaleY * s, tint: 0xfff2a8 }, duration: o.duration, ease: o.ease }, 0);
	}
	return tl;
};

/**
 * A Wild grows to cover its whole reel. `rows` = how many symbol heights it should cover (default 4);
 * the Wild's pivot / anchor should be at its centre and it should sit in the middle of the reel.
 */
export const wildExpand = (t: Container, options?: AnimationOptions & { rows?: number }) => {
	const o = resolve({ duration: 0.6, ease: 'back.out(1.4)' }, options);
	const p = restPose(t);
	const rows = options?.rows ?? 4;
	return timeline(o)
		.to(t, { pixi: { scaleX: p.scaleX * 1.1, scaleY: p.scaleY * 1.1, tint: 0xffffff }, duration: o.duration * 0.25, ease: 'power2.out' })
		// intensity 1 = the full reel; lower values expand part of the way
		.to(t, { pixi: { scaleX: p.scaleX, scaleY: p.scaleY * (1 + (rows - 1) * Math.min(1, o.intensity)) }, duration: o.duration * 0.75, ease: o.ease });
};

/** A multiplier pops into view with a spin and an overshoot, then settles. */
export const multiplierReveal = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.7, ease: 'back.out(3)' }, options);
	const p = restPose(t);
	const deg = (p.rotation * 180) / Math.PI;
	const s = 1 + 0.35 * o.intensity;
	return timeline(o)
		.fromTo(
			t,
			{ alpha: 0, pixi: { scaleX: 0.01, scaleY: 0.01, rotation: deg - 180 * o.intensity } },
			{ alpha: p.alpha, pixi: { scaleX: p.scaleX * s, scaleY: p.scaleY * s, rotation: deg }, duration: o.duration * 0.6, ease: o.ease },
		)
		.to(t, { pixi: { scaleX: p.scaleX, scaleY: p.scaleY }, duration: o.duration * 0.4, ease: 'elastic.out(1, 0.5)' });
};

/** Bonus triggered: every Scatter jumps, spins and flashes in a quick wave. */
export const bonusTrigger = (targets: Container | Container[], options?: AnimationOptions) => {
	const o = resolve({ duration: 0.9, ease: 'power2.out' }, options);
	const list = Array.isArray(targets) ? targets : [targets];
	const tl = timeline(o);
	list.forEach((t, i) => {
		const p = restPose(t);
		const deg = (p.rotation * 180) / Math.PI;
		const at = i * 0.08;
		tl.to(t, { y: p.y - 40 * o.intensity, pixi: { scaleX: p.scaleX * 1.3, scaleY: p.scaleY * 1.3, rotation: deg + 360, tint: 0xfff2a8 }, duration: o.duration * 0.5, ease: o.ease }, at).to(
			t,
			{ y: p.y, pixi: { scaleX: p.scaleX, scaleY: p.scaleY, rotation: deg + 360, tint: 0xffffff }, duration: o.duration * 0.5, ease: 'bounce.out' },
			at + o.duration * 0.5,
		);
	});
	return tl;
};

/** Pulse a highlight overlay (e.g. a rectangle over a winning reel). The overlay starts invisible. */
export const reelHighlight = (overlay: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.4, ease: 'sine.inOut', repeat: 5, yoyo: true }, options);
	return timeline(o).fromTo(overlay, { alpha: 0 }, { alpha: Math.min(1, 0.6 * o.intensity), duration: o.duration, ease: o.ease });
};

/** Shake the whole scene (pass the stage or the main game container). Ends exactly where it started. */
export const screenShake = (scene: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.6, ease: 'none' }, options);
	const p = restPose(scene);
	const d = 10 * o.intensity;
	const steps = 10;
	const tl = timeline(o);
	for (let i = 0; i < steps; i++) {
		const fade = 1 - i / steps;
		const sx = i % 2 === 0 ? 1 : -1;
		const sy = i % 3 === 0 ? 1 : -1;
		tl.to(scene, { x: p.x + sx * d * fade, y: p.y + sy * d * 0.6 * fade, duration: o.duration / (steps + 1), ease: o.ease });
	}
	return tl.to(scene, { x: p.x, y: p.y, duration: o.duration / (steps + 1) });
};

/** Big-win text: slams in, wobbles, then keeps a gentle pulse. */
export const bigWinText = (text: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 1.2, ease: 'elastic.out(1, 0.45)' }, options);
	const p = restPose(text);
	const s = 1 + 0.08 * o.intensity;
	return timeline(o)
		.fromTo(
			text,
			{ alpha: 0, pixi: { scaleX: p.scaleX * 3, scaleY: p.scaleY * 3 } },
			{ alpha: p.alpha, pixi: { scaleX: p.scaleX, scaleY: p.scaleY }, duration: o.duration * 0.6, ease: o.ease },
		)
		.to(text, { pixi: { scaleX: p.scaleX * s, scaleY: p.scaleY * s }, duration: o.duration * 0.2, ease: 'sine.inOut', yoyo: true, repeat: 1 });
};

/** Bonus intro: the panel zooms and fades in over the game. */
export const bonusIntro = (panel: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.8, ease: 'back.out(1.6)' }, options);
	const p = restPose(panel);
	const from = Math.max(0.05, 1 - 0.6 * o.intensity);
	return timeline(o).fromTo(
		panel,
		{ alpha: 0, pixi: { scaleX: p.scaleX * from, scaleY: p.scaleY * from } },
		{ alpha: 1, pixi: { scaleX: p.scaleX, scaleY: p.scaleY }, duration: o.duration, ease: o.ease },
	);
};

/** Bonus outro: the panel zooms out and fades away. */
export const bonusOutro = (panel: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.6, ease: 'power2.in' }, options);
	const p = restPose(panel);
	const to = 1 + 0.4 * o.intensity;
	return timeline(o).to(panel, { alpha: 0, pixi: { scaleX: p.scaleX * to, scaleY: p.scaleY * to }, duration: o.duration, ease: o.ease });
};
