import _ from 'lodash';
import type { Tween } from 'svelte/motion';

import { stateBet } from 'state-shared';
import { createEnhanceBoard, createReelForCascading } from 'utils-slots';
import { createGetWinLevelDataByWinLevelAlias } from 'utils-shared/winLevel';

import type { GameType, RawSymbol, SymbolState } from './types';
import type { BonusTier } from './typesBookEvent';
import { stateLayoutDerived } from './stateLayout';
import { winLevelMap } from './winLevelMap';
import { eventEmitter } from './eventEmitter';
import { scatterGame } from '../scatter/game';
import { trainGame } from '../train/game';
import {
	SYMBOL_SIZE,
	BOARD_SIZES,
	INITIAL_BOARD,
	BOARD_DIMENSIONS,
	SPIN_OPTIONS_DEFAULT,
	SPIN_OPTIONS_FAST,
	INITIAL_SYMBOL_STATE,
	DROP_IN_MODE,
	ANTICIPATION,
	anticipationMultiplier,
} from './constants';

/** `tumble`: a symbol settling after a tumble slide (not a new landing); `symbolIndexOfBoard`: its row (-1 and 4 are
 * the hidden padding rows above and below the grid) */
const onSymbolLand = ({
	rawSymbol,
	tumble,
	symbolIndexOfBoard,
}: {
	rawSymbol: RawSymbol;
	tumble?: boolean;
	symbolIndexOfBoard?: number;
}) => {
	// the bonus train: the third Scatter landing on the visible grid this reveal sends it to the centre (src/train)
	const visible = symbolIndexOfBoard === undefined || (symbolIndexOfBoard >= 0 && symbolIndexOfBoard < BOARD_DIMENSIONS.y);
	if (visible) trainGame.land(rawSymbol.name === 'S', tumble);
	// Scatters never arrive in refills: one sliding down after a tumble is not a new landing (no chime, no count)
	if (rawSymbol.name === 'S' && !tumble) {
		eventEmitter.broadcast({ type: 'soundScatterCounterIncrease' });
		// the Christmas tree's own chime, by landing order this spin (src/scatter)
		scatterGame.landSound(stateGame.scatterCounter);
	}

	if (rawSymbol.name === 'M') {
		eventEmitter.broadcast({
			type: 'soundOnce',
			name: 'sfx_multiplier_landing',
		});
	}
};

// Landing sound. Row-by-row drop-in: one thunk per row, as the row's first (leftmost) symbol lands, rising from
// the bottom row (stop 1) to the top row (stop 4). Otherwise (classic / one-by-one, and turbo): one thunk per reel.
const ROW_STOP_SOUNDS = ['sfx_reel_stop_4', 'sfx_reel_stop_3', 'sfx_reel_stop_2', 'sfx_reel_stop_1'] as const;
const rowLandingSound = (reelIndex: number) => DROP_IN_MODE === 'rows' && !stateBet.isTurbo && board[reelIndex]?.reelState.spinType !== 'fast';

// this spin's anticipation per reel (the reveal's anticipation values, 0 = none), set before the reels spin
let anticipationLevels: number[] = [];
export const setAnticipationLevels = (levels: number[] | undefined) => (anticipationLevels = levels ?? []);

const board = _.range(BOARD_DIMENSIONS.x).map((reelIndex) => {
	const reel = createReelForCascading({
		reelIndex,
		symbolHeight: SYMBOL_SIZE,
		initialSymbols: INITIAL_BOARD[reelIndex],
		initialSymbolState: INITIAL_SYMBOL_STATE,
		onReelStopping: () => {
			if (rowLandingSound(reelIndex)) return;
			eventEmitter.broadcast({
				type: 'soundOnce',
				name: 'sfx_reel_stop_1',
				forcePlay: !stateBet.isTurbo,
			});
		},
		onSymbolLand: (args) => {
			onSymbolLand(args);
			const row = args.symbolIndexOfBoard ?? -1;
			if (reelIndex === 0 && row >= 0 && row < ROW_STOP_SOUNDS.length && rowLandingSound(reelIndex)) {
				eventEmitter.broadcast({ type: 'soundOnce', name: ROW_STOP_SOUNDS[row], forcePlay: true });
			}
		},
	});

	reel.reelState.spinOptions = () => {
		if (reel.reelState.spinType === 'fast') return SPIN_OPTIONS_FAST;
		// anticipated reels hold longer the further the anticipation has gone (ANTICIPATION in constants.ts)
		const level = anticipationLevels[reelIndex] ?? 0;
		if (level > 0) {
			return {
				...SPIN_OPTIONS_DEFAULT,
				reelPaddingMultiplierAnticipated: anticipationMultiplier(level),
				// one symbol at a time, so the Scatter's arrival builds
				symbolFallInInterval: ANTICIPATION.symbolGap,
			};
		}
		return SPIN_OPTIONS_DEFAULT;
	};

	return reel;
});

export type Reel = (typeof board)[number];
export type ReelSymbol = Reel['reelState']['symbols'][number];

export type TumbleSymbol = {
	symbolY: Tween<number>;
	rawSymbol: RawSymbol;
	symbolState: SymbolState;
	oncomplete: () => void;
};

export type MultiplierSymbol = {
	initX: number;
	initY: number;
	symbolX: Tween<number>;
	symbolY: Tween<number>;
	rawSymbol: RawSymbol;
	symbolState: SymbolState;
	oncomplete: () => void;
};

export const stateGame = $state({
	board,
	gameType: 'basegame' as GameType,
	tumbleBoardAdding: [] as TumbleSymbol[][],
	tumbleBoardBase: [] as TumbleSymbol[][],
	multiplierBoard: [] as (MultiplierSymbol | undefined)[][],
	scatterCounter: 0,
	bonusTier: undefined as BonusTier | undefined,
});

const boardLayout = () => ({
	x: stateLayoutDerived.mainLayout().width * 0.5,
	y: stateLayoutDerived.mainLayout().height * 0.5,
	anchor: { x: 0.5, y: 0.5 },
	pivot: { x: BOARD_SIZES.width / 2, y: BOARD_SIZES.height / 2 },
	...BOARD_SIZES,
});

const boardRaw = () =>
	board.map((reel) => reel.reelState.symbols.map((reelSymbol) => reelSymbol.rawSymbol));

const tumbleBoardCombined = () => {
	const tumbleBoardCombined = stateGame.tumbleBoardBase.map((tumbleReelBase, reelIndex) => {
		const tumbleReelAdding = stateGame.tumbleBoardAdding[reelIndex] ?? [];
		return [...tumbleReelAdding, ...tumbleReelBase];
	});

	return tumbleBoardCombined;
};

const scatterLandIndex = () => {
	if (stateGame.scatterCounter > 5) return 5;
	if (stateGame.scatterCounter < 1) return 1;
	return stateGame.scatterCounter as 1 | 2 | 3 | 4 | 5;
};

const { enhanceBoard } = createEnhanceBoard();
const enhancedBoard = enhanceBoard({ board: stateGame.board });

// win levels

export const { getWinLevelDataByWinLevelAlias } = createGetWinLevelDataByWinLevelAlias({
	winLevelMap,
});

export const stateGameDerived = {
	onSymbolLand,
	boardLayout,
	boardRaw,
	tumbleBoardCombined,
	scatterLandIndex,
	enhancedBoard,
	getWinLevelDataByWinLevelAlias,
};
