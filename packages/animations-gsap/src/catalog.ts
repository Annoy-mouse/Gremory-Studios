// The catalogue of every animation: what the Storybook Animation Playground lists, and a single place to look up an
// animation by id (e.g. from game config). To add an animation: write the function in symbols.ts / features.ts /
// characters.ts, export it, and add one entry here.
import type { Container } from 'pixi.js';

import type { AnimationOptions } from './core';
import * as S from './symbols';
import * as F from './features';
import * as C from './characters';

/** What the animation expects to move. The playground builds a matching placeholder for each. */
export type TargetKind = 'symbol' | 'symbols' | 'wild' | 'overlay' | 'scene' | 'text' | 'panel' | 'character';

export type AnimationTargets = {
	symbol: Container;
	symbols: Container[];
	overlay: Container;
	scene: Container;
	text: Container;
	panel: Container;
	character: Container;
};

export type AnimationEntry = {
	id: string;
	name: string;
	category: 'Reel symbols' | 'Slot features' | 'Characters';
	description: string;
	target: TargetKind;
	/** shown in the playground; the function's own defaults */
	defaults: { duration: number; ease: string; loops: boolean };
	play: (targets: AnimationTargets, options: AnimationOptions) => gsap.core.Timeline;
};

const entry = (e: AnimationEntry) => e;

