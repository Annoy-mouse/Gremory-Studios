// Soul Fall game info for the Gremory HUD's Info panel. Pays come straight from config.ts; rules text follows
// docs/rules-text.md.
//
// config.ts is generated from Soul Fall's math (soul/games/soul-fall.json), so the paytable here
// follows it. Paytable pictures are added once the symbol art exists (src/assets/paytable/<ID>.png, as in
// Santa Paws).
import type { HudGameInfo, HudPaySymbol } from 'components-ui-html';

import config from './config';

const RTP = '96.40%';
const MAX_WIN = '250,000× bet';
const MIN_CLUSTER = 6;

/** symbol id -> display name (front-end brief; the ids match math/soul/run.py) */
const NAMES: Record<string, string> = {
	H1: 'Devil',
	H2: 'Angel',
	L1: 'Wings',
	L2: 'Pitchfork',
	M1: 'Red Book',
	M2: 'Purple Book',
	A: 'A',
	K: 'K',
	Q: 'Q',
	J: 'J',
	S: 'Soul Scatter',
};

/** turn the per-size pays into rows, joining neighbouring sizes that pay the same (e.g. 13-36) */
const payRows = (paytable: Record<string, number>[]) => {
	const sizes = paytable
		.map((p) => Object.entries(p)[0])
		.map(([count, pays]) => ({ count: Number(count), pays: Number(pays) }))
		.sort((a, b) => a.count - b.count);
	const rows: { from: number; to: number; pays: number }[] = [];
	for (const s of sizes) {
		const last = rows.at(-1);
		if (last && last.pays === s.pays && last.to === s.count - 1) last.to = s.count;
		else rows.push({ from: s.count, to: s.count, pays: s.pays });
	}
	return rows
		.reverse()
		.map((r) => ({ count: r.from === r.to ? `${r.from}` : `${r.from}–${r.to}`, pays: r.pays }));
};

const paying: HudPaySymbol[] = Object.entries(config.symbols)
	.filter(([, s]) => 'paytable' in s && s.paytable)
	.map(([id, s]) => ({
		name: NAMES[id] ?? id,
		pays: payRows((s as unknown as { paytable: Record<string, number>[] }).paytable),
	}));

export const SOUL_FALL_HUD_INFO: HudGameInfo = {
	title: 'Soul Fall',
	rtp: RTP,
	maxWin: MAX_WIN,
	version: '0.1.0',
	sections: [
		{
			id: 'paytable',
			label: 'Paytable',
			blocks: [
				{ type: 'text', text: 'Pays are shown at your current bet, by cluster size.' },
				{ type: 'paytable', symbols: paying },
			],
		},
		{
			id: 'features',
			label: 'Features',
			blocks: [
				{ type: 'heading', text: 'Symbol wins' },
				{ type: 'text', text: `Wins pay for clusters of ${MIN_CLUSTER} or more matching symbols.` },
				{ type: 'heading', text: 'Cascades' },
				{
					type: 'text',
					text: 'Winning clusters are removed and new symbols fall in to fill the gaps. Cascades continue until there is no new win.',
				},
				{ type: 'heading', text: 'Blue Souls in the base game' },
				{
					type: 'text',
					text: 'A Blue Soul can land on any open cell. It awards its value at once (0.2×, 0.5×, 1×, 2×, 5×, 10×, 20× or 50× bet), opens the 2 or 3 nearest locked cells, and stays until the spin ends.',
				},
				{ type: 'heading', text: 'The feature ladder' },
				{ type: 'text', text: 'The number of Scatters decides the feature:' },
				{
					type: 'list',
					items: [
						'3 Scatters: Soul Collect 3, 5 spins, on the opening 30 cells.',
						'4 Scatters: Soul Collect 4, 7 spins, on the cells the round opened.',
						'5 Scatters, 3 or more of them in Heaven: Pearly Gates, 8 spins, and all of Heaven opens.',
						'5 Scatters, 3 or more of them in Hell: River Styx, 7 spins, and all of Hell opens.',
						'5 Scatters with neither side holding 3: the scales decide between Pearly Gates and River Styx.',
						'6 Scatters: Six to Heaven, 9 spins, the whole grid open, and the 7th column with it.',
						'The 7th column opens only in Six to Heaven.',
					],
				},
				{ type: 'heading', text: 'Souls' },
				{
					type: 'text',
					text: 'In a feature, souls land on every spin and stay where they land. The feature is a countdown: spins do not reset, only the Hourglass Soul buys more time.',
				},
				{
					type: 'list',
					items: [
						'Blue Soul: holds a value, paid at the end of the feature: 0.2×, 0.5×, 1×, 2×, 5×, 10×, 25×, 50×, 100×, 250× or 500× bet.',
						'Hourglass Soul (purple): rare. It buys time, +1 or +2 spins.',
						'Golden Soul: opens 3 to 10 locked cells.',
						'Green Soul: multiplies up to 5 Blue Souls on the board by ×2, ×3, ×5, ×8, ×12, ×20, ×30 or ×50.',
						'Black Soul: pulls in every Blue Soul, banks their total and frees their cells. It comes when the board is crowded.',
						'Prism Soul: multiplies the whole feature win at the end by ×2, ×3, ×5, ×8, ×12, ×20, ×30 or ×50; Prisms multiply each other (Pearly Gates, River Styx, Six to Heaven and Eternal Soul Collect only).',
					],
				},
				{
					type: 'text',
					text: 'When the spins run out, the feature pays the banked totals plus every Blue Soul on the board, times every Prism.',
				},
				{ type: 'heading', text: 'Judgement' },
				{
					type: 'text',
					text: "On a feature's last spin the scales may appear and weigh the Blue Souls in Heaven against those in Hell. Heaven wins: Mercy, +2 or +3 spins. Hell wins: Damnation, every Blue Soul is multiplied ×2 or ×3.",
				},
				{ type: 'heading', text: 'Earth Bound' },
				{
					type: 'text',
					text: "A Soul's Choice miss gives Earth Bound: 3 spins on the Earth row only, where Blue Souls land and stay. Their total is awarded at the end.",
				},
				{ type: 'heading', text: 'Scatters' },
				{
					type: 'text',
					text: 'Up to 6 Scatters can land in a round. Scatters can also land on cascade refills (in the base game and inside features, except Eternal Soul Collect). Landed Scatters stay fixed. The feature is decided when the cascade chain ends.',
				},
				{ type: 'text', text: 'Scatters landing inside a feature upgrade it up the ladder:' },
				{
					type: 'list',
					items: [
						'3 → 4: +2 spins, same grid.',
						'4 → 5: Pearly Gates +2 spins and all of Heaven opens / River Styx +1 spin and all of Hell opens.',
						'5 → 6: Six to Heaven (+1 from Pearly Gates / +2 from River Styx), full grid.',
					],
				},
				{ type: 'text', text: 'Held souls stay when upgrading.' },
			],
		},
		{
			id: 'modes',
			label: 'Bonus buys',
			blocks: [
				{
					type: 'list',
					items: [
						'Soul Collect 3: 20× bet. Max win 6,354× bet. A Soul Collect 3 started from the bonus menu lands richer Blue Souls than one triggered in the base game.',
						'Soul Collect 4: 80× bet. Max win 116,310× bet.',
						"Soul's Choice: 100× bet. Scatters can upgrade the feature. Max win 250,000× bet.",
						'Eternal Soul Collect: 500× bet. Max win 250,000× bet.',
					],
				},
				{ type: 'heading', text: 'Bonus enhancers' },
				{
					type: 'list',
					items: [
						'Bonus Enhancer 3×: each spin costs 2× bet, and every feature is 3 times as likely. Max win 250,000× bet.',
						'Bonus Enhancer 5×: each spin costs 3× bet, and every feature is 5 times as likely. Max win 250,000× bet.',
					],
				},
				{
					type: 'text',
					text: 'The features are the same as in the base game. Base-game wins land less often while an enhancer is on.',
				},
				{ type: 'text', text: `Every mode returns ${RTP}.` },
			],
		},
		{
			id: 'rules',
			label: 'Rules',
			blocks: [
				{
					type: 'text',
					text: `The maximum win is ${MAX_WIN} per round in the base game. When it is reached, the round ends.`,
				},
				{
					type: 'text',
					text: `The theoretical return to player is ${RTP} in every mode. It is the expected return over a very large number of rounds, not a promise for any one session. Wins are shown in your currency.`,
				},
				{
					type: 'text',
					// Stake Engine's required disclaimer (approval guidelines), in our words
					text: "Every round's result is decided before it is shown: the game server sends a pre-calculated outcome, and the animation only presents it. Nothing on screen changes what a round pays. Malfunction voids all pays and plays. A steady internet connection is needed; if you are disconnected, reload the game to finish any unfinished round. What you see is for illustration only and does not represent a physical machine. Wins are settled by the game server.",
				},
				{
					type: 'text',
					text: 'Space or Enter spins when no button has focus. Tab moves between controls; Esc closes a panel.',
				},
			],
		},
	],
};

