<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	// Gremory HUD (packages/components-ui-html/src/hud). Every story runs the demo adapter, so controls work.
	const { Story } = defineMeta({
		title: 'GREMORY HUD/HUD',
		parameters: { layout: 'fullscreen' },
	});
</script>

<script lang="ts">
	import HudStage from '../components/HudStage.svelte';
	import HudThemeGallery from '../components/HudThemeGallery.svelte';
</script>

<!-- bar states -->
<Story name="Default"><HudStage /></Story>
<Story name="Spinning"><HudStage options={{ spinning: true }} /></Story>
<Story name="Autoplay running"><HudStage options={{ autoplay: 50 }} /></Story>
<Story name="Turbo on"><HudStage options={{ turbo: true }} /></Story>
<Story name="Insufficient balance"><HudStage options={{ balance: 0.15, bet: 1 }} /></Story>
<Story name="Disabled by jurisdiction"><HudStage options={{ disable: { autoplay: true, turbo: true, buyBonus: true } }} /></Story>
<Story name="Large values"><HudStage options={{ balance: 98765432.1, bet: 100, betOptions: [10, 20, 50, 100, 250] }} /></Story>

<!-- panels -->
<Story name="Menu open"><HudStage panel="menu" /></Story>
<Story name="Autoplay panel"><HudStage panel="autoplay" /></Story>
<Story name="Bet panel"><HudStage panel="bet" /></Story>
<Story name="Bonus"><HudStage panel="bonus" /></Story>
<Story name="Bonus, low balance"><HudStage panel="bonus" options={{ balance: 120 }} /></Story>
<Story name="Game info"><HudStage panel="info" /></Story>
<Story name="History"><HudStage panel="history" /></Story>

<!-- themes -->
<Story name="All themes"><HudThemeGallery /></Story>
<Story name="Theme: amethyst"><HudStage theme="amethyst" /></Story>
<Story name="Theme: blood moon"><HudStage theme="bloodMoon" /></Story>
<Story name="Theme: abyss"><HudStage theme="abyss" /></Story>
<Story name="Theme: venom"><HudStage theme="venom" /></Story>
<Story name="Theme: rose gold"><HudStage theme="roseGold" /></Story>
<Story name="Theme: platinum"><HudStage theme="platinum" /></Story>
<Story name="Theme: inferno"><HudStage theme="inferno" /></Story>
<Story name="Theme: white and crimson"><HudStage theme="gremory" /></Story>
<Story name="Theme: ember"><HudStage theme="ember" /></Story>
<Story name="Theme: frost"><HudStage theme="frost" /></Story>
<Story name="Theme: jade"><HudStage theme="jade" /></Story>
