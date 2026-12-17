import _ from 'lodash';

import type { RawSymbol, SymbolName, SymbolState } from './types';

// 14 rows have to fit the 800-high desktop layout with room for the top and bottom bars:
// 14 x 46 = 644. The brief's phone cells are 40-55 px, and every piece must read at 48 px.
export const SYMBOL_SIZE = 46;

export const REEL_PADDING = 0.53;

// initial board (padded top and bottom): 7 reels x 14 rows, the math's MAX_COLS x MAX_ROWS (math/soul/run.py).
// Symbols step so that no two neighbours match, so the opening display never shows a cluster.
export const INITIAL_BOARD: RawSymbol[][] = [
	[
		{ name: 'J' },
		{ name: 'A' },
		{ name: 'M1' },
		{ name: 'H2' },
		{ name: 'K' },
		{ name: 'L2' },
		{ name: 'H1' },
		{ name: 'Q' },
		{ name: 'L1' },
		{ name: 'M2' },
		{ name: 'J' },
		{ name: 'A' },
		{ name: 'M1' },
		{ name: 'H2' },
		{ name: 'K' },
		{ name: 'L2' },
	],
	[
		{ name: 'M2' },
		{ name: 'J' },
		{ name: 'A' },
		{ name: 'M1' },
		{ name: 'H2' },
		{ name: 'K' },
		{ name: 'L2' },
		{ name: 'H1' },
		{ name: 'Q' },
		{ name: 'L1' },
		{ name: 'M2' },
		{ name: 'J' },
		{ name: 'A' },
		{ name: 'M1' },
		{ name: 'H2' },
		{ name: 'K' },
	],
	[
		{ name: 'L1' },
		{ name: 'M2' },
		{ name: 'J' },
		{ name: 'A' },
		{ name: 'M1' },
		{ name: 'H2' },
		{ name: 'K' },
		{ name: 'L2' },
		{ name: 'H1' },
		{ name: 'Q' },
		{ name: 'L1' },
		{ name: 'M2' },
		{ name: 'J' },
		{ name: 'A' },
		{ name: 'M1' },
		{ name: 'H2' },
	],
	[
		{ name: 'Q' },
		{ name: 'L1' },
		{ name: 'M2' },
		{ name: 'J' },
		{ name: 'A' },
		{ name: 'M1' },
		{ name: 'H2' },
		{ name: 'K' },
		{ name: 'L2' },
		{ name: 'H1' },
		{ name: 'Q' },
		{ name: 'L1' },
		{ name: 'M2' },
		{ name: 'J' },
		{ name: 'A' },
		{ name: 'M1' },
	],
	[
		{ name: 'H1' },
		{ name: 'Q' },
		{ name: 'L1' },
		{ name: 'M2' },
		{ name: 'J' },
		{ name: 'A' },
		{ name: 'M1' },
		{ name: 'H2' },
		{ name: 'K' },
		{ name: 'L2' },
		{ name: 'H1' },
		{ name: 'Q' },
		{ name: 'L1' },
		{ name: 'M2' },
		{ name: 'J' },
		{ name: 'A' },
	],
	[
		{ name: 'L2' },
		{ name: 'H1' },
		{ name: 'Q' },
		{ name: 'L1' },
		{ name: 'M2' },
		{ name: 'J' },
		{ name: 'A' },
		{ name: 'M1' },
		{ name: 'H2' },
		{ name: 'K' },
		{ name: 'L2' },
		{ name: 'H1' },
		{ name: 'Q' },
		{ name: 'L1' },
		{ name: 'M2' },
		{ name: 'J' },
	],
	[
		{ name: 'K' },
		{ name: 'L2' },
		{ name: 'H1' },
		{ name: 'Q' },
		{ name: 'L1' },
		{ name: 'M2' },
		{ name: 'J' },
		{ name: 'A' },
		{ name: 'M1' },
		{ name: 'H2' },
		{ name: 'K' },
		{ name: 'L2' },
		{ name: 'H1' },
		{ name: 'Q' },
		{ name: 'L1' },
		{ name: 'M2' },
	],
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

export const HIGH_SYMBOLS = ['H1', 'H2'];

export const INITIAL_SYMBOL_STATE: SymbolState = 'static';

const M_SIZE = 0.3;
const HIGH_SYMBOL_SIZE = 0.9;
const LOW_SYMBOL_SIZE = 0.9;
const SPECIAL_SYMBOL_SIZE = 1;

const SPIN_OPTIONS_SHARED = {
	reelFallInDelay: 80,
	reelPaddingMultiplierNormal: 1.25,
	reelPaddingMultiplierAnticipated: 18,
	reelFallOutDelay: 145,
};

// Symbols fall like things with weight (animation audit, Dec 16 2026: falls were linear with an abrupt
// brake). In: they speed up under gravity, hit their cell at 80% of the fall, and rebound a touch.
// Out: they speed up as they drop away. Soul Fall only (utils-slots uses these when they are set).
const FALL_HIT = 0.8;
export const gravityLand = (t: number) => {
	if (t < FALL_HIT) return (t / FALL_HIT) ** 2;
	const u = (t - FALL_HIT) / (1 - FALL_HIT);
	return 1 - 0.035 * Math.sin(Math.PI * u) * (1 - u);
};
export const gravityDrop = (t: number) => t * t;
const FALL_MOTION = {
	symbolFallInEasing: gravityLand,
	symbolFallInLandAt: FALL_HIT,
	symbolFallOutEasing: gravityDrop,
};

export const SPIN_OPTIONS_DEFAULT = {
	...SPIN_OPTIONS_SHARED,
	...FALL_MOTION,
	symbolFallInSpeed: 3.5,
	symbolFallInInterval: 30,
	symbolFallInBounceSpeed: 0.15,
	symbolFallInBounceSizeMulti: 0.5,
	symbolFallOutSpeed: 3.5,
	symbolFallOutInterval: 20,
};

export const SPIN_OPTIONS_FAST = {
	...SPIN_OPTIONS_SHARED,
	...FALL_MOTION,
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

// The cluster sample's symbol art, under the sample's names. Soul Fall has no symbol art yet
// (docs/TODO.md), so SYMBOL_INFO_MAP below borrows these until the real art lands.
const SAMPLE_SYMBOL_ART = {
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
	H4: {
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
	},
	H5: {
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
	},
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
	W: {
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
	},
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
} as const;

// PLACEHOLDER ART: one entry per math symbol (config.ts), borrowing the sample's art by tier.
// L1 and L2 share one picture (the sample has 9 paying pictures for 10 paying symbols), and the
// sample's Wild art is unused (Soul Fall has no Wild). Replace each line when its art exists.
// `satisfies` makes a symbol missing here a type error instead of a crash at runtime.
// A symbol with a painted picture (art/symbols/<SYMBOL>, installed by `soul art`): the one picture in
// every state, no Spine. `size` is how much of the cell it fills. Its burst ('explosion') is the same
// picture too: SymbolSprite shatters it into shards (the sample's Spine explosion is no longer used).
const painted = (symbol: string, size = 0.94) => {
	const picture = {
		type: 'sprite',
		assetKey: `symbol.${symbol}`,
		sizeRatios: { width: size, height: size },
	} as const;
	return {
		explosion: picture,
		win: picture,
		postWinStatic: picture,
		static: picture,
		spin: picture,
		land: picture,
		drop: picture, // a bought feature's Scatter dropping in (SymbolSprite)
	};
};

export const SYMBOL_INFO_MAP = {
	J: painted('J'),
	Q: painted('Q'), // drawn by Claude to sit beside Jessica's J, K and A
	K: painted('K'),
	A: painted('A'),
	L1: painted('L1'), // the heaven book (purple and gold)
	L2: painted('L2'), // the hell book (red and iron)
	M1: painted('M1'), // whip
	M2: painted('M2'), // sword
	H1: painted('H1'), // angel
	H2: painted('H2'), // demon
	S: painted('S', 1.12),
	// the wild (math rev 6): one plaque, its multiplier painted on it
	W2: painted('W2', 0.98),
	W3: painted('W3', 0.98),
	W5: painted('W5', 0.98),
	W10: painted('W10', 0.98), // bought Soul Fall and Scales (math rev 7c)
	W500: painted('W500', 0.98), // a moment spin's max win (math rev 7c), and very rarely the base game (rev 7d)
	// a base Blue Soul (math rev 5) is drawn as a soul orb (SoulLayer); the board cell itself shows filler
	BS: { ...SAMPLE_SYMBOL_ART.L4, drop: SAMPLE_SYMBOL_ART.L4.static }, // never drops; every symbol needs every state
} as const satisfies Record<SymbolName, unknown>;

export const SCATTER_LAND_SOUND_MAP = {
	1: 'sfx_scatter_stop_1',
	2: 'sfx_scatter_stop_2',
	3: 'sfx_scatter_stop_3',
	4: 'sfx_scatter_stop_4',
	5: 'sfx_scatter_stop_5',
} as const;
