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

/**
 * How large the board (frame, reels and board effects) is drawn per layout. Sized so the whole wooden doghouse frame
 * (roof peak, posts and rail; art/board) fits on screen above the HUD. shiftY moves the board up (negative) or down
 * as a fraction of the main area's height.
 */
export const BOARD_ZOOM = {
	desktop: { scale: 0.93, shiftY: 0.01 },
	landscape: { scale: 0.93, shiftY: 0.01 },
	tablet: { scale: 1.25, shiftY: 0 },
	portrait: { scale: 0.76, shiftY: 0.1 },
} as const;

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

const M_SIZE = 0.3;
const HIGH_SYMBOL_SIZE = 0.9;
const LOW_SYMBOL_SIZE = 0.9;
const SPECIAL_SYMBOL_SIZE = 1;

const SPIN_OPTIONS_SHARED = {
	reelFallInDelay: 80,
	reelPaddingMultiplierNormal: 1.25,
	/** fallback hold for an anticipated reel; Santa Paws uses ANTICIPATION below (each reel longer than the last) */
	reelPaddingMultiplierAnticipated: 12,
	reelFallOutDelay: 145,
};

/**
 * How a spin's symbols drop in (normal speed; turbo always drops everything at once):
 *   'rows'    - row by row: the whole bottom row, then the second row, up to the top, each row rippling left to right
 *   'single'  - one symbol at a time, each reel bottom to top, reels left to right
 *   'classic' - the original drop: whole reels falling about 100 ms apart
 *
 * How it works with the shared reel code: inside a reel each symbol starts symbolFallInInterval x (4 - row) ms in,
 * so the interval is the gap between ROWS. Reels start reelFallInDelay x 1.25 ms apart (1.25 = the normal padding
 * multiplier), so that sets the gap between REELS. Anticipated reels still wait longer, as before.
 */
export const DROP_IN_MODE: 'rows' | 'single' | 'classic' = 'single';
const DROP_IN_TIMING = {
	/** gap between rows, gap between reels (ms), fall speed (px per ms) */
	rows: { rowGap: 165, reelGap: 36, speed: 3.6 },
	single: { rowGap: 70, reelGap: 70 * 4, speed: 2.4 }, // 24 symbols, ~1.7 s for the whole board; several in the air at once
	classic: { rowGap: 30, reelGap: 100, speed: 3.5 },
}[DROP_IN_MODE];
const DROP_IN = {
	symbolFallInInterval: DROP_IN_TIMING.rowGap,
	reelFallInDelay: DROP_IN_TIMING.reelGap / SPIN_OPTIONS_SHARED.reelPaddingMultiplierNormal,
	symbolFallInSpeed: DROP_IN_TIMING.speed,
};

/**
 * Scatter anticipation: each anticipating reel holds a little longer than the one before. The holds are in ms (not a
 * multiple of the reel gap, so the drop mode's timing cannot stretch them): 1st 0.6 s, 2nd 0.85 s, 3rd 1.1 s ...
 */
export const ANTICIPATION = {
	firstMs: 600,
	stepMs: 250,
	/** on an anticipating reel the symbols drop in one by one, bottom to top, this many ms apart */
	symbolGap: 120,
};
/** the reel code's hold is reelFallInDelay x (multiplier - 1): the multiplier that gives an anticipated reel its hold */
export const anticipationMultiplier = (level: number) =>
	1 + (ANTICIPATION.firstMs + ANTICIPATION.stepMs * (level - 1)) / DROP_IN.reelFallInDelay;

/** the drop's ease: it falls in at speed (from out of view) and decelerates smoothly into place with a soft,
 * small overshoot - one continuous motion, no stop-and-bounce (back-out with a gentle overshoot) */
const SOFT_SETTLE = (t: number) => {
	const s = 0.9;
	const u = t - 1;
	return u * u * ((s + 1) * u + s) + 1;
};

