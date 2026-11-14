// A round left open on the RGS when the game reloads (Stake: it must be restorable). ResumeBet.svelte fills
// `resumePrompt` and waits; the HUD (EngineHud `resume`) shows Resume / Skip to result and calls back here.
import _ from 'lodash';

import type { HudResume } from 'components-ui-html';

import type { Bet, BookEvent } from './typesBookEvent';

export const resumeState = $state({ prompt: null as HudResume | null });

/**
 * Skip to the result: the same round, shortened to its ending - the bonus tier, the final running total, the
 * free-spins outro counting up the real total, and the round's final event. Nothing is replayed (no trigger intro
 * waiting for a tap); the payout is the book's own, and the round is then closed through the RGS as usual.
 * Base-game rounds keep their final win events. Returns the shortened bet and the last grid to show under it.
 */
export const skipToResult = (bet: Bet): { bet: Bet; lastReveal?: BookEvent } => {
	const state = bet.state;
	const end = _.findLastIndex(state, (e) => e?.type === 'freeSpinEnd');
	const from = end >= 0 ? end : _.findLastIndex(state, (e) => e?.type === 'setTotalWin');
	if (from < 0) return { bet };
	const before = state.slice(0, from);
	const keep = [
		_.findLast(before, (e) => e?.type === 'bonusStart'),
		_.findLast(before, (e) => e?.type === 'setTotalWin'),
		...state.slice(from),
	].filter(Boolean) as BookEvent[];
	return {
		bet: { ...bet, state: keep, event: '0' } as Bet,
		lastReveal: _.findLast(before, (e) => e?.type === 'reveal') as BookEvent | undefined,
	};
};
