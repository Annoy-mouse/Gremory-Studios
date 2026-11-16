// Soul Collector book events -> what the player sees. The events arrive exactly as the math wrote them
// (typesBookEvent.ts); the helpers in soulBoard.ts / soulCascade.ts adapt boards and positions.
//
// Step 1 of the book adapter (base game): reveal, winInfo, unlock, cascade, scatterLanding (cascade),
// setTotalWin, finalWin, and the win tiers. The feature events (freegame_trigger, featureSpin, soul,
// golden_replace, prism_resolution, mystery_selection, scatterLanding in a feature) are TODO(adapter step 2/3):
// they are skipped for now, so a round that triggers a feature still finishes and pays its real total.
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
		if (bookEvent.context === 'feature') return skip('scatterLanding (feature)')();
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

	// step 2/3
	freegame_trigger: skip('freegame_trigger'),
	featureSpin: skip('featureSpin'),
	soul: skip('soul'),
	golden_replace: skip('golden_replace'),
	prism_resolution: skip('prism_resolution'),
	mystery_selection: skip('mystery_selection'),

	// Resuming a round: rebuild the board as it stood (no animation), then carry on.
	// TODO(adapter step 4): feature state (spins left, held souls, prism) once step 2 exists.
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
