// Soul Fall: rebuild a round's state from its book events (change list item 11, resume).
// When a player comes back to a round that was cut off, the events already played are replayed here,
// silently, so the board, the open cells and, in a feature, every held soul, the
// banked Black Soul totals and the spins left are all back as they were.
//
// It follows the same rules as bookEventHandlerMap.ts, one event at a time (step), and
// scripts/check-feature.ts checks it against every feature in the math's books.
// No runtime imports on purpose, so that check can run it from Node.

import type { FeatureName, HeldSoul } from './soulFeature';

// geometry (soulBoard.ts; math/soul/run.py)
const ROWS = 14;
const COLS = 7;
const EARTH_ROW = 7;
const opening = (): boolean[][] =>
	Array.from({ length: COLS }, (_, c) =>
		Array.from({ length: ROWS }, (_, r) => c <= 5 && r >= 5 && r <= 9),
	);
// the 7th column opens only in Six to Heaven: `columns` comes from the math (6 or 7)
const full = (columns = COLS): boolean[][] =>
	Array.from({ length: COLS }, (_, c) => Array(ROWS).fill(c < columns));
const maskOf = (board: (string | null)[][]): boolean[][] =>
	Array.from({ length: COLS }, (_, c) => board.map((row) => row[c] !== null));
const k = (r: number, c: number) => `${r},${c}`;

type P = [number, number];
// the book events this needs, loosely typed so Node can run it on raw books
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyEvent = { type: string; [key: string]: any };

export type SoulRound = {
	mask: boolean[][]; // [col][row] open cells
	board: (string | null)[][] | undefined; // the math board as it stands
	scatterCount: number;
	heavenWin: number;
	hellWin: number;
	cascadeMultiplier: number;
	running: number; // the round's payout so far, x100 bet
	total: number | undefined; // setTotalWin, if reached
	feature: FeatureName | undefined;
	featureActive: boolean;
	souls: Record<string, HeldSoul>;
	banked: number; // x100 bet
	spinsLeft: number;
};

export const emptyRound = (): SoulRound => ({
	mask: opening(),
	board: undefined,
	scatterCount: 0,
	heavenWin: 0,
	hellWin: 0,
	cascadeMultiplier: 1,
	running: 0,
	total: undefined,
	feature: undefined,
	featureActive: false,
	souls: {},
	banked: 0,
	spinsLeft: 0,
});

const open = (s: SoulRound, positions: P[]) => {
	for (const [r, c] of positions) s.mask[c][r] = true;
};

/** apply one event (mutates and returns the state) */
export const step = (s: SoulRound, e: AnyEvent): SoulRound => {
	switch (e.type) {
		case 'reveal':
			Object.assign(s, emptyRound(), {
				mask: maskOf(e.board),
				board: e.board,
				scatterCount: e.scatterPositions.length,
			});
			break;
		case 'winInfo':
			for (const w of e.wins) {
				const heaven = w.positions.filter(([r]: P) => r < EARTH_ROW).length;
				const hell = w.positions.filter(([r]: P) => r > EARTH_ROW).length;
				if (heaven && heaven >= hell) s.heavenWin += w.win;
				else if (hell > heaven) s.hellWin += w.win;
			}
			s.cascadeMultiplier = e.cascadeMultiplier;
			s.running = e.runningRoundPayout;
			break;
		case 'unlock':
			open(s, e.positions);
			break;
		case 'cascade':
		case 'soulFall':
		case 'scales':
		case 'rift':
			s.board = e.board;
			break;
		case 'scatterLanding':
			s.scatterCount = e.scatterCount;
			if (e.context !== 'feature') break;
			for (const [r, c] of e.positions) s.souls[k(r, c)] = { orb: 'SCATTER' };
			if (e.upgrade) {
				s.feature = e.upgrade.to;
				s.spinsLeft = e.upgrade.remainingSpins;
				if (e.upgrade.fullGrid) s.mask = full(e.upgrade.columns);
				else open(s, e.upgrade.openedPositions);
			}
			break;
		case 'freegame_trigger': {
			s.feature = e.feature;
			if (e.feature === 'SOUL_COLLECT_3') s.mask = opening();
			if (e.earthOnly) s.mask = full(6).map((reel) => reel.map((open, row) => open && row === EARTH_ROW));
			if (e.fullGrid) s.mask = full(e.columns);
			if (e.openedPositions) open(s, e.openedPositions);
			s.souls = {};
			(s.board ?? []).forEach((row, r) =>
				row.forEach((sym, c) => {
					if (sym === 'S' && s.mask[c][r]) s.souls[k(r, c)] = { orb: 'SCATTER' };
				}),
			);
			s.banked = 0;
			s.spinsLeft = e.remainingSpins;
			s.featureActive = true;
			break;
		}
		case 'featureSpin':
			s.spinsLeft = e.remainingSpins;
			break;
		case 'soul': {
			const at = e.position ? k(e.position[0], e.position[1]) : undefined;
			if (e.orb === 'BLUE') s.souls[at!] = { orb: 'BLUE', value: e.value };
			else if (e.orb === 'PURPLE') s.souls[at!] = { orb: 'PURPLE', spins: e.addedSpins };
			else if (e.orb === 'GOLDEN') {
				s.souls[at!] = { orb: 'GOLDEN', opened: e.opened };
				open(s, e.positions);
			} else if (e.orb === 'PRISM') s.souls[at!] = { orb: 'PRISM', mult: e.multiplier };
			else if (e.orb === 'GREEN') {
				if (at) s.souls[at] = { orb: 'GREEN', mult: e.multiplier };
				for (const a of e.affectedSouls)
					s.souls[k(a.position[0], a.position[1])] = { orb: 'BLUE', value: a.after };
			} else if (e.orb === 'BLACK') {
				for (const [r, c] of e.reopened) delete s.souls[k(r, c)];
				s.banked += e.collected;
				if (at) s.souls[at] = { orb: 'BLACK', stored: e.storedValue };
			}
			s.spinsLeft = e.remainingSpins;
			break;
		}
		case 'baseSoul':
			// a base Blue Soul: held over its cell until the spin ends; its cells opened, board re-dealt
			s.souls[k(e.position[0], e.position[1])] = { orb: 'BLUE', value: e.value };
			open(s, e.unlocked);
			s.board = e.board;
			s.running = e.runningRoundPayout;
			break;
		case 'judgement':
			s.spinsLeft = e.remainingSpins;
			if (e.verdict === 'damnation')
				for (const a of e.affectedSouls)
					s.souls[k(a.position[0], a.position[1])] = { orb: 'BLUE', value: a.after };
			break;
		case 'golden_replace':
			s.souls[k(e.position[0], e.position[1])] = { orb: 'GOLDEN', opened: 0 };
			break;
		case 'prism_resolution':
			s.featureActive = false;
			s.souls = {};
			s.banked = 0;
			s.spinsLeft = 0;
			if (s.board) s.mask = maskOf(s.board);
			break;
		case 'setTotalWin':
			s.total = e.amount;
			break;
	}
	return s;
};

/** the state after these events */
export const replayRound = (events: AnyEvent[]): SoulRound =>
	events.reduce((s, e) => step(s, e), emptyRound());
