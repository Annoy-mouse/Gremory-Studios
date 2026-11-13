// Shared building blocks: options with defaults, each object's "rest pose", and clean-up helpers.
import type { Container } from 'pixi.js';

import { gsap, registerGsapPixi } from './register';

/** Every animation accepts these. Missing values use the animation's own defaults. */
export type AnimationOptions = {
	/** seconds for one cycle */
	duration?: number;
	/** any GSAP ease, e.g. 'power2.out', 'back.out(1.7)', 'elastic.out(1, 0.4)', 'bounce.out', 'sine.inOut' */
	ease?: string;
	/** seconds before starting */
	delay?: number;
	/** 0.1 (subtle) .. 3 (huge); scales distances, sizes and angles */
	intensity?: number;
	/** extra plays after the first; -1 = forever */
	repeat?: number;
	/** play back and forth when repeating */
	yoyo?: boolean;
	/** seconds between repeats */
	repeatDelay?: number;
};

export type ResolvedOptions = Required<AnimationOptions>;

export const resolve = (defaults: AnimationOptions, options: AnimationOptions = {}): ResolvedOptions => ({
	duration: 0.5,
	ease: 'power2.out',
	delay: 0,
	intensity: 1,
	repeat: 0,
	yoyo: false,
	repeatDelay: 0,
	...defaults,
	...stripUndefined(options),
});

const stripUndefined = (o: AnimationOptions) =>
	Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as AnimationOptions;

// ---- rest pose ---------------------------------------------------------------------------------------------------
// Animations move objects relative to their rest pose, so replays never drift and `resetTarget` puts everything back.

export type RestPose = { x: number; y: number; scaleX: number; scaleY: number; rotation: number; alpha: number };

const restPoses = new WeakMap<Container, RestPose>();

const read = (t: Container): RestPose => ({
	x: t.x,
	y: t.y,
	scaleX: t.scale.x,
	scaleY: t.scale.y,
	rotation: t.rotation,
	alpha: t.alpha,
});

/** The object's rest pose (recorded the first time it is animated). */
export const restPose = (t: Container): RestPose => {
	let pose = restPoses.get(t);
	if (!pose) {
		pose = read(t);
		restPoses.set(t, pose);
	}
	return pose;
};

/** Record the current position / scale / rotation / alpha as the rest pose (call after a layout change or resize). */
export const setRestPose = (t: Container) => restPoses.set(t, read(t));

/** Stop every animation on the object (and its children) and put it back to its rest pose. */
export const resetTarget = (t: Container) => {
	killTweensOf(t);
	const pose = restPoses.get(t);
	if (pose) {
		t.position.set(pose.x, pose.y);
		t.scale.set(pose.scaleX, pose.scaleY);
		t.rotation = pose.rotation;
		t.alpha = pose.alpha;
		t.tint = 0xffffff;
	}
	for (const child of t.children) resetTarget(child as Container);
};

const killTweensOf = (t: Container) => {
	gsap.killTweensOf(t);
	gsap.killTweensOf(t.scale);
	gsap.killTweensOf(t.position);
};

// ---- timelines ---------------------------------------------------------------------------------------------------

/** A paused-until-ready timeline using the shared repeat settings. */
export const timeline = (o: ResolvedOptions, onComplete?: () => void) => {
	registerGsapPixi();
	return gsap.timeline({
		delay: o.delay,
		repeat: o.repeat,
		yoyo: o.yoyo,
		repeatDelay: o.repeatDelay,
		onComplete,
	});
};

/**
 * Collects the timelines a component starts so they can all be destroyed together, e.g. in Svelte:
 *   const scope = createAnimationScope();
 *   scope.add(pulse(symbol));
 *   onDestroy(() => scope.destroy());
 */
export const createAnimationScope = () => {
	const timelines = new Set<gsap.core.Timeline>();
	return {
		add<T extends gsap.core.Timeline>(tl: T): T {
			timelines.add(tl);
			tl.eventCallback('onComplete', () => timelines.delete(tl));
			return tl;
		},
		pauseAll: () => timelines.forEach((tl) => tl.pause()),
		resumeAll: () => timelines.forEach((tl) => tl.resume()),
		destroy() {
			timelines.forEach((tl) => tl.kill());
			timelines.clear();
		},
		get size() {
			return timelines.size;
		},
	};
};

export type AnimationScope = ReturnType<typeof createAnimationScope>;

/** Radians to degrees (PixiPlugin's `pixi: { rotation }` takes degrees; PixiJS stores radians). */
export const deg = (radians: number) => (radians * 180) / Math.PI;
