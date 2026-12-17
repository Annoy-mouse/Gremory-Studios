// Soul Fall book events -> what the player sees. The events arrive exactly as the math wrote them
// (typesBookEvent.ts); the helpers in soulBoard.ts / soulCascade.ts adapt boards and positions.
//
// Step 1 of the book adapter (base game): reveal, winInfo, unlock, cascade, scatterLanding (cascade),
// setTotalWin, finalWin, and the win tiers.
// Step 2 (features, soulFeature.ts): freegame_trigger, featureSpin, soul, golden_replace, scatterLanding in a
// feature, prism_resolution. The feature end has no event of its own: prism_resolution is the end.
// Step 3: mystery_selection, the Soul's Choice reveal (FeatureOverlay.svelte).
import _ from 'lodash';

import { recordBookEvent, type BookEventHandlerMap } from 'utils-book';
import { stateBet, stateBetDerived } from 'state-shared';

import { eventEmitter } from './eventEmitter';
import { playBookEvent, getSymbolX, getSymbolY } from './utils';
import { winLevelMap, type WinLevelData } from './winLevelMap';
import { winLevelFor, winSceneFor } from './winTiers';
import { stateGame, stateGameDerived } from './stateGame.svelte';
import { SYMBOL_SIZE, SCATTER_LAND_SOUND_MAP } from './constants';
import { cascadeMoves } from './soulCascade';
import { nearMisses } from './nearMiss';
import { key, type HeldSoul } from './soulFeature';
import { replayRound } from './soulReplay';
import { featureBed, soulSfx } from './soulSfx';
import { isSkipping, skippableWait } from './skip';
import { pushIn, release, shakeBoard } from './juice.svelte';
import { characterSideOf } from './characterSide';
import {
	COLS,
	OPEN_COLS,
	fromMath,
	maskFromBoard,
	sideOf,
	toEngineBoard,
	toSlot,
	zoneOf,
	type MathPosition,
} from './soulBoard';
import type { BookEvent, BookEventOfType, BookEventContext } from './typesBookEvent';

// a tap to finish the round (skip.ts) makes everything run at its short length and ends waits at once
const turbo = () => stateBet.isTurbo || isSkipping();
const wait = (ms: number) => skippableWait(ms);

const cheerForPositions = (positions: MathPosition[]) => {
	const who = characterSideOf(positions);
	if (who) eventEmitter.broadcast({ type: 'characterCheer', who });
};

// --- win tier presentation (same flow as the sample's setWin) ------------------------------------

const winLevelSoundsPlay = ({ winLevelData }: { winLevelData: WinLevelData }) => {
	if (winLevelData?.alias === 'max') eventEmitter.broadcastAsync({ type: 'uiHide' });
	if (winLevelData?.sound?.sfx)
		eventEmitter.broadcast({ type: 'soundOnce', name: winLevelData.sound.sfx });
	if (winLevelData?.sound?.bgm)
		eventEmitter.broadcast({ type: 'soundMusic', name: winLevelData.sound.bgm });
	if (winLevelData?.type === 'big')
		eventEmitter.broadcast({ type: 'soundLoop', name: 'sfx_bigwin_coinloop' });
};

const winLevelSoundsStop = () => {
	eventEmitter.broadcast({ type: 'soundStop', name: 'sfx_bigwin_coinloop' });
	eventEmitter.broadcast({ type: 'soundMusic', name: 'bgm_main' });
	eventEmitter.broadcastAsync({ type: 'uiShow' });
};

// Small wins (change list item 8): under 1x the bet a win is shown, never celebrated; from 1x up to
// Big it gets a sound that rises with its size; Big and above get the full banner.
const SMALL_WIN_SOUND = [
	{ from: 5, name: 'sfx_winlevel_substantial' },
	{ from: 2, name: 'sfx_winlevel_nice' },
	{ from: 1, name: 'sfx_winlevel_standard' },
] as const;
const smallWinSound = (xBet: number) => SMALL_WIN_SOUND.find((s) => xBet >= s.from)?.name;

/** Big win and above: the tier's count-up. Below Big, the cascade plate has already shown the win. */
const presentWin = async (amount: number) => {
	const level = winLevelFor(amount / 100);
	const winLevelData = winLevelMap[level];
	if (winLevelData.type !== 'big') {
		const name = smallWinSound(amount / 100);
		if (name) eventEmitter.broadcast({ type: 'soundOnce', name });
		// a win of 1x or more holds a moment on the board before the next spin can start
		if (amount >= 100) await wait(turbo() ? 150 : 500);
		return;
	}
	// a breath before the banner: the board goes still, then the win lands
	await wait(turbo() ? 150 : 600);
	// Mega / Epic come in a Heaven and a Hell version; kept for the win-scene art (not drawn yet)
	stateGame.winScene = winSceneFor(level, {
		feature: stateGame.feature,
		heavenWin: stateGame.heavenWin,
		hellWin: stateGame.hellWin,
	});
	eventEmitter.broadcast({ type: 'winShow' });
	eventEmitter.broadcast({ type: 'characterCheer', who: 'both', big: true });
	winLevelSoundsPlay({ winLevelData });
	await eventEmitter.broadcastAsync({ type: 'winUpdate', amount, winLevelData });
	winLevelSoundsStop();
	eventEmitter.broadcast({ type: 'winHide' });
};

// --- board helpers ------------------------------------------------------------------------------

const slotSymbol = (p: MathPosition) => {
	const { reel, row } = toSlot(p);
	return stateGame.board[reel].reelState.symbols[row];
};

// anticipation (change list item 6): with 2+ Scatters on the board in the base game, cascades slow
// down so every new symbol has a chance to be the next Scatter
const slow = () => (stateGame.anticipation >= 2 && !stateGame.featureActive ? 1.7 : 1);

