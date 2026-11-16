// Santa Paws game info for the Gremory HUD's Info panel. Pays come straight from config.ts (the published math);
// rules text matches README-MATH.md. Symbol pictures: src/assets/paytable/<ID>.png.
import type { HudGameInfo, HudPaySymbol } from 'components-ui-html';

import config from './config';

const pictures = import.meta.glob('../assets/paytable/*.png', { eager: true, query: '?url', import: 'default' }) as Record<
	string,
	string
>;
const img = (id: string) => pictures[`../assets/paytable/${id}.png`];

const NAMES: Record<string, string> = {
	H1: 'Santa Dog',
	H2: 'Teddy Bear',
	H3: 'Bell',
	H4: 'Star',
	H5: 'Snow Globe',
	H6: 'Bone',
	H7: 'Gift',
	L1: 'A',
	L2: 'K',
	L3: 'Q',
	L4: 'J',
};

const RTP = '96.70%';
const MAX_WIN = '91,500× bet';

const paying: HudPaySymbol[] = Object.entries(config.symbols)
	.filter(([, s]) => 'paytable' in s && s.paytable)
	.map(([id, s]) => ({
		name: NAMES[id] ?? id,
		image: img(id),
		pays: [...(s as { paytable: Record<string, number>[] }).paytable]
			.map((p) => Object.entries(p)[0])
			.sort((a, b) => Number(b[0]) - Number(a[0]))
			.map(([count, pays]) => ({ count: `${count} reels`, pays: Number(pays) })),
	}));

const specials: HudPaySymbol[] = [
	{ name: 'Wild', image: img('W'), pays: [], note: 'Substitutes for every paying symbol. Lands on reels 2–6.' },
	{
		name: 'Multiplier Wild',
		image: img('M'),
		pays: [],
		note: 'A Wild worth 2× to 1,000×. Values on the same way add up.',
	},
	{ name: 'Scatter', image: img('S'), pays: [], note: '3 / 4 / 5 / 6 Scatters start the Normal / Super / Legendary / Hidden bonus.' },
];

export const SANTA_PAWS_HUD_INFO: HudGameInfo = {
	title: 'Santa Paws',
	rtp: RTP,
	maxWin: MAX_WIN,
	version: '1.0.0',
	sections: [
		{
			id: 'paytable',
			label: 'Paytable',
			blocks: [
				{ type: 'text', text: 'Pays are shown at your current bet, for each winning way.' },
				{ type: 'paytable', symbols: [...specials, ...paying] },
			],
		},
		{
			id: 'features',
			label: 'Features',
			blocks: [
				{ type: 'heading', text: 'Pay ways' },
				{
					type: 'text',
					text: '6 reels × 4 rows, 4,096 ways. Symbols pay from left to right, starting on the leftmost reel, on 3 to 6 adjacent reels. Several symbols on one reel make several ways.',
				},
				{ type: 'heading', text: 'Tumbles' },
				{
					type: 'text',
					text: 'After every win the winning symbols (and the Wilds in the win) are removed, the rest drop, and new symbols fill the reels from the top. Tumbles continue until there is no new win.',
				},
				{ type: 'heading', text: 'Multiplier Wilds' },
				{
					type: 'text',
					text: 'A Multiplier Wild acts as a Wild worth 2×, 3×, 4×, 5×, 10×, 25×, 50×, 100×, 200×, 500× or 1,000×. A way through Multiplier Wilds pays × the sum of their values. A used Multiplier Wild is removed with its win; an unused one stays for later wins in the same spin. A reel never shows more than one.',
				},
				{ type: 'heading', text: 'Free spins' },
				{ type: 'text', text: 'Scatters land only on the opening grid of a spin. Every bonus starts with 10 free spins.' },
				{
					type: 'list',
					items: [
						'3 Scatters, Normal Bonus: more Multiplier Wilds than the base game.',
						'4 Scatters, Super Bonus: every refill after a win drops at least one new Multiplier Wild.',
						'5 Scatters, Legendary Bonus: as Super, with no A, K, Q or J.',
						`6 Scatters, Hidden Bonus: only Santa Dog, Teddy Bear, Bell, Wilds and 50×–1,000× Multiplier Wilds. Always pays the maximum win of ${MAX_WIN}.`,
					],
				},
				{
					type: 'text',
					text: 'During free spins at most 3 Scatters show; exactly 3 award 5 more free spins in the same bonus.',
				},
			],
		},
		{
			id: 'modes',
			label: 'Bonus modes',
			blocks: [
				{
					type: 'list',
					items: [
						'Bonus Enhancer: 3× bet per spin; any bonus 5× as likely (1 in 50 spins instead of 1 in 250).',
						'Bonus (Normal): 100× bet; starts the Normal bonus.',
						'Super Bonus: 200× bet; starts the Super bonus.',
						'Legendary Bonus: 1,000× bet; starts the Legendary bonus.',
						'Multiplier Drop: 75× bet per spin; two Multiplier Wilds (2×–1,000×) on every opening grid.',
						'Degen Spin: 1,000× bet per spin; two 50×–1,000× Multiplier Wilds, premium symbols only.',
					],
				},
				{
					type: 'text',
					text: `Every mode returns ${RTP} with a maximum win of ${MAX_WIN}. Multiplier Drop and Degen Spin cannot trigger a bonus. Bonus Enhancer, Multiplier Drop and Degen Spin stay active until switched off.`,
				},
			],
		},
		{
			id: 'rules',
			label: 'Rules',
			blocks: [
				{
					type: 'text',
					text: `The maximum win is ${MAX_WIN} per round, including all tumbles and free spins. When it is reached, the round ends.`,
				},
				{
					type: 'text',
					text: `The theoretical return to player is ${RTP} in every mode. Malfunction voids all pays and plays. Wins are shown in your currency.`,
				},
				{ type: 'text', text: 'Space or Enter spins when no button has focus. Tab moves between controls; Esc closes a panel.' },
			],
		},
	],
};

/** card details for the HUD's Bonus panel (volatility 1–5) */
export const SANTA_PAWS_BONUS_EXTRAS: Record<string, { volatility?: number }> = {
	ENHANCER: { volatility: 3 },
	BONUS_NORMAL: { volatility: 3 },
	BONUS_SUPER: { volatility: 4 },
	BONUS_EPIC: { volatility: 5 },
	BONUS_XDROP: { volatility: 4 },
	BONUS_DEGEN: { volatility: 5 },
};
