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
import { REEL_FRAME } from './santaArt';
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
		stateGame.santaScatterCount += 1;
		eventEmitter.broadcast({ type: 'santaScatterLand', count: stateGame.santaScatterCount });
		eventEmitter.broadcast({ type: 'soundScatterCounterIncrease' });
		eventEmitter.broadcast({
			type: 'soundOnce',
			name: SCATTER_LAND_SOUND_MAP[scatterLandIndex()],
		});
	}

	if (rawSymbol.name === 'M') {
		eventEmitter.broadcast({
			type: 'soundOnce',
			name: 'sfx_multiplier_landing',
		});
	}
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
	bonusTier: undefined as BonusTier | undefined,
	// Santa Paws scene: Scatters landed this spin (the Akita's reactions), and the near-miss light flicker
	santaScatterCount: 0,
	scatterLightsOff: false,
});

/**
 * How tall the Gremory HUD is (components-ui-html/src/hud/GremoryHud.svelte), in CSS px from the bottom of the window,
 * spin button included. Mirrors its --hud-gap, --hud-bar-h and --hud-spin breakpoints; update both together.
 */
const hudHeightPx = (width: number, height: number) => {
	if (height <= 500 && width > height) return 8 + 62 + 2 * 10; // phones on their side
	if (width < 600) return 8 + 156; // phones: two rows
	if (width < 900) return 12 + 78 + 2 * 9;
	return 12 + 78 + 2 * 14;
};

/**
 * BoardStage fitting per layout. The painted reel frame is much bigger than the 600 x 400 board, so the frame, the board
 * and everything drawn around it are scaled together to fit between the top of the window and the HUD.
 * top: gap above the frame; roomAbove: space kept above it for the Akita and the gift (portrait and tablet stand them on
 * top of the frame); maxScale: largest the stage gets.
 */
const BOARD_STAGE = {
	desktop: { maxScale: 0.8, top: 10, roomAbove: 120 }, // room above the frame for the Akita and the gift
	landscape: { maxScale: 0.85, top: 8, roomAbove: 120 },
	tablet: { maxScale: 0.85, top: 10, roomAbove: 170 },
	portrait: { maxScale: 0.9, top: 10, roomAbove: 170 },
} as const;

const boardStage = () => {
	const main = stateLayoutDerived.mainLayout();
	const canvas = stateLayoutDerived.canvasSizes();
	const option = BOARD_STAGE[stateLayoutDerived.layoutType()];
	// the canvas fills the window, so the letterbox around the main layout can be used too
	const extraX = Math.max(0, (canvas.width / main.scale - main.width) / 2);
	const extraY = Math.max(0, (canvas.height / main.scale - main.height) / 2);
	const top = -extraY + option.top + option.roomAbove;
	const bottom = main.height + extraY - (hudHeightPx(canvas.width, canvas.height) + 8) / main.scale;
	const frame = REEL_FRAME.bounds;
	const scale = Math.max(
		0.3,
		Math.min(
			option.maxScale,
			(bottom - top) / (frame.bottom - frame.top),
			(main.width + 2 * extraX - 20) / (frame.right - frame.left),
		),
	);
	// centre the frame (not the board) in the free band
	const y = (top + bottom) / 2 - ((frame.top + frame.bottom) / 2) * scale;
	return { scale, y };
};

/**
 * x, y: the board's centre in the main layout. scale: BoardStage's scale (the board, its frame and the scene around it).
 * width, height, pivot: the board in BoardStage units (600 x 400), as before.
 */
const boardLayout = () => {
	const stage = boardStage();
	return {
		x: stateLayoutDerived.mainLayout().width * 0.5,
		y: stage.y,
		scale: stage.scale,
		anchor: { x: 0.5, y: 0.5 },
		pivot: { x: BOARD_SIZES.width / 2, y: BOARD_SIZES.height / 2 },
		...BOARD_SIZES,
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
	boardLayout,
	boardRaw,
	tumbleBoardCombined,
	scatterLandIndex,
	enhancedBoard,
	getWinLevelDataByWinLevelAlias,
};
