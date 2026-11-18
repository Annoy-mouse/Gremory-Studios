import _ from 'lodash';
import type { Tween } from 'svelte/motion';

import { stateBet } from 'state-shared';
import { createEnhanceBoard, createReelForCascading } from 'utils-slots';
import { createGetWinLevelDataByWinLevelAlias } from 'utils-shared/winLevel';

import type { GameType, RawSymbol, SymbolState } from './types';
import { stateLayoutDerived } from './stateLayout';
import { winLevelMap } from './winLevelMap';
import { eventEmitter } from './eventEmitter';
import { countOpen, openingMask, POSITIONS } from './soulBoard';
import type { HeldSoul } from './soulFeature';
import {
	SYMBOL_SIZE,
	BOARD_SIZES,
	INITIAL_BOARD,
	BOARD_DIMENSIONS,
	SPIN_OPTIONS_DEFAULT,
	SPIN_OPTIONS_FAST,
	INITIAL_SYMBOL_STATE,
	SCATTER_LAND_SOUND_MAP,
} from './constants';

const onSymbolLand = ({ rawSymbol }: { rawSymbol: RawSymbol }) => {
	if (rawSymbol.name === 'S') {
		eventEmitter.broadcast({ type: 'soundScatterCounterIncrease' });
		eventEmitter.broadcast({
			type: 'soundOnce',
			name: SCATTER_LAND_SOUND_MAP[scatterLandIndex()],
		});
	}

	// (the sample's Wild landing sound is gone: Soul Collector has no Wild symbol)
};

const board = _.range(BOARD_DIMENSIONS.x).map((reelIndex) => {
	const reel = createReelForCascading({
		reelIndex,
		symbolHeight: SYMBOL_SIZE,
		initialSymbols: INITIAL_BOARD[reelIndex],
		initialSymbolState: INITIAL_SYMBOL_STATE,
		onReelStopping: () => {
			eventEmitter.broadcast({
				type: 'soundOnce',
				name: 'sfx_reel_stop_1',
				forcePlay: !stateBet.isTurbo,
			});
		},
		onSymbolLand,
	});

	reel.reelState.spinOptions = () =>
		reel.reelState.spinType === 'fast' ? SPIN_OPTIONS_FAST : SPIN_OPTIONS_DEFAULT;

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
	// [reel][row]: which of the 98 positions are open. A round starts on the opening 30 (soulBoard.ts);
	// winning clusters, Golden Souls and some features open more. Locked positions are see-through.
	unlocked: openingMask(),
	// the round so far, in the math's own terms (bookEventHandlerMap.ts keeps these up to date)
	mathBoard: null as (string | null)[][] | null,
	scatterCount: 0,
	heavenWin: 0, // x100, from clusters mostly above the Earth row (picks Mega/Epic's Heaven or Hell version)
	hellWin: 0,
	feature: undefined as string | undefined,
	winScene: undefined as 'heaven' | 'hell' | undefined, // for the Heaven / Hell Mega and Epic art
	// features (soulFeature.ts): a hold-and-win on the open cells
	featureActive: false,
	souls: {} as Record<string, HeldSoul>, // key "row,col" (math positions)
	banked: 0, // x100 bet, Black Soul totals
	spinsLeft: 0,
	scatterPositions: [] as [number, number][], // fixed Scatters, math [row, col]
	// base-game anticipation (BoardAnticipation.svelte): the Scatters on the board once 2 or more have
	// landed and no feature has started yet; 0 = none
	anticipation: 0,
});

const isUnlocked = (reel: number, row: number) => stateGame.unlocked[reel]?.[row] ?? false;
const isFullGrid = () => countOpen(stateGame.unlocked) === POSITIONS;

// Portrait: the HTML control bar covers about the bottom 230 units of the main layout, and the
// Scatter meter and the cascade / feature plaque need about 130 above the board, so the board sits in what is left.
const PORTRAIT_TOP = 130;
const PORTRAIT_BOTTOM_BAR = 230;
const WIDE_BOTTOM_BAR = 0.145;
const boardCentreY = () => {
	const height = stateLayoutDerived.mainLayout().height;
	// Desktop / landscape: the control bar covers about the bottom 14% of the screen. The 14-row board
	// is centred in what is left above it, so the bottom row is never under the bar.
	if (stateLayoutDerived.layoutType() !== 'portrait') return (height * (1 - WIDE_BOTTOM_BAR)) / 2;
	const free = height - PORTRAIT_TOP - PORTRAIT_BOTTOM_BAR - BOARD_SIZES.height;
	return PORTRAIT_TOP + Math.max(0, free) / 2 + BOARD_SIZES.height / 2;
};

const boardLayout = () => ({
	x: stateLayoutDerived.mainLayout().width * 0.5,
	y: boardCentreY(),
	anchor: { x: 0.5, y: 0.5 },
	pivot: { x: BOARD_SIZES.width / 2, y: BOARD_SIZES.height / 2 },
	...BOARD_SIZES,
});

// Where the feature plaque (and the spins orb on its left end) sits. Phone: above the board.
// Desktop / landscape: the board fills the height, so the plaque goes to the right of it, at the top.
const PLAQUE_W = SYMBOL_SIZE * 6.6;
const PLAQUE_H = SYMBOL_SIZE * 1.15;
const ORB_R = SYMBOL_SIZE * 1.1;
const plaqueLayout = () => {
	const b = boardLayout();
	if (stateLayoutDerived.layoutType() === 'portrait')
		return { x: b.x, y: b.y - b.height / 2 - PLAQUE_H * 0.75 };
	return {
		x: b.x + b.width / 2 + SYMBOL_SIZE * 0.7 + ORB_R * 0.55 + PLAQUE_W / 2,
		y: b.y - b.height / 2 + ORB_R + 6,
	};
};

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
	isUnlocked,
	isFullGrid,
	boardLayout,
	plaqueLayout,
	boardRaw,
	tumbleBoardCombined,
	scatterLandIndex,
	enhancedBoard,
	getWinLevelDataByWinLevelAlias,
};
