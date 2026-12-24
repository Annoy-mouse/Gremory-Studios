<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'COMPONENTS/<BonusPanel>',
	});
</script>

<script lang="ts">
	// The bonus menu of the new Gremory HUD (Dec 24 2026), opened on load, with every buy and Enhancer from
	// betModeMeta.ts mapped as the engine adapter maps them, and Soul Fall's lettering.
	import { GremoryHud, HUD_THEMES, createDemoHudAdapter, type HudBonus } from 'components-ui-html';
	import { SOUL_FALL_BONUS_EXTRAS } from '../game/hudInfo';
	import { SOUL_FALL_BET_MODE_META } from '../game/betModeMeta';

	const bonuses: HudBonus[] = Object.entries(SOUL_FALL_BET_MODE_META)
		.filter(([, m]) => m.type === 'buy' || m.type === 'activate')
		.map(([id, m]) => ({
			id,
			title: m.text?.title ?? id,
			description: m.text?.description ?? '',
			costMultiplier: m.costMultiplier,
			type: m.type as 'buy' | 'activate',
			...SOUL_FALL_BONUS_EXTRAS[id],
		}));
	const adapter = createDemoHudAdapter({ bonuses });
	const theme = { ...HUD_THEMES.gremory, titleFont: 'Cinzel Decorative', titleWeight: 700, titleWidth: 0.78 };
</script>

<Story name="bonus menu (the game)">
	<div style="position:fixed;inset:0;background:#120c18">
		<GremoryHud {adapter} {theme} initialPanel="bonus" />
	</div>
</Story>

<Story name="HUD (corners)">
	<div style="position:fixed;inset:0;background:#120c18">
		<GremoryHud {adapter} {theme} />
	</div>
</Story>
