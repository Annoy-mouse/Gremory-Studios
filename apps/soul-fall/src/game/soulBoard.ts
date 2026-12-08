// Soul Fall board geometry, from the math (math/soul/run.py):
//   MAX_ROWS = 14, MAX_COLS = 7, EARTH_ROW = 7
//   rows 0-6 Heaven, row 7 Earth, rows 8-13 Hell
//   a round opens with 30 positions: rows 5-9 (INIT_ROW_LO..INIT_ROW_HI), cols 0-5 (..INIT_COL_END)
//
// The math writes positions as [row, col] on a row-first 14x7 board. The engine's board is
// reel-first: board[reel][row]. Use these helpers to convert, never index by hand.

export const ROWS = 14;
export const COLS = 7;
export const EARTH_ROW = 7;
export const POSITIONS = ROWS * COLS; // 98

const INIT_ROW_LO = EARTH_ROW - 2; // 5
const INIT_ROW_HI = EARTH_ROW + 2; // 9
const INIT_COL_END = 5;

export type Zone = 'heaven' | 'earth' | 'hell';
/** a position as the math writes it */
export type MathPosition = [row: number, col: number];

export const zoneOf = (row: number): Zone =>
	row < EARTH_ROW ? 'heaven' : row === EARTH_ROW ? 'earth' : 'hell';

/** [reel][row] grid of the 30 positions a round opens with */
export const openingMask = (): boolean[][] =>
	Array.from({ length: COLS }, (_, reel) =>
		Array.from(
			{ length: ROWS },
			(_, row) => reel <= INIT_COL_END && row >= INIT_ROW_LO && row <= INIT_ROW_HI,
		),
	);

/** the 7th column (reel 6) opens only in Six to Heaven; everything else plays six columns wide */
export const OPEN_COLS = 6;

/** every cell of the first `columns` reels (7 = the whole grid, 6 = all but the 7th column) */
export const fullMask = (columns: number = COLS): boolean[][] =>
	Array.from({ length: COLS }, (_, reel) => Array(ROWS).fill(reel < columns));

export const countOpen = (mask: boolean[][]) =>
	mask.reduce((n, reel) => n + reel.filter(Boolean).length, 0);

/** math [row, col] -> engine { reel, row } */
export const fromMath = ([row, col]: MathPosition) => ({ reel: col, row });

/**
 * math [row, col] -> the engine's symbol slot { reel, row }. Each reel holds one padding symbol above
 * the board, so the slot's row is the board row + 1 (what boardWithAnimateSymbols indexes).
 */
export const toSlot = ([row, col]: MathPosition) => ({ reel: col, row: row + 1 });

import type { RawSymbol, SymbolName } from './types';

// What fills locked cells and the padding rows in the engine board. Never shown: locked cells are hidden.
const FILLER = 'J' as const;

/** a math board (14 rows of 7, row first, null = locked) -> the engine's padded, reel-first board */
export const toEngineBoard = (board: (string | null)[][]): RawSymbol[][] =>
	Array.from({ length: COLS }, (_, col) => [
		{ name: FILLER },
		// a base Blue Soul ('BS') is drawn as a soul orb over its cell (SoulLayer), so the cell shows filler
		...board.map((row) => ({ name: (row[col] && row[col] !== 'BS' ? row[col] : FILLER) as SymbolName })),
		{ name: FILLER },
	]);

/** [reel][row] open mask from a math board (null = locked) */
export const maskFromBoard = (board: (string | null)[][]): boolean[][] =>
	Array.from({ length: COLS }, (_, col) => board.map((row) => row[col] !== null));

/** which side of the Earth row most of these positions are on (Earth-only: undefined) */
export const sideOf = (positions: MathPosition[]): 'heaven' | 'hell' | undefined => {
	const heaven = positions.filter(([r]) => zoneOf(r) === 'heaven').length;
	const hell = positions.filter(([r]) => zoneOf(r) === 'hell').length;
	if (heaven === hell) return heaven ? 'heaven' : undefined;
	return heaven > hell ? 'heaven' : 'hell';
};
