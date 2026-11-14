// Adapts Santa Paws math books to this frontend's board format.
//
// The Santa Paws math (apps/santa-paws/math/santa_paws, README-MATH.md) writes boards WITHOUT padding rows: a reveal
// board is 6 reels x 4 symbols and positions use rows 0-3. This frontend's cascading board (from the SDK's scatter
// sample) expects one padding symbol above and below each reel, with positions counted from the padding row
// (rows 1-4). Adapting here keeps the published math files unchanged.

import config from './config';
import type { BookEvent } from './typesBookEvent';
import type { Position, RawSymbol } from './types';

type AnyEvent = BookEvent & Record<string, any>;

const shift = (positions: Position[] = []) => positions.map((p) => ({ reel: p.reel, row: p.row + 1 }));

const uniqueCells = (positions: Position[]) => {
	const seen = new Set<string>();
	return positions.filter((p) => {
		const key = `${p.reel}:${p.row}`;
		if (seen.has(key)) return false;
		seen.add(key);
		return true;
	});
};

const paddingSymbol = (gameType: string, reel: number, salt: number): RawSymbol => {
	const reels = (config.paddingReels as Record<string, { name: string }[][]>)[gameType] ?? config.paddingReels.basegame;
	const strip = reels[reel % reels.length];
	return { name: strip[(salt * 7 + reel * 3) % strip.length].name } as RawSymbol;
};

/** The win's label position: a winning symbol on the middle reel of the win. */
const overlayOf = (positions: Position[]): Position => {
	const reels = [...new Set(positions.map((p) => p.reel))].sort((a, b) => a - b);
	const midReel = reels[Math.floor((reels.length - 1) / 2)] ?? 0;
	return positions.find((p) => p.reel === midReel) ?? positions[0] ?? { reel: 0, row: 1 };
};

export const isUnpaddedBoard = (board: RawSymbol[][]) => board.length > 0 && board[0].length === config.numRows[0];

const ADAPTED = '__santaPawsAdapted';

/**
 * Scatter anticipation, worked out from the book's own reveal grid (the math leaves it at 0). Presentation only: it
 * reads the outcome, never changes it. Once two Scatters have landed (reels drop left to right), every later reel
 * anticipates while another Scatter can still land: up to 6 in the base game (each extra Scatter is a bigger bonus),
 * at most 3 in free spins. Values count up (1, 2, ...) like the SDK's. The book's own values win if it has any.
 */
const MAX_SCATTERS: Record<string, number> = { basegame: 6, freegame: 3 };
export const anticipationFor = (board: RawSymbol[][], gameType: string, own?: number[]): number[] => {
	if (own?.some(Boolean)) return own;
	const max = MAX_SCATTERS[gameType] ?? 6;
	let landed = 0;
	let level = 0;
	return board.map((reel) => {
		const a = landed >= 2 && landed < max ? ++level : 0;
		landed += reel.filter((s) => s.name === 'S').length;
		return a;
	});
};

/** Adapt one event (idempotent: an adapted event is marked and never shifted twice). */
export const adaptBookEvent = (bookEvent: BookEvent): BookEvent => {
	const e = bookEvent as AnyEvent;
	if (e[ADAPTED]) return bookEvent;
	return { ...(adaptOnce(e) as AnyEvent), [ADAPTED]: true } as BookEvent;
};

const adaptOnce = (e: AnyEvent): BookEvent => {
	switch (e.type) {
		case 'reveal': {
			if (!isUnpaddedBoard(e.board)) return e;
			const board = e.board.map((reel: RawSymbol[], reelIndex: number) => [
				paddingSymbol(e.gameType, reelIndex, e.index),
				...reel,
				paddingSymbol(e.gameType, reelIndex, e.index + 1),
			]);
			return { ...e, board, anticipation: anticipationFor(e.board, e.gameType, e.anticipation) } as BookEvent;
		}
		case 'winInfo':
			return {
				...e,
				wins: e.wins.map((win: any) => {
					const positions = shift(win.positions);
					return {
						...win,
						positions,
						meta: {
							...win.meta,
							// ways wins already include their Multiplier Wilds: show the paid amount as is
							winWithoutMult: win.win,
							globalMult: 1,
							clusterMult: 1,
							overlay: overlayOf(positions),
						},
					};
				}),
			} as BookEvent;
		case 'tumbleBoard': {
			// 1. a cell shared by several ways wins (a Wild) is listed once per win in the math; clear it once.
			// 2. This board's tumble (SDK scatter sample) slides the hidden top padding symbol DOWN into the grid,
			//    because padded math books treat it as the next symbol. Santa Paws books don't: their new symbols
			//    ARE the refill. So on every reel that refills, the old padding (row 0) is dropped (silently: it is
			//    off-screen and has no explosion to wait for; see tumbleBoard in bookEventHandlerMap) and a fresh
			//    padding symbol goes above the book's new symbols. The visible grid then matches the book exactly.
			const explodingSymbols = uniqueCells(shift(e.explodingSymbols));
			const refillReels = [...new Set(explodingSymbols.map((p) => p.reel))];
			const newSymbols = e.newSymbols.map((reelSymbols: RawSymbol[], reel: number) =>
				refillReels.includes(reel) ? [paddingSymbol('basegame', reel, e.index + 2), ...reelSymbols] : reelSymbols,
			);
			return { ...e, newSymbols, explodingSymbols, dropPaddingReels: refillReels } as BookEvent;
		}
		case 'freeSpinTrigger':
		case 'freeSpinRetrigger':
			return { ...e, positions: shift(e.positions) } as BookEvent;
		case 'createBonusSnapshot':
			return { ...e, bookEvents: e.bookEvents.map(adaptBookEvent) } as BookEvent;
		default:
			return e;
	}
};

/** The book's own board after every tumble (rows 0-3, no padding), for the development check in bookEventHandlerMap. */
const attachExpectedBoards = (bookEvents: BookEvent[]) => {
	let board: RawSymbol[][] | undefined;
	for (const e of bookEvents as AnyEvent[]) {
		if (e.type === 'reveal' && !e[ADAPTED]) board = e.board.map((reel: RawSymbol[]) => [...reel]);
		else if (e.type === 'tumbleBoard' && board && !e[ADAPTED]) {
			const gone = new Set(e.explodingSymbols.map((p: Position) => `${p.reel}:${p.row}`));
			board = board.map((reel, r) => [...e.newSymbols[r], ...reel.filter((_, row) => !gone.has(`${r}:${row}`))]);
			e.__expectedBoard = board;
		}
	}
};

export const adaptBookEvents = (bookEvents: BookEvent[]): BookEvent[] => {
	attachExpectedBoards(bookEvents);
	return bookEvents.map(adaptBookEvent);
};

