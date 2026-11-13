// Gremory Studios GSAP animation library for PixiJS games. See README.md.
export { registerGsapPixi, isGsapPixiRegistered, gsap, PixiPlugin } from './src/register';
export {
	deg,
	resolve,
	restPose,
	setRestPose,
	resetTarget,
	timeline,
	createAnimationScope,
	type AnimationOptions,
	type ResolvedOptions,
	type RestPose,
	type AnimationScope,
} from './src/core';
export * from './src/symbols';
export * from './src/features';
export * from './src/characters';
export { ANIMATIONS, EASES, getAnimation, type AnimationEntry, type AnimationTargets, type TargetKind } from './src/catalog';
export { runSelfTest, type SelfTestResult } from './src/selfTest';