/** set the anticipation level from the Scatters on the board; play it up when it rises */
let scattersShown = 0;
// where this round's Scatters are (the deal's, then each late drop's): the second one's side decides who
// takes the anticipation moment
let scatterSpots: MathPosition[] = [];
let tieGoesTo: 'angel' | 'demon' = 'angel';
/** the side holding more of the Scatters: Heaven (above the Earth row) the Angel, Hell the Demon; a tie alternates */
const anticipationSide = (): 'angel' | 'demon' => {
	let heaven = 0;
	let hell = 0;
	for (const [row] of scatterSpots) {
		const z = zoneOf(row);
		if (z === 'heaven') heaven++;
		else if (z === 'hell') hell++;
	}
	if (heaven !== hell) return heaven > hell ? 'angel' : 'demon';
	tieGoesTo = tieGoesTo === 'angel' ? 'demon' : 'angel';
	return tieGoesTo;
};
const anticipate = (count: number) => {
	// the first Scatter of a round: the Angel and the Demon start up (BaseCharacters.svelte)
	if (count >= 1 && scattersShown === 0 && !stateGame.featureActive)
		eventEmitter.broadcast({ type: 'characterAlert' });
	scattersShown = count;
	const before = stateGame.anticipation;
	stateGame.anticipation = count >= 2 ? count : 0;
	if (stateGame.anticipation > before && stateGame.anticipation >= 2) {
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_anticipation_start' });
		eventEmitter.broadcast({ type: 'boardFlash', strength: before ? 0.55 : 0.35 });
		// the second Scatter: the Angel or the Demon takes the moment (BaseCharacters.svelte)
		if (before < 2 && !stateGame.featureActive)
			eventEmitter.broadcast({ type: 'characterAnticipation', who: anticipationSide() });
	}
};

// --- a bought feature's Scatters (Jessica, 2026-12-14: "when they buy a feature it has to show the
// scatters dropping in") ----------------------------------------------------------------------------
// A bought round's book deals its Scatters with the board. Instead, the board deals with a royal in
// each Scatter's cell, then, one at a time (left to right), that royal bursts and the Scatter drops in
// (SymbolSprite 'drop'), with the usual landing burst, ping and jolt. The Angel and the Demon start up at
// the first, the second is the anticipation moment, the last gets the gold showpiece. The result is the
// book's own board: only the order of the reveal changes.
// a bought FEATURE (its Scatters drop in); the moment spins (soul_fall_spin, rift_spin, scales_spin)
// are bought too but play as a normal base spin
const MOMENT_SPINS = new Set(['soul_fall_spin', 'rift_spin', 'scales_spin', 'max_or_nothing']);
const bought = () => {
	const mode = stateBetDerived.activeBetMode();
	return mode?.type === 'buy' && !MOMENT_SPINS.has(mode.mode);
};
const ROYALS = ['J', 'Q', 'K', 'A'];
const withoutScatters = (board: (string | null)[][]) =>
	board.map((row, r) => row.map((s, c) => (s === 'S' ? ROYALS[(r + c) % ROYALS.length] : s)));
const dropInScatters = async (board: (string | null)[][], spots: MathPosition[]) => {
	const order = [...spots].sort((a, b) => a[1] - b[1] || a[0] - b[0]);
	const shown = withoutScatters(board);
	scatterSpots = [];
	await beat(250);
	for (const [i, p] of order.entries()) {
		const [row, col] = p;
		// the royal in its way bursts...
		slotSymbol(p).symbolState = 'explosion';
		await wait(turbo() ? 120 : 280);
		// ...and the Scatter drops in
		shown[row][col] = 'S';
		stateGameDerived.enhancedBoard.settle(toEngineBoard(shown));
		stateGame.mathBoard = shown.map((r) => [...r]);
		slotSymbol(p).symbolState = 'drop';
		await wait(turbo() ? 140 : 300);
		soulSfx('scatter_ping');
		eventEmitter.broadcast({ type: 'scatterBurst', positions: [p] });
		shakeBoard(i === order.length - 1 ? 5 : 3, 240);
		stateGame.scatterCount = i + 1;
		scatterSpots.push(p);
		anticipate(i + 1);
		const last = i === order.length - 1;
		if (last && order.length >= 3) await showpiece(p, 'gold');
		else await wait(turbo() ? 200 : 520);
	}
	stateGame.mathBoard = board;
};

/** reel anticipation on the deal: once 2 Scatters have landed in earlier columns, the rest spin slow */
const dealAnticipation = (scatters: MathPosition[]) =>
	Array.from({ length: COLS }, (_, col) =>
		// never on the 7th column: it is shut in the base game, so a beam there falls on nothing
		col < OPEN_COLS && scatters.filter(([, c]) => c < col).length >= 2 ? 1 : 0,
	);

const explode = async (positions: MathPosition[]) => {
	for (const p of positions) slotSymbol(p).symbolState = 'explosion';
	eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_multiplier_explosion_b' });
	await wait((turbo() ? 150 : 380) * slow());
};

/**
 * Show the cascade's new board: survivors fall to their new rows, fresh symbols fall in from above,
 * exactly as the math moved them (soulCascade.ts).
 */
const fall = async (next: (string | null)[][], removed: MathPosition[]) => {
	const prev = stateGame.mathBoard;
	const isOpen = (row: number, col: number) => stateGameDerived.isUnlocked(col, row);
	const moves = prev ? cascadeMoves(prev, removed, isOpen) : [];
	stateGameDerived.enhancedBoard.settle(toEngineBoard(next));
	stateGame.mathBoard = next;
	const perRow = (turbo() ? 35 : 75) * slow();
	await Promise.all(
		moves
			.filter((m) => m.fromRow !== m.toRow)
			.map(async (m) => {
				const symbol = stateGame.board[m.col].reelState.symbols[m.toRow + 1];
				await symbol.symbolY.set(getSymbolY(m.fromRow), { duration: 0 });
				await symbol.symbolY.set(getSymbolY(m.toRow), {
					duration: Math.min(900 * slow(), (m.toRow - m.fromRow) * perRow),
				});
				if (m.fresh) symbol.symbolState = 'land';
			}),
	);
};

// math order: winInfo -> unlock -> cascade. The cells open as part of the cascade (after the winners
// explode, as the fresh symbols fall), so an opened cell never shows an empty slot first.
let pendingUnlock: MathPosition[] = [];
const flushUnlock = () => {
	if (pendingUnlock.length)
		eventEmitter.broadcast({ type: 'boardUnlock', positions: pendingUnlock, kind: 'cluster' });
	pendingUnlock = [];
};

// --- feature helpers ----------------------------------------------------------------------------

