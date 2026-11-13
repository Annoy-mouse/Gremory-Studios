// Character animations. Work on any Container; when the character is built from layered artwork, name the layers so
// they can move on their own (PixiJS `label`):  'body', 'head', 'armLeft', 'armRight'  (all optional).
// Put each layer's pivot where it should rotate (the neck for the head, the shoulder for an arm).
import type { Container } from 'pixi.js';

import { deg, resolve, restPose, timeline, type AnimationOptions } from './core';

const layer = (character: Container, label: string) => character.getChildByLabel(label) as Container | null;

/** Breathing idle: the body swells slightly and the head bobs, forever by default. */
export const idleBreathing = (character: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 1.6, ease: 'sine.inOut', repeat: -1, yoyo: true }, options);
	const tl = timeline(o);
	const body = layer(character, 'body') ?? character;
	const b = restPose(body);
	tl.to(body, { pixi: { scaleY: b.scaleY * (1 + 0.035 * o.intensity), scaleX: b.scaleX * (1 - 0.01 * o.intensity) }, duration: o.duration, ease: o.ease }, 0);
	const head = layer(character, 'head');
	if (head) {
		const h = restPose(head);
		tl.to(head, { y: h.y - 4 * o.intensity, duration: o.duration, ease: o.ease }, 0);
	}
	return tl;
};

/** Slide in from the side (from: 'left' | 'right' | 'bottom') and settle with a small bounce. */
export const characterEntrance = (character: Container, options?: AnimationOptions & { from?: 'left' | 'right' | 'bottom'; distance?: number }) => {
	const o = resolve({ duration: 0.9, ease: 'back.out(1.4)' }, options);
	const p = restPose(character);
	const dist = (options?.distance ?? 400) * o.intensity;
	const from = options?.from ?? 'left';
	const start = from === 'bottom' ? { x: p.x, y: p.y + dist } : { x: p.x + (from === 'left' ? -dist : dist), y: p.y };
	return timeline(o).fromTo(character, { ...start, alpha: 0 }, { x: p.x, y: p.y, alpha: p.alpha, duration: o.duration, ease: o.ease });
};

/** Leave towards the side (to: 'left' | 'right' | 'bottom') and fade out. */
export const characterExit = (character: Container, options?: AnimationOptions & { to?: 'left' | 'right' | 'bottom'; distance?: number }) => {
	const o = resolve({ duration: 0.7, ease: 'back.in(1.4)' }, options);
	const p = restPose(character);
	const dist = (options?.distance ?? 400) * o.intensity;
	const to = options?.to ?? 'right';
	const end = to === 'bottom' ? { x: p.x, y: p.y + dist } : { x: p.x + (to === 'left' ? -dist : dist), y: p.y };
	return timeline(o).to(character, { ...end, alpha: 0, duration: o.duration, ease: o.ease });
};

/** Look around: the head turns side to side while the body sways (layered characters), forever by default. */
export const headBodyMovement = (character: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 1.2, ease: 'sine.inOut', repeat: -1 }, options);
	const tl = timeline(o);
	const body = layer(character, 'body') ?? character;
	const b = restPose(body);
	const head = layer(character, 'head');
	const sway = 3 * o.intensity;
	tl.to(body, { pixi: { rotation: deg(b.rotation) + sway }, duration: o.duration / 2, ease: o.ease }, 0).to(
		body,
		{ pixi: { rotation: deg(b.rotation) - sway }, duration: o.duration, ease: o.ease },
		o.duration / 2,
	);
	tl.to(body, { pixi: { rotation: deg(b.rotation) }, duration: o.duration / 2, ease: o.ease }, o.duration * 1.5);
	if (head) {
		const h = restPose(head);
		const turn = 12 * o.intensity;
		tl.to(head, { pixi: { rotation: deg(h.rotation) - turn }, duration: o.duration / 2, ease: o.ease }, 0)
			.to(head, { pixi: { rotation: deg(h.rotation) + turn }, duration: o.duration, ease: o.ease }, o.duration / 2)
			.to(head, { pixi: { rotation: deg(h.rotation) }, duration: o.duration / 2, ease: o.ease }, o.duration * 1.5);
	}
	return tl;
};

/** Jump: crouch, leap, land with a squash. */
export const jump = (character: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.8, ease: 'power2.out' }, options);
	const p = restPose(character);
	const h = 90 * o.intensity;
	return timeline(o)
		.to(character, { pixi: { scaleX: p.scaleX * 1.1, scaleY: p.scaleY * 0.88 }, duration: o.duration * 0.15, ease: 'power1.in' })
		.to(character, { y: p.y - h, pixi: { scaleX: p.scaleX * 0.94, scaleY: p.scaleY * 1.08 }, duration: o.duration * 0.35, ease: o.ease })
		.to(character, { y: p.y, pixi: { scaleX: p.scaleX, scaleY: p.scaleY }, duration: o.duration * 0.3, ease: 'power2.in' })
		.to(character, { pixi: { scaleX: p.scaleX * 1.08, scaleY: p.scaleY * 0.92 }, duration: o.duration * 0.08, ease: 'power1.out' })
		.to(character, { pixi: { scaleX: p.scaleX, scaleY: p.scaleY }, duration: o.duration * 0.12, ease: 'elastic.out(1, 0.5)' });
};

/** Celebrate: jump with arms up (layered characters) and a happy spin. */
export const celebrate = (character: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 1.2, ease: 'power2.out' }, options);
	const p = restPose(character);
	const tl = timeline(o);
	tl.to(character, { y: p.y - 70 * o.intensity, duration: o.duration * 0.3, ease: o.ease }, 0)
		.to(character, { pixi: { rotation: deg(p.rotation) + 360 }, duration: o.duration * 0.5, ease: 'power2.inOut' }, o.duration * 0.1)
		.to(character, { y: p.y, duration: o.duration * 0.3, ease: 'bounce.out' }, o.duration * 0.45)
		.set(character, { pixi: { rotation: deg(p.rotation) } }, o.duration * 0.8);
	for (const [label, dir] of [['armLeft', -1], ['armRight', 1]] as const) {
		const arm = layer(character, label);
		if (!arm) continue;
		const a = restPose(arm);
		tl.to(arm, { pixi: { rotation: deg(a.rotation) + dir * 120 * o.intensity }, duration: o.duration * 0.25, ease: 'back.out(2)' }, 0).to(
			arm,
			{ pixi: { rotation: deg(a.rotation) }, duration: o.duration * 0.3, ease: 'power2.inOut' },
			o.duration * 0.7,
		);
	}
	return tl;
};

/** Grow and tilt (e.g. to bring a character forward), then return. */
export const characterScaleRotate = (character: Container, options?: AnimationOptions) => {
	const o = resolve({ duration: 0.8, ease: 'back.out(1.7)', repeat: 1, yoyo: true }, options);
	const p = restPose(character);
	const s = 1 + 0.25 * o.intensity;
	return timeline(o).to(character, {
		pixi: { scaleX: p.scaleX * s, scaleY: p.scaleY * s, rotation: deg(p.rotation) + 10 * o.intensity },
		duration: o.duration,
		ease: o.ease,
	});
};
