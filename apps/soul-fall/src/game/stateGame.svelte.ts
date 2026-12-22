import _ from 'lodash';
import type { Tween } from 'svelte/motion';

import { stateBet } from 'state-shared';
import { createEnhanceBoard, createReelForCascading } from 'utils-slots';
import { createGetWinLevelDataByWinLevelAlias } from 'utils-shared/winLevel';

import type { GameType, RawSymbol, SymbolState } from './types';
import { stateLayoutDerived } from './stateLayout';
import { winLevelMap } from './winLevelMap';
import { eventEmitter } from './eventEmitter';
import { countOpen, openingMask, POSITIONS, ROWS, COLS, OPEN_COLS } from './soulBoard';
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

	// (the sample's Wild landing sound is gone: Soul Fall has no Wild symbol)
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
	roundPayout: 0, // x100 bet, the round's win so far in the base game (runningRoundPayout); the HUD adds the feature's on top
	heavenWin: 0, // x100, from clusters mostly above the Earth row (picks Mega/Epic's Heaven or Hell version)
	hellWin: 0,
	feature: undefined as string | undefined,
	winScene: undefined as 'heaven' | 'hell' | undefined, // for the Heaven / Hell Mega and Epic art
	// features (soulFeature.ts): a hold-and-win on the open cells
	featureActive: false,
	introShowing: false, // a feature's intro scene is up (it has its own Angel and Demon)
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
// cascade / spins vial needs about 130 above the board, so the board sits in what is left.
const PORTRAIT_TOP = 130;
const PORTRAIT_BOTTOM_BAR = 230;
const WIDE_BOTTOM_BAR = 0.145;
// The board is as big as the screen allows (Jessica, 2026-12-15: "expand the board as much as possible ... make
// the ui transparent"): the control bar is faint (Game.svelte) and the board may run behind it, so the camera
// only keeps this share of the screen's height clear at the bottom on a wide screen.
const BOARD_BOTTOM_CLEAR = 0.02;
const ZOOM_MAX = 3.2;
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

// Where the spins vial sits during a feature. Phone: above the board, centred. Desktop / landscape: the
// board fills the height, so the vial goes to the right of it, level with the top of the rows in view.
const VIAL_W = SYMBOL_SIZE * 0.85;
const VIAL_H = SYMBOL_SIZE * 1.45;
const VIAL_GAP = SYMBOL_SIZE * 0.5; // between the board and the vial on a wide screen
const VIAL_SIDE = VIAL_GAP + VIAL_W; // the room the vial takes beside the board
const plaqueLayout = () => {
	const b = boardLayout();
	if (portal()) {
		// the portal board: right of the board on screen (past the last open row in board space), level
		// with the board's top edge on screen (its last open column)
		const { bottom } = viewRows();
		const cols = seventhOpen() ? COLS : OPEN_COLS;
		return {
			x: b.x - b.width / 2 + cols * SYMBOL_SIZE - VIAL_H / 2 - 6,
			y: b.y - b.height / 2 + (bottom + 1) * SYMBOL_SIZE + VIAL_GAP + VIAL_W / 2,
		};
	}
	if (stateLayoutDerived.layoutType() === 'portrait')
		return { x: b.x, y: b.y - b.height / 2 - VIAL_H / 2 - 6 }; // the vial clears the top row
	// wide screen: beside the board, level with the top of the rows in view (the camera zooms in on them)
	return {
		x: b.x + b.width / 2 + VIAL_GAP + VIAL_W / 2,
		y: b.y - b.height / 2 + viewRows().top * SYMBOL_SIZE + VIAL_H / 2 + 6,
	};
};