const split = (e: { heavenScatterCount: number; hellScatterCount: number }) => ({
	heaven: e.heavenScatterCount,
	hell: e.hellScatterCount,
});
const hold = (p: MathPosition, soul: HeldSoul) => (stateGame.souls[key(p[0], p[1])] = soul);

// Mystery souls (Jessica, 2026-12-10): a Blue Soul worth MYSTERY or more lands as "?", and its value is
// revealed once the spin is done (or before anything uses it: a Black Soul's collect, a Prism, the
// feature's end). They reveal one by one, smallest first, each charging up before its value pops.
const MYSTERY = 500; // 5x the bet
let mysteries: MathPosition[] = [];
const revealMysteries = async () => {
	if (!mysteries.length) return;
	const list = mysteries
		.map((p) => ({ p, s: stateGame.souls[key(p[0], p[1])] }))
		.filter((x) => x.s?.orb === 'BLUE' && x.s.hidden)
		.sort((a, b) => (a.s.value ?? 0) - (b.s.value ?? 0));
	mysteries = [];
	for (const { p } of list) {
		const k = key(p[0], p[1]);
		const s = stateGame.souls[k];
		if (!s) continue;
		const v = s.value ?? 0;
		// bigger souls hold the moment longer
		const ms = turbo() ? 350 : v >= 2000 ? 1600 : v >= 1000 ? 1200 : 850;
		stateGame.souls[k] = { ...s, charging: ms };
		shakeBoard(v >= 2000 ? 3 : 2, ms);
		await wait(ms);
		stateGame.souls[k] = { ...s, hidden: false, charging: undefined };
		shakeBoard(v >= 2000 ? 8 : v >= 1000 ? 6 : 4, 360);
		soulSfx('symbol_burst', v >= 1000 ? 0.9 : 0.6);
		await read(v >= 2000 ? 800 : 450);
	}
};
const BEAM = { GREEN: 0x4dff9a, BLACK: 0xc0283a };
// what each soul says at the moment it acts (SoulLayer draws it at the cell)
const SAY = { GREEN: 0x7dffb4, GOLDEN: 0xffe08a, PURPLE: 0xe2b8ff, BLACK: 0xffd9a0 };
const callout = (position: MathPosition, text: string, color: number, big = false) =>
	eventEmitter.broadcast({ type: 'soulCallout', position, text, color, big });
/** a soul with no free cell to sit on (Green / Black, position null) beams from the board's middle */
const BOARD_MIDDLE: MathPosition = [7, 3];
const beat = (base: number) => wait(turbo() ? base * 0.4 : base);
/**
 * A beat after a feature shows a value (a mystery's number, a multiplier landing, a Black Soul banking):
 * held READ times longer so the player can read it (Jessica, 2026-12-15), and as short as any beat in
 * turbo (hype speed), which plays these at the old turbo pace.
 */
const READ = 1.6;
const read = (base: number) => wait(turbo() ? base * 0.4 : base * READ);
/** the Scatters on the open board, [row, col] */
const scatterCells = (): MathPosition[] =>
	(stateGame.mathBoard ?? []).flatMap((row, r) =>
		row.flatMap((symbol, c) =>
			symbol === 'S' && stateGameDerived.isUnlocked(c, r) ? [[r, c] as MathPosition] : [],
		),
	);

/**
 * A showpiece (the late Scatter drop, the ladder climb): the camera leans in on the cell, the board
 * goes dark around it and holds its breath, then the moment slams in (burst, shake, flash) and the
 * camera eases back. A tap skips it; turbo plays it short.
 */
const showpiece = async (position: MathPosition, tone: 'gold' | 'heaven' | 'hell', hold = 900) => {
	if (isSkipping()) return;
	const quick = turbo();
	const { reel, row } = fromMath(position);
	soulSfx('late_drop_hold');
	eventEmitter.broadcast({ type: 'boardSpotlight', phase: 'hold', position, tone });
	void pushIn(getSymbolX(reel), row * SYMBOL_SIZE + SYMBOL_SIZE / 2, 1, quick ? 160 : 520);
	await wait(quick ? 260 : hold);
	eventEmitter.broadcast({ type: 'boardSpotlight', phase: 'slam', position, tone });
	soulSfx('late_drop_slam');
	shakeBoard(9, 420);
	eventEmitter.broadcast({ type: 'boardFlash', strength: 1 });
	await release(quick || isSkipping() ? 140 : 420);
};

// The heartbeat (last 2 spins): a loop that starts quiet at 2 spins left and gets louder at 1 and on
// the last spin; an Hourglass that lifts Spins Left above 2 silences it ("wait, it's not over").
let heartbeatLevel = 0;
const HEARTBEAT: Record<number, number> = { 2: 0.45, 1: 0.75, 0: 1 };
const heartbeat = (remaining: number) => {
	const to = HEARTBEAT[remaining] ?? 0;
	if (to === heartbeatLevel) return;
	if (!to) {
		eventEmitter.broadcast({ type: 'soundStop', name: 'sfx_anticipation' });
	} else {
		if (!heartbeatLevel) eventEmitter.broadcast({ type: 'soundLoop', name: 'sfx_anticipation' });
		eventEmitter.broadcast({
			type: 'soundFade',
			name: 'sfx_anticipation',
			from: heartbeatLevel,
			to,
			duration: 300,
		});
	}
	heartbeatLevel = to;
};

const endFeature = () => {
	heartbeat(99);
	featureBed(false);
	stateGame.featureActive = false;
	stateGame.souls = {};
	stateGame.banked = 0;
	stateGame.spinsLeft = 0;
};

/**
 * Tap to finish: put the game in the state the skipped events would have left it in. The feature (if
 * any) is over, and the board shows the round's last board with its open cells. The round's ending
 * (its total and final win) then plays as usual.
 */
export const jumpToResult = (skipped: BookEvent[]) => {
	endFeature();
	stateGame.anticipation = 0;
	stateGame.gameType = 'basegame';
	pendingUnlock = [];
	// a transition cut off mid-way must not leave the screen covered
	eventEmitter.broadcast({ type: 'soulTransitionReveal' });
	eventEmitter.broadcast({ type: 'boardOmen', feature: undefined });
	const last = _.findLast(skipped, (e) => e.type === 'reveal' || e.type === 'cascade') as
		| BookEventOfType<'reveal'>
		| BookEventOfType<'cascade'>
		| undefined;
	if (last) {
		stateGame.mathBoard = last.board;
		stateGame.unlocked = maskFromBoard(last.board);
		stateGameDerived.enhancedBoard.settle(toEngineBoard(last.board));
	}
};

