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

// timing pass (Dec 23 2026): the columns follow each other closer (fall-out 145 -> 95 ms apart,
// fall-in 80 -> 65 ms) and the rows ripple quicker (below), so a losing spin is quicker. A spin with two
// Scatters keeps its long anticipation (reelPaddingMultiplierAnticipated).
const SPIN_OPTIONS_SHARED = {
	reelFallInDelay: 65,
	reelPaddingMultiplierNormal: 1.25,
	reelPaddingMultiplierAnticipated: 18,
	reelFallOutDelay: 95,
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
	// row after row: the reel is 15 rows tall (locked rows included), so this sets most of a spin
	symbolFallInInterval: 20,
	symbolFallInBounceSpeed: 0.15,
	symbolFallInBounceSizeMulti: 0.5,
	symbolFallOutSpeed: 3.5,
	symbolFallOutInterval: 12,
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
	// a base Blue Soul is never drawn as a symbol: its cell shows filler and the soul orb sits on top
	// (soulBoard.ts). Every symbol still needs every state, so it borrows a painted picture
	BS: painted('S', 1.12),
} as const satisfies Record<SymbolName, unknown>;

export const SCATTER_LAND_SOUND_MAP = {
	1: 'sfx_scatter_stop_1',
	2: 'sfx_scatter_stop_2',
	3: 'sfx_scatter_stop_3',
	4: 'sfx_scatter_stop_4',
	5: 'sfx_scatter_stop_5',
} as const;
