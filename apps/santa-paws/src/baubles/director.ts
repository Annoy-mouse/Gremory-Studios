// Synchronised bauble animation (Wilds and Multiplier Wilds alike).
//
// Baubles asked to do the same thing in the same moment (the same frame - e.g. the game animating every winning
// symbol, or releasing all used multipliers) form one group. The group plays from ONE master GSAP timeline: each
// bauble's own (identical, deterministic) timeline is added to the master at time 0, so they share one clock - they
// spin, slow, reveal, beat and fall together, with no drift. Baubles that land at different moments (reel by reel)
// keep their real landing moment; each of those landings is its own group.
//
// Sound is played once per group (never ten stacked copies), through baubleAudio's mixing rules.
import { gsap } from 'gsap';

import { baubleAudio } from './audio';
import type { Bauble } from './Bauble';

type Action = 'land' | 'heartbeat' | 'fall';
type Pending = { baubles: Bauble[]; waiters: (() => void)[] };

const pending = new Map<Action, Pending>();
/** the master timelines currently playing (Storybook and tests can inspect / speed them) */
export const activeGroups = new Set<gsap.core.Timeline>();

const flush = (action: Action) => {
	const p = pending.get(action);
	pending.delete(action);
	if (!p) return;
	// left to right, so alternating tilt directions read naturally
	const group = p.baubles.filter((b) => !b.destroyed).sort((a, b) => a.getGlobalPosition().x - b.getGlobalPosition().x);
	const master = gsap.timeline({ paused: true });
	const finishers: (() => void)[] = [];
	group.forEach((b, i) => {
		// each bauble's timeline is built paused; un-pause it as it joins the master so the master's clock drives it
		if (action === 'land') master.add(b.landTimeline().paused(false), 0);
		else if (action === 'heartbeat') master.add(b.heartbeatTimeline(), 0);
		else {
			const tl = b.fallTimeline(i % 2 === 0 ? 1 : -1);
			if (tl) {
				master.add(tl.paused(false), 0);
				finishers.push(() => b.finishFall());
			}
		}
	});
	if (group.length) {
		if (action === 'land') {
			baubleAudio.land();
			master.call(() => baubleAudio.reveal(), [], 0.75);
		} else if (action === 'fall' && finishers.length) baubleAudio.fall(finishers.length);
	}
	master.eventCallback('onComplete', () => {
		finishers.forEach((f) => f());
		activeGroups.delete(master);
		p.waiters.forEach((w) => w());
	});
	activeGroups.add(master);
	master.play();
};

const request = (action: Action, b: Bauble): Promise<void> =>
	new Promise((resolve) => {
		let p = pending.get(action);
		if (!p) {
			p = { baubles: [], waiters: [] };
			pending.set(action, p);
			queueMicrotask(() => flush(action));
		}
		if (!p.baubles.includes(b)) p.baubles.push(b);
		p.waiters.push(resolve);
	});

export const baubleDirector = {
	/** land, globe-spin, reveal, heartbeat: resolves when the group has settled (the baubles then hold) */
	land: (b: Bauble) => request('land', b),
	/** the two-beat heartbeat of the lettering (the game is using this bauble) */
	heartbeat: (b: Bauble) => request('heartbeat', b),
	/** let go and fall off the screen: resolves when the whole group has left and been cleaned up */
	fall: (b: Bauble) => request('fall', b),
	/** play several baubles' action together explicitly (Storybook, or a caller that already has the group) */
	group(action: Action, baubles: Bauble[]) {
		return Promise.all(baubles.map((b) => request(action, b))).then(() => undefined);
	},
};
