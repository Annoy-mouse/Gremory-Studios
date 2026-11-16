// Soul Collector board geometry, from the math (math/soul/run.py):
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

export const fullMask = (): boolean[][] =>
	Array.from({ length: COLS }, () => Array(ROWS).fill(true));

export const countOpen = (mask: boolean[][]) =>
	mask.reduce((n, reel) => n + reel.filter(Boolean).length, 0);

/** math [row, col] -> engine { reel, row } */
export const fromMath = ([row, col]: MathPosition) => ({ reel: col, row });
