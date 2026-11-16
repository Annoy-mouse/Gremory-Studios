// Reel symbol animations. Each takes a PixiJS Container (Sprite, Container, Graphics...) and options, and returns a
// GSAP timeline (play / pause / restart / kill). Distances are in pixels at intensity 1 and scale with intensity.
// Symbols should have their anchor / pivot at the centre so scale and rotation happen around the middle.
import type { Container } from 'pixi.js';

import { resolve, restPose, timeline, type AnimationOptions } from './core';

/** Gentle up-and-down hover, forever by default. */
export const idleFloat = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 1.4, ease: 'sine.inOut', repeat: -1, yoyo: true }, options);
	const p = restPose(t);
	return timeline(o).fromTo(t, { y: p.y }, { y: p.y - 8 * o.intensity, duration: o.duration, ease: o.ease });
};

/** Hop up and land with a bounce. */
export const bounce = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.6, ease: 'bounce.out' }, options);
	const p = restPose(t);
	return timeline(o)
		.to(t, { y: p.y - 30 * o.intensity, duration: o.duration * 0.35, ease: 'power2.out' })
		.to(t, { y: p.y, duration: o.duration * 0.65, ease: o.ease });
};

/** Grow and shrink like a heartbeat. */
export const pulse = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.35, ease: 'sine.inOut', repeat: 3 }, options);
	const p = restPose(t);
	const s = 1 + 0.15 * o.intensity;
	return timeline(o)
		.to(t, { pixi: { scaleX: p.scaleX * s, scaleY: p.scaleY * s }, duration: o.duration / 2, ease: o.ease })
		.to(t, { pixi: { scaleX: p.scaleX, scaleY: p.scaleY }, duration: o.duration / 2, ease: o.ease });
};

/** Grow to a bigger size and stay there. */
export const scaleUp = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.4, ease: 'back.out(2)' }, options);
	const p = restPose(t);
	const s = 1 + 0.3 * o.intensity;
	return timeline(o).to(t, { pixi: { scaleX: p.scaleX * s, scaleY: p.scaleY * s }, duration: o.duration, ease: o.ease });
};

/** Shrink to a smaller size and stay there. */
export const scaleDown = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.4, ease: 'power2.inOut' }, options);
	const p = restPose(t);
	const s = Math.max(0.05, 1 - 0.3 * o.intensity);
	return timeline(o).to(t, { pixi: { scaleX: p.scaleX * s, scaleY: p.scaleY * s }, duration: o.duration, ease: o.ease });
};

/** Spin around (one full turn at intensity 1). */
export const rotate = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.8, ease: 'power2.inOut' }, options);
	const p = restPose(t);
	const startDeg = (p.rotation * 180) / Math.PI;
	return timeline(o).fromTo(
		t,
		{ pixi: { rotation: startDeg } },
		{ pixi: { rotation: startDeg + 360 * o.intensity }, duration: o.duration, ease: o.ease },
	);
};

/** Drop in from above and squash on impact (for symbols landing on a reel). */
export const landImpact = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.45, ease: 'power3.in' }, options);
	const p = restPose(t);
	const squash = 0.18 * o.intensity;
	return timeline(o)
		.fromTo(t, { y: p.y - 120 * o.intensity, alpha: p.alpha }, { y: p.y, duration: o.duration * 0.55, ease: o.ease })
		.to(t, { pixi: { scaleX: p.scaleX * (1 + squash), scaleY: p.scaleY * (1 - squash) }, duration: o.duration * 0.15, ease: 'power1.out' })
		.to(t, { pixi: { scaleX: p.scaleX, scaleY: p.scaleY }, duration: o.duration * 0.3, ease: 'elastic.out(1, 0.5)' });
};

/** Celebrate a win: pop up, wiggle, flash gold, settle. */
export const winCelebration = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 1, ease: 'back.out(3)' }, options);
	const p = restPose(t);
	const s = 1 + 0.25 * o.intensity;
	const deg = (p.rotation * 180) / Math.PI;
	const wiggle = 8 * o.intensity;
	return timeline(o)
		.to(t, { pixi: { scaleX: p.scaleX * s, scaleY: p.scaleY * s, tint: 0xffe066 }, duration: o.duration * 0.25, ease: o.ease })
		.to(t, { pixi: { rotation: deg - wiggle }, duration: o.duration * 0.1, ease: 'sine.inOut' })
		.to(t, { pixi: { rotation: deg + wiggle }, duration: o.duration * 0.1, ease: 'sine.inOut' })
		.to(t, { pixi: { rotation: deg - wiggle / 2 }, duration: o.duration * 0.1, ease: 'sine.inOut' })
		.to(t, { pixi: { rotation: deg, scaleX: p.scaleX, scaleY: p.scaleY, tint: 0xffffff }, duration: o.duration * 0.45, ease: 'power2.out' });
};

/** Quick side-to-side shake. */
export const shake = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.5, ease: 'none' }, options);
	const p = restPose(t);
	const d = 6 * o.intensity;
	const steps = 8;
	const tl = timeline(o);
	for (let i = 0; i < steps; i++) {
		tl.to(t, { x: p.x + (i % 2 === 0 ? d : -d) * (1 - i / steps), duration: o.duration / (steps + 1), ease: o.ease });
	}
	return tl.to(t, { x: p.x, duration: o.duration / (steps + 1) });
};

/** Nervous tease before a possible big outcome: slow throb with a slight tilt. */
export const anticipation = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.6, ease: 'sine.inOut', repeat: -1, yoyo: true }, options);
	const p = restPose(t);
	const s = 1 + 0.08 * o.intensity;
	const deg = (p.rotation * 180) / Math.PI;
	return timeline(o).to(t, {
		pixi: { scaleX: p.scaleX * s, scaleY: p.scaleY * s, rotation: deg + 4 * o.intensity },
		duration: o.duration,
		ease: o.ease,
	});
};

/** Appear: fade in while growing from slightly smaller. */
export const fadeReveal = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.5, ease: 'power2.out' }, options);
	const p = restPose(t);
	const from = Math.max(0.05, 1 - 0.3 * o.intensity);
	return timeline(o).fromTo(
		t,
		{ alpha: 0, pixi: { scaleX: p.scaleX * from, scaleY: p.scaleY * from } },
		{ alpha: p.alpha, pixi: { scaleX: p.scaleX, scaleY: p.scaleY }, duration: o.duration, ease: o.ease },
	);
};

/** Disappear: fade out. */
export const fadeOut = (t: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.4, ease: 'power1.in' }, options);
	return timeline(o).to(t, { alpha: 0, duration: o.duration, ease: o.ease });
};
