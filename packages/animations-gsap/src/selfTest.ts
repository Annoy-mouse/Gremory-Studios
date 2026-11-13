// Self-test: runs every catalogue animation on fresh PixiJS objects and checks registration, movement, pause,
// restart, kill, reset and leaks. Used by the Storybook "Self test" story; call `runSelfTest()` anywhere in the browser.
import { Container, Graphics, Text } from 'pixi.js';

import { gsap, isGsapPixiRegistered, registerGsapPixi } from './register';
import { createAnimationScope, resetTarget, restPose, setRestPose, type RestPose } from './core';
import { ANIMATIONS, type AnimationTargets } from './catalog';

export type SelfTestResult = { name: string; ok: boolean; detail: string };

const box = () => {
	const c = new Container();
	c.addChild(new Graphics().rect(-40, -40, 80, 80).fill(0x3366ff));
	c.position.set(200, 200);
	return c;
};

const makeTargets = (): AnimationTargets => {
	const character = new Container();
	for (const label of ['body', 'head', 'armLeft', 'armRight']) {
		const part = new Graphics().rect(-10, -10, 20, 20).fill(0xff0000);
		part.label = label;
		character.addChild(part);
	}
	character.position.set(300, 300);
	const text = new Text({ text: 'BIG WIN' });
	text.position.set(250, 100);
	return { symbol: box(), symbols: [box(), box(), box()], overlay: box(), scene: box(), text, panel: box(), character };
};

const main = (t: AnimationTargets, kind: string): Container =>
	kind === 'symbols' ? t.symbols[0] : kind === 'wild' ? t.symbol : (t as unknown as Record<string, Container>)[kind];

const pose = (c: Container) => ({ ...restPose(c), tint: c.tint });
const now = (c: Container): RestPose & { tint: number } => ({
	x: c.x, y: c.y, scaleX: c.scale.x, scaleY: c.scale.y, rotation: c.rotation, alpha: c.alpha, tint: c.tint,
});
const same = (a: Record<string, number>, b: Record<string, number>) =>
	Object.keys(a).every((k) => Math.abs(a[k] - b[k]) < 1e-6);
const anyChildMoved = (c: Container, before: Map<Container, string>) =>
	[...before.entries()].some(([child, s]) => JSON.stringify(now(child)) !== s) || false;

export const runSelfTest = (): SelfTestResult[] => {
	const results: SelfTestResult[] = [];
	const add = (name: string, ok: boolean, detail: string) => results.push({ name, ok, detail });

	// registration
	registerGsapPixi();
	registerGsapPixi();
	const pixiPlugin = (gsap as unknown as { plugins?: Record<string, unknown> }).plugins?.pixi;
	add('Register GSAP + PixiPlugin (twice)', isGsapPixiRegistered() && !!pixiPlugin, isGsapPixiRegistered() ? 'registered once, second call ignored' : 'not registered');

	const baseline = gsap.globalTimeline.getChildren(true, true, true).length;

	for (const a of ANIMATIONS) {
		const t = makeTargets();
		const all: Container[] = [t.symbol, ...t.symbols, t.overlay, t.scene, t.text, t.panel, t.character, ...(t.character.children as Container[])];
		all.forEach(setRestPose);
		const target = main(t, a.target);
		const rest = pose(target);
		const children = new Map(all.map((c) => [c, JSON.stringify(now(c))]));
		const problems: string[] = [];
		try {
			const tl = a.play(t, { duration: 0.2 });
			if (!(tl instanceof gsap.core.Timeline) || !(tl.duration() > 0)) problems.push('no timeline');
			// sample two points: a swing can pass back through its rest pose exactly half way
			const moved = [0.3, 0.5].some((p) => {
				tl.pause().progress(p);
				return !same(rest, now(target)) || anyChildMoved(target, children);
			});
			if (!moved) problems.push('nothing moved at 30% or 50%');
			const frozen = tl.progress();
			if (!tl.paused() || tl.progress() !== frozen) problems.push('pause did not hold');
			tl.restart().pause();
			if (tl.progress() !== 0) problems.push('restart did not go back to the start');
			tl.kill();
			const left = all.reduce((n, c) => n + gsap.getTweensOf(c).length, 0);
			if (left > 0) problems.push(`${left} tweens left after kill`);
			all.forEach(resetTarget);
			if (!same(rest, pose(target))) problems.push('reset did not restore the rest pose');
		} catch (err) {
			problems.push(`error: ${(err as Error).message}`);
		}
		add(`${a.category}: ${a.name}`, problems.length === 0, problems.join('; ') || 'moves, pauses, restarts, kills, resets');
	}

	// scope: destroy kills everything it holds
	const scope = createAnimationScope();
	const t = makeTargets();
	ANIMATIONS.slice(0, 3).forEach((a) => scope.add(a.play(t, { repeat: -1 })));
	const held = scope.size;
	scope.destroy();
	const leftover = gsap.getTweensOf(t.symbol).length;
	add('Animation scope destroy', held === 3 && scope.size === 0 && leftover === 0, `held ${held}, after destroy ${scope.size} timelines and ${leftover} tweens`);

	const after = gsap.globalTimeline.getChildren(true, true, true).length;
	add('No leaks (GSAP global timeline back to baseline)', after <= baseline, `before ${baseline}, after ${after}`);
	return results;
};
