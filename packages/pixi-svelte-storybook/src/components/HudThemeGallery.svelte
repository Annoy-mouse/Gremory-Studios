<script lang="ts">
	// Every HUD theme stacked on one page, each a live demo you can click.
	import { onDestroy } from 'svelte';
	import GremoryHud from 'components-ui-html/src/hud/GremoryHud.svelte';
	import { createDemoHudAdapter } from 'components-ui-html/src/hud/adapters/demo.svelte';
	import { HUD_THEMES, type HudThemeName } from 'components-ui-html/src/hud/themes';

	const names = Object.keys(HUD_THEMES) as HudThemeName[];
	const rows = names.map((name) => ({ name, adapter: createDemoHudAdapter({ balance: 1000 }) }));
	onDestroy(() => rows.forEach((r) => r.adapter.destroy()));
</script>

<div class="gallery">
	{#each rows as row (row.name)}
		<section class="row">
			<h2>{row.name}</h2>
			<div class="slot">
				<GremoryHud adapter={row.adapter} theme={row.name} keyboardSpin={false} />
			</div>
		</section>
	{/each}
</div>

<style>
	.gallery {
		min-height: 100vh;
		padding: 20px 0 40px;
		background: radial-gradient(ellipse at 50% 0%, #22202e 0%, #0b0a10 60%);
		font-family: 'Segoe UI', system-ui, sans-serif;
	}
	.row {
		position: relative;
		margin: 0 auto 26px;
		max-width: 1100px;
	}
	h2 {
		margin: 0 0 0 28px;
		color: rgba(255, 255, 255, 0.6);
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.14em;
		text-transform: uppercase;
	}
	.slot {
		position: relative;
		height: 98px;
	}
</style>