export const SPIN_OPTIONS_DEFAULT = {
	...SPIN_OPTIONS_SHARED,
	...DROP_IN,
	symbolFallInEasing: SOFT_SETTLE,
	// the old symbols ease away (gathering speed like a gentle drop) instead of moving off at a constant speed
	symbolFallOutEasing: (t: number) => t * t,
	symbolFallInLandAt: 0.55,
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

const explosion = {
	type: 'spine',
	assetKey: 'explosion',
	animationName: 'explosion',
	sizeRatios: { width: 1, height: 1 },
};

const h1Static = { type: 'sprite', assetKey: 'h1.webp', sizeRatios: { width: 1, height: 1 } };
const h2Static = { type: 'sprite', assetKey: 'h2.webp', sizeRatios: { width: 1, height: 1 } };
const h3Static = { type: 'sprite', assetKey: 'h3.webp', sizeRatios: { width: 1, height: 1 } };
const h4Static = { type: 'sprite', assetKey: 'h4.webp', sizeRatios: { width: 1, height: 1 } };
const h5Static = { type: 'sprite', assetKey: 'h5.webp', sizeRatios: { width: 1, height: 1 } };

const l1Static = { type: 'sprite', assetKey: 'l1.webp', sizeRatios: { width: 1, height: 1 } };
const l2Static = { type: 'sprite', assetKey: 'l2.webp', sizeRatios: { width: 1, height: 1 } };
const l3Static = { type: 'sprite', assetKey: 'l3.webp', sizeRatios: { width: 1, height: 1 } };
const l4Static = { type: 'sprite', assetKey: 'l4.webp', sizeRatios: { width: 1, height: 1 } };

const sStatic = { type: 'sprite', assetKey: 's.png', sizeRatios: { width: 1.243, height: 1.243 } };
const wStatic = { type: 'sprite', assetKey: 'w.png', sizeRatios: { width: 1.12, height: 1.12 } };

const m2Static = {
	type: 'sprite',
	assetKey: 'm1_2x.png',
	sizeRatios: { width: 0.88, height: 0.88 },
};
const m4Static = {
	type: 'sprite',
	assetKey: 'm1_4x.png',
	sizeRatios: { width: 0.88, height: 0.88 },
};
const m5Static = { type: 'sprite', assetKey: 'm2_5x.png', sizeRatios: { width: 1, height: 1 } };
const m7Static = { type: 'sprite', assetKey: 'm2_7x.png', sizeRatios: { width: 1, height: 1 } };
const m10Static = { type: 'sprite', assetKey: 'm3_10x.png', sizeRatios: { width: 1, height: 1 } };

const wSizeRatios = { width: 1.5 * 0.9, height: SPECIAL_SYMBOL_SIZE * 1.15 };
const sSizeRatios = { width: 2.5, height: SPECIAL_SYMBOL_SIZE * 2.3 };

const backgroundLowStatic = {
	type: 'spine',
	assetKey: 'M',
	animationName: 'low_multiplier_static',
	sizeRatios: { width: M_SIZE, height: M_SIZE },
};
const backgroundMidStatic = {
	type: 'spine',
	assetKey: 'M',
	animationName: 'mid_multiplier_static',
	sizeRatios: { width: M_SIZE, height: M_SIZE },
};
const backgroundHighStatic = {
	type: 'spine',
	assetKey: 'M',
	animationName: 'high_multiplier_static',
	sizeRatios: { width: M_SIZE, height: M_SIZE },
};

const backgroundLow = {
	explosion,
	win: {
		type: 'spine',
		assetKey: 'M',
		animationName: 'low_multiplier_pay',
		sizeRatios: { width: M_SIZE, height: M_SIZE },
	},
	postWinStatic: backgroundLowStatic,
	static: backgroundLowStatic,
	spin: {
		type: 'spine',
		assetKey: 'M',
		animationName: 'low_multiplier_static',
		sizeRatios: { width: M_SIZE, height: M_SIZE },
	},
	land: {
		type: 'spine',
		assetKey: 'M',
		animationName: 'low_multiplier_land',
		sizeRatios: { width: M_SIZE, height: M_SIZE },
	},
};

const backgroundMid = {
	explosion,
	win: {
		type: 'spine',
		assetKey: 'M',
		animationName: 'mid_multiplier_pay',
		sizeRatios: { width: M_SIZE, height: M_SIZE },
	},
	postWinStatic: backgroundMidStatic,
	static: backgroundMidStatic,
	spin: {
		type: 'spine',
		assetKey: 'M',
		animationName: 'mid_multiplier_static',
		sizeRatios: { width: M_SIZE, height: M_SIZE },
	},
	land: {
		type: 'spine',
		assetKey: 'M',
		animationName: 'mid_multiplier_land',
		sizeRatios: { width: M_SIZE, height: M_SIZE },
	},
};

const backgroundHigh = {
	explosion,
	win: {
		type: 'spine',
		assetKey: 'M',
		animationName: 'high_multiplier_pay',
		sizeRatios: { width: M_SIZE, height: M_SIZE },
	},
	postWinStatic: backgroundHighStatic,
	static: backgroundHighStatic,
	spin: {
		type: 'spine',
		assetKey: 'M',
		animationName: 'high_multiplier_static',
		sizeRatios: { width: M_SIZE, height: M_SIZE },
	},
	land: {
		type: 'spine',
		assetKey: 'M',
		animationName: 'high_multiplier_land',
		sizeRatios: { width: M_SIZE, height: M_SIZE },
	},
};

const SYMBOL_W = {
	explosion,
	postWinStatic: {
		type: 'sprite',
		assetKey: 'explodedW.png',
		sizeRatios: { width: 0.85, height: 0.85 },
	},
	static: wStatic,
	spin: wStatic,
	win: { type: 'spine', assetKey: 'W', animationName: 'wild_dynamite', sizeRatios: wSizeRatios },
	land: {
		type: 'spine',
		assetKey: 'W',
		animationName: 'wild_dynamite_land',
		sizeRatios: wSizeRatios,
	},
};

const SYMBOL_H4 = {
	explosion,
	win: {
		type: 'spine',
		assetKey: 'H4',
		animationName: 'h4',
		sizeRatios: { width: 0.5 * 0.9, height: HIGH_SYMBOL_SIZE * 0.53 },
	},
	postWinStatic: h4Static,
	static: h4Static,
	spin: h4Static,
	land: h4Static,
};

const SYMBOL_H5 = {
	explosion,
	win: {
		type: 'spine',
		assetKey: 'H5',
		animationName: 'h5',
		sizeRatios: { width: 0.5 * 0.9, height: HIGH_SYMBOL_SIZE * 0.53 },
	},
	postWinStatic: h5Static,
	static: h5Static,
	spin: h5Static,
	land: h5Static,
};

export const SYMBOL_INFO_MAP = {
	H1: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'H1',
			animationName: 'h1',
			sizeRatios: { width: 0.5 * 1.15, height: HIGH_SYMBOL_SIZE * 0.57 },
		},
		postWinStatic: h1Static,
		static: h1Static,
		spin: h1Static,
		land: h1Static,
	},
	H2: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'H2',
			animationName: 'h2',
			sizeRatios: { width: 0.5, height: HIGH_SYMBOL_SIZE * 0.57 },
		},
		postWinStatic: h2Static,
		static: h2Static,
		spin: h2Static,
		land: h2Static,
	},
	H3: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'H3',
			animationName: 'h3',
			sizeRatios: { width: 0.5 * 0.9, height: HIGH_SYMBOL_SIZE * 0.53 },
		},
		postWinStatic: h3Static,
		static: h3Static,
		spin: h3Static,
		land: h3Static,
	},
	H4: SYMBOL_H4,
	H5: SYMBOL_H5,
	H6: SYMBOL_H4, // explosion only; drawn by the frost Bone (src/frost)
	H7: SYMBOL_H5, // explosion only; drawn by the frost Christmas Gift (src/frost)
	L1: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'L1',
			animationName: 'l1',
			sizeRatios: { width: 0.5 * 0.75, height: LOW_SYMBOL_SIZE * 0.65 },
		},
		postWinStatic: l1Static,
		static: l1Static,
		spin: l1Static,
		land: l1Static,
	},
	L2: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'L2',
			animationName: 'l2',
			sizeRatios: { width: 0.5 * 0.75, height: LOW_SYMBOL_SIZE * 0.65 },
		},
		postWinStatic: l2Static,
		static: l2Static,
		spin: l2Static,
		land: l2Static,
	},
	L3: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'L3',
			animationName: 'l3',
			sizeRatios: { width: 0.5 * 0.75, height: LOW_SYMBOL_SIZE * 0.63 },
		},
		postWinStatic: l3Static,
		static: l3Static,
		spin: l3Static,
		land: l3Static,
	},
	L4: {
		explosion,
		win: {
			type: 'spine',
			assetKey: 'L4',
			animationName: 'l4',
			sizeRatios: { width: 0.5 * 0.75, height: LOW_SYMBOL_SIZE * 0.63 },
		},
		postWinStatic: l4Static,
		static: l4Static,
		spin: l4Static,
		land: l4Static,
	},
	W: SYMBOL_W,
	S: {
		explosion,
		postWinStatic: sStatic,
		static: sStatic,
		spin: {
			type: 'spine',
			assetKey: 'S',
			animationName: 'scatter_spin',
			sizeRatios: sSizeRatios,
		},
		win: { type: 'spine', assetKey: 'S', animationName: 'scatter_win', sizeRatios: sSizeRatios },
		land: {
			type: 'spine',
			assetKey: 'S',
			animationName: 'scatter_land',
			sizeRatios: sSizeRatios,
		},
	},
	M_2: SYMBOL_W,
	M_3: SYMBOL_W,
	M_4: SYMBOL_W,
	M_5: SYMBOL_W,
	M_10: SYMBOL_W,
	M_25: SYMBOL_W,
	M_50: SYMBOL_W,
	M_100: SYMBOL_W,
	M_200: SYMBOL_W,
	M_500: SYMBOL_W,
	M_1000: SYMBOL_W,
	M_TAKEN_2: backgroundLow,
	M_TAKEN_3: backgroundLow,
	M_TAKEN_4: backgroundLow,
	M_TAKEN_5: backgroundLow,
	M_TAKEN_10: backgroundMid,
	M_TAKEN_25: backgroundMid,
	M_TAKEN_50: backgroundMid,
	M_TAKEN_100: backgroundHigh,
	M_TAKEN_200: backgroundHigh,
	M_TAKEN_500: backgroundHigh,
	M_TAKEN_1000: backgroundHigh,
} as const;

export const MULTIPLIER_BACKGROUND_INFO_MAP = {
	M_2: backgroundLow,
	M_3: backgroundLow,
	M_4: backgroundLow,
	M_5: backgroundLow,
	M_10: backgroundMid,
	M_25: backgroundMid,
	M_50: backgroundMid,
	M_100: backgroundHigh,
	M_200: backgroundHigh,
	M_500: backgroundHigh,
	M_1000: backgroundHigh,
};

export const SCATTER_LAND_SOUND_MAP = {
	1: 'sfx_scatter_stop_1',
	2: 'sfx_scatter_stop_2',
	3: 'sfx_scatter_stop_3',
	4: 'sfx_scatter_stop_4',
	5: 'sfx_scatter_stop_5',
} as const;

// Symbols with no final Santa Paws art yet (READMEART.md): drawn as a coloured disc with their name (Symbol.svelte),
// so they never look like another symbol. Remove an entry when its art arrives.
export const PLACEHOLDER_ART: Record<string, { label: string; color: number; border: number; text: number }> = {
};

// Square symbol tiles (Symbol.svelte): every symbol sits on its own framed square, ready for square Santa Paws art.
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
