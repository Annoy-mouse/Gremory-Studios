import _ from 'lodash';

import type { RawSymbol, SymbolState } from './types';

export const SYMBOL_SIZE = 100;

export const REEL_PADDING = 0.53;

// initial board (padded top and bottom)
export const INITIAL_BOARD: RawSymbol[][] = [
	[{ name: 'L1' }, { name: 'H1' }, { name: 'H3' }, { name: 'L2' }, { name: 'H1' }, { name: 'L4' }],
	[{ name: 'L3' }, { name: 'H2' }, { name: 'M', multiplier: 25 }, { name: 'L2' }, { name: 'S', scatter: true }, { name: 'L2' }],
	[{ name: 'L2' }, { name: 'H1' }, { name: 'W' }, { name: 'L3' }, { name: 'H6' }, { name: 'L2' }],
	[{ name: 'L3' }, { name: 'H4' }, { name: 'H7' }, { name: 'M', multiplier: 100 }, { name: 'H5' }, { name: 'H1' }],
	[{ name: 'H3' }, { name: 'S', scatter: true }, { name: 'H2' }, { name: 'H1' }, { name: 'L4' }, { name: 'L2' }],
	[{ name: 'H2' }, { name: 'L1' }, { name: 'H6' }, { name: 'L3' }, { name: 'M', multiplier: 1000 }, { name: 'L2' }],
];

export const BOARD_DIMENSIONS = { x: INITIAL_BOARD.length, y: INITIAL_BOARD[0].length - 2 };

export const BOARD_SIZES = {
	width: SYMBOL_SIZE * BOARD_DIMENSIONS.x,
	height: SYMBOL_SIZE * BOARD_DIMENSIONS.y,
};

export const BACKGROUND_RATIO = 2039 / 1000;
export const PORTRAIT_BACKGROUND_RATIO = 1242 / 2208;
const PORTRAIT_RATIO = 800 / 1422;
const LANDSCAPE_RATIO = 1600 / 900;
const DESKTOP_RATIO = 1422 / 800;

const DESKTOP_HEIGHT = 800;
const LANDSCAPE_HEIGHT = 900;
const PORTRAIT_HEIGHT = 1422;
export const DESKTOP_MAIN_SIZES = { width: DESKTOP_HEIGHT * DESKTOP_RATIO, height: DESKTOP_HEIGHT };
export const LANDSCAPE_MAIN_SIZES = {
	width: LANDSCAPE_HEIGHT * LANDSCAPE_RATIO,
	height: LANDSCAPE_HEIGHT,
};
export const PORTRAIT_MAIN_SIZES = {
	width: PORTRAIT_HEIGHT * PORTRAIT_RATIO,
	height: PORTRAIT_HEIGHT,
};

export const HIGH_SYMBOLS = ['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7'];

export const INITIAL_SYMBOL_STATE: SymbolState = 'static';


const SPIN_OPTIONS_SHARED = {
	reelFallInDelay: 80,
	reelPaddingMultiplierNormal: 1.25,
	reelPaddingMultiplierAnticipated: 18,
	reelFallOutDelay: 145,
};

export const SPIN_OPTIONS_DEFAULT = {
	...SPIN_OPTIONS_SHARED,
	symbolFallInSpeed: 3.5,
	symbolFallInInterval: 30,
	symbolFallInBounceSpeed: 0.15,
	symbolFallInBounceSizeMulti: 0.5,
	symbolFallOutSpeed: 3.5,
	symbolFallOutInterval: 20,
};

export const SPIN_OPTIONS_FAST = {
	...SPIN_OPTIONS_SHARED,
	symbolFallInSpeed: 7,
	symbolFallInInterval: 0,
	symbolFallInBounceSpeed: 0.3,
	symbolFallInBounceSizeMulti: 0.25,
	symbolFallOutSpeed: 7,
	symbolFallOutInterval: 0,
};

export const MOTION_BLUR_VELOCITY = 31;

export const zIndexes = {
	background: {
		backdrop: -3,
		normal: -2,
		feature: -1,
	},
};

// Santa Paws symbols (art: static/assets/santa, built by art/build_art.py). Every state is drawn by
// SymbolView (src/game/symbolView.ts); 'santa' marks the states that animate above the board mask.
const SANTA_STATIC = { type: 'sprite', assetKey: '', animationName: '', sizeRatios: { width: 1, height: 1 } } as const;
const SANTA_ANIMATED = { type: 'santa', assetKey: '', animationName: '', sizeRatios: { width: 1, height: 1 } } as const;
const SANTA_SYMBOL = {
	static: SANTA_STATIC,
	spin: SANTA_STATIC,
	land: SANTA_STATIC,
	postWinStatic: SANTA_STATIC,
	win: SANTA_ANIMATED,
	explosion: SANTA_ANIMATED,
} as const;

