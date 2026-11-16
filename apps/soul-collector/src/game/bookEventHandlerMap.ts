// Soul Collector book events -> what the player sees. The events arrive exactly as the math wrote them
// (typesBookEvent.ts); the helpers in soulBoard.ts / soulCascade.ts adapt boards and positions.
//
// Step 1 of the book adapter (base game): reveal, winInfo, unlock, cascade, scatterLanding (cascade),
// setTotalWin, finalWin, and the win tiers.
// Step 2 (features, soulFeature.ts): freegame_trigger, featureSpin, soul, golden_replace, scatterLanding in a
// feature, prism_resolution. The feature end has no event of its own: prism_resolution is the end.
// TODO(adapter step 3): mystery_selection (Soul's Choice reveal) is still skipped.
import _ from 'lodash';

import type { BookEventHandlerMap } from 'utils-book';
import { stateBet } from 'state-shared';

import { eventEmitter } from './eventEmitter';
import { playBookEvent, getSymbolY } from './utils';
import { winLevelMap, type WinLevelData } from './winLevelMap';
import { winLevelFor, winSceneFor } from './winTiers';
import { stateGame, stateGameDerived } from './stateGame.svelte';
import { SYMBOL_SIZE, SCATTER_LAND_SOUND_MAP } from './constants';
import { cascadeMoves } from './soulCascade';
import { key, type HeldSoul } from './soulFeature';
import { COLS, maskFromBoard, sideOf, toEngineBoard, toSlot, type MathPosition } from './soulBoard';
import type { BookEvent, BookEventOfType, BookEventContext } from './typesBookEvent';

const turbo = () => stateBet.isTurbo;
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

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

