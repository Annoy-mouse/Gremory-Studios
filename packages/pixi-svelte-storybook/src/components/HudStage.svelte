<script lang="ts" module>
	import type { HudGameInfo } from 'components-ui-html/src/hud/types';

	// sample title data for the Info panel (games pass their own)
	export const SAMPLE_INFO: HudGameInfo = {
		title: 'Sample Slot',
		rtp: '96.70%',
		maxWin: '10,000× bet',
		version: '1.0.0',
		sections: [
			{
				id: 'paytable',
				label: 'Paytable',
				blocks: [
					{ type: 'text', text: 'Pays are shown at your current bet. Wins pay for 8 or more matching symbols anywhere on the screen.' },
					{
						type: 'paytable',
						symbols: [
							{ name: 'Crown', pays: [{ count: '12+', pays: 50 }, { count: '10-11', pays: 25 }, { count: '8-9', pays: 10 }] },
							{ name: 'Ruby', pays: [{ count: '12+', pays: 25 }, { count: '10-11', pays: 10 }, { count: '8-9', pays: 2.5 }] },
							{ name: 'Emerald', pays: [{ count: '12+', pays: 15 }, { count: '10-11', pays: 5 }, { count: '8-9', pays: 2 }] },
							{ name: 'Sapphire', pays: [{ count: '12+', pays: 12 }, { count: '10-11', pays: 2 }, { count: '8-9', pays: 1 }] },
							{ name: 'Ace', pays: [{ count: '12+', pays: 5 }, { count: '10-11', pays: 1.5 }, { count: '8-9', pays: 0.5 }] },
							{ name: 'King', pays: [{ count: '12+', pays: 4 }, { count: '10-11', pays: 1 }, { count: '8-9', pays: 0.4 }] },
						],
					},
				],
			},
			{
				id: 'features',
				label: 'Features',
				blocks: [
					{ type: 'heading', text: 'Tumbles' },
					{ type: 'text', text: 'Winning symbols disappear and new ones fall into place. Tumbles continue while new wins appear.' },
					{ type: 'heading', text: 'Free spins' },
					{ type: 'text', text: 'Land 4 or more scatters to win 10 free spins. Multipliers collected during free spins add to every win.' },
					{ type: 'list', items: ['4 scatters: 10 free spins', '5 scatters: 12 free spins', '6 scatters: 15 free spins'] },
				],
			},
			{
				id: 'rules',
				label: 'Rules',
				blocks: [
					{ type: 'heading', text: 'General' },
					{ type: 'text', text: 'Malfunction voids all pays and plays. The theoretical return to player is 96.70%.' },
					{ type: 'text', text: 'Space or Enter spins when no button has focus. Tab moves between controls; Esc closes a panel.' },
				],
			},
		],
	};
</script>

<script lang="ts">
	import { onDestroy } from 'svelte';
	import GremoryHud from 'components-ui-html/src/hud/GremoryHud.svelte';
	import { createDemoHudAdapter, type DemoHudOptions } from 'components-ui-html/src/hud/adapters/demo.svelte';
	import type { HudThemeName } from 'components-ui-html/src/hud/themes';

	type Panel = 'menu' | 'autoplay' | 'bet' | 'bonus' | 'info' | 'history' | null;
	type Props = { options?: DemoHudOptions; theme?: HudThemeName; panel?: Panel };
	const { options = {}, theme = 'gremoryGold', panel = null }: Props = $props();

	const adapter = createDemoHudAdapter({ history: 24, ...options });
	onDestroy(() => adapter.destroy());

	const SYMBOLS = ['♛', '♦', '♣', '♠', 'A', 'K', 'Q', 'J', '★'];
	const tiles = Array.from({ length: 24 }, (_, i) => SYMBOLS[(i * 5 + 3) % SYMBOLS.length]);
</script>

<div class="stage" data-theme={theme}>
	<div class="game" aria-hidden="true">
		<div class="title">SAMPLE SLOT</div>
		<div class="grid">
			{#each tiles as t}<div class="tile">{t}</div>{/each}
		</div>
	</div>
	<GremoryHud {adapter} info={SAMPLE_INFO} {theme} initialPanel={panel} />
</div>

<style>
	.stage {
		position: relative;
		width: 100%;
		height: 100vh;
		overflow: hidden;
		background:
			radial-gradient(ellipse at 50% 20%, #2a2440 0%, transparent 60%),
			radial-gradient(ellipse at 80% 90%, #1c2236 0%, transparent 55%),
			#0b0a10;
		font-family: 'Segoe UI', system-ui, sans-serif;
	}
	.game {
		position: absolute;
		inset: 0 0 110px;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 12px;
	}
	.title {
		color: #f6d68a;
		font-size: clamp(20px, 4vw, 40px);
		font-weight: 900;
		letter-spacing: 0.12em;
		text-shadow: 0 4px 0 #5a2a00;
	}
	.grid {
		display: grid;
		grid-template-columns: repeat(6, 1fr);
		gap: 6px;
		width: min(560px, 86vw);
		padding: 10px;
		border-radius: 18px;
		background: rgba(0, 0, 0, 0.35);
		border: 2px solid rgba(246, 214, 138, 0.35);
	}
	.tile {
		display: grid;
		place-items: center;
		aspect-ratio: 1;
		border-radius: 10px;
		background: linear-gradient(180deg, #2b2240, #1a1428);
		color: #e9dcff;
		font-size: clamp(16px, 4vw, 34px);
		font-weight: 800;
	}
</style>
