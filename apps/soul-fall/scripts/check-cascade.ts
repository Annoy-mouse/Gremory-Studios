// Checks src/game/soulCascade.ts against real books: every surviving symbol must land where the math's next
// board has it, and every open cell of the next board must be covered.
// Run from apps/soul-fall (Node 22.6+), on uncompressed books (math-sdk games/soul/library/books/*.json):
//   node --experimental-strip-types scripts/check-cascade.ts <folder with books_<mode>.json>
import fs from 'node:fs';
import { cascadeMoves, type MathBoard } from '../src/game/soulCascade.ts';

const dir = process.argv[2];
let cascades = 0,
	survivors = 0,
	bad = 0;
for (const f of fs.readdirSync(dir).filter((x: string) => x.endsWith('.json'))) {
	for (const book of JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'))) {
		let prev: MathBoard | null = null;
		let open = new Set<string>();
		let pendingRemoved: [number, number][] = [];
		for (const e of book.events) {
			if (e.type === 'reveal') {
				prev = e.board;
				open = new Set();
				e.board.forEach((r: any[], ri: number) =>
					r.forEach((v, ci) => v !== null && open.add(`${ri},${ci}`)),
				);
			} else if (e.type === 'unlock') for (const [r, c] of e.positions) open.add(`${r},${c}`);
			else if (e.type === 'cascade' && prev) {
				cascades++;
				const moves = cascadeMoves(prev, e.removed, (r, c) => open.has(`${r},${c}`));
				for (const m of moves) {
					if (m.fresh) continue;
					survivors++;
					if (e.board[m.toRow][m.col] !== prev[m.fromRow][m.col]) bad++;
				}
				// every open cell of the next board must be covered by a move or be a fixed Scatter
				e.board.forEach((r: any[], ri: number) =>
					r.forEach((v, ci) => {
						if (v === null || v === 'S') return;
						if (!moves.some((m) => m.toRow === ri && m.col === ci)) bad++;
					}),
				);
				prev = e.board;
			}
		}
	}
}
console.log(`${cascades} cascades, ${survivors} surviving symbols checked, ${bad} mismatches`);
process.exit(bad ? 1 : 0);
