// The Christmas tree Scatter inside the Santa Paws game. Everything here reacts to real game events; nothing decides
// an outcome or delays the reels:
//   a Scatter lands            -> its tree lands; the chime follows the real landing order this spin (1st, 2nd, 3rd+)
//   the reels anticipate       -> (the game anticipates only when another Scatter can still land) every landed tree
//                                 anticipates and the anticipation music plays; it fades when the game's ends
//   the spin's grid is settled -> fewer than 3 Scatters on it: the trees calm down softly (resolve chime if anticipated)
//   freeSpinTrigger / retrigger animate the Scatters ('win') -> all trees celebrate together, bonus flourish
import type { Application, Container } from 'pixi.js';

import { getGameFrostFx } from '../frost/game';
import { anticipateTrees, calmTrees, celebrateTrees } from './group';
import { scatterAudio } from './audio';
import type { ScatterTree } from './ScatterTree';

const live = new Set<ScatterTree>();
let anticipated = false;
let batch: { trees: ScatterTree[]; waiters: (() => void)[] } | undefined;
let overlay: Container | undefined;

export const scatterGame = {
	/** the unmasked layer above the board that landed trees are drawn on (ScatterOverlay.svelte) */
	setOverlay(c: Container | undefined) {
		overlay = c;
	},
	get overlay() {
		return overlay && !overlay.destroyed ? overlay : undefined;
	},
	register(t: ScatterTree) {
		live.add(t);
		if (anticipated && t.state === 'idle') t.anticipate();
	},
	unregister(t: ScatterTree) {
		live.delete(t);
	},
	/** trees that are on screen, left to right */
	trees() {
		return [...live].filter((t) => !t.destroyed && t.parent).sort((a, b) => a.globalLetter().x - b.globalLetter().x);
	},
	/** a Scatter landed: `order` = Scatters landed so far this spin, including this one */
	landSound(order: number) {
		scatterAudio.land(order);
	},
	/** the game's reels started anticipating (another Scatter is possible) */
	anticipationStart() {
		if (anticipated) return;
		anticipated = true;
		anticipateTrees(scatterGame.trees().filter((t) => t.state !== 'celebrating'));
		scatterAudio.startAnticipation();
	},
	/** the game's anticipation ended (its reels stopped); the music fades, the trees wait for the outcome */
	anticipationEnd() {
		if (scatterAudio.anticipating) scatterAudio.stopAnticipation(false);
	},
	/** the opening grid has landed: with `scatters` (the real count on the grid) below 3 there is no bonus */
	spinSettled(scatters: number) {
		const wasAnticipating = anticipated;
		anticipated = false;
		if (scatters >= 3) return; // the trees keep glowing until the game shows the trigger
		if (scatterAudio.anticipating) scatterAudio.stopAnticipation(wasAnticipating);
		else if (wasAnticipating) scatterAudio.play('scatter_anticipation_resolve', 0.9);
		calmTrees(scatterGame.trees().filter((t) => t.state === 'anticipating' || t.state === 'excited'));
	},
	/**
	 * A tree was asked to show the trigger (symbol state 'win'). Trees asked in the same moment celebrate together
	 * (one flourish, golden energy travelling between them); resolves when the celebration has settled.
	 */
	celebrate(app: Application, t: ScatterTree): Promise<void> {
		return new Promise((resolve) => {
			if (!batch) {
				batch = { trees: [], waiters: [] };
				const b = batch;
				queueMicrotask(() => {
					batch = undefined;
					anticipated = false;
					const trees = b.trees.sort((x, y) => x.globalLetter().x - y.globalLetter().x);
					scatterAudio.bonus();
					celebrateTrees(trees, trees.length, getGameFrostFx(app)).then(() => b.waiters.forEach((w) => w()));
				});
			}
			batch.trees.push(t);
			batch.waiters.push(resolve);
		});
	},
};
