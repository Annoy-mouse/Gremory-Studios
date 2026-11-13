// Grouped wins: every winning group plays as one choreographed event. A cold energy pulse travels through the
// group in its connection order; each symbol starts its own win a moment after the previous one, so the cracks,
// breaks and shatters overlap into one wave. Groups in the same result play together with a small offset.
//
// The game passes the positions its result says won (in connection order); this never decides what won.
import { gsap } from 'gsap';
import { Sprite } from 'pixi.js';

import { LOOK, WIN } from './config';
import type { FrostFx, FrostSymbol } from './FrostSymbol';

/** symbols of one winning group, in the order the connection runs */
export type WinGroup = FrostSymbol[];

const pulse = (fx: FrostFx, from: FrostSymbol, to: FrostSymbol) => {
	const a = fx.layer.toLocal(from.toGlobal({ x: 0, y: 0 }));
	const b = fx.layer.toLocal(to.toGlobal({ x: 0, y: 0 }));
	const bolt = new Sprite(fx.tex.streak);
	bolt.anchor.set(1, 0.5);
	bolt.blendMode = 'add';
	bolt.tint = LOOK.crackTint;
	bolt.alpha = 0;
	bolt.rotation = Math.atan2(b.y - a.y, b.x - a.x);
	const len = Math.hypot(b.x - a.x, b.y - a.y);
	bolt.scale.set(len / 128, Math.max(1, len / 90));
	fx.layer.addChild(bolt);
	const tl = gsap.timeline({ onComplete: () => bolt.destroy() });
	tl.fromTo(bolt, { x: a.x, y: a.y }, { x: b.x, y: b.y, duration: WIN.pulseStagger * 1.6, ease: 'power1.inOut' })
		.to(bolt, { alpha: 0.9, duration: WIN.pulseStagger * 0.5 }, 0)
		.to(bolt, { alpha: 0, duration: WIN.pulseStagger * 0.8 }, WIN.pulseStagger * 0.9);
	return tl;
};

/**
 * Play every winning group together. Resolves when all symbols have finished (their cells are then clear).
 * Each symbol appears at most once even if listed in several groups.
 */
export const playGroupWins = (groups: WinGroup[], fx: FrostFx) => {
	const master = gsap.timeline();
	const used = new Set<FrostSymbol>();
	groups.forEach((group, gi) => {
		const start = gi * WIN.groupOffset;
		const members = group.filter((s) => !used.has(s) && !s.cleared);
		members.forEach((s, i) => {
			used.add(s);
			master.add(s.win(), start + i * WIN.pulseStagger);
			if (i > 0) master.add(pulse(fx, members[i - 1], s), start + (i - 1) * WIN.pulseStagger);
		});
	});
	return master;
};
