// Soul Fall bet modes for the bet / buy-bonus menu (replaces the engine's demo entries in state-shared).
// Keys are the published math mode names (index.json): base, soul_collect_3, soul_collect_4, souls_choice,
// eternal_soul_collect, bonus_enhancer_3, bonus_enhancer_5. Costs, RTP and max wins must match docs/rules-text.md and docs/math-status.md.
// No external assets: Stake allows no outside requests.
//
// The dialog and description texts are drafts; finish them with the rules text (docs/TODO.md).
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

export const SOUL_FALL_BET_MODE_META: BetModeMeta = {
	base: mode('base', 1, 250_000, 'default', '', '', ''),
	soul_collect_3: mode(
		'soul_collect_3',
		20,
		6_354,
		'buy',
		'SOUL COLLECT 3',
		`Starts Soul Collect 3 (5 spins) at 20x, with richer Blue Souls. It is the light, frequent feature. Scatters landing in the feature can upgrade it. RTP ${RTP}.`,
		'Soul Collect with 3 Scatters.',
	),
	soul_collect_4: mode(
		'soul_collect_4',
		80,
		116_310,
		'buy',
		'SOUL COLLECT 4',
		`Starts Soul Collect 4 (7 spins) at 80x. Scatters landing in the feature can upgrade it. RTP ${RTP}.`,
		'Soul Collect with 4 Scatters.',
	),
	souls_choice: mode(
		'souls_choice',
		100,
		250_000,
		'buy',
		"SOUL'S CHOICE",
		`A mystery card at 100x: Earth Bound 40%, Pearly Gates 27%, River Styx 27%, Six to Heaven 6%. Scatter upgrades inside the feature stay in it. RTP ${RTP}.`,
		'A chance at Pearly Gates, River Styx or Six to Heaven.',
	),
	eternal_soul_collect: mode(
		'eternal_soul_collect',
		500,
		250_000,
		'buy',
		'ETERNAL SOUL COLLECT',
		`Starts Eternal Soul Collect at 500x: 10 spins with all 84 cells of the six columns open. RTP ${RTP}.`,
		'The top Soul Collect feature.',
	),
	bonus_enhancer_3: mode(
		'bonus_enhancer_3',
		2,
		250_000,
		'activate',
		'BONUS ENHANCER 3×',
		`Every spin costs 2x and every feature is 3 times as likely to land. RTP ${RTP}.`,
		'Features 3 times as likely.',
	),
	bonus_enhancer_5: mode(
		'bonus_enhancer_5',
		3,
		250_000,
		'activate',
		'BONUS ENHANCER 5×',
		`Every spin costs 3x and every feature is 5 times as likely to land. RTP ${RTP}.`,
		'Features 5 times as likely.',
	),
};
