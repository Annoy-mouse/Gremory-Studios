// A round left open on the RGS when the game reloads (Stake: it must be restorable). ResumeBet.svelte fills
// `resumePrompt` and waits; the HUD (EngineHud `resume`) shows Resume / Skip to result and calls back here.
import _ from 'lodash';

import type { HudResume } from 'components-ui-html';

import type { Bet, BookEvent } from './typesBookEvent';

export const resumeState = $state({ prompt: null as HudResume | null });

/**
 * Skip to the result: the same round, shortened to its ending (the final total and the round's last
 * events). The payout is the book's own, and the round is then closed through the RGS as usual. Returns
 * the shortened bet and the last board to show under it.
 *
 * Soul Fall: a round with a feature has one reveal followed by `freegame_trigger` / `featureSpin`
 * events. TODO(adapter step 4): keep the feature's ending (prism_resolution, Feature End plate) once
 * step 2 presents features.
 */
export const skipToResult = (bet: Bet): { bet: Bet; lastBoard?: (string | null)[][] } => {
	const state = bet.state;
	const from = _.findLastIndex(state, (e) => e?.type === 'setTotalWin');
	if (from < 0) return { bet };
	const before = state.slice(0, from);
	const lastBoard = _.findLast(before, (e) => e?.type === 'cascade' || e?.type === 'reveal') as
		| Extract<BookEvent, { type: 'cascade' | 'reveal' }>
		| undefined;
	return {
		bet: { ...bet, state: state.slice(from), event: '0' } as Bet,
		lastBoard: lastBoard?.board,
	};
};
