// Santa Paws bet modes for the bet / buy-bonus menu (replaces the engine's demo entries in state-shared).
// Keys are the published math mode names in capitals (the SDK sends the key as the mode, as in its sample games).
// Costs, RTP and max win must match README-MATH.md. No external assets: Stake allows no outside requests.
import type { BetModeMeta } from 'state-shared';

const noAssets = { icon: '', volatility: '', button: '', dialogImage: '', dialogVolatility: '' };
const MAX_WIN = 91500;

const mode = (
	key: string,
	costMultiplier: number,
	type: 'default' | 'activate' | 'buy',
	title: string,
	dialog: string,
	description: string,
) => ({
	mode: key,
	costMultiplier,
	type,
	parent: '',
	children: '',
	maxWin: MAX_WIN,
	assets: noAssets,
	text: {
		title,
		dialog,
		description,
		button: type === 'buy' ? 'BUY' : type === 'activate' ? 'ACTIVATE' : '',
		betAmountLabel: type === 'activate' ? title : '',
		tickerIdle: type === 'activate' ? `${title} IS ACTIVE` : 'PLACE YOUR BET',
		tickerSpin: type === 'buy' ? `${title} ACTIVATED` : 'GOOD LUCK',
		bannerText: '',
	},
});

export const SANTA_PAWS_BET_MODE_META: BetModeMeta = {
	BASE: mode('BASE', 1, 'default', '', '', ''),
	ENHANCER: mode(
		'ENHANCER',
		3,
		'activate',
		'BONUS ENHANCER',
		'Makes a bonus 5x as likely (1 in 50 spins instead of 1 in 250) for 3x the bet. Stays active until switched off. RTP 96.70%.',
		'Any bonus 5x as likely.',
	),
	BONUS_NORMAL: mode(
		'BONUS_NORMAL',
		100,
		'buy',
		'BONUS',
		'Starts the Normal bonus (10 free spins, more Multiplier Wilds) for 100x the bet. RTP 96.70%.',
		'10 free spins with more Multiplier Wilds.',
	),
	BONUS_SUPER: mode(
		'BONUS_SUPER',
		200,
		'buy',
		'SUPER BONUS',
		'Starts the Super bonus (10 free spins; every refill after a win drops a new Multiplier Wild) for 200x the bet. RTP 96.70%.',
		'Guaranteed Multiplier Wild in every refill after a win.',
	),
	BONUS_EPIC: mode(
		'BONUS_EPIC',
		1000,
		'buy',
		'LEGENDARY BONUS',
		'Starts the Legendary bonus (10 free spins, no A K Q J, guaranteed Multiplier Wild refills) for 1,000x the bet. RTP 96.70%.',
		'Premium symbols only, guaranteed Multiplier Wild refills.',
	),
	BONUS_XDROP: mode(
		'BONUS_XDROP',
		75,
		'activate',
		'MULTIPLIER DROP',
		'Every spin opens with two Multiplier Wilds (2x-1,000x) on different reels, for 75x the bet. No bonus. RTP 96.70%.',
		'Two Multiplier Wilds on every opening grid.',
	),
	BONUS_DEGEN: mode(
		'BONUS_DEGEN',
		1000,
		'activate',
		'DEGEN SPIN',
		'Every spin opens with two 50x-1,000x Multiplier Wilds, premium symbols only, for 1,000x the bet. Can pay 0. No bonus. RTP 96.70%.',
		'Two 50x+ Multiplier Wilds, premiums only.',
	),
};
