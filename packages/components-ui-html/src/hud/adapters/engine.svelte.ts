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
import { bookEventAmountToNormalisedAmount, numberToCurrencyString } from 'utils-shared/amount';

import type { HudAdapter, HudBonus, HudCapabilities, HudRound } from '../types';

type EngineHudOptions = {
	/** the game calls adapter.notifyFeature() when a feature triggers */
	stopOnFeature?: boolean;
	/** map bet-mode keys to card art / volatility (1-5) */
	bonusExtras?: Record<string, Pick<HudBonus, 'icon' | 'volatility' | 'group' | 'groupTitle' | 'step' | 'posterLive'>>;
	/** sessionStorage key for this title's round history; omit to keep it in memory only */
	historyKey?: string;
};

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
	$effect(() => {
		const idle = stateXstateDerived.isIdle();
		if (!idle && !pending) {
			pending = { bet: stateBetDerived.betCost(), mode: modeTitle(stateBet.activeBetModeKey), time: Date.now() };
		} else if (idle && pending) {
			const round: HudRound = { id: `${pending.time}`, ...pending, win: winNow() };
			pending = null;
			history = [round, ...history].slice(0, 200);
			if (options.historyKey) {
				try {
					sessionStorage.setItem(options.historyKey, JSON.stringify(history));
				} catch {
					/* storage unavailable: keep in memory */
				}
			}
		}
	});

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
				details: m.text?.dialog || undefined,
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
		spinState,
		isIdle: () => stateXstateDerived.isIdle(),
		insufficientBalance: () => !stateBetDerived.isBetCostAvailable(),
		autoplayRemaining: () => stateBet.autoSpinsCounter,
		autoplayTotal: () => autoplayTotal,
		turbo: () => stateBet.isTurbo,
		sound: () => stateSound.volumeValueSoundEffect > 0,
		music: () => stateSound.volumeValueMusic > 0,
		bonuses,
		spinCostMultiplier: () => (stateBet.betAmount > 0 ? stateBetDerived.betCost() / stateBet.betAmount : 1),
		history: () => history,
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
		setSound: (on) => {
			if (!on) lastSfx = stateSound.volumeValueSoundEffect || lastSfx;
			stateSound.volumeValueSoundEffect = on ? lastSfx : 0;
		},
		setMusic: (on) => {
			if (!on) lastMusic = stateSound.volumeValueMusic || lastMusic;
			stateSound.volumeValueMusic = on ? lastMusic : 0;
		},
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