// The cascade multiplier plaque (CascadePlaque.svelte), base game only: above the rows in view on
// screen. The phone already keeps room there (padTop, the vial's room in a feature); on the portal
// board the board fills the height, so the base game keeps a band free above it (CASCADE_ROOM).
export const CASCADE_H = SYMBOL_SIZE * 0.62; // the strip's painted height
const CASCADE_GAP = SYMBOL_SIZE * 0.1;
const CASCADE_ROOM = CASCADE_H + CASCADE_GAP;
const cascadePlaqueLayout = () => {
	const b = boardLayout();
	const left = b.x - b.width / 2;
	const boardTop = b.y - b.height / 2;
	const { top, bottom } = viewRows();
	if (portal()) {
		// screen up is the board's +x: past the last open column, centred on the rows in view
		return {
			x: left + OPEN_COLS * SYMBOL_SIZE + CASCADE_GAP + CASCADE_H / 2,
			y: boardTop + ((top + bottom + 1) / 2) * SYMBOL_SIZE,
		};
	}
	// the phone: in the room above the rows, clear of the x8 plaque's flames (drawn 1.45x there)
	return { x: b.x, y: boardTop + top * SYMBOL_SIZE - SYMBOL_SIZE * 0.6 - CASCADE_H * 0.73 };
};

// --- the camera -----------------------------------------------------------------------------------
// The layout keeps room for all 14 rows, which left the base game's five rows tiny. So the base game is
// zoomed in on the rows that are open (growing as cells unlock). In a feature a wide screen does the
// same, with the spins vial beside the board in the frame, so a feature that uses five rows fills the
// screen and the view pulls back as Heaven and Hell open. A phone shows the whole board in a feature:
// it is as wide as the screen there, so zooming would gain nothing.
// Camera.svelte applies this to everything board-related; backgrounds and overlays stay put.
const inFeature = () => stateGame.featureActive || stateGame.gameType === 'freegame';
/** the rows in view: the open ones, or all of them in a feature on a phone */
const viewRows = () => {
	if (inFeature() && stateLayoutDerived.layoutType() === 'portrait')
		return { top: 0, bottom: ROWS - 1 };
	let top = ROWS;
	let bottom = -1;
	for (const reel of stateGame.unlocked)
		reel.forEach((open, row) => {
			if (!open) return;
			top = Math.min(top, row);
			bottom = Math.max(bottom, row);
		});
	return bottom < 0 ? { top: 0, bottom: ROWS - 1 } : { top, bottom };
};
// --- the portal board (wide screens) ------------------------------------------------------------
// On desktop and phone landscape the board lies on its side: Heaven on the left, Hell on the right and
// the Earth row a portal down the middle. The board itself is unchanged (cells, neighbours and the math
// are the same); the camera turns it a quarter turn and every symbol is turned back upright. The 7th
// column (Six to Heaven only) becomes a row along the top, out of view until it opens.
const PORTAL_WIDE = true;
const portal = () =>
	PORTAL_WIDE && ['desktop', 'landscape'].includes(stateLayoutDerived.layoutType());
/** the turn the camera gives the board, and the turn a symbol needs to stand upright again */
const PORTAL_TURN = -Math.PI / 2;
const uprightTurn = () => (portal() ? -PORTAL_TURN : 0);
const seventhOpen = () => stateGame.unlocked[COLS - 1]?.some(Boolean) ?? false;
// The Angel and the Demon stand beside the board in the base game (BaseCharacters.svelte). As the board
// opens wider the camera would fill the screen with it and they would stand over symbols, so the base
// game keeps a lane free at each side of the screen for them (Jessica, 2026-12-14); they fit themselves
// to whatever room is left (boardSpan). In a feature they step out, so the board has the full width.
const CHARACTER_LANE = 0.13; // a share of the screen's width, each side
const characterLane = () =>
	portal() && !inFeature() ? stateLayoutDerived.mainLayout().width * CHARACTER_LANE : 0;
