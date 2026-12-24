// Connects the Gremory HUD to the engine. Call `createEngineHudAdapter()` during component initialisation (it reads
// Svelte context), inside a game that has the engine's event emitter and xstate context set (every engine game does).
//
// Every rule is the engine's own:
//   spin / stop          -> same logic as components-ui-pixi ButtonBetProvider (slam-stop, stop-button lock)
//   autoplay             -> same as components-ui-html AutoSpinsStartButton; loss / single-win limits are enforced by
//                           utils-xstate createIntermediateMachineAutoBet
//   bonus buy / activate -> same as components-ui-html ModalBuyBonusConfirm; prices from stateMeta.betModeMeta
//   bet levels           -> stateConfig.betAmountOptions (filled from the RGS authenticate response)
//   win readout          -> same conversion as components-ui-pixi LabelWin
import {
	stateBet,
	stateBetDerived,
	stateConfig,
	stateMeta,
	stateSound,
	stateUi,
	stateUrlDerived,
	INFINITY_MARK,
} from 'state-shared';
import { getContextEventEmitter } from 'utils-event-emitter';
import { getContextXstate } from 'utils-xstate';
import { balanceDecimals, bookEventAmountToNormalisedAmount, numberToCurrencyString } from 'utils-shared/amount';

import type { HudAdapter, HudBonus, HudCapabilities, HudRound } from '../types';

type EngineHudOptions = {
	/** the game calls adapter.notifyFeature() when a feature triggers */
	stopOnFeature?: boolean;
	/** map bet-mode keys to their cards' picture, badge, volatility (1-5) and so on */
	bonusExtras?: Record<string, Partial<HudBonus>>;
	/** sessionStorage key for this title's round history; omit to keep it in memory only */
	historyKey?: string;
	/** History replays: `capture` returns what the game needs to play the round that just ended (or null), and
	 *  `play` plays it back. The adapter keeps the captures (the last REPLAY_KEEP rounds) */
	replay?: { capture: () => unknown; play: (data: unknown, round: HudRound) => void };
};

const REPLAY_KEEP = 30;

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type AnyEmitter = { broadcast: (e: any) => void; subscribeOnMount: (m: Record<string, (e: any) => void>) => void };

