// The near miss on a dead spin: groups of 4 or 5 touching matching symbols, one or two short of a
// win (a win needs 6). Wilds join any group. Read from the final board; display only.
import type { MathPosition } from './soulBoard';

type Board = (string | null)[][];
const PAYING = new Set(['J', 'Q', 'K', 'A', 'L1', 'L2', 'M1', 'M2', 'H1', 'H2']);
const isWild = (s: string | null) => !!s && /^W\d+$/.test(s);

export const nearMisses = (board: Board, min = 4, max = 5): { symbol: string; cells: MathPosition[] }[] => {
	const out: { symbol: string; cells: MathPosition[] }[] = [];
	const symbols = new Set(board.flat().filter((s): s is string => !!s && PAYING.has(s)));
	for (const sym of symbols) {
		const seen = new Set<string>();
		board.forEach((row, r) =>
			row.forEach((s, c) => {
				if (s !== sym || seen.has(`${r},${c}`)) return;
				const cells: MathPosition[] = [];
				const stack: MathPosition[] = [[r, c]];
				seen.add(`${r},${c}`);
				while (stack.length) {
					const [rr, cc] = stack.pop()!;
					cells.push([rr, cc]);
					for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
						const nr = rr + dr,
							nc = cc + dc;
						const v = board[nr]?.[nc];
						if (v == null || seen.has(`${nr},${nc}`)) continue;
						if (v === sym || isWild(v)) {
							seen.add(`${nr},${nc}`);
							stack.push([nr, nc]);
						}
					}
				}
				if (cells.length >= min && cells.length <= max) out.push({ symbol: sym, cells });
			}),
		);
	}
	// the biggest first; never more than two at once, so it stays a hint
	return out.sort((a, b) => b.cells.length - a.cells.length).slice(0, 2);
};