const MULTIPLIERS = [2, 3, 4, 5, 10, 25, 50, 100, 200, 500, 1000] as const;
type MultKey = `M_${(typeof MULTIPLIERS)[number]}` | `M_TAKEN_${(typeof MULTIPLIERS)[number]}`;

export const SYMBOL_INFO_MAP = Object.fromEntries(
	[
		...['H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'H7', 'L1', 'L2', 'L3', 'L4', 'W', 'S', 'M', 'M_TAKEN'],
		...MULTIPLIERS.flatMap((m) => [`M_${m}`, `M_TAKEN_${m}`]),
	].map((key) => [key, SANTA_SYMBOL]),
) as Record<'H1' | 'H2' | 'H3' | 'H4' | 'H5' | 'H6' | 'H7' | 'L1' | 'L2' | 'L3' | 'L4' | 'W' | 'S' | 'M' | 'M_TAKEN' | MultKey, typeof SANTA_SYMBOL>;

// Kept for the engine's Multiplier helpers (getSymbolBackgroundInfo); Santa Paws draws Multiplier Wilds itself.
export const MULTIPLIER_BACKGROUND_INFO_MAP = Object.fromEntries(MULTIPLIERS.map((m) => [`M_${m}`, SANTA_SYMBOL])) as Record<
	`M_${(typeof MULTIPLIERS)[number]}`,
	typeof SANTA_SYMBOL
>;

/**
 * Each symbol's frame (art/source/frames, recoloured) and its 3-of-a-kind animation (symbolView.ts).
 * Wilds have no frame; the Scatter sits in the light-string frame.
 */
export const SANTA_SYMBOL_STYLE = {
	H1: { name: 'Santa Dog', frame: 'sun_red', anim: 'dog' },
	H2: { name: 'Teddy Bear', frame: 'gold_red', anim: 'grow' },
	H3: { name: 'Bell', frame: 'gold_purple', anim: 'jingle' },
	H4: { name: 'Star', frame: 'gold_green', anim: 'shine' },
	H5: { name: 'Bow', frame: 'gold_green', anim: 'giftTop' },
	H6: { name: 'Bone', frame: 'gold_gold', anim: 'flip' },
	H7: { name: 'Dog Food', frame: 'sun_green', anim: 'coins' },
	L1: { name: 'A', frame: 'wood_red', anim: 'wiggle' },
	L2: { name: 'K', frame: 'wood_purple', anim: 'wiggle' },
	L3: { name: 'Q', frame: 'wood_yellow', anim: 'wiggle' },
	L4: { name: 'J', frame: 'wood_green', anim: 'wiggle' },
	W: { name: 'Wild', frame: null, anim: 'wild' },
	M: { name: 'Multiplier Wild', frame: null, anim: 'wild' },
	M_TAKEN: { name: 'Multiplier Wild', frame: null, anim: 'wild' },
	S: { name: 'Scatter', frame: 'lights', anim: 'scatter' },
} as const;

export const SCATTER_LAND_SOUND_MAP = {
	1: 'sfx_scatter_stop_1',
	2: 'sfx_scatter_stop_2',
	3: 'sfx_scatter_stop_3',
	4: 'sfx_scatter_stop_4',
	5: 'sfx_scatter_stop_5',
} as const;

// Square symbol tiles: kept for the HUD's paytable styling (hudInfo.ts); the board draws framed Santa Paws tiles.
export const SYMBOL_TILE = {
	size: 0.94, // of SYMBOL_SIZE
	radius: 12,
	color: 0x13263a,
	alpha: 0.92,
	border: 0xc9a24a,
	borderWin: 0xffe14d,
	borderWidth: 4,
};

// Santa Paws HUD (HudBar.svelte): one place for the bar's colours and sizes.
export const HUD_STYLE = {
	barHeight: 170,
	barColor: 0x0d2a22, // deep pine green
	barAlpha: 0.92,
	barBorder: 0xd9a53b, // gold
	barBorderWidth: 4,
	panelColor: 0x14382d,
	panelAlpha: 0.95,
	maxScale: 0.8,
	label: 0.8,
	smallButton: 0.72,
	arrowButton: 0.52,
	spinButton: 1.12,
	menuStep: 125,
	captionSize: 30,
	captionColor: 0xd9a53b,
	valueSize: 44,
};