/** Big win and above: the tier's count-up. Below Big, the cascade plate has already shown the win. */
const presentWin = async (amount: number) => {
	const level = winLevelFor(amount / 100);
	const winLevelData = winLevelMap[level];
	if (winLevelData.type !== 'big') return;
	// Mega / Epic come in a Heaven and a Hell version; kept for the win-scene art (not drawn yet)
	stateGame.winScene = winSceneFor(level, {
		feature: stateGame.feature,
		heavenWin: stateGame.heavenWin,
		hellWin: stateGame.hellWin,
	});
	eventEmitter.broadcast({ type: 'winShow' });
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

const explode = async (positions: MathPosition[]) => {
	for (const p of positions) slotSymbol(p).symbolState = 'explosion';
	eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_multiplier_explosion_b' });
	await wait(turbo() ? 150 : 380);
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
	const perRow = turbo() ? 35 : 75;
	await Promise.all(
		moves
			.filter((m) => m.fromRow !== m.toRow)
			.map(async (m) => {
				const symbol = stateGame.board[m.col].reelState.symbols[m.toRow + 1];
				await symbol.symbolY.set(getSymbolY(m.fromRow), { duration: 0 });
				await symbol.symbolY.set(getSymbolY(m.toRow), {
					duration: Math.min(900, (m.toRow - m.fromRow) * perRow),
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
		eventEmitter.broadcast({ type: 'boardUnlock', positions: pendingUnlock });
	pendingUnlock = [];
};

// --- feature helpers ----------------------------------------------------------------------------

const split = (e: { heavenScatterCount: number; hellScatterCount: number }) => ({
	heaven: e.heavenScatterCount,
	hell: e.hellScatterCount,
});
const hold = (p: MathPosition, soul: HeldSoul) => (stateGame.souls[key(p[0], p[1])] = soul);
const BEAM = { GREEN: 0x4dff9a, BLACK: 0xc0283a };
/** a soul with no free cell to sit on (Green / Black, position null) beams from the board's middle */
const BOARD_MIDDLE: MathPosition = [7, 3];
const beat = (base: number) => wait(turbo() ? base * 0.4 : base);

const endFeature = () => {
	stateGame.featureActive = false;
	stateGame.souls = {};
	stateGame.banked = 0;
	stateGame.spinsLeft = 0;
};

const notYet = new Set<string>();
const skip = (type: string) => async () => {
	// TODO(adapter step 2/3): feature events. Skipped so base rounds with a feature still finish.
	if (!notYet.has(type))
		console.info(`[soul] "${type}" is not presented yet (book adapter step 2)`);
	notYet.add(type);
};

// --- handlers -----------------------------------------------------------------------------------

export const bookEventHandlerMap: BookEventHandlerMap<BookEvent, BookEventContext> = {
	reveal: async (bookEvent: BookEventOfType<'reveal'>) => {
		pendingUnlock = [];
		Object.assign(stateGame, {
			scatterCount: 0,
			heavenWin: 0,
			hellWin: 0,
			feature: undefined,
			winScene: undefined,
		});
		endFeature();
		stateGame.gameType = 'basegame';
		stateGame.unlocked = maskFromBoard(bookEvent.board);
		stateGame.mathBoard = bookEvent.board;
		eventEmitter.broadcast({ type: 'tumbleWinAmountReset' });
		eventEmitter.broadcast({ type: 'cascadePlaqueReset' });
		eventEmitter.broadcast({ type: 'scatterMeterReset' });
		await stateGameDerived.enhancedBoard.spin({
			revealEvent: {
				index: bookEvent.index,
				type: 'reveal',
				board: toEngineBoard(bookEvent.board),
				anticipation: Array(COLS).fill(0),
			},
		});
		eventEmitter.broadcast({ type: 'soundScatterCounterClear' });
		stateGame.scatterCount = bookEvent.scatterPositions.length;
		eventEmitter.broadcast({ type: 'scatterMeterUpdate', count: stateGame.scatterCount });
	},

	winInfo: async (bookEvent: BookEventOfType<'winInfo'>) => {
		for (const win of bookEvent.wins) {
			const side = sideOf(win.positions);
			if (side === 'heaven') stateGame.heavenWin += win.win;
			if (side === 'hell') stateGame.hellWin += win.win;
		}
		eventEmitter.broadcast({
			type: 'cascadePlaqueUpdate',
			multiplier: bookEvent.cascadeMultiplier,
		});
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_winlevel_small' });
		eventEmitter.broadcast({ type: 'tumbleWinAmountShow' });
		await Promise.all([
			eventEmitter.broadcastAsync({
				type: 'boardWithAnimateSymbols',
				symbolPositions: _.flatten(bookEvent.wins.map((w) => w.positions)).map(toSlot),
			}),
			// animate: false, as the sample does. TumbleWinAmountText only reports "done" for an animated
			// update when its Spine animation changes, so a second animated win in a round would never finish.
			eventEmitter.broadcastAsync({
				type: 'tumbleWinAmountUpdate',
				amount: bookEvent.runningRoundPayout,
				animate: false,
			}),
		]);
	},

	unlock: async (bookEvent: BookEventOfType<'unlock'>) => {
		pendingUnlock.push(...bookEvent.positions);
	},

	cascade: async (bookEvent: BookEventOfType<'cascade'>) => {
		await explode(bookEvent.removed);
		flushUnlock();
		await fall(bookEvent.board, bookEvent.removed);
	},

	scatterLanding: async (bookEvent: BookEventOfType<'scatterLanding'>) => {
		if (bookEvent.context === 'feature') {
			// a late Scatter: it stays put, like a held soul, and may upgrade the feature
			for (const p of bookEvent.positions) hold(p, { orb: 'SCATTER' });
			stateGame.scatterCount = bookEvent.scatterCount;
			eventEmitter.broadcast({ type: 'soundOnce', name: SCATTER_LAND_SOUND_MAP[5] });
			eventEmitter.broadcast({ type: 'scatterMeterUpdate', count: bookEvent.scatterCount });
			await beat(450);
			const up = bookEvent.upgrade;
			if (!up) return;
			stateGame.feature = up.to;
			stateGame.spinsLeft = up.remainingSpins;
			await eventEmitter.broadcastAsync({
				type: 'featureUpgrade',
				to: up.to,
				addedSpins: up.addedSpins,
				tieBreak: up.tieBreak,
				split: split(bookEvent),
				fullGrid: up.fullGrid,
			});
			if (up.fullGrid) eventEmitter.broadcast({ type: 'boardUnlockAll' });
			else if (up.openedPositions.length)
				eventEmitter.broadcast({ type: 'boardUnlock', positions: up.openedPositions });
			return;
		}
		// the cascade board already holds the new Scatters: play their land and fill the meter
		for (const p of bookEvent.positions) slotSymbol(p).symbolState = 'land';
		stateGame.scatterCount = bookEvent.scatterCount;
		const n = Math.max(
			1,
			Math.min(5, bookEvent.scatterCount),
		) as keyof typeof SCATTER_LAND_SOUND_MAP;
		eventEmitter.broadcast({ type: 'soundOnce', name: SCATTER_LAND_SOUND_MAP[n] });
		eventEmitter.broadcast({ type: 'scatterMeterUpdate', count: bookEvent.scatterCount });
		await wait(turbo() ? 150 : 450);
	},

	setTotalWin: async (bookEvent: BookEventOfType<'setTotalWin'>) => {
		stateBet.winBookEventAmount = bookEvent.amount;
	},

	finalWin: async (bookEvent: BookEventOfType<'finalWin'>) => {
		flushUnlock();
		await presentWin(bookEvent.amount);
		eventEmitter.broadcast({ type: 'tumbleWinAmountHide' });
	},

	// --- features (step 2) ---

	freegame_trigger: async (bookEvent: BookEventOfType<'freegame_trigger'>) => {
		flushUnlock();
		eventEmitter.broadcast({ type: 'tumbleWinAmountHide' });
		stateGame.feature = bookEvent.feature;
		await eventEmitter.broadcastAsync({
			type: 'featureIntro',
			feature: bookEvent.feature,
			spins: bookEvent.startingSpins,
			tieBreak: bookEvent.tieBreak,
			split: split(bookEvent),
			fullGrid: bookEvent.fullGrid,
		});
		// the feature's cells (run.py): Soul Collect 3 plays on the opening 30, full-grid features on all
		// 98, the rest keep what the base round opened
		if (bookEvent.feature === 'SOUL_COLLECT_3')
			eventEmitter.broadcast({ type: 'boardUnlockReset' });
		if (bookEvent.fullGrid) eventEmitter.broadcast({ type: 'boardUnlockAll' });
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
		stateGame.gameType = 'freegame'; // the background cross-fades to the feature scene
		stateGame.featureActive = true;
		await beat(400);
	},

	featureSpin: async (bookEvent: BookEventOfType<'featureSpin'>) => {
		stateGame.spinsLeft = bookEvent.remainingSpins;
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_reel_stop_1' });
		await beat(450);
	},

	soul: async (bookEvent: BookEventOfType<'soul'>) => {
		const e = bookEvent;
		switch (e.orb) {
			case 'BLUE':
				hold(e.position, { orb: 'BLUE', value: e.value });
				break;
			case 'PURPLE':
				hold(e.position, { orb: 'PURPLE', spins: e.addedSpins });
				break;
			case 'GOLDEN':
				hold(e.position, { orb: 'GOLDEN', opened: e.opened });
				eventEmitter.broadcast({ type: 'boardUnlock', positions: e.positions });
				break;
			case 'PRISM':
				hold(e.position, { orb: 'PRISM', mult: e.multiplier });
				break;
			case 'GREEN': {
				if (e.position) hold(e.position, { orb: 'GREEN', mult: e.multiplier });
				await beat(250);
				eventEmitter.broadcast({
					type: 'soulBeams',
					from: e.position ?? BOARD_MIDDLE,
					to: e.affectedSouls.map((a) => a.position),
					color: BEAM.GREEN,
					duration: turbo() ? 300 : 700,
				});
				await beat(350);
				for (const a of e.affectedSouls) hold(a.position, { orb: 'BLUE', value: a.after });
				break;
			}
			case 'BLACK': {
				const blues = Object.entries(stateGame.souls)
					.filter(([, s]) => s.orb === 'BLUE')
					.map(([k]) => k.split(',').map(Number) as MathPosition);
				eventEmitter.broadcast({
					type: 'soulBeams',
					from: e.position ?? BOARD_MIDDLE,
					to: blues,
					color: BEAM.BLACK,
					duration: turbo() ? 300 : 800,
				});
				await beat(450);
				for (const p of e.reopened) delete stateGame.souls[key(p[0], p[1])];
				stateGame.banked += e.collected;
				if (e.position) hold(e.position, { orb: 'BLACK', stored: e.storedValue });
				break;
			}
		}
		stateGame.spinsLeft = e.remainingSpins;
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_winlevel_small' });
		await beat(300);
	},

	// Eternal: a Golden Soul has nothing left to open, so it turns into a Blue Soul (the next event)
	golden_replace: async (bookEvent: BookEventOfType<'golden_replace'>) => {
		hold(bookEvent.position, { orb: 'GOLDEN', opened: 0 });
		await beat(350);
	},

	prism_resolution: async (bookEvent: BookEventOfType<'prism_resolution'>) => {
		await beat(300);
		await eventEmitter.broadcastAsync({
			type: 'featureEnd',
			before: bookEvent.featureWinBeforePrism,
			prisms: bookEvent.prismMultipliers,
			after: bookEvent.featureWinAfterPrism,
			capped: bookEvent.cappedFeatureWin,
		});
		// back to the base board for the round's final win; cells opened in the feature close again
		endFeature();
		if (stateGame.mathBoard) stateGame.unlocked = maskFromBoard(stateGame.mathBoard);
		stateGame.gameType = 'basegame';
	},

	mystery_selection: skip('mystery_selection'), // TODO(adapter step 3)

	// Resuming a round: rebuild the board as it stood (no animation), then carry on.
	// TODO(adapter step 4): a round resumed mid-feature starts its souls from empty (spins left, held souls,
	// banked Black totals are not rebuilt yet); the payout is still right (setTotalWin).
	createBonusSnapshot: async (bookEvent: BookEventOfType<'createBonusSnapshot'>) => {
		const { bookEvents } = bookEvent;
		const reveal = _.findLast(bookEvents, (e) => e.type === 'reveal') as
			| BookEventOfType<'reveal'>
			| undefined;
		if (!reveal) return;
		const lastBoard = _.findLast(bookEvents, (e) => e.type === 'cascade' || e.type === 'reveal') as
			| BookEventOfType<'cascade' | 'reveal'>
			| undefined;
		stateGame.unlocked = maskFromBoard(reveal.board);
		for (const e of bookEvents)
			if (e.type === 'unlock') for (const [r, c] of e.positions) stateGame.unlocked[c][r] = true;
		const board = lastBoard?.board ?? reveal.board;
		stateGame.mathBoard = board;
		stateGameDerived.enhancedBoard.settle(toEngineBoard(board));
		const landing = _.findLast(bookEvents, (e) => e.type === 'scatterLanding') as
			| BookEventOfType<'scatterLanding'>
			| undefined;
		stateGame.scatterCount = landing?.scatterCount ?? reveal.scatterPositions.length;
		eventEmitter.broadcast({ type: 'scatterMeterUpdate', count: stateGame.scatterCount });
		const total = _.findLast(bookEvents, (e) => e.type === 'setTotalWin');
		if (total) await playBookEvent(total, { bookEvents });
	},
};
