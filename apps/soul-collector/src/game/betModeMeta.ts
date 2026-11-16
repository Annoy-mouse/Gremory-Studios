// Soul Collector bet modes for the bet / buy-bonus menu (replaces the engine's demo entries in state-shared).
// Keys are the published math mode names (index.json): base, soul_collect_3, soul_collect_4, souls_choice,
// eternal_soul_collect. Costs, RTP and max wins must match docs/rules-text.md and docs/math-status.md.
// No external assets: Stake allows no outside requests.
//
// The dialog and description texts are drafts; finish them with the rules text (docs/TODO.md).
import type { BetModeMeta } from 'state-shared';

const noAssets = { icon: '', volatility: '', button: '', dialogImage: '', dialogVolatility: '' };
const RTP = '96.00%';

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
		button: type === 'buy' ? 'BUY' : type === 'activate' ? 'ACTIVATE' : '',
		betAmountLabel: type === 'activate' ? title : '',
		tickerIdle: type === 'activate' ? `${title} IS ACTIVE` : 'PLACE YOUR BET',
		tickerSpin: type === 'buy' ? `${title} ACTIVATED` : 'GOOD LUCK',
		bannerText: '',
	},
});

export const SOUL_COLLECTOR_BET_MODE_META: BetModeMeta = {
	base: mode('base', 1, 250_000, 'default', '', '', ''),
	soul_collect_3: mode(
		'soul_collect_3',
		30,
		189_273.6,
		'buy',
		'SOUL COLLECT 3',
		`Starts the Soul Collect 3 feature for 30x the bet. Scatters landing in the feature can upgrade it. RTP ${RTP}.`,
		'Soul Collect with 3 Scatters.',
	),
	soul_collect_4: mode(
		'soul_collect_4',
		100,
		250_000,
		'buy',
		'SOUL COLLECT 4',
		`Starts the Soul Collect 4 feature for 100x the bet. Scatters landing in the feature can upgrade it. RTP ${RTP}.`,
		'Soul Collect with 4 Scatters.',
	),
	souls_choice: mode(
		'souls_choice',
		200,
		250_000,
		'buy',
		"SOUL'S CHOICE",
		`Starts Soul's Choice for 200x the bet: the feature can become Pearly Gates, River Styx or Six to Heaven, and Scatters can still upgrade it. RTP ${RTP}.`,
		'A chance at Pearly Gates, River Styx or Six to Heaven.',
	),
	eternal_soul_collect: mode(
		'eternal_soul_collect',
		500,
		250_000,
		'buy',
		'ETERNAL SOUL COLLECT',
		`Starts Eternal Soul Collect for 500x the bet. RTP ${RTP}.`,
		'The top Soul Collect feature.',
	),
};
