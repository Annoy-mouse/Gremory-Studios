import { stateI18n } from 'state-shared';

import { BOOK_AMOUNT_MULTIPLIER } from 'constants-shared/bet';
import { stateBet } from 'state-shared';

const NO_LOCALISATION_CURRENCY_MAP: Record<string, string> = {
	XGC: 'GC',
	XSC: 'SC',
};

// bookEventAmount: is the amount or win numbers in the events of books, e.g. the amount in setTotalWin bookEvent
// {
// 	"index": 3,
// 	"type": "setTotalWin",
// 	"amount": 100
// },
// if betting on $1,   100 bookEventAmount equals to $1.    betAmountMultiplier is (100 / BOOK_AMOUNT_MULTIPLIER =) 1
// if betting on $1,    50 bookEventAmount equals to $0.5.  betAmountMultiplier is ( 50 / BOOK_AMOUNT_MULTIPLIER =) 0.5
// if betting on $0.5, 100 bookEventAmount equals to $0.5.  betAmountMultiplier is (100 / BOOK_AMOUNT_MULTIPLIER =) 1
// if betting on $0.5,  50 bookEventAmount equals to $0.25. betAmountMultiplier is ( 50 / BOOK_AMOUNT_MULTIPLIER =) 0.5

export const bookEventAmountToBetAmountMultiplier = (bookEventAmount: number) =>
	bookEventAmount / BOOK_AMOUNT_MULTIPLIER;

export const bookEventAmountToNormalisedAmount = (bookEventAmount: number) => {
	const betAmountMultiplier = bookEventAmountToBetAmountMultiplier(bookEventAmount);
	return stateBet.wageredBetAmount * betAmountMultiplier;
};

export const numberToFloat = (value: number) => Number.parseFloat(`${value}`);

/** how many decimals an amount may need at the current bet. A win is always a whole number of hundredths of the
 *  bet, so a bet under 1 can win less than a cent: at $0.10 a win can be $0.004, which two decimals would show as
 *  $0.00. Amounts keep 2 decimals as usual and show up to this many when they have them ($0.10 bet: up to 3, so
 *  $0.004 and $0.125, but still $1.50); at a bet of 1 or more it stays 2. Never more than 4 */
export const amountDecimals = () => {
	const bet = Math.abs(stateBet.betAmount || 0);
	if (!(bet > 0) || bet >= 1) return 2;
	return Math.min(4, Math.max(2, Math.ceil(-Math.log10(bet / 100) - 1e-9)));
};

/** the balance's decimals: 2 (rounded to the cent), unless the bet is under 10 cents (where the balance can move by
 *  fractions of a cent and shows them) */
export const balanceDecimals = () => (Math.abs(stateBet.betAmount || 0) < 0.1 ? amountDecimals() : 2);

/** `decimals`: the most decimals to show (default: as many as a win at the current bet can need, amountDecimals) */
export const numberToCurrencyString = (value: number, maxDecimals?: number) => {
	const decimals = maxDecimals ?? amountDecimals();
	if (stateBet.currency in NO_LOCALISATION_CURRENCY_MAP) {
		const fixed = numberToFloat(value).toFixed(decimals);
		// (trailing zeros past the second decimal go: 1.500 -> 1.50)
		return `${NO_LOCALISATION_CURRENCY_MAP[stateBet.currency]} ${fixed.replace(/(\.\d\d\d*?)0+$/, '$1')}`;
	}

	return stateI18n.i18n.number(value, {
		minimumFractionDigits: 2,
		maximumFractionDigits: decimals,
		style: 'currency',
		currency: stateBet.currency,
		// numberingSystem: 'latn',
	});
};

export const bookEventAmountToCurrencyString = (bookEventAmount: number) => {
	const normalisedAmount = bookEventAmountToNormalisedAmount(bookEventAmount);
	return numberToCurrencyString(normalisedAmount);
};
