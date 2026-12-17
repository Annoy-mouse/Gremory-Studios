// Soul Fall bet modes for the bet / buy-bonus menu (replaces the engine's demo entries in state-shared).
// Keys are the published math mode names (index.json, revision 6): base, enhancer_3/5/7/10/max, soul_link,
// soul_tied, eternal_soul_collect, souls_choice_125/250/500, soul_fall_spin, rift_spin, scales_spin, max_or_nothing. Costs, RTP and max wins follow math/FINAL.md.
// No external assets: Stake allows no outside requests.
//
// The dialog and description texts follow docs/rules-text.md.
import type { BetModeMeta } from 'state-shared';

const noAssets = { icon: '', volatility: '', button: '', dialogImage: '', dialogVolatility: '' };
const RTP = '96.40%';

const mode = (
	key: string,
	costMultiplier: number,
	maxWin: number,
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
	maxWin,
	assets: noAssets,
	text: {
		title,
		dialog,
		description,
		// Social mode: never write "bet" or "buy" on a banner (front-end brief), so these work in both modes.
		button: type === 'buy' ? 'PLAY' : type === 'activate' ? 'ACTIVATE' : '',
		betAmountLabel: type === 'activate' ? title : '',
		tickerIdle: type === 'activate' ? `${title} IS ACTIVE` : 'EVERY SOUL HAS A DESTINY',
		tickerSpin: type === 'buy' ? `${title} ACTIVATED` : 'GOOD LUCK',
		bannerText: '',
	},
});

const MAX = 100_000;
const choice = (key: string, price: number, top: number, cards: string, tier: string) =>
	mode(
		key,
		price,
		top,
		'buy',
		`SOUL'S CHOICE ${price}`,
		`Soul's Choice at ${price}x turns over one card: ${cards}. Scatters landing in the feature can upgrade it. RTP ${RTP}.`,
		tier,
	);

export const SOUL_FALL_BET_MODE_META: BetModeMeta = {
	base: mode('base', 1, MAX, 'default', '', '', ''),
	// the enhancer slider: five steps
	enhancer_3: mode('enhancer_3', 2, MAX, 'activate', 'ENHANCER 3×', `Every spin costs 2x and every feature is 3 times as likely to land. RTP ${RTP}.`, 'Features 3 times as likely.'),
	enhancer_5: mode('enhancer_5', 3, MAX, 'activate', 'ENHANCER 5×', `Every spin costs 3x and every feature is 5 times as likely to land. RTP ${RTP}.`, 'Features 5 times as likely.'),
	enhancer_7: mode('enhancer_7', 4, MAX, 'activate', 'ENHANCER 7×', `Every spin costs 4x and every feature is 7 times as likely to land. RTP ${RTP}.`, 'Features 7 times as likely.'),
	enhancer_10: mode('enhancer_10', 5.5, MAX, 'activate', 'ENHANCER 10×', `Every spin costs 5.5x and every feature is 10 times as likely to land. RTP ${RTP}.`, 'Features 10 times as likely.'),
	enhancer_max: mode('enhancer_max', 8, MAX, 'activate', 'ENHANCER MAX', `Every spin costs 8x and every feature is 15 times as likely to land. RTP ${RTP}.`, 'Features 15 times as likely.'),
	soul_link: mode(
		'soul_link',
		20,
		MAX, // revision 7c: every buy can reach the max win (was 11,396x)
		'buy',
		'SOUL LINK',
		`Starts Soul Link (3 Scatters, 5 spins) at 20x, with richer Blue Souls. Scatters landing in the feature can upgrade it. RTP ${RTP}.`,
		'Soul Link: the 3-Scatter feature.',
	),
	soul_tied: mode(
		'soul_tied',
		80,
		MAX,
		'buy',
		'SOUL TIED',
		`Starts Soul Tied (4 Scatters, 7 spins) at 80x. Scatters landing in the feature can upgrade it. RTP ${RTP}.`,
		'Soul Tied: the 4-Scatter feature.',
	),
	eternal_soul_collect: mode(
		'eternal_soul_collect',
		500,
		MAX,
		'buy',
		'ETERNAL SOUL COLLECT',
		`Starts Eternal Soul Collect at 500x: 10 spins with all 84 cells of the six columns open. RTP ${RTP}.`,
		'The top Soul Collect feature.',
	),
	souls_choice_125: choice('souls_choice_125', 125, MAX,
		'Earth Bound 30%, Soul Link 30%, Soul Tied 30%, five Scatters (Pearly Gates or River Styx) 10%',
		'Tier 1: up to five Scatters.'),
	souls_choice_250: choice('souls_choice_250', 250, MAX,
		'Earth Bound 30%, Soul Tied 30%, five Scatters 30%, five Scatters with Judgement 10%',
		'Tier 2: up to five Scatters with Judgement.'),
	souls_choice_500: choice('souls_choice_500', 500, MAX,
		'Earth Bound 30%, five Scatters 30%, five Scatters with Judgement 30%, Six to Heaven 10%',
		'Tier 3: up to Six to Heaven.'),
	// revision 7b: the base game's three moments as one-spin buys (always a win, never a feature).
	// Max wins from the optimized lookup tables (check_buys.py, Dec 16 2026).
	soul_fall_spin: mode(
		'soul_fall_spin',
		25,
		MAX,
		'buy',
		'SOUL FALL',
		`One spin at 25x with two Soul Falls in two different columns. Each soul stops in Heaven (Mercy: every royal in its column turns into the same book, weapon, Angel or Demon) or falls into Hell (Claim: the column's Hell cells turn into Wilds of x2, x3, x5 or x10). Always a win; no feature can start. RTP ${RTP}.`,
		'Two souls fall. Always a win.',
	),
	rift_spin: mode(
		'rift_spin',
		50,
		MAX,
		'buy',
		'THE RIFT',
		`One spin at 50x where the Earth row tears open: a run of 3 to 6 matching symbols lands on it, and every Earth symbol is copied two rows up and two rows down. Always a win; no feature can start. RTP ${RTP}.`,
		'The Earth row tears open. Always a win.',
	),
	scales_spin: mode(
		'scales_spin',
		100,
		MAX,
		'buy',
		'THE SCALES',
		`One spin at 100x where Judgement always falls. Heaven's Blessing turns 3 to 6 symbols into Wilds of x2, x3, x5 or x10, or Hell's Burning burns every royal away twice as new symbols fall in. Always a win; no feature can start. RTP ${RTP}.`,
		'Judgement always falls. Always a win.',
	),
	// revision 7c: one soul falls. Heaven: exactly the max win. Hell: nothing.
	max_or_nothing: mode(
		'max_or_nothing',
		2000,
		MAX,
		'buy',
		'MAX OR NOTHING',
		`One spin at 2000x. A single soul falls down one column: if it stops in Heaven, the spin wins the 100,000x max win; if it falls into Hell, it wins nothing. About 1 in 52 souls stop in Heaven. RTP ${RTP}.`,
		'Heaven or Hell. All or nothing.',
	),
};
