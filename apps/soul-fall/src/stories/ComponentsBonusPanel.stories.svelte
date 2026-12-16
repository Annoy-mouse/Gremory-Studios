<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'COMPONENTS/<BonusPanel>',
	});
</script>

<script lang="ts">
	// The bonus menu as the game shows it (wheel of poster cards), opened on load, with demo data.
	// Soul Fall and The Scales use posterLive: their painting drifts slowly behind the card frame.
	import { GremoryHud, HUD_THEMES, createDemoHudAdapter, type HudBonus } from 'components-ui-html';
	import { SOUL_FALL_BONUS_EXTRAS } from '../game/hudInfo';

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
</script>

<Story name="live cards">
	<div style="position:fixed;inset:0;background:#120c18">
		<GremoryHud {adapter} {theme} initialPanel="bonus" />
	</div>
</Story>