export const ANIMATIONS: AnimationEntry[] = [
	// reel symbols
	entry({ id: 'idleFloat', name: 'Idle floating', category: 'Reel symbols', description: 'Gentle hover up and down.', target: 'symbol', defaults: { duration: 1.4, ease: 'sine.inOut', loops: true }, play: (t, o) => S.idleFloat(t.symbol, o) }),
	entry({ id: 'bounce', name: 'Bounce', category: 'Reel symbols', description: 'Hop up and land with a bounce.', target: 'symbol', defaults: { duration: 0.6, ease: 'bounce.out', loops: false }, play: (t, o) => S.bounce(t.symbol, o) }),
	entry({ id: 'pulse', name: 'Pulse', category: 'Reel symbols', description: 'Grow and shrink like a heartbeat.', target: 'symbol', defaults: { duration: 0.35, ease: 'sine.inOut', loops: false }, play: (t, o) => S.pulse(t.symbol, o) }),
	entry({ id: 'scaleUp', name: 'Scale up', category: 'Reel symbols', description: 'Grow and stay bigger.', target: 'symbol', defaults: { duration: 0.4, ease: 'back.out(2)', loops: false }, play: (t, o) => S.scaleUp(t.symbol, o) }),
	entry({ id: 'scaleDown', name: 'Scale down', category: 'Reel symbols', description: 'Shrink and stay smaller.', target: 'symbol', defaults: { duration: 0.4, ease: 'power2.inOut', loops: false }, play: (t, o) => S.scaleDown(t.symbol, o) }),
	entry({ id: 'rotate', name: 'Rotation', category: 'Reel symbols', description: 'Spin a full turn (more with intensity).', target: 'symbol', defaults: { duration: 0.8, ease: 'power2.inOut', loops: false }, play: (t, o) => S.rotate(t.symbol, o) }),
	entry({ id: 'landImpact', name: 'Landing impact', category: 'Reel symbols', description: 'Drop in and squash on landing.', target: 'symbol', defaults: { duration: 0.45, ease: 'power3.in', loops: false }, play: (t, o) => S.landImpact(t.symbol, o) }),
	entry({ id: 'winCelebration', name: 'Win celebration', category: 'Reel symbols', description: 'Pop, wiggle, flash gold, settle.', target: 'symbol', defaults: { duration: 1, ease: 'back.out(3)', loops: false }, play: (t, o) => S.winCelebration(t.symbol, o) }),
	entry({ id: 'shake', name: 'Shake', category: 'Reel symbols', description: 'Quick side-to-side shake.', target: 'symbol', defaults: { duration: 0.5, ease: 'none', loops: false }, play: (t, o) => S.shake(t.symbol, o) }),
	entry({ id: 'anticipation', name: 'Anticipation', category: 'Reel symbols', description: 'Slow nervous throb with a tilt.', target: 'symbol', defaults: { duration: 0.6, ease: 'sine.inOut', loops: true }, play: (t, o) => S.anticipation(t.symbol, o) }),
	entry({ id: 'fadeReveal', name: 'Fade and reveal', category: 'Reel symbols', description: 'Fade in while growing.', target: 'symbol', defaults: { duration: 0.5, ease: 'power2.out', loops: false }, play: (t, o) => S.fadeReveal(t.symbol, o) }),
	entry({ id: 'fadeOut', name: 'Fade out', category: 'Reel symbols', description: 'Fade away.', target: 'symbol', defaults: { duration: 0.4, ease: 'power1.in', loops: false }, play: (t, o) => S.fadeOut(t.symbol, o) }),
	// slot features
	entry({ id: 'scatterAnticipation', name: 'Scatter anticipation', category: 'Slot features', description: 'All Scatters throb and glow while the last reel spins.', target: 'symbols', defaults: { duration: 0.5, ease: 'sine.inOut', loops: true }, play: (t, o) => F.scatterAnticipation(t.symbols, o) }),
	entry({ id: 'wildExpand', name: 'Wild expansion', category: 'Slot features', description: 'A Wild grows to cover its reel (4 rows).', target: 'wild', defaults: { duration: 0.6, ease: 'back.out(1.4)', loops: false }, play: (t, o) => F.wildExpand(t.symbol, o) }),
	entry({ id: 'multiplierReveal', name: 'Multiplier reveal', category: 'Slot features', description: 'A multiplier spins into view with an overshoot.', target: 'symbol', defaults: { duration: 0.7, ease: 'back.out(3)', loops: false }, play: (t, o) => F.multiplierReveal(t.symbol, o) }),
	entry({ id: 'bonusTrigger', name: 'Bonus triggering', category: 'Slot features', description: 'Every Scatter jumps, spins and flashes in a wave.', target: 'symbols', defaults: { duration: 0.9, ease: 'power2.out', loops: false }, play: (t, o) => F.bonusTrigger(t.symbols, o) }),
	entry({ id: 'reelHighlight', name: 'Reel highlight', category: 'Slot features', description: 'A glow pulses over a reel.', target: 'overlay', defaults: { duration: 0.4, ease: 'sine.inOut', loops: false }, play: (t, o) => F.reelHighlight(t.overlay, o) }),
	entry({ id: 'screenShake', name: 'Screen shake', category: 'Slot features', description: 'The whole scene shakes (big wins, impacts).', target: 'scene', defaults: { duration: 0.6, ease: 'none', loops: false }, play: (t, o) => F.screenShake(t.scene, o) }),
	entry({ id: 'bigWinText', name: 'Big-win text', category: 'Slot features', description: 'Text slams in, wobbles and pulses.', target: 'text', defaults: { duration: 1.2, ease: 'elastic.out(1, 0.45)', loops: false }, play: (t, o) => F.bigWinText(t.text, o) }),
	entry({ id: 'bonusIntro', name: 'Bonus intro', category: 'Slot features', description: 'A panel zooms and fades in.', target: 'panel', defaults: { duration: 0.8, ease: 'back.out(1.6)', loops: false }, play: (t, o) => F.bonusIntro(t.panel, o) }),
	entry({ id: 'bonusOutro', name: 'Bonus outro', category: 'Slot features', description: 'A panel zooms out and fades away.', target: 'panel', defaults: { duration: 0.6, ease: 'power2.in', loops: false }, play: (t, o) => F.bonusOutro(t.panel, o) }),
	// characters
	entry({ id: 'idleBreathing', name: 'Idle breathing', category: 'Characters', description: 'Body breathes, head bobs.', target: 'character', defaults: { duration: 1.6, ease: 'sine.inOut', loops: true }, play: (t, o) => C.idleBreathing(t.character, o) }),
	entry({ id: 'characterEntrance', name: 'Entrance', category: 'Characters', description: 'Slides in from the left and settles.', target: 'character', defaults: { duration: 0.9, ease: 'back.out(1.4)', loops: false }, play: (t, o) => C.characterEntrance(t.character, o) }),
	entry({ id: 'characterExit', name: 'Exit', category: 'Characters', description: 'Leaves to the right and fades out.', target: 'character', defaults: { duration: 0.7, ease: 'back.in(1.4)', loops: false }, play: (t, o) => C.characterExit(t.character, o) }),
	entry({ id: 'headBodyMovement', name: 'Head and body movement', category: 'Characters', description: 'Head looks around while the body sways (layered art).', target: 'character', defaults: { duration: 1.2, ease: 'sine.inOut', loops: true }, play: (t, o) => C.headBodyMovement(t.character, o) }),
	entry({ id: 'jump', name: 'Jump', category: 'Characters', description: 'Crouch, leap, squash on landing.', target: 'character', defaults: { duration: 0.8, ease: 'power2.out', loops: false }, play: (t, o) => C.jump(t.character, o) }),
	entry({ id: 'celebrate', name: 'Celebration', category: 'Characters', description: 'Jump with arms up and a spin.', target: 'character', defaults: { duration: 1.2, ease: 'power2.out', loops: false }, play: (t, o) => C.celebrate(t.character, o) }),
	entry({ id: 'characterScaleRotate', name: 'Scale and rotate', category: 'Characters', description: 'Grow and tilt, then return.', target: 'character', defaults: { duration: 0.8, ease: 'back.out(1.7)', loops: false }, play: (t, o) => C.characterScaleRotate(t.character, o) }),
];

export const getAnimation = (id: string) => ANIMATIONS.find((a) => a.id === id);

/** Eases offered in the playground (any GSAP ease string works in code). */
export const EASES = [
	'none',
	'power1.out',
	'power2.out',
	'power3.out',
	'power2.in',
	'power2.inOut',
	'sine.inOut',
	'back.out(1.7)',
	'back.out(3)',
	'back.in(1.4)',
	'elastic.out(1, 0.45)',
	'bounce.out',
	'expo.out',
	'circ.out',
];