const PORTAL_PAD = SYMBOL_SIZE * 0.25;
const cameraPortal = () => {
	const main = stateLayoutDerived.mainLayout();
	const board = boardLayout();
	const { top, bottom } = viewRows();
	const left = board.x - board.width / 2;
	const boardTop = board.y - board.height / 2;
	const cols = seventhOpen() ? COLS : OPEN_COLS;
	const pad = PORTAL_PAD;
	// in a feature the spins vial sits right of the board on screen, so the frame makes room for it
	const extra = inFeature() ? VIAL_SIDE : 0;
	// in the base game the cascade plaque sits above the board on screen (past the last column)
	const room = inFeature() ? 0 : CASCADE_ROOM;
	const across = (bottom - top + 1) * SYMBOL_SIZE + extra + pad * 2; // the rows run across the screen
	const down = cols * SYMBOL_SIZE + room + pad * 2; // the columns run down it
	const areaTop = 6;
	const areaBottom = main.height * (1 - BOARD_BOTTOM_CLEAR);
	return {
		x: main.width / 2,
		y: (areaTop + areaBottom) / 2,
		focusX: left + (cols * SYMBOL_SIZE + room) / 2,
		focusY: boardTop + ((top + bottom + 1) / 2) * SYMBOL_SIZE + extra / 2,
		scale: Math.max(
			0.5,
			Math.min(ZOOM_MAX, (main.width - 12 - characterLane() * 2) / across, (areaBottom - areaTop) / down),
		),
		rotation: PORTAL_TURN,
	};
};
/** the portal board's open rows on screen: their left and right edges (main-layout x), where the camera
 * is headed; undefined on the upright board */
const boardSpan = () => {
	if (!portal()) return undefined;
	const c = cameraPortal();
	const { top, bottom } = viewRows();
	const half = (((bottom - top + 1) * SYMBOL_SIZE) / 2) * c.scale;
	return { left: c.x - half, right: c.x + half };
};

const camera = () => {
	if (portal()) return cameraPortal();
	const main = stateLayoutDerived.mainLayout();
	const board = boardLayout();
	const portrait = stateLayoutDerived.layoutType() === 'portrait';
	const still = { x: board.x, y: board.y, focusX: board.x, focusY: board.y, scale: 1, rotation: 0 };
	if (inFeature() && portrait) return still;
	const { top, bottom } = viewRows();
	const left = board.x - board.width / 2;
	const boardTop = board.y - board.height / 2;
	if (inFeature()) {
		// a feature on a wide screen: frame the open rows of the whole board width and the vial beside it
		const pad = SYMBOL_SIZE * 0.25;
		const width = board.width + VIAL_SIDE;
		// never shorter than the spins vial
		const height = Math.max((bottom - top + 1) * SYMBOL_SIZE, VIAL_H + SYMBOL_SIZE * 0.4);
		const areaTop = 6;
		const areaBottom = main.height * (1 - BOARD_BOTTOM_CLEAR);
		return {
			x: main.width / 2,
			y: (areaTop + areaBottom) / 2,
			focusX: left + width / 2,
			focusY: boardTop + top * SYMBOL_SIZE + height / 2,
			scale: Math.max(
				1,
				Math.min(
					ZOOM_MAX,
					(main.width - 12) / (width + pad * 2),
					(areaBottom - areaTop) / (height + pad * 2),
				),
			),
			rotation: 0,
		};
	}
	// what must fit: the open rows of the six columns, plus room around them for the spins vial
	const padX = portrait ? SYMBOL_SIZE * 0.12 : SYMBOL_SIZE * 0.4;
	const padTop = portrait ? SYMBOL_SIZE * 2.5 : SYMBOL_SIZE * 1.5;
	const padBottom = SYMBOL_SIZE * 0.5;
	const width = OPEN_COLS * SYMBOL_SIZE + padX * 2;
	const height = (bottom - top + 1) * SYMBOL_SIZE + padTop + padBottom;
	const areaTop = portrait ? 60 : 6;
	const areaBottom = portrait
		? main.height - PORTRAIT_BOTTOM_BAR
		: main.height * (1 - BOARD_BOTTOM_CLEAR);
	const scale = Math.max(
		1,
		Math.min(portrait ? 2.8 : ZOOM_MAX, (main.width - 8) / width, (areaBottom - areaTop) / height),
	);
	return {
		x: main.width / 2,
		y: (areaTop + areaBottom) / 2,
		focusX: left + (OPEN_COLS * SYMBOL_SIZE) / 2,
		focusY: boardTop + top * SYMBOL_SIZE - padTop + height / 2,
		scale,
		rotation: 0,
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
	cascadePlaqueLayout,
	viewRows,
	camera,
	boardSpan,
	portal,
	uprightTurn,
	boardRaw,
	tumbleBoardCombined,
	scatterLandIndex,
	enhancedBoard,
	getWinLevelDataByWinLevelAlias,
};
