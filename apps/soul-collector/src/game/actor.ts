import _ from 'lodash';

import { stateBet } from 'state-shared';
import { createPrimaryMachines, createIntermediateMachines, createGameActor } from 'utils-xstate';

import type { Bet } from './typesBookEvent';
import { stateXstateDerived } from './stateXstate';
import { playBet, convertTorResumableBet } from './utils';
import { stateGame, stateGameDerived } from './stateGame.svelte';
import { maskFromBoard, toEngineBoard } from './soulBoard';

const primaryMachines = createPrimaryMachines<Bet>({
	onResumeGameActive: (betToResume) => convertTorResumableBet(betToResume),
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
	onPlayGame: async (bet) => await playBet(bet),
	// Decides when end-round is called (README FAQ: bonusWin rounds end after they play, so they can be
	// resumed). The sample counted reveals; a Soul Collector feature round has one reveal and a freegame_trigger.
	checkIsBonusGame: (bet) => bet.state.some((e) => e?.type === 'freegame_trigger'),
});

const intermediateMachines = createIntermediateMachines(primaryMachines);

export const gameActor = createGameActor(intermediateMachines);
