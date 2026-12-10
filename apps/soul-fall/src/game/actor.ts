import _ from 'lodash';

import { stateBet } from 'state-shared';
import { createPrimaryMachines, createIntermediateMachines, createGameActor } from 'utils-xstate';

import type { Bet } from './typesBookEvent';
import { stateXstateDerived } from './stateXstate';
import { playBet, convertTorResumableBet } from './utils';
import { stateGame, stateGameDerived } from './stateGame.svelte';
import { maskFromBoard, toEngineBoard } from './soulBoard';

const primaryMachines = createPrimaryMachines<Bet>({
	// If the snapshot can't be built, play the rest of the round from where the RGS says it is rather
	// than leaving the round open (an open round blocks every new spin with ERR_BE).
	onResumeGameActive: (betToResume) => {
		try {
			return convertTorResumableBet(betToResume);
		} catch (error) {
			console.error('resume: could not rebuild the round, ending it as is', error);
			return { ...betToResume, state: [] };
		}
	},
	onResumeGameInactive: (betToResume) => {
		// show the round's last board (its reveal, or the last cascade) with its open positions
		const reveal = _.findLast(betToResume.state, (e) => e?.type === 'reveal');
		const last = _.findLast(
			betToResume.state,
			(e) => e?.type === 'reveal' || e?.type === 'cascade',
		);
		if (reveal?.type === 'reveal' && (last?.type === 'reveal' || last?.type === 'cascade')) {
			stateGame.unlocked = maskFromBoard(last.board);
			stateGameDerived.enhancedBoard.settle(toEngineBoard(last.board));
		}
	},
	onNewGameStart: async () => {
		if ((stateBet.isTurbo && stateXstateDerived.isAutoBetting()) || stateBet.isSpaceHold) return;
		stateBet.winBookEventAmount = 0;
		await stateGameDerived.enhancedBoard.preSpin({});
	},
	onNewGameError: () => stateGameDerived.enhancedBoard.settle(),
	// A presentation error must not stop the round from ending: endGame (end-round) only runs after
	// this resolves, and a round left open makes the next spin fail with ERR_BE.
	onPlayGame: async (bet) => {
		try {
			await playBet(bet);
		} catch (error) {
			console.error('playBet failed; ending the round anyway', error);
		}
	},
	// Decides when end-round is called (README FAQ: bonusWin rounds end after they play, so they can be
	// resumed). The sample counted reveals; a Soul Fall feature round has one reveal and a freegame_trigger.
	checkIsBonusGame: (bet) => bet.state.some((e) => e?.type === 'freegame_trigger'),
});

const intermediateMachines = createIntermediateMachines(primaryMachines);

export const gameActor = createGameActor(intermediateMachines);