export const createEngineHudAdapter = (options: EngineHudOptions = {}): HudAdapter => {
	const { eventEmitter } = getContextEventEmitter() as unknown as { eventEmitter: AnyEmitter };
	const { stateXstateDerived } = getContextXstate();

	// ---- stop-button lock, exactly as ButtonBetProvider ----
	let stopDisabled = $state(false);
	eventEmitter.subscribeOnMount({
		stopButtonClick: () => (stopDisabled = true),
		stopButtonEnable: () => (stopDisabled = false),
	});

	// ---- autoplay bookkeeping (the counter itself lives in stateBet) ----
	let autoplayTotal = $state(0);
	let stopOnFeatureArmed = false;

	// ---- sound on/off remembers the volume it had ----
	let lastSfx = stateSound.volumeValueSoundEffect || 75;
	let lastMusic = stateSound.volumeValueMusic || 75;

	// ---- session history: one entry per round, recorded when the engine returns to idle ----
	const load = (): HudRound[] => {
		if (!options.historyKey) return [];
		try {
			return JSON.parse(sessionStorage.getItem(options.historyKey) ?? '[]');
		} catch {
			return [];
		}
	};
	let history = $state<HudRound[]>(load());
	let pending: { bet: number; mode: string; time: number } | null = null;
	const winNow = () => bookEventAmountToNormalisedAmount(stateBet.winBookEventAmount);

	// replay captures, by round id (memory, and sessionStorage when it fits)
	const replayKey = options.historyKey ? `${options.historyKey}-replays` : '';
	const replays: Record<string, unknown> = (() => {
		if (!replayKey) return {};
		try {
			return JSON.parse(sessionStorage.getItem(replayKey) ?? '{}');
		} catch {
			return {};
		}
	})();
	const keepReplay = (id: string, data: unknown) => {
		replays[id] = data;
		const ids = Object.keys(replays).sort((a, b) => Number(b) - Number(a));
		for (const old of ids.slice(REPLAY_KEEP)) delete replays[old];
		if (!replayKey) return;
		// big bonus rounds may not all fit: drop the oldest until it does
		for (let n = Math.min(ids.length, REPLAY_KEEP); n > 0; n--) {
			try {
				const keep = Object.fromEntries(ids.slice(0, n).map((k) => [k, replays[k]]));
				sessionStorage.setItem(replayKey, JSON.stringify(keep));
				return;
			} catch {
				/* too big: try with fewer */
			}
		}
	};

	const startRound = () => {
		// what the round cost: the bet times its mode's price (bought bonuses too, which betCost() leaves at 1x)
		const cost = stateBet.betAmount * (stateBetDerived.activeBetMode()?.costMultiplier ?? 1);
		pending = { bet: cost, mode: modeTitle(stateBet.activeBetModeKey), time: Date.now() };
	};
	const finishRound = () => {
		if (!pending) return;
		const id = `${pending.time}`;
		const data = options.replay?.capture() ?? null;
		// with captures on, no capture means no round was played (the start-up resume check passes through here)
		if (options.replay && !data) {
			pending = null;
			return;
		}
		if (data) keepReplay(id, data);
		const round: HudRound = { id, ...pending, win: winNow(), replayable: !!data };
		pending = null;
		history = [round, ...history].slice(0, 200);
		if (options.historyKey) {
			try {
				sessionStorage.setItem(options.historyKey, JSON.stringify(history));
			} catch {
				/* storage unavailable: keep in memory */
			}
		}
	};
	// a game that announces its rounds (roundStart / roundPlayed) gets every round recorded, autoplay included:
	// autoplay goes straight from one round to the next without the engine ever going idle in between
	let roundEvents = false;
	eventEmitter.subscribeOnMount({
		roundStart: () => {
			roundEvents = true;
			if (stateUrlDerived.replay()) return;
			// anything still pending here never finished (the first round of a session is also started by the idle
			// watcher below, before the game has announced it). It is dropped, not recorded: recording it now would
			// log it with no win and use up this round's replay capture, so the real entry at roundPlayed was lost
			pending = null;
			startRound();
		},
		roundPlayed: () => {
			roundEvents = true;
			if (stateUrlDerived.replay()) {
				pending = null;
				return;
			}
			finishRound();
		},
	});
	// other games: one entry each time the engine goes busy and back to idle
	$effect(() => {
		const idle = stateXstateDerived.isIdle();
		if (roundEvents) return;
		// replays (Stake replay links, History replays) aren't new rounds
		if (stateUrlDerived.replay()) {
			pending = null;
			return;
		}
		if (!idle && !pending) startRound();
		else if (idle && pending) finishRound();
	});
	// a round whose capture was dropped (storage, age) can't be replayed any more
	const historyView = () => history.map((r) => (r.replayable && !(r.id in replays) ? { ...r, replayable: false } : r));

	const modeTitle = (key: string) => {
		const meta = stateMeta.betModeMeta?.[key] ?? stateMeta.betModeMeta?.[key.toUpperCase()];
		return key.toUpperCase() === 'BASE' ? 'Base game' : (meta?.text?.title ?? key);
	};

	const bonuses = (): HudBonus[] =>
		Object.entries(stateMeta.betModeMeta ?? {})
			.filter(([, m]) => m.type === 'buy' || m.type === 'activate')
			.map(([key, m]) => ({
				id: key,
				title: m.text?.title ?? key,
				description: m.text?.description ?? m.text?.dialog ?? '',
				costMultiplier: m.costMultiplier,
				type: m.type as 'buy' | 'activate',
				active: m.type === 'activate' && stateBet.activeBetModeKey.toUpperCase() === key.toUpperCase(),
				...options.bonusExtras?.[key],
			}));

	const capabilities = (): HudCapabilities => {
		const j = stateConfig.jurisdiction;
		return {
			autoplay: !j.disabledAutoplay,
			turbo: !j.disabledTurbo,
			buyBonus: !j.disabledBuyFeature,
			spacebar: !j.disabledSpacebar,
			sound: true,
			music: true,
			history: true,
			stopOnFeature: !!options.stopOnFeature,
		};
	};

	const spinState = () => {
		if (stateXstateDerived.isIdle()) return stateBetDerived.isBetCostAvailable() ? 'spin' : 'spin_disabled';
		if (stopDisabled) return 'stop_disabled';
		if (stateBetDerived.hasAutoBetCounter()) return 'stop';
		if (stateBet.isTurbo) return 'stop_disabled';
		return 'stop';
	};

	return {
		balance: () => stateBet.balanceAmount,
		win: winNow,
		bet: () => stateBet.betAmount,
		betOptions: () => [...stateConfig.betAmountOptions].sort((a, b) => a - b),
		format: numberToCurrencyString,
		balanceDecimals,
		spinState,
		isIdle: () => stateXstateDerived.isIdle(),
		insufficientBalance: () => !stateBetDerived.isBetCostAvailable(),
		autoplayRemaining: () => stateBet.autoSpinsCounter,
		autoplayTotal: () => autoplayTotal,
		turbo: () => stateBet.isTurbo,
		turboLevel: () => stateBet.turboLevel,
		sound: () => stateSound.volumeValueSoundEffect > 0,
		music: () => stateSound.volumeValueMusic > 0,
		// the engine's volumes run 0 to 100
		soundVolume: () => stateSound.volumeValueSoundEffect / 100,
		musicVolume: () => stateSound.volumeValueMusic / 100,
		bonuses,
		spinCostMultiplier: () => (stateBet.betAmount > 0 ? stateBetDerived.betCost() / stateBet.betAmount : 1),
		history: historyView,
		replayRound: options.replay
			? (id) => {
					const round = history.find((r) => r.id === id);
					if (!round || !(id in replays) || !stateXstateDerived.isIdle() || stateBet.autoSpinsCounter > 0) return;
					options.replay!.play(replays[id], round);
				}
			: undefined,
		capabilities,
		social: () => stateUrlDerived.social() || stateConfig.jurisdiction.socialCasino,

		spin: () => {
			eventEmitter.broadcast({ type: 'soundPressBet' });
			if (stateXstateDerived.isIdle()) {
				if (stateBetDerived.activeBetMode()?.type === 'buy') stateBet.activeBetModeKey = 'BASE';
				eventEmitter.broadcast({ type: 'bet' });
			} else if (!stopDisabled) {
				if (stateBetDerived.hasAutoBetCounter()) stateBet.autoSpinsCounter = 0;
				eventEmitter.broadcast({ type: 'stopButtonClick' });
			}
		},
		setBet: (amount) => stateBetDerived.setBetAmount(amount),
		startAutoplay: (o) => {
			if (!stateXstateDerived.isIdle()) return;
			autoplayTotal = o.rounds;
			stopOnFeatureArmed = o.stopOnFeature;
			stateBet.autoSpinsCounter = o.rounds;
			stateBet.autoSpinsLossLimitAmount = o.lossLimit ?? Infinity;
			stateBet.autoSpinsSingleWinLimitAmount = o.singleWinLimit ?? Infinity;
			if (stateBetDerived.activeBetMode()?.type === 'buy') stateBet.activeBetModeKey = 'BASE';
			eventEmitter.broadcast({ type: 'soundPressGeneral' });
			eventEmitter.broadcast({ type: 'autoBet' });
		},
		stopAutoplay: () => {
			stateBet.autoSpinsCounter = 0;
			stopOnFeatureArmed = false;
		},
		setTurbo: (on) => stateBetDerived.updateIsTurbo(on, { persistent: true }),
		setTurboLevel: (level) => stateBetDerived.setTurboLevel(level, { persistent: true }),
		setSound: (on) => {
			if (!on) lastSfx = stateSound.volumeValueSoundEffect || lastSfx;
			stateSound.volumeValueSoundEffect = on ? lastSfx : 0;
		},
		setMusic: (on) => {
			if (!on) lastMusic = stateSound.volumeValueMusic || lastMusic;
			stateSound.volumeValueMusic = on ? lastMusic : 0;
		},
		setSoundVolume: (v) => (stateSound.volumeValueSoundEffect = Math.round(v * 100)),
		setMusicVolume: (v) => (stateSound.volumeValueMusic = Math.round(v * 100)),
		buyBonus: (id) => {
			if (!stateXstateDerived.isIdle()) return;
			const meta = stateMeta.betModeMeta?.[id];
			if (!meta) return;
			stateBet.activeBetModeKey = id;
			if (meta.type === 'buy') eventEmitter.broadcast({ type: 'bet' });
			if (meta.type === 'activate') {
				stateUi.autoSpinsLossLimitText = INFINITY_MARK;
				stateUi.autoSpinsSingleWinLimitText = INFINITY_MARK;
			}
		},
		deactivateBonus: () => {
			if (stateXstateDerived.isIdle()) stateBet.activeBetModeKey = 'BASE';
		},
		notifyFeature: () => {
			if (stopOnFeatureArmed && stateBet.autoSpinsCounter !== 0) {
				stateBet.autoSpinsCounter = 0;
				stopOnFeatureArmed = false;
			}
		},
		soundPress: () => eventEmitter.broadcast({ type: 'soundPressGeneral' }),
	};
};
