// Soul Fall game info for the Gremory HUD's Info panel. Pays come straight from config.ts; rules text follows
// docs/rules-text.md.
//
// config.ts is generated from Soul Fall's math (soul/games/soul-fall.json), so the paytable here
// follows it. Paytable pictures are added once the symbol art exists (src/assets/paytable/<ID>.png, as in
// Santa Paws).
import type { HudGameInfo, HudPaySymbol } from 'components-ui-html';

import config from './config';

const RTP = '96.40%';
const MAX_WIN = '100,000× bet';
const MIN_CLUSTER = 6;

/** symbol id -> display name (front-end brief; the ids match math/soul/run.py) */
const NAMES: Record<string, string> = {
	H1: 'Angel',
	H2: 'Demon',
	L1: 'Heaven Book',
	L2: 'Hell Book',
	M1: 'Whip',
	M2: 'Sword',
	A: 'A',
	K: 'K',
	Q: 'Q',
	J: 'J',
	S: 'Soul Scatter',
	W2: 'Wild ×2',
	W3: 'Wild ×3',
	W5: 'Wild ×5',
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
				{ type: 'heading', text: 'Cascade multiplier' },
				{
					type: 'text',
					text: 'Each cascade in a spin raises the multiplier on that cascade\'s wins: ×1, ×2, ×3, ×5, then ×8 for every cascade after that. It resets on the next spin.',
				},
				{ type: 'heading', text: 'Wilds' },
				{
					type: 'text',
					text: 'A Wild stands in for any paying symbol (never a Scatter or a soul) and carries a multiplier of ×2, ×3 or ×5. A cluster with Wilds in it is multiplied by its Wilds\' multipliers added together, and then by the cascade multiplier. One Wild can complete clusters of two different symbols.',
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
						'3 Scatters: Soul Link, 5 spins, on the opening 30 cells.',
						'4 Scatters: Soul Tied, 7 spins, on the cells the round opened.',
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
						'Soul Link: 20× bet. Max win 11,396× bet. A Soul Link started from the bonus menu lands richer Blue Souls than one triggered in the base game.',
						'Soul Tied: 80× bet. Max win 100,000× bet.',
						'Eternal Soul Collect: 500× bet. Max win 100,000× bet.',
					],
				},
				{ type: 'heading', text: "Soul's Choice" },
				{
					type: 'text',
					text: "Soul's Choice turns over one card. The features on its cards are richer than the same features elsewhere. Scatters can upgrade the feature.",
				},
				{
					type: 'list',
					items: [
						"Soul's Choice 125× bet: Earth Bound 30%, Soul Link 30%, Soul Tied 30%, five Scatters 10%. Max win 83,875× bet.",
						"Soul's Choice 250× bet: Earth Bound 30%, Soul Tied 30%, five Scatters 30%, five Scatters with Judgement 10%. Max win 80,848× bet.",
						"Soul's Choice 500× bet: Earth Bound 30%, five Scatters 30%, five Scatters with Judgement 30%, Six to Heaven 10%. Max win 100,000× bet.",
						'Five Scatters open Pearly Gates or River Styx, as their sides decide. With Judgement, the scales always appear on the last spin.',
					],
				},
				{ type: 'heading', text: 'Enhancer' },
				{
					type: 'list',
					items: [
						'3×: each spin costs 2× bet, and every feature is 3 times as likely.',
						'5×: each spin costs 3× bet, and every feature is 5 times as likely.',
						'7×: each spin costs 4× bet, and every feature is 7 times as likely.',
						'10×: each spin costs 5.5× bet, and every feature is 10 times as likely.',
						'MAX: each spin costs 8× bet, and every feature is 15 times as likely.',
						'Max win 100,000× bet at every step.',
					],
				},
				{
					type: 'text',
					text: 'The features are the same as in the base game. Base-game wins land more often while the enhancer is on.',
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
// The bonus cards: Jessica's plain card frame (no "buy" anywhere: stake.us) holding a scene cut from the game
// (art/buy_cards/make_buy_cards.py): the Scatters that start the feature, its title and one short line
// (sources in art/buy_cards). Shown in the Gremory HUD's bonus panel. The same pictures are the faces
// Soul's Choice turns over to (FeatureOverlay.svelte).
const buyCard = (mode: string) => new URL(`../assets/buycards/${mode}.png`, import.meta.url).href;
export const SOUL_FALL_BONUS_EXTRAS: Record<string, { icon?: string; volatility?: number }> = {
	soul_link: { icon: buyCard('soul_collect_3') }, // Sacred Tomes (bonus spins)
	soul_tied: { icon: buyCard('soul_collect_4') }, // Sacred Tomes (bonus spins)
	souls_choice_125: { icon: buyCard('souls_choice') }, // crossroads
	souls_choice_250: { icon: buyCard('souls_choice') },
	souls_choice_500: { icon: buyCard('souls_choice') },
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
