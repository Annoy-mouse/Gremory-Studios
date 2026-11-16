import _ from 'lodash';

import { recordBookEvent, checkIsMultipleRevealEvents, type BookEventHandlerMap } from 'utils-book';
import { stateBet } from 'state-shared';

import { eventEmitter } from './eventEmitter';
import { playBookEvent } from './utils';
import { winLevelMap, type WinLevel, type WinLevelData } from './winLevelMap';
import { stateGame, stateGameDerived } from './stateGame.svelte';
import type { BookEvent, BookEventOfType, BookEventContext } from './typesBookEvent';
import type { Position } from './types';
import type { BonusTier } from './typesBookEvent';
import { cellFx, cellKey, setCellFx } from './santaFx';
import { BOARD_DIMENSIONS } from './constants';

// Santa Paws: which bonus tier a freeSpinTrigger starts. Books send bonusStart just after it; bought bonuses
// may have no scatter positions, so look ahead first and fall back on the scatter count (3/4/5/6).
const upcomingTier = (bookEvent: BookEventOfType<'freeSpinTrigger'>, bookEvents: BookEvent[]): BonusTier => {
	const next = bookEvents.find((e) => e.type === 'bonusStart' && e.index > bookEvent.index) as BookEventOfType<'bonusStart'> | undefined;
	if (next) return next.bonus;
	const n = bookEvent.positions.length;
	return n >= 6 ? 'hidden' : n === 5 ? 'legendary' : n === 4 ? 'super' : 'normal';
};

// visible Scatters on the board (rows 1-4 of the padded board)
const visibleScatters = () =>
	stateGameDerived
		.boardRaw()
		.reduce((sum, reel) => sum + reel.slice(1, BOARD_DIMENSIONS.y + 1).filter((s) => s.name === 'S').length, 0);

const winLevelSoundsPlay = ({ winLevelData }: { winLevelData: WinLevelData }) => {
	if (winLevelData?.alias === 'max') eventEmitter.broadcastAsync({ type: 'uiHide' });
	if (winLevelData?.sound?.sfx) {
		eventEmitter.broadcast({ type: 'soundOnce', name: winLevelData.sound.sfx });
	}
	if (winLevelData?.sound?.bgm) {
		eventEmitter.broadcast({ type: 'soundMusic', name: winLevelData.sound.bgm });
	}
	if (winLevelData?.type === 'big') {
		eventEmitter.broadcast({ type: 'soundLoop', name: 'sfx_bigwin_coinloop' });
	}
};

const winLevelSoundsStop = () => {
	eventEmitter.broadcast({ type: 'soundStop', name: 'sfx_bigwin_coinloop' });
	if (stateBet.activeBetModeKey === 'SUPERSPIN' || stateGame.gameType === 'freeSpins') {
		// check if SUPERSPIN, when finishing a bet.
		eventEmitter.broadcast({ type: 'soundMusic', name: 'bgm_freespin' });
	} else {
		eventEmitter.broadcast({ type: 'soundMusic', name: 'bgm_main' });
	}
	eventEmitter.broadcastAsync({ type: 'uiShow' });
};

const animateSymbols = async ({ positions }: { positions: Position[] }) => {
	eventEmitter.broadcast({ type: 'boardShow' });
	await eventEmitter.broadcastAsync({
		type: 'boardWithAnimateSymbols',
		symbolPositions: positions,
	});
};

