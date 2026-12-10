// How one cascade moves the board, worked out the way the math does it (math/soul/run.py, _cascade):
// in each column, the open cells that are not Scatters or base Blue Souls form one stack. Those never move. Survivors
// keep their order and compress downward through locked cells and around Scatters; fresh symbols fill
// the top open cells of the stack.
//
// No imports on purpose: scripts/check-cascade.ts runs this file directly against real books.

/** a math board: 14 rows x 7 cols, row first; null = locked */
export type MathBoard = (string | null)[][];

/** one symbol's move in a cascade. fromRow < 0 means a fresh symbol entering from above the board. */
export type CascadeMove = { col: number; toRow: number; fromRow: number; fresh: boolean };

// Scatters and base Blue Souls ('BS', math rev 5) never move in a cascade
const FIXED = new Set(['S', 'BS']);

/**
 * @param prev    the board before the cascade (the last reveal or cascade board)
 * @param removed positions [row, col] that exploded (winInfo / cascade `removed`)
 * @param isOpen  whether a position is open now (after this wave's unlock event)
 */
export function cascadeMoves(
	prev: MathBoard,
	removed: [number, number][],
	isOpen: (row: number, col: number) => boolean,
): CascadeMove[] {
	const gone = new Set(removed.map(([r, c]) => `${r},${c}`));
	const rows = prev.length;
	const cols = prev[0].length;
	const moves: CascadeMove[] = [];
	for (let col = 0; col < cols; col++) {
		const stack: number[] = [];
		for (let row = 0; row < rows; row++)
			if (isOpen(row, col) && !FIXED.has(prev[row][col] ?? '')) stack.push(row);
		const survivors = stack.filter((row) => prev[row][col] !== null && !gone.has(`${row},${col}`));
		const freshCount = stack.length - survivors.length;
		for (let k = 0; k < freshCount; k++)
			moves.push({ col, toRow: stack[k], fromRow: k - freshCount, fresh: true });
		survivors.forEach((fromRow, i) =>
			moves.push({ col, toRow: stack[freshCount + i], fromRow, fresh: false }),
		);
	}
	return moves;
}
