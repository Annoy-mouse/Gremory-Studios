<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'COMPONENTS/<BonusPanel>',
	});
</script>

<script lang="ts">
	// The bonus menu, opened on load: the game's gallery (every card on one page, hover to enlarge) and the
	// older wheel of poster cards, with demo data.
	// Soul Fall and The Scales use posterLive: their painting drifts slowly behind the card frame.
	import { GremoryHud, HUD_THEMES, createDemoHudAdapter, type HudBonus } from 'components-ui-html';
	import { SOUL_FALL_BONUS_EXTRAS } from '../game/hudInfo';
	import { SOUL_FALL_BET_MODE_META } from '../game/betModeMeta';

	const card = (id: string, title: string, description: string, costMultiplier: number): HudBonus => ({
		id,
		title,
		description,
		costMultiplier,
		type: 'buy',
		...SOUL_FALL_BONUS_EXTRAS[id],
	});
	const bonuses: HudBonus[] = [
		card('soul_fall_spin', 'SOUL FALL', 'One spin: two souls fall, always a win.', 25),
		card('scales_spin', 'THE SCALES', 'One spin: Judgement always falls.', 100),
		card('rift_spin', 'THE RIFT', 'One spin: the Rift tears open, always a win.', 50),
		card('enhancer_3', 'ENHANCER', 'Features more often.', 3),
		card('max_or_nothing', 'MAX OR NOTHING', 'Heaven or hell.', 2000),
		card('soul_link', 'SOUL COLLECT 3', 'Bonus spins.', 100),
	];
	const adapter = createDemoHudAdapter({ bonuses });
	const theme = { ...HUD_THEMES.gremory, bonusArt: { width: '150px', height: '200px' }, bonusLayout: 'wheel' as const, bonusCard: 'poster' as const };

	// The game's own menu: every buy and Enhancer from betModeMeta.ts, mapped as the engine adapter maps
	// them (title, short description, the dialog text as the details), on one page.
	const allBonuses: HudBonus[] = Object.entries(SOUL_FALL_BET_MODE_META)
		.filter(([, m]) => m.type === 'buy' || m.type === 'activate')
		.map(([id, m]) => ({
			id,
			title: m.text?.title ?? id,
			description: m.text?.description ?? '',
			details: m.text?.dialog,
			costMultiplier: m.costMultiplier,
			type: m.type as 'buy' | 'activate',
			...SOUL_FALL_BONUS_EXTRAS[id],
		}));
	const galleryAdapter = createDemoHudAdapter({ bonuses: allBonuses });
	const galleryTheme = { ...theme, bonusLayout: 'gallery' as const };

	// Revision 8: The Descent's card (art/buy_cards/make_moment_cards.py), not on a mode yet: the game still
	// plays Max or Nothing until the math is rebuilt (math/PLAN-rev8.md). Shown here in place of that card.
	const descentCard = (name: string) => new URL(`../assets/buycards/${name}.webp`, import.meta.url).href;
	const descentBonuses: HudBonus[] = allBonuses.map((b) =>
		b.id !== 'max_or_nothing'
			? b
			: {
					...b,
					id: 'the_descent',
					title: 'THE DESCENT',
					description: 'Four gates. How far will it fall?',
					details:
						'One spin at 2000x. A soul falls through four gates in Heaven: it can stop at 1,000x, 5,000x, 25,000x or the 100,000x max win, or fall through into Hell for nothing. RTP 96.40%.',
					icon: descentCard('the_descent'),
					posterLive: {
						frame: descentCard('the_descent_frame'),
						picture: descentCard('the_descent_picture'),
						window: [0.0544, 0.0728, 0.9456, 0.9498],
						at: [0.01, 0.029, 0.9801],
					},
				},
	);
	const descentAdapter = createDemoHudAdapter({ bonuses: descentBonuses });
</script>

<Story name="gallery with The Descent (rev 8 preview)">
	<div style="position:fixed;inset:0;background:#120c18">
		<GremoryHud adapter={descentAdapter} theme={galleryTheme} initialPanel="bonus" />
	</div>
</Story>

<Story name="gallery (the game)">
	<div style="position:fixed;inset:0;background:#120c18">
		<GremoryHud adapter={galleryAdapter} theme={galleryTheme} initialPanel="bonus" />
	</div>
</Story>

<Story name="live cards">
	<div style="position:fixed;inset:0;background:#120c18">
		<GremoryHud {adapter} {theme} initialPanel="bonus" />
	</div>
</Story>