// --- handlers -----------------------------------------------------------------------------------

export const bookEventHandlerMap: BookEventHandlerMap<BookEvent, BookEventContext> = {
	reveal: async (bookEvent: BookEventOfType<'reveal'>, { bookEvents }: BookEventContext) => {
		pendingUnlock = [];
		// the tell: if this round will start a feature, the wandering souls hint at which one
		const coming = bookEvents.find((e) => e.type === 'freegame_trigger');
		eventEmitter.broadcast({
			type: 'boardOmen',
			feature: coming?.type === 'freegame_trigger' ? coming.feature : undefined,
		});
		Object.assign(stateGame, {
			scatterCount: 0,
			anticipation: 0,
			roundPayout: 0,
			heavenWin: 0,
			hellWin: 0,
			feature: undefined,
			winScene: undefined,
		});
		endFeature();
		stateGame.gameType = 'basegame';
		stateGame.unlocked = maskFromBoard(bookEvent.board);
		stateGame.mathBoard = bookEvent.board;
		eventEmitter.broadcast({ type: 'cascadePlaqueReset' });
		// a bought feature: the board deals without its Scatters, then they drop in one by one
		const dropIn = bought() && bookEvent.scatterPositions.length > 0;
		const dealt = dropIn ? withoutScatters(bookEvent.board) : bookEvent.board;
		stateGame.mathBoard = dealt;
		await stateGameDerived.enhancedBoard.spin({
			revealEvent: {
				index: bookEvent.index,
				type: 'reveal',
				board: toEngineBoard(dealt),
				anticipation: dropIn ? dealAnticipation([]) : dealAnticipation(bookEvent.scatterPositions),
			},
		});
		eventEmitter.broadcast({ type: 'soundScatterCounterClear' });
		if (dropIn) {
			await dropInScatters(bookEvent.board, bookEvent.scatterPositions);
			return;
		}
		stateGame.scatterCount = bookEvent.scatterPositions.length;
		scatterSpots = [...bookEvent.scatterPositions];
		anticipate(stateGame.scatterCount);
		// the characters notice their own symbols (display idea 3): three or more Angels on the deal and
		// he nods, three or more Demons and she smirks. The Scatters' moment comes first.
		if (stateGame.scatterCount < 2) {
			const count = (name: string) => bookEvent.board.flat().filter((c) => c === name).length;
			const angel = count('H1') >= 3;
			const demon = count('H2') >= 3;
			if (angel || demon)
				eventEmitter.broadcast({ type: 'characterCheer', who: angel && demon ? 'both' : angel ? 'angel' : 'demon' });
		}
	},

	winInfo: async (bookEvent: BookEventOfType<'winInfo'>) => {
		stateGame.roundPayout = bookEvent.runningRoundPayout;
		for (const win of bookEvent.wins) {
			const side = sideOf(win.positions);
			if (side === 'heaven') stateGame.heavenWin += win.win;
			if (side === 'hell') stateGame.hellWin += win.win;
		}
		eventEmitter.broadcast({
			type: 'cascadePlaqueUpdate',
			multiplier: bookEvent.cascadeMultiplier,
		});
		cheerForPositions(bookEvent.wins.flatMap((win) => win.positions));
		// cascades that build: each later win in the chain rings higher and hits harder
		const step = bookEvent.cascadeIndex;
		if (step >= 1) {
			soulSfx('win_small', Math.min(0.9, 0.45 + 0.1 * step), 1 + 0.07 * Math.min(step, 6));
			shakeBoard(Math.min(9, 1.5 + 1.5 * step), 220 + 50 * Math.min(step, 5));
		}
		// a cascade win only clicks once the round has reached 1x the bet; below that it is quiet
		if (bookEvent.runningRoundPayout >= 100)
			eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_winlevel_small' });
		// a soul rises from each winning cluster and drifts away (change list item 7)
		eventEmitter.broadcast({ type: 'soulWisps', clusters: bookEvent.wins.map((w) => w.positions) });
		// the round's win so far counts up in the HUD's Win field (there is no win bar on the board)
		stateBet.winBookEventAmount = bookEvent.runningRoundPayout;
		await eventEmitter.broadcastAsync({
			type: 'boardWithAnimateSymbols',
			symbolPositions: _.flatten(bookEvent.wins.map((w) => w.positions)).map(toSlot),
		});
	},

	unlock: async (bookEvent: BookEventOfType<'unlock'>) => {
		pendingUnlock.push(...bookEvent.positions);
	},

	cascade: async (bookEvent: BookEventOfType<'cascade'>) => {
		await explode(bookEvent.removed);
		flushUnlock();
		await fall(bookEvent.board, bookEvent.removed);
		// the board settles before the next win is read, so each step of a chain lands as its own moment
		// (longer while 2+ Scatters are on the board: every fresh symbol could be the next one)
		await beat(260 * slow());
	},

	scatterLanding: async (bookEvent: BookEventOfType<'scatterLanding'>) => {
		if (bookEvent.context === 'feature') {
			// a late Scatter: it stays put, like a held soul, and may upgrade the feature
			for (const p of bookEvent.positions) hold(p, { orb: 'SCATTER' });
			stateGame.scatterCount = bookEvent.scatterCount;
			eventEmitter.broadcast({ type: 'soundOnce', name: SCATTER_LAND_SOUND_MAP[5] });
			await beat(450);
			const up = bookEvent.upgrade;
			if (!up) return;
			// the ladder climb (a showpiece): the upgrading Scatter gets the spotlight first
			const tone = up.to === 'PEARLY_GATES' ? 'heaven' : up.to === 'RIVER_STYX' ? 'hell' : 'gold';
			const at = bookEvent.positions[bookEvent.positions.length - 1];
			if (at) await showpiece(at, tone, 1100);
			soulSfx('ladder_climb');
			stateGame.feature = up.to;
			stateGame.spinsLeft = up.remainingSpins;
			await eventEmitter.broadcastAsync({
				type: 'featureUpgrade',
				to: up.to,
				addedSpins: up.addedSpins,
				tieBreak: up.tieBreak,
				split: split(bookEvent),
				fullGrid: up.fullGrid,
				columns: up.columns,
			});
			// the ladder climb: the new cells' frames snap in and blow the fog away hard (a gust)
			if (up.fullGrid)
				eventEmitter.broadcast({ type: 'boardUnlockAll', columns: up.columns, gust: true });
			else if (up.openedPositions.length)
				eventEmitter.broadcast({
					type: 'boardUnlock',
					positions: up.openedPositions,
					// Pearly Gates opens Heaven (light pours down), River Styx opens Hell (fire rises)
					kind: up.to === 'PEARLY_GATES' ? 'heaven' : up.to === 'RIVER_STYX' ? 'hell' : 'cluster',
					gust: true,
				});
			// let the fog clear before the next spin
			await beat(up.fullGrid ? 700 : 1000);
			return;
		}
		// the cascade board already holds the new Scatters: play their land
		for (const p of bookEvent.positions) slotSymbol(p).symbolState = 'land';
		stateGame.scatterCount = bookEvent.scatterCount;
		soulSfx('scatter_ping'); // replaces the sample's rising Scatter stops
		// the Scatter is a still picture now, so its landing gets a gold burst and a small jolt
		eventEmitter.broadcast({ type: 'scatterBurst', positions: bookEvent.positions });
		shakeBoard(2.5, 220);
		const reached = bookEvent.scatterCount >= 3 && stateGame.anticipation < 3;
		scatterSpots.push(...bookEvent.positions);
		anticipate(bookEvent.scatterCount);
		await wait(turbo() ? 150 : 450);
		// the late drop (a showpiece): this cascade's Scatter is the one that starts the feature
		const last = bookEvent.positions[bookEvent.positions.length - 1];
		if (reached && last) await showpiece(last, 'gold');
	},

	setTotalWin: async (bookEvent: BookEventOfType<'setTotalWin'>) => {
		await revealMysteries();
		stateBet.winBookEventAmount = bookEvent.amount;
	},

	finalWin: async (bookEvent: BookEventOfType<'finalWin'>) => {
		await revealMysteries();
		flushUnlock();
		// two Scatters and no third: the Angel and the Demon react to the near miss (BaseCharacters)
		if (stateGame.anticipation === 2 && !stateGame.featureActive) eventEmitter.broadcast({ type: 'nearMiss' });
		// a dead spin: matching symbols one or two short of a win glow softly (display only)
		if (bookEvent.amount === 0 && !stateGame.featureActive && stateGame.mathBoard) {
			const groups = nearMisses(stateGame.mathBoard).map((g) => g.cells);
			if (groups.length) eventEmitter.broadcast({ type: 'nearMissGlow', groups });
		}
		await presentWin(bookEvent.amount);
	},

	// --- features (step 2) ---

	freegame_trigger: async (bookEvent: BookEventOfType<'freegame_trigger'>) => {
		mysteries = [];
		// progress for the RGS: a round cut off from here on resumes at the feature's start
		recordBookEvent({ bookEvent });
		flushUnlock();
		stateGame.anticipation = 0; // the wait is over
		eventEmitter.broadcast({ type: 'boardOmen' });
		eventEmitter.broadcast({ type: 'boardFlash', strength: 0.8 });
		// whose feature it is: Heaven's makes the Angel smile and the Demon sulk, Hell's the other way
		const f = bookEvent.feature;
		eventEmitter.broadcast({
			type: 'characterVerdict',
			winner:
				f === 'PEARLY_GATES' ? 'angel' : f === 'RIVER_STYX' ? 'demon' : 'both',
		});
		eventEmitter.broadcast({
			type: 'characterCheer',
			who: f === 'PEARLY_GATES' ? 'angel' : f === 'RIVER_STYX' ? 'demon' : 'both',
			big: true,
		});
		// the Scatters that won it celebrate together, and the moment is let to land
		const scatters = scatterCells();
		if (scatters.length) {
			eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_scatter_win' });
			await eventEmitter.broadcastAsync({
				type: 'boardWithAnimateSymbols',
				symbolPositions: scatters.map(toSlot),
			});
			await beat(450);
		}
		// into the feature: no transition screen (Jessica, 2026-12-09); the board changes in view
		stateGame.feature = bookEvent.feature;
		stateGame.gameType = 'freegame'; // the background dims for the feature scene
		stateGame.featureActive = true; // the camera frames the feature
		featureBed(true);
		eventEmitter.broadcast({ type: 'soundOnce', name: 'jng_intro_fs' });
		// the feature's cells (run.py), set unseen: Soul Collect 3 plays on the opening 30, Earth Bound on
		// the Earth row only (the grid-opening features open theirs on screen, below)
		if (bookEvent.feature === 'SOUL_COLLECT_3')
			eventEmitter.broadcast({ type: 'boardUnlockReset' });
		if (bookEvent.earthOnly) eventEmitter.broadcast({ type: 'boardEarthOnly' });
		// the camera reframes the board (Camera.svelte eases for 700 ms) before the intro
		await beat(750);
		stateGame.introShowing = true;
		await eventEmitter.broadcastAsync({
			type: 'featureIntro',
			feature: bookEvent.feature,
			spins: bookEvent.startingSpins,
			tieBreak: bookEvent.tieBreak,
			split: split(bookEvent),
			fullGrid: bookEvent.fullGrid,
			columns: bookEvent.columns,
			earthOnly: bookEvent.earthOnly,
		});
		stateGame.introShowing = false;
		// the rest of the feature's cells open on screen: Six to Heaven all 98 (the only feature that opens
		// the 7th column), Eternal the six columns (84), the rest keep what the base round opened; Pearly
		// Gates then opens all of Heaven (light pours down) and River Styx all of Hell (fire rises)
		if (bookEvent.fullGrid)
			eventEmitter.broadcast({ type: 'boardUnlockAll', columns: bookEvent.columns });
		if (bookEvent.openedPositions?.length)
			eventEmitter.broadcast({
				type: 'boardUnlock',
				positions: bookEvent.openedPositions,
				kind: bookEvent.feature === 'RIVER_STYX' ? 'hell' : 'heaven',
			});
		// the board clears to the Scatters, which stay where they landed
		stateGame.souls = {};
		const board = stateGame.mathBoard ?? [];
		board.forEach((row, r) =>
			row.forEach((symbol, c) => {
				if (symbol === 'S' && stateGameDerived.isUnlocked(c, r)) hold([r, c], { orb: 'SCATTER' });
			}),
		);
		stateGame.banked = 0;
		stateGame.spinsLeft = bookEvent.remainingSpins;
		// let the opened board be seen before the first spin
		await beat(700);
	},

	featureSpin: async (bookEvent: BookEventOfType<'featureSpin'>) => {
		// the last spin is done: its mystery souls reveal before the next one
		await revealMysteries();
		// progress for the RGS: a round cut off during this spin resumes at its start
		recordBookEvent({ bookEvent });
		stateGame.spinsLeft = bookEvent.remainingSpins;
		heartbeat(bookEvent.remainingSpins);
		// the countdown (change list item 10): every spin slams down; the final one is LAST SPIN
		const last = bookEvent.remainingSpins === 0;
		eventEmitter.broadcast({ type: 'spinsTick', last });
		// River Styx: the Demon cracks her whip on every spin (BaseCharacters.svelte)
		if (stateGame.feature === 'RIVER_STYX') eventEmitter.broadcast({ type: 'demonCrack' });
		eventEmitter.broadcast({
			type: 'soundOnce',
			name: last ? 'sfx_scatter_reveal' : 'sfx_reel_stop_1',
		});
		// each respin is its own moment, and the closing spins (the heartbeat is playing) hang longer:
		// the board waits to see whether a soul comes
		await beat(last ? 1300 : bookEvent.remainingSpins <= 2 ? 1000 : 800);
	},

	soul: async (bookEvent: BookEventOfType<'soul'>) => {
		const e = bookEvent;
		// these use the Blue Souls' values: reveal any mysteries first
		if (e.orb === 'BLACK' || e.orb === 'PRISM') await revealMysteries();
		switch (e.orb) {
			case 'BLUE':
				if (e.value >= MYSTERY) {
					// a mystery: it lands as "?" and reveals when the spin is done
					hold(e.position, { orb: 'BLUE', value: e.value, hidden: true });
					mysteries.push(e.position);
					await beat(350);
				} else hold(e.position, { orb: 'BLUE', value: e.value });
				break;
			case 'PURPLE':
				// the Hourglass Soul buys time: its spins pour into the counter
				hold(e.position, { orb: 'PURPLE', spins: e.addedSpins });
				callout(
					e.position,
					`+${e.addedSpins} ${e.addedSpins === 1 ? 'SPIN' : 'SPINS'}`,
					SAY.PURPLE,
					true,
				);
				stateGame.spinsLeft = e.remainingSpins;
				heartbeat(e.remainingSpins);
				eventEmitter.broadcast({ type: 'spinsAdded', spins: e.addedSpins });
				soulSfx('hourglass');
				await read(900); // the sand pours into the Spins Left orb
				break;
			case 'GOLDEN':
				hold(e.position, { orb: 'GOLDEN', opened: e.opened });
				// say how many cells it opens (none left to open: it says nothing and turns Blue)
				if (e.positions.length)
					callout(
						e.position,
						`+${e.positions.length} ${e.positions.length === 1 ? 'CELL' : 'CELLS'}`,
						SAY.GOLDEN,
						true,
					);
				eventEmitter.broadcast({
					type: 'boardUnlock',
					positions: e.positions,
					kind: 'golden',
					from: e.position,
				});
				if (e.positions.length) await read(300);
				break;
			case 'PRISM':
				hold(e.position, { orb: 'PRISM', mult: e.multiplier });
				await read(250);
				break;
			case 'GREEN': {
				// The Green Soul multiplies (Jessica, Dec 16 2026: players lose track of what it does). It
				// says so as it lands, then reaches each Blue Soul in turn: a beam, the Blue Soul's number
				// climbing from its old value to its new one, and the multiplier over it.
				const from = e.position ?? BOARD_MIDDLE;
				if (e.position) hold(e.position, { orb: 'GREEN', mult: e.multiplier });
				callout(from, e.affectedSouls.length ? `×${e.multiplier}\nEVERY BLUE` : `×${e.multiplier}`, SAY.GREEN, true);
				await read(450);
				const each = turbo() ? 140 : Math.max(260, Math.min(520, 2400 / Math.max(1, e.affectedSouls.length)));
				for (const a of e.affectedSouls) {
					eventEmitter.broadcast({
						type: 'soulBeams',
						from,
						to: [a.position],
						color: BEAM.GREEN,
						duration: each + 250,
					});
					await wait(each * 0.45);
					callout(a.position, `×${e.multiplier}`, SAY.GREEN);
					const STEPS = turbo() ? 2 : 5;
					for (let i = 1; i <= STEPS; i++) {
						const v = Math.round(a.before + ((a.after - a.before) * i) / STEPS);
						hold(a.position, { orb: 'BLUE', value: i === STEPS ? a.after : v });
						await wait((each * 0.55) / STEPS);
					}
				}
				if (e.affectedSouls.length) await read(350);
				break;
			}
			case 'BLACK': {
				// The Black Soul collects: it lands first, then every Blue Soul is pulled into it one by
				// one and its number counts up as each arrives. The feature total never drops, because
				// each soul's value is banked the moment it leaves its cell: banked, not gone.
				const at = e.position ?? BOARD_MIDDLE;
				const blues = e.reopened
					.map((p) => ({ p, soul: stateGame.souls[key(p[0], p[1])] }))
					.filter((b) => b.soul?.orb === 'BLUE')
					.map((b) => ({ p: b.p, value: b.soul.value ?? 0 }));
				const collectedHere = blues.reduce((sum, b) => sum + b.value, 0);
				let stored = Math.max(0, e.storedValue - collectedHere); // what it held before this
				const landsOnBlue =
					!!e.position && blues.some((b) => key(b.p[0], b.p[1]) === key(at[0], at[1]));
				if (e.position && !landsOnBlue) hold(e.position, { orb: 'BLACK', stored });
				// it says what it does before it does it (Jessica, Dec 16 2026)
				if (blues.length) {
					callout(at, 'COLLECTS\nEVERY BLUE', SAY.BLACK, true);
					await read(450);
				} else await beat(350);
				const flight = turbo() ? 180 : 520;
				const stagger = turbo() ? 25 : Math.min(160, 1400 / Math.max(1, blues.length));
				soulSfx('souls_fade');
				eventEmitter.broadcast({
					type: 'soulCollect',
					to: at,
					from: blues.map((b) => b.p),
					stagger,
					flight,
				});
				for (const p of e.reopened) delete stateGame.souls[key(p[0], p[1])];
				stateGame.banked += e.collected;
				if (e.position && landsOnBlue) hold(e.position, { orb: 'BLACK', stored });
				await wait(flight);
				for (const b of blues) {
					stored += b.value;
					if (e.position) hold(e.position, { orb: 'BLACK', stored }); // it swells as each one arrives
					await wait(stagger);
				}
				if (e.position) hold(e.position, { orb: 'BLACK', stored: e.storedValue });
				callout(at, 'BANKED', SAY.BLACK, true);
				await read(450);
				break;
			}
		}
		stateGame.spinsLeft = e.remainingSpins;
		// value-weighted sound: small Blue Souls tick quietly, big ones land heavy
		const big = e.orb === 'BLUE' && e.value >= 2000;
		const small = e.orb === 'BLUE' && e.value < 100;
		// each kind of soul has its own sound; the Hourglass played its own above
		if (e.orb === 'BLACK') {
			// its sound played as it began to collect
		} else if (e.orb === 'GOLDEN') soulSfx('gates_open', 0.8);
		else if (e.orb !== 'PURPLE')
			soulSfx(big ? 'soul_land_big' : small ? 'soul_land_small' : 'soul_land', small ? 0.7 : 1);
		await beat(small ? 180 : 300);
	},

	// Eternal: a Golden Soul has nothing left to open, so it turns into a Blue Soul (the next event)
	golden_replace: async (bookEvent: BookEventOfType<'golden_replace'>) => {
		hold(bookEvent.position, { orb: 'GOLDEN', opened: 0 });
		await beat(350);
	},

	prism_resolution: async (bookEvent: BookEventOfType<'prism_resolution'>) => {
		await revealMysteries();
		await beat(300);
		await eventEmitter.broadcastAsync({
			type: 'featureEnd',
			before: bookEvent.featureWinBeforePrism,
			prisms: bookEvent.prismMultipliers,
			after: bookEvent.featureWinAfterPrism,
			capped: bookEvent.cappedFeatureWin,
		});
		// back to the base board for the round's final win; cells opened in the feature close again
		// (no transition screen)
		endFeature();
		if (stateGame.mathBoard) stateGame.unlocked = maskFromBoard(stateGame.mathBoard);
		stateGame.gameType = 'basegame';
		await beat(550);
	},

	// Soul's Choice: the mystery card, before the spin (a miss is just smoke, then a normal spin)
	// a base-game Blue Soul (math rev 5): it lands with value-weighted drama, pays at once, reaches out
	// with soft blue light to open the 2-3 nearest locked cells, and stays until the spin ends
	baseSoul: async (bookEvent: BookEventOfType<'baseSoul'>) => {
		const e = bookEvent;
		cheerForPositions([e.position]);
		hold(e.position, { orb: 'BLUE', value: e.value });
		stateGame.roundPayout = e.runningRoundPayout;
		const big = e.value >= 2000;
		const small = e.value < 100;
		soulSfx(big ? 'soul_land_big' : small ? 'soul_land_small' : 'soul_land', small ? 0.7 : 1);
		await read(big ? 900 : 350);
		stateBet.winBookEventAmount = e.runningRoundPayout;
		if (e.unlocked.length) {
			eventEmitter.broadcast({
				type: 'boardUnlock',
				positions: e.unlocked,
				kind: 'blue',
				from: e.position,
			});
			await beat(450);
		}
		stateGame.mathBoard = e.board;
		stateGameDerived.enhancedBoard.settle(toEngineBoard(e.board));
		await beat(250);
	},

	// Judgement (math rev 5): on a feature's last spin the scales weigh Heaven's Blue Souls against Hell's
	judgement: async (bookEvent: BookEventOfType<'judgement'>) => {
		await revealMysteries();
		const e = bookEvent;
		heartbeat(99);
		if (e.verdict === 'damnation') eventEmitter.broadcast({ type: 'demonCrack' });
		await eventEmitter.broadcastAsync({
			type: 'judgement',
			verdict: e.verdict,
			addedSpins: e.verdict === 'mercy' ? e.addedSpins : undefined,
			multiplier: e.verdict === 'damnation' ? e.multiplier : undefined,
		});
		if (e.verdict === 'mercy') {
			// the feature isn't over: the orb refills
			stateGame.spinsLeft = e.remainingSpins;
			eventEmitter.broadcast({ type: 'spinsAdded', spins: e.addedSpins });
			soulSfx('hourglass');
			await beat(1100);
		} else {
			// every Blue Soul is multiplied: a red pulse reaches each one
			eventEmitter.broadcast({
				type: 'soulBeams',
				from: BOARD_MIDDLE,
				to: e.affectedSouls.map((a) => a.position),
				color: BEAM.BLACK,
				duration: turbo() ? 300 : 800,
			});
			eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_multiplier_explosion_b' });
			shakeBoard(8, 450); // Damnation hits the whole board
			await beat(450);
			for (const a of e.affectedSouls) hold(a.position, { orb: 'BLUE', value: a.after });
			await beat(500);
		}
	},

	// math rev 7: the Soul Fall. A soul drops down one column and hangs over the Earth row: it stops in
	// Heaven (the Angel's Mercy upgrades the column's royals) or falls through (the Demon's Claim makes
	// the column's Hell cells wilds)
	soulFall: async (bookEvent: BookEventOfType<'soulFall'>) => {
		const e = bookEvent;
		const who = e.outcome === 'mercy' ? 'angel' : 'demon';
		eventEmitter.broadcast({ type: 'momentBanner', title: 'SOUL FALL', line: 'HEAVEN OR HELL?', side: 'both' });
		await eventEmitter.broadcastAsync({
			type: 'soulFallDrop',
			path: e.path,
			outcome: e.outcome,
			changed: e.positions,
		});
		eventEmitter.broadcast({ type: 'characterCheer', who, big: e.outcome === 'claim' });
		eventEmitter.broadcast(
			e.outcome === 'mercy'
				? { type: 'momentBanner', title: 'MERCY', line: 'THE ANGEL UPGRADES THE COLUMN', side: 'heaven' }
				: { type: 'momentBanner', title: 'CLAIM', line: `THE DEMON'S WILDS ×${e.multiplier}`, side: 'hell' },
		);
		stateGame.mathBoard = e.board;
		stateGameDerived.enhancedBoard.settle(toEngineBoard(e.board));
		await eventEmitter.broadcastAsync({
			type: 'cellBursts',
			positions: e.positions,
			side: e.outcome === 'mercy' ? 'heaven' : 'hell',
		});
		await beat(e.positions.length ? 300 : 250);
	},

	// math rev 7c: Max or Nothing. One soul falls: Heaven is the max win, Hell is nothing
	maxOrNothing: async (bookEvent: BookEventOfType<'maxOrNothing'>) => {
		const e = bookEvent;
		const heaven = e.outcome === 'heaven';
		eventEmitter.broadcast({ type: 'momentBanner', title: 'MAX OR NOTHING', line: 'HEAVEN OR HELL?', side: 'both' });
		await eventEmitter.broadcastAsync({
			type: 'soulFallDrop',
			path: e.path,
			outcome: heaven ? 'mercy' : 'claim',
			changed: [],
		});
		eventEmitter.broadcast({ type: 'characterCheer', who: heaven ? 'angel' : 'demon', big: true });
		eventEmitter.broadcast(
			heaven
				? { type: 'momentBanner', title: 'HEAVEN', line: 'THE MAX WIN', side: 'heaven' }
				: { type: 'momentBanner', title: 'HELL', line: 'THE DEMON KEEPS THIS SOUL', side: 'hell' },
		);
		await eventEmitter.broadcastAsync({
			type: 'cellBursts',
			positions: [[e.stopRow, e.column]],
			side: heaven ? 'heaven' : 'hell',
		});
		await beat(heaven ? 500 : 300);
	},

	// math rev 7: the chain tipped the Scales. Judgement: Heaven's Blessing drops wilds, Hell's Burning
	// burns the royals away and new symbols fall in
	scales: async (bookEvent: BookEventOfType<'scales'>) => {
		const e = bookEvent;
		eventEmitter.broadcast({ type: 'characterCheer', who: e.side === 'heaven' ? 'angel' : 'demon', big: true });
		await eventEmitter.broadcastAsync({ type: 'scalesJudgement', side: e.side, effect: e.effect });
		if (e.effect === 'blessing') {
			stateGame.mathBoard = e.board;
			stateGameDerived.enhancedBoard.settle(toEngineBoard(e.board));
			await eventEmitter.broadcastAsync({ type: 'cellBursts', positions: e.positions, side: 'heaven' });
		} else {
			eventEmitter.broadcast({ type: 'cellBursts', positions: e.removed, side: 'hell' });
			shakeBoard(6, 400);
			await explode(e.removed);
			await fall(e.board, e.removed);
		}
		await beat(300);
	},

	// math rev 7: the Rift. The Earth row tears open and its symbols spill into the rows beside it
	rift: async (bookEvent: BookEventOfType<'rift'>) => {
		const e = bookEvent;
		const columns = [...new Set(e.positions.map((p) => p[1]))].sort((a, b) => a - b);
		eventEmitter.broadcast({ type: 'characterCheer', who: 'both' });
		eventEmitter.broadcast({ type: 'momentBanner', title: 'THE RIFT', line: 'THE EARTH ROW TEARS OPEN', side: 'both' });
		shakeBoard(5, 350);
		await eventEmitter.broadcastAsync({ type: 'riftTear', row: e.row, columns, copied: e.positions });
		stateGame.mathBoard = e.board;
		stateGameDerived.enhancedBoard.settle(toEngineBoard(e.board));
		await eventEmitter.broadcastAsync({ type: 'cellBursts', positions: e.positions, side: 'heaven' });
		await beat(300);
	},

	mystery_selection: async (
		bookEvent: BookEventOfType<'mystery_selection'>,
		{ bookEvents }: BookEventContext,
	) => {
		// the card's face: a "five" card shows the feature its Scatters open
		const b = bookEvent.selectedBranch;
		const trigger = bookEvents.find((e) => e.type === 'freegame_trigger');
		const opens = trigger?.type === 'freegame_trigger' ? trigger.feature : undefined;
		const face =
			b === 'five' || b === 'five_judgement'
				? opens === 'RIVER_STYX'
					? 'river_styx'
					: 'pearly_gates'
				: b;
		await eventEmitter.broadcastAsync({
			type: 'soulsChoice',
			branch: face,
			judgement: b === 'five_judgement',
		});
	},

	// Resuming a round: rebuild the board as it stood (no animation), then carry on.
	// Resume (change list item 11): the events already played are replayed silently (soulReplay.ts), so
	// the board, the open cells and, mid-feature, the held souls, banked totals and
	// spins left are all back; then the rest of the round plays on.
	createBonusSnapshot: async (bookEvent: BookEventOfType<'createBonusSnapshot'>) => {
		const round = replayRound(bookEvent.bookEvents);
		if (!round.board) return;
		Object.assign(stateGame, {
			unlocked: round.mask,
			mathBoard: round.board,
			scatterCount: round.scatterCount,
			heavenWin: round.heavenWin,
			hellWin: round.hellWin,
			feature: round.feature,
			featureActive: round.featureActive,
			souls: round.souls,
			banked: round.banked,
			spinsLeft: round.spinsLeft,
			anticipation: !round.feature && round.scatterCount >= 2 ? round.scatterCount : 0,
			gameType: round.featureActive ? 'freegame' : 'basegame',
		});
		stateGameDerived.enhancedBoard.settle(toEngineBoard(round.board));
		// back mid-feature: the feature's quiet bed plays again, as it did before the cut
		if (round.featureActive) featureBed(true);
		if (!round.featureActive && round.running > 0) {
			eventEmitter.broadcast({ type: 'cascadePlaqueUpdate', multiplier: round.cascadeMultiplier });
			stateBet.winBookEventAmount = round.running;
		}
		const total = _.findLast(bookEvent.bookEvents, (e) => e.type === 'setTotalWin');
		if (total) await playBookEvent(total, { bookEvents: bookEvent.bookEvents });
	},
};
