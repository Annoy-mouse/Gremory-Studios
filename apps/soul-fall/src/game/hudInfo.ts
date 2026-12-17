// Soul Fall game info for the Gremory HUD's Info panel. Pays come straight from config.ts; rules text follows
// docs/rules-text.md.
//
// config.ts is generated from Soul Fall's math (soul/games/soul-fall.json), so the paytable here
// follows it. Each paytable row shows the symbol's own painted art from symbolArt.ts, so a repaint in Krita
// updates the paytable too.
import type { HudBonus, HudGameInfo, HudPaySymbol } from 'components-ui-html';

import config from './config';
import { symbolArt, symbolArtKey } from './symbolArt';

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
	W10: 'Wild ×10',
	W500: 'Wild ×500',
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
		image: (() => {
			const key = symbolArtKey(id);
			return key ? symbolArt[key].src : undefined;
		})(),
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
				{
					type: 'text',
					text: `Symbols that touch horizontally or vertically form a cluster, and a cluster of ${MIN_CLUSTER} or more matching symbols wins. Bigger clusters pay more; the paytable shows each symbol's pay at your current bet. Clusters of 6 and 7 pay about a quarter and about half of a cluster of 8.`,
				},
				{ type: 'heading', text: 'The board' },
				{
					type: 'text',
					text: 'Each spin opens with 30 cells in the middle of the board (five rows around Earth, six columns). The other cells are locked behind fog. Every winning cluster unlocks the locked cells next to it, so the board can grow during a spin. The board is six columns wide; the 7th column opens only in Six to Heaven.',
				},
				{ type: 'heading', text: 'Cascades' },
				{
					type: 'text',
					text: 'Winning clusters are removed and new symbols fall in to fill the gaps. Cascades continue until there is no new win.',
				},
				{ type: 'heading', text: 'Cascade multiplier' },
				{
					type: 'text',
					text: "The first win of a spin is multiplied ×1. Each cascade after it raises the multiplier on that cascade's wins: ×2, ×3, ×5, then ×8 for every cascade after that. It resets on the next spin.",
				},
				{ type: 'heading', text: 'Wilds' },
				{
					type: 'text',
					text: 'A Wild stands in for any paying symbol (never a Scatter or a soul) and carries a multiplier of ×2, ×3 or ×5 (×10 can also come from a moment spin). Very rarely a Wild ×500 lands in the base game, and a moment spin\'s max win carries them too. A cluster with Wilds in it is multiplied by its Wilds\' multipliers added together, and then by the cascade multiplier. One Wild can complete clusters of two different symbols.',
				},
				{ type: 'heading', text: 'Blue Souls in the base game' },
				{
					type: 'text',
					text: 'A Blue Soul can land on any open cell. It awards its value at once (0.2×, 0.5×, 1×, 2×, 5×, 10×, 20× or 50× bet), opens the 2 or 3 nearest locked cells, and stays until the spin ends. It is never part of a cluster.',
				},
				{ type: 'heading', text: 'Base game moments' },
				{ type: 'text', text: 'Any base game spin can bring one of three moments. Each happens inside that one spin, and nothing carries over to the next.' },
				{
					type: 'list',
					items: [
						'The Soul Fall: a soul falls down one column. If it stops in Heaven (Mercy), every royal in the column turns into the same book, weapon, Angel or Demon. If it falls through the Earth row into Hell (Claim), every Hell cell of the column (except a Scatter or a soul) turns into a Wild, all with the same multiplier (×2 or ×3).',
						"The Scales: each win in a spin's cascades tips the scales. Wins of Heaven's symbols (the gold book, the sword, the Angel) tip them toward Heaven, wins of Hell's symbols (the red book, the whip, the Demon) toward Hell, and a royal win toward the side most of its cells are on. When one side holds 3 wins, Judgement falls once, after every win of the cascades has been counted. Heaven's Blessing turns 2 to 4 symbols into ×2 Wilds; Hell's Burning burns every royal away and new symbols fall in.",
						'The Rift: the Earth row tears open and each of its symbols is copied into the open cells directly above and below it (never over a Scatter or a soul).',
					],
				},
				{ type: 'heading', text: 'Scatters and the feature ladder' },
				{
					type: 'text',
					text: 'Scatters land on the opening board and on cascade refills, and stay where they land. Up to 6 can be on the board. The feature is decided when the cascades end:',
				},
				{
					type: 'list',
					items: [
						'3 Scatters: Soul Link, 5 spins, on the opening 30 cells.',
						'4 Scatters: Soul Tied, 7 spins, on the cells the round opened.',
						'5 Scatters, 3 or more of them in Heaven: Pearly Gates, 8 spins, and all of Heaven opens.',
						'5 Scatters, 3 or more of them in Hell: River Styx, 7 spins, and all of Hell opens.',
						'5 Scatters with neither side holding 3: the scales tip at random, 40% to Pearly Gates and 60% to River Styx.',
						'6 Scatters: Six to Heaven, 9 spins, the whole board open, the 7th column with it.',
					],
				},
				{ type: 'heading', text: 'Scatter upgrades' },
				{
					type: 'text',
					text: 'A Scatter can land during Soul Link, Soul Tied, Pearly Gates and River Styx. It moves the feature one step up the ladder:',
				},
				{
					type: 'list',
					items: [
						'Soul Link → Soul Tied: +2 spins, same board.',
						"Soul Tied → Pearly Gates (+2 spins, all of Heaven opens) or River Styx (+1 spin, all of Hell opens), as the Scatters' sides decide.",
						'Pearly Gates → Six to Heaven (+1 spin) / River Styx → Six to Heaven (+2 spins): the whole board, 7th column included.',
					],
				},
				{
					type: 'text',
					text: 'Souls already on the board stay when the feature upgrades. Six to Heaven is the top of the ladder. No Scatters land in Eternal Soul Collect or Earth Bound.',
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
						'Hourglass Soul (purple): rare. Adds 1 or 2 spins.',
						'Golden Soul: opens 3 to 10 locked cells. In Eternal Soul Collect, where every cell is already open, it becomes a Blue Soul instead.',
						'Green Soul: multiplies up to 5 Blue Souls on the board by ×2, ×3, ×5, ×8, ×12, ×20, ×30 or ×50.',
						'Black Soul: pulls in every Blue Soul on the board, banks their total and frees their cells. It comes more often when the board is crowded.',
						'Prism Soul: multiplies the whole feature win at the end by ×2, ×3, ×5, ×8, ×12, ×20, ×30 or ×50; Prisms multiply each other (Pearly Gates, River Styx, Six to Heaven and Eternal Soul Collect only).',
					],
				},
				{
					type: 'text',
					text: 'When the spins run out, the feature pays everything the Black Souls banked plus every Blue Soul on the board, times every Prism.',
				},
				{ type: 'heading', text: 'Judgement' },
				{
					type: 'text',
					text: "On a feature's last spin, the scales may appear and weigh the Blue Souls in Heaven against those in Hell, with Heaven given a slight edge. Heaven wins: Mercy, +2 or +3 spins. Hell wins: Damnation, every Blue Soul on the board is multiplied ×2 or ×3. After Mercy, the scales can appear again on the new last spin. There is no Judgement in Earth Bound.",
				},
			],
		},
		{
			id: 'modes',
			label: 'Bonus buys',
			blocks: [
				{
					type: 'text',
					text: 'The price of each feature is shown in the bonus menu before you confirm it. Each feature plays exactly as described under Features.',
				},
				{
					type: 'list',
					items: [
						'Soul Link: 20× bet. Max win 100,000× bet. A Soul Link from the bonus menu lands richer Blue Souls than one triggered in the base game.',
						'Soul Tied: 80× bet. Max win 100,000× bet.',
						'Eternal Soul Collect: 500× bet. 10 spins with all 84 cells of the six columns open. Prism Souls can land; Scatters do not. Max win 100,000× bet.',
					],
				},
				{ type: 'heading', text: 'Moment spins' },
				{ type: 'text', text: 'Each of these is one base game spin in which its moment always happens. No feature can start in it.' },
				{
					type: 'list',
					items: [
						"Soul Fall: 25× bet. One spin with two Soul Falls, in two different columns. A Claim's Wilds carry ×2, ×3, ×5 or ×10. Always a win. Max win 100,000× bet: on a max win the Claim's Wilds carry ×500.",
						'The Rift: 50× bet. One spin where a run of 3 to 6 matching symbols lands on the Earth row and the Rift copies the row two rows up and two rows down. Always a win. Max win 100,000× bet: on a max win the run starts with Wilds of ×500.',
						"The Scales: 100× bet. One spin where Judgement always falls. Heaven's Blessing turns 3 to 6 symbols into Wilds of ×2, ×3, ×5 or ×10; Hell's Burning burns the royals away twice. Always a win. Max win 100,000× bet: on a max win the Blessing's Wilds carry ×500.",
						'Max or Nothing: 2000× bet. One soul falls down one column. If it stops in Heaven the spin wins exactly the 100,000× max win; if it falls into Hell it wins nothing. About 1 in 52 souls stop in Heaven.',
					],
				},
				{ type: 'heading', text: "Soul's Choice" },
				{
					type: 'text',
					text: "Soul's Choice turns over one card, and the card decides the feature. The features on its cards land richer Blue and Green Souls than the same features elsewhere, and a Soul Link card starts with 6 spins instead of 5. Scatters landing in the feature can upgrade it (not in Earth Bound).",
				},
				{
					type: 'list',
					items: [
						"Soul's Choice 125× bet: Earth Bound 30%, Soul Link 30%, Soul Tied 30%, five Scatters 10%. Max win 100,000× bet.",
						"Soul's Choice 250× bet: Earth Bound 30%, Soul Tied 30%, five Scatters 30%, five Scatters with Judgement 10%. Max win 100,000× bet.",
						"Soul's Choice 500× bet: Earth Bound 30%, five Scatters 30%, five Scatters with Judgement 30%, Six to Heaven 10%. Max win 100,000× bet.",
						"Five Scatters opens Pearly Gates or River Styx, as the Scatters' sides decide. With Judgement, the scales always appear on the last spin.",
						'Earth Bound: 3 spins on the Earth row only (6 cells). Only Blue Souls land there, and they stay. Their total is awarded at the end.',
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
					text: "The enhancer also makes the max win more likely. The features are the same as in the base game, and the base game's own wins keep their sizes and land about as often as without the enhancer.",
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
					text: `The max win is ${MAX_WIN} per round, in every mode: a round's total win is capped at ${MAX_WIN}. Some bonus features cannot reach it; their top wins are listed with them.`,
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
const buyCard = (mode: string) => new URL(`../assets/buycards/${mode}.webp`, import.meta.url).href;
// group + step: the Enhancers and the Soul's Choice tiers each share one card with a level slider
// (PanelBonus.svelte), the way other games show a boost ladder (Jessica, 2026-12-14)
// a card whose painting drifts behind its frame (art/buy_cards/make_live_cards.py prints these numbers)
const live = (mode: string, window: [number, number, number, number], at: [number, number, number]) => ({
	frame: buyCard(`${mode}_frame`),
	picture: buyCard(`${mode}_picture`),
	window,
	at,
});
// the moment and Enhancer cards are live in the winged frame (art/buy_cards/make_moment_cards.py)
const LIVE_WINDOW = [0.0544, 0.0728, 0.9456, 0.9498] as [number, number, number, number];
const LIVE_AT = [0.01, 0.029, 0.9801] as [number, number, number];
const enhancer = (step: string) => ({ icon: buyCard('enhancer'), posterLive: live('enhancer', LIVE_WINDOW, LIVE_AT), group: 'enhancer', groupTitle: 'ENHANCER', step });
const choice = (step: string) => ({ icon: buyCard('souls_choice'), group: 'souls_choice', groupTitle: "SOUL'S CHOICE", step });
export const SOUL_FALL_BONUS_EXTRAS: Record<
	string,
	{ icon?: string; volatility?: number; group?: string; groupTitle?: string; step?: string; posterLive?: HudBonus['posterLive'] }
> = {
	enhancer_3: enhancer('3×'),
	enhancer_5: enhancer('5×'),
	enhancer_7: enhancer('7×'),
	enhancer_10: enhancer('10×'),
	enhancer_max: enhancer('MAX'),
	soul_link: { icon: buyCard('soul_collect_3') }, // Sacred Tomes (bonus spins)
	soul_tied: { icon: buyCard('soul_collect_4') }, // Sacred Tomes (bonus spins)
	souls_choice_125: choice('125×'), // crossroads
	souls_choice_250: choice('250×'),
	souls_choice_500: choice('500×'),
	eternal_soul_collect: { icon: buyCard('eternal_soul_collect') }, // Celestial Ascension (six beams)
	// rev 7b: the three moment spins (Jessica's cards, art/fx/source/card_*.jpg)
	soul_fall_spin: { icon: buyCard('soul_fall_spin'), posterLive: live('soul_fall_spin', LIVE_WINDOW, LIVE_AT) },
	rift_spin: { icon: buyCard('rift_spin'), posterLive: live('rift_spin', LIVE_WINDOW, LIVE_AT) },
	scales_spin: { icon: buyCard('scales_spin'), posterLive: live('scales_spin', LIVE_WINDOW, LIVE_AT) },
	max_or_nothing: { icon: buyCard('max_or_nothing'), posterLive: live('max_or_nothing', LIVE_WINDOW, LIVE_AT) },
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