/** card details for the HUD's Bonus panel (volatility 1–5); fill in once the math team rates each buy */
// The bonus buy cards: Jessica's BUY FEATURE frame holding the picture of the feature each buy starts
// (sources in art/buy_cards). Shown in the Gremory HUD's bonus panel. The same pictures are the faces
// Soul's Choice turns over to (FeatureOverlay.svelte).
const buyCard = (mode: string) => new URL(`../assets/buycards/${mode}.png`, import.meta.url).href;
export const SOUL_FALL_BONUS_EXTRAS: Record<string, { icon?: string; volatility?: number }> = {
	soul_collect_3: { icon: buyCard('soul_collect_3') }, // Sacred Tomes (bonus spins)
	soul_collect_4: { icon: buyCard('soul_collect_4') }, // Sacred Tomes (bonus spins)
	souls_choice: { icon: buyCard('souls_choice') }, // Wild Soul Merge
	eternal_soul_collect: { icon: buyCard('eternal_soul_collect') }, // Celestial Ascension (six beams)
};

// Social mode (stake.us): the rules must not use Stake's restricted phrases (soul/lib/model.mjs
// SOCIAL_RESTRICTED: bet, pay, paid, currency, buy, ...). The same rules, reworded word by word.
const SOCIAL_SWAPS: [RegExp, string][] = [
	[/Wins are shown in your currency\./g, 'Wins are shown in the coins you play with.'],
	[/\bBonus buys\b/g, 'Bonus features'],
	[/\bbought\b/g, 'started from the bonus menu'],
	[/\bpays\b/g, 'awards'],
	[/\bPays\b/g, 'Awards'],
	[/\bpaid\b/g, 'awarded'],
	[/\bpay\b/g, 'award'],
	[/\bbets\b/g, 'plays'],
	[/\bbet\b/g, 'play'],
	[/\bBet\b/g, 'Play'],
];
const socialText = (text: string) =>
	SOCIAL_SWAPS.reduce((t, [from, to]) => t.replace(from, to), text);
const socialize = <T>(value: T): T => {
	if (typeof value === 'string') return socialText(value) as T;
	if (Array.isArray(value)) return value.map(socialize) as T;
	if (value && typeof value === 'object')
		return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, socialize(v)])) as T;
	return value;
};
/** the rules for social mode (stake.us) */
export const SOUL_FALL_HUD_INFO_SOCIAL = socialize(SOUL_FALL_HUD_INFO);