export const bookEventHandlerMap: BookEventHandlerMap<BookEvent, BookEventContext> = {
	reveal: async (bookEvent: BookEventOfType<'reveal'>, { bookEvents }: BookEventContext) => {
		eventEmitter.broadcast({ type: 'tumbleWinAmountReset' });
		// Santa Paws: new spin, so reset the scene's scatter count, the Scatter lights and the symbols' win state
		stateGame.santaScatterCount = 0;
		stateGame.scatterLightsOff = false;
		cellFx.clear();
		eventEmitter.broadcast({ type: 'santaRevealStart' });
		const isBonusGame = checkIsMultipleRevealEvents({ bookEvents });
		if (isBonusGame) {
			eventEmitter.broadcast({ type: 'stopButtonEnable' });
			recordBookEvent({ bookEvent });
		}

		stateGame.gameType = bookEvent.gameType;
		await stateGameDerived.enhancedBoard.spin({ revealEvent: bookEvent });
		eventEmitter.broadcast({ type: 'soundScatterCounterClear' });
		// near miss: exactly two Scatters (one short of a bonus or a retrigger): their lights flicker and go dark
		if (visibleScatters() === 2) stateGame.scatterLightsOff = true;
		eventEmitter.broadcast({ type: 'santaRevealDone', scatters: visibleScatters() });
	},
	winInfo: async (bookEvent: BookEventOfType<'winInfo'>) => {
		// Santa Paws win tiers: each symbol animates by how many reels its way win spans (3, 4, 5-6; symbolView.ts)
		const board = stateGameDerived.boardRaw();
		bookEvent.wins.forEach((win) => {
			const reels = win.kind ?? new Set(win.positions.map((p) => p.reel)).size;
			win.positions.forEach((p) => {
				const name = board[p.reel]?.[p.row]?.name as string | undefined;
				if (!name || name === 'W' || name === 'M') return;
				const key = cellKey(p.reel, p.row);
				setCellFx(key, { tier: Math.max(cellFx.get(key)?.tier ?? 0, reels) });
			});
		});

		const promise1 = async () => {
			eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_winlevel_small' });
			// ways wins share cells (a Wild can pay for several symbols): animate each cell once, or the
			// second animation request overwrites the first one's completion callback and the round never ends
			await animateSymbols({
				positions: _.uniqBy(
					_.flatten(bookEvent.wins.map((win) => win.positions)),
					(p) => `${p.reel}:${p.row}`,
				),
			});
		};

		const promise2 = async () => {
			await eventEmitter.broadcastAsync({
				type: 'showClusterWinAmounts',
				wins: bookEvent.wins.map((win) => {
					return {
						win: win.meta.winWithoutMult,
						mult: win.meta.globalMult,
						result: win.meta.winWithoutMult * win.meta.globalMult,
						reel: win.meta.overlay.reel,
						row: win.meta.overlay.row,
					};
				}),
			});
		};

		await Promise.all([promise1(), promise2()]);
	},
	updateTumbleWin: async (bookEvent: BookEventOfType<'updateTumbleWin'>) => {
		if (bookEvent.amount > 0) {
			eventEmitter.broadcast({ type: 'tumbleWinAmountShow' });
			eventEmitter.broadcast({
				type: 'tumbleWinAmountUpdate',
				amount: bookEvent.amount,
				animate: false,
			});
		}
	},
	setTotalWin: async (bookEvent: BookEventOfType<'setTotalWin'>) => {
		stateBet.winBookEventAmount = bookEvent.amount;
	},
	freeSpinTrigger: async (bookEvent: BookEventOfType<'freeSpinTrigger'>, { bookEvents }: BookEventContext) => {
		// animate scatters
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_scatter_win_v2' });
		await animateSymbols({ positions: bookEvent.positions });
		// Santa Paws: the Akita barks twice and turns a circle (Hidden: rips open the gift and gets his Santa hat)
		stateGame.bonusTier = upcomingTier(bookEvent, bookEvents);
		await eventEmitter.broadcastAsync({ type: 'santaFeatureIntro', tier: stateGame.bonusTier });
		// show free spin intro
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_superfreespin' });
		await eventEmitter.broadcastAsync({ type: 'uiHide' });
		await eventEmitter.broadcastAsync({ type: 'transition' });
		eventEmitter.broadcast({ type: 'freeSpinIntroShow' });
		eventEmitter.broadcast({ type: 'soundOnce', name: 'jng_intro_fs' });
		eventEmitter.broadcast({ type: 'soundMusic', name: 'bgm_freespin' });
		await eventEmitter.broadcastAsync({
			type: 'freeSpinIntroUpdate',
			totalFreeSpins: bookEvent.totalFs,
		});
		stateGame.gameType = 'freeSpins';
		eventEmitter.broadcast({ type: 'freeSpinIntroHide' });
		eventEmitter.broadcast({ type: 'boardFrameGlowShow' });
		eventEmitter.broadcast({ type: 'freeSpinCounterShow' });
		eventEmitter.broadcast({
			type: 'freeSpinCounterUpdate',
			current: undefined,
			total: bookEvent.totalFs,
		});
		await eventEmitter.broadcastAsync({ type: 'uiShow' });
		await eventEmitter.broadcastAsync({ type: 'drawerButtonShow' });
		eventEmitter.broadcast({ type: 'drawerFold' });
	},
	updateFreeSpin: async (bookEvent: BookEventOfType<'updateFreeSpin'>) => {
		eventEmitter.broadcast({ type: 'freeSpinCounterShow' });
		eventEmitter.broadcast({
			type: 'freeSpinCounterUpdate',
			current: bookEvent.amount,
			total: bookEvent.total,
		});
	},
	updateGlobalMult: async (bookEvent: BookEventOfType<'updateGlobalMult'>) => {
		eventEmitter.broadcast({ type: 'globalMultiplierShow' });
		if (bookEvent.globalMult === 1) {
			eventEmitter.broadcast({ type: 'tumbleWinAmountReset' });
		}
		await eventEmitter.broadcastAsync({
			type: 'globalMultiplierUpdate',
			multiplier: bookEvent.globalMult, // resets when multiplier === 1
		});
	},
	freeSpinEnd: async (bookEvent: BookEventOfType<'freeSpinEnd'>) => {
		const winLevelData = winLevelMap[bookEvent.winLevel as WinLevel];

		await eventEmitter.broadcastAsync({ type: 'uiHide' });
		stateGame.gameType = 'basegame';
		eventEmitter.broadcast({ type: 'boardFrameGlowHide' });
		eventEmitter.broadcast({ type: 'globalMultiplierHide' });
		eventEmitter.broadcast({ type: 'freeSpinOutroShow' });
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_youwon_panel' });
		winLevelSoundsPlay({ winLevelData });
		await eventEmitter.broadcastAsync({
			type: 'freeSpinOutroCountUp',
			amount: bookEvent.amount,
			winLevelData,
		});
		winLevelSoundsStop();
		eventEmitter.broadcast({ type: 'freeSpinOutroHide' });
		eventEmitter.broadcast({ type: 'freeSpinCounterHide' });
		eventEmitter.broadcast({ type: 'globalMultiplierHide' });
		eventEmitter.broadcast({ type: 'tumbleWinAmountHide' });
		await eventEmitter.broadcastAsync({ type: 'transition' });
		// back in the base game: the Akita kicks snow over the smashed ornaments and the pile is gone
		await eventEmitter.broadcastAsync({ type: 'santaPileCleanup' });
		await eventEmitter.broadcastAsync({ type: 'uiShow' });
		await eventEmitter.broadcastAsync({ type: 'drawerUnfold' });
		eventEmitter.broadcast({ type: 'drawerButtonHide' });
	},
	boardMultiplierInfo: async (bookEvent: BookEventOfType<'boardMultiplierInfo'>) => {
		eventEmitter.broadcast({ type: 'tumbleWinAmountShow' });
		await eventEmitter.broadcastAsync({
			type: 'tumbleWinAmountUpdate',
			amount: bookEvent.winInfo.tumbleWin,
			animate: false,
		});
		eventEmitter.broadcast({ type: 'multiplierBoardShow' });
		eventEmitter.broadcast({ type: 'multiplierBoardInit' });
		eventEmitter.broadcast({ type: 'soundOnce', name: 'tumble_win_4' });
		await eventEmitter.broadcastAsync({ type: 'multiplierBoardAnimate' });
		eventEmitter.broadcast({ type: 'boardWithMovingMultiplierTexts' });
		await eventEmitter.broadcastAsync({ type: 'multiplierBoardMove' });
		eventEmitter.broadcast({ type: 'multiplierBoardReset' });
		eventEmitter.broadcast({ type: 'multiplierBoardHide' });
		eventEmitter.broadcast({ type: 'multiplierTotalShow' });
		eventEmitter.broadcast({
			type: 'multiplierTotalUpdate',
			totalMultiplier: bookEvent.winInfo.boardMult,
		});
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_multiplier_win' });
		await eventEmitter.broadcastAsync({ type: 'multiplierTotalAnimate' });
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_multiplier_explosion_a' });
		eventEmitter.broadcast({ type: 'multiplierTotalHide' });
		await eventEmitter.broadcastAsync({
			type: 'tumbleWinAmountUpdate',
			amount: bookEvent.winInfo.totalWin,
			animate: true,
		});
	},
	tumbleBoard: async (bookEvent: BookEventOfType<'tumbleBoard'>) => {
		eventEmitter.broadcast({ type: 'boardHide' });
		eventEmitter.broadcast({ type: 'tumbleBoardShow' });
		eventEmitter.broadcast({ type: 'tumbleBoardInit', addingBoard: bookEvent.newSymbols });
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_multiplier_explosion_b' });
		await eventEmitter.broadcastAsync({
			type: 'tumbleBoardExplode',
			explodingPositions: bookEvent.explodingSymbols,
		});
		// Santa Paws books: drop the old hidden top padding on refilling reels (santaPawsBook.ts explains why)
		((bookEvent as any).dropPaddingReels as number[] | undefined)?.forEach((reel) => {
			const padding = stateGame.tumbleBoardBase[reel]?.[0];
			if (padding) padding.symbolState = 'explosion';
		});
		eventEmitter.broadcast({ type: 'tumbleBoardRemoveExploded' });
		await eventEmitter.broadcastAsync({ type: 'tumbleBoardSlideDown' });
		eventEmitter.broadcast({
			type: 'boardSettle',
			board: stateGameDerived
				.tumbleBoardCombined()
				.map((tumbleReel) => tumbleReel.map((tumbleSymbol) => tumbleSymbol.rawSymbol)),
		});
		eventEmitter.broadcast({ type: 'tumbleBoardReset' });
		eventEmitter.broadcast({ type: 'tumbleBoardHide' });
		eventEmitter.broadcast({ type: 'boardShow' });
		// development check: the grid on screen must be exactly the math book's grid after every tumble
		const expected = (bookEvent as any).__expectedBoard as { name: string; multiplier?: number }[][] | undefined;
		if (import.meta.env.DEV && expected) {
			const shown = stateGameDerived.boardRaw().map((reel) => reel.slice(1, reel.length - 1));
			const key = (s: { name: string; multiplier?: number }) => `${s.name}${s.multiplier ?? ''}`;
			const same = shown.every((reel, r) => reel.map(key).join() === expected[r].map(key).join());
			const tally = ((globalThis as any).__santaPawsBoardChecks ??= { ok: 0, mismatches: [] as unknown[] });
			if (same) {
				tally.ok += 1;
				console.debug('Santa Paws board check: OK after tumble', bookEvent.index);
			} else {
				tally.mismatches.push({ event: bookEvent.index, shown, expected });
				console.error('Santa Paws board mismatch after tumble', bookEvent.index, { shown, expected });
			}
		}
	},
	setWin: async (bookEvent: BookEventOfType<'setWin'>) => {
		const winLevelData = winLevelMap[bookEvent.winLevel as WinLevel];

		eventEmitter.broadcast({ type: 'winShow' });
		winLevelSoundsPlay({ winLevelData });
		await eventEmitter.broadcastAsync({
			type: 'winUpdate',
			amount: bookEvent.amount,
			winLevelData,
		});
		winLevelSoundsStop();
		eventEmitter.broadcast({ type: 'winHide' });
	},
	finalWin: async (bookEvent: BookEventOfType<'finalWin'>) => {
		eventEmitter.broadcast({ type: 'globalMultiplierHide' });
		eventEmitter.broadcast({ type: 'tumbleWinAmountHide' });
	},
	// Santa Paws
	bonusStart: async (bookEvent: BookEventOfType<'bonusStart'>) => {
		// which tier is playing (normal / super / legendary / hidden); the tier intro art comes with the Santa Paws art
		stateGame.bonusTier = bookEvent.bonus;
	},
	freeSpinRetrigger: async (bookEvent: BookEventOfType<'freeSpinRetrigger'>) => {
		// exactly three Scatters in a free spin: +5 spins in the same tier
		eventEmitter.broadcast({ type: 'soundOnce', name: 'sfx_scatter_win_v2' });
		eventEmitter.broadcast({ type: 'santaRetrigger' });
		await animateSymbols({ positions: bookEvent.positions });
		eventEmitter.broadcast({ type: 'freeSpinCounterShow' });
		eventEmitter.broadcast({
			type: 'freeSpinCounterUpdate',
			current: undefined,
			total: bookEvent.totalFs,
		});
	},
	wincap: async (bookEvent: BookEventOfType<'wincap'>) => {
		// the round reached 91,500x: play stops; setWin / freeSpinEnd show the max-win celebration
		stateBet.winBookEventAmount = bookEvent.amount;
	},
	// customised
	createBonusSnapshot: async (bookEvent: BookEventOfType<'createBonusSnapshot'>) => {
		const { bookEvents } = bookEvent;

		function findLastBookEvent<T>(type: T) {
			return _.findLast(bookEvents, (bookEvent) => bookEvent.type === type) as
				| BookEventOfType<T>
				| undefined;
		}

		const lastBonusStartEvent = findLastBookEvent('bonusStart' as const);
		const lastFreeSpinTriggerEvent = findLastBookEvent('freeSpinTrigger' as const);
		const lastUpdateFreeSpinEvent = findLastBookEvent('updateFreeSpin' as const);
		const lastSetTotalWinEvent = findLastBookEvent('setTotalWin' as const);
		const lastUpdateGlobalMultEvent = findLastBookEvent('updateGlobalMult' as const);

		if (lastBonusStartEvent) await playBookEvent(lastBonusStartEvent, { bookEvents });
		if (lastFreeSpinTriggerEvent) await playBookEvent(lastFreeSpinTriggerEvent, { bookEvents });
		if (lastUpdateFreeSpinEvent) playBookEvent(lastUpdateFreeSpinEvent, { bookEvents });
		if (lastSetTotalWinEvent) playBookEvent(lastSetTotalWinEvent, { bookEvents });
		if (lastUpdateGlobalMultEvent) playBookEvent(lastUpdateGlobalMultEvent, { bookEvents });
	},
};
