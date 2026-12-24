import type { BaseBet } from 'utils-bet';
import { stateMeta } from './stateMeta.svelte';
import { stateConfig } from './stateConfig.svelte';

export type Currency = string;
export type BetToResume = BaseBet | null;
export type BetModeKey = string;

export const stateBet = $state({
	currency: 'USD' as Currency,
	balanceAmount: 0,
	betAmount: 1,
	wageredBetAmount: 1,
	betToResume: null as BetToResume,
	activeBetModeKey: 'BASE' as BetModeKey,
	winBookEventAmount: 0,
	autoSpinsLoss: 0,
	autoSpinsCounter: 0,
	autoSpinsLossLimitAmount: Infinity,
	autoSpinsSingleWinLimitAmount: Infinity,
	isSpaceHold: false,
	isTurbo: false,
	/** 0 off, 1 turbo, 2 super turbo (isTurbo is true for both) */
	turboLevel: 0 as 0 | 1 | 2,
});

const correctBetAmount = (value: number) => {
	if (value <= 0) return 0;
	const costMultiplier = betCostMultiplier();
	if (costMultiplier === 0) return 0;
	const max = stateBet.balanceAmount / costMultiplier;
	if (value <= max) return value;
	// too much for the balance: the highest bet level the balance covers (a bet must always be one of the RGS's bet
	// levels; the balance divided by the cost is almost never one, and the RGS refuses it with ERR_VAL). With no level
	// affordable, the lowest one (the spin button then shows the balance is too low)
	const levels = [...stateConfig.betAmountOptions].sort((a, b) => a - b);
	const affordable = levels.filter((v) => v <= max);
	return affordable.length ? affordable[affordable.length - 1] : (levels[0] ?? value);
};

const setBetAmount = (value: number) => {
	stateBet.betAmount = correctBetAmount(value);
};

const updateBetAmount = (update: (value: number) => number) => {
	stateBet.betAmount = correctBetAmount(update(stateBet.betAmount));
};

let isTurboLocked = false;

const updateIsTurbo = (value: boolean, options: { persistent: boolean }) => {
	const { persistent } = options;

	if (!persistent && isTurboLocked) return;
	if (persistent) isTurboLocked = value;

	stateBet.isTurbo = value;
	if (!value) stateBet.turboLevel = 0;
	else if (stateBet.turboLevel === 0) stateBet.turboLevel = 1;
};

/** turbo with its two speeds: 0 off, 1 turbo, 2 super turbo */
const setTurboLevel = (level: 0 | 1 | 2, options: { persistent: boolean } = { persistent: true }) => {
	if (!options.persistent && isTurboLocked) return;
	if (options.persistent) isTurboLocked = level > 0;
	stateBet.turboLevel = level;
	stateBet.isTurbo = level > 0;
};

const activeBetMode = () => stateMeta.betModeMeta?.[stateBet.activeBetModeKey.toUpperCase()]
	?? stateMeta.betModeMeta?.[stateBet.activeBetModeKey.toLowerCase()]
	?? null;
const isContinuousBet = () => stateBet.autoSpinsCounter > 1 || stateBet.isSpaceHold;
const timeScale = () => (stateBet.isTurbo ? 2 : 1);
const betCostMultiplier = () =>
	stateBetDerived.activeBetMode()?.type === 'activate'
		? (stateBetDerived.activeBetMode()?.costMultiplier ?? 1)
		: 1;
const betCost = () => stateBet.betAmount * betCostMultiplier();
const isBetCostAvailable = () => betCost() > 0 && betCost() <= stateBet.balanceAmount;
const hasAutoBetCounter = () => stateBet.autoSpinsCounter !== 0;

export const stateBetDerived = {
	setBetAmount,
	updateBetAmount,
	updateIsTurbo,
	setTurboLevel,
	activeBetMode,
	isContinuousBet,
	timeScale,
	betCost,
	isBetCostAvailable,
	hasAutoBetCounter,
};
