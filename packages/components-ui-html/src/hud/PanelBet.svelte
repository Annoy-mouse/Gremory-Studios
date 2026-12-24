<script lang="ts">
	import type { HudAdapter } from './types';
	import HudPop from './HudPop.svelte';
	import HudSlider from './HudSlider.svelte';

	type Props = { adapter: HudAdapter; onclose: () => void; returnFocus?: HTMLElement | null };
	const { adapter, onclose, returnFocus }: Props = $props();
	const options = $derived(adapter.betOptions());
	const cost = $derived(adapter.spinCostMultiplier());
	const word = $derived(adapter.social?.() ? 'Play' : 'Bet');
	const at = $derived(Math.max(0, options.reduce((best, v, i) => (v <= adapter.bet() + 1e-9 ? i : best), 0)));
	/** the highest level the balance covers (at the active mode's cost) */
	const reach = $derived(options.reduce((best, v, i) => (v * cost <= adapter.balance() + 1e-9 ? i : best), 0));
	const move = (i: number) => {
		// lowering is always allowed; raising stops at what the balance covers
		const v = options[i > at ? Math.max(at, Math.min(i, reach)) : i];
		if (v !== undefined && v !== adapter.bet()) adapter.setBet(v);
	};
</script>

<HudPop label="Choose {word.toLowerCase()}" at="bet" {onclose} {returnFocus}>
	<div class="t">{word}</div>
	<div class="v">{adapter.format(adapter.bet(), 2)}</div>
	<HudSlider label={word} value={at} max={options.length - 1} valueText={adapter.format(adapter.bet())} disabled={!adapter.isIdle()} oninput={move} onchange={() => adapter.soundPress?.()} />
	<div class="ends"><span>{adapter.format(options[0] ?? 0, 2)}</span><span>{adapter.format(options[options.length - 1] ?? 0, 2)}</span></div>
	{#if cost !== 1}
		<p>Each spin costs {cost}× the bet: {adapter.format(adapter.bet() * cost, 2)}</p>
	{/if}
</HudPop>

<style>
	.t,
	.v {
		font-family: var(--gh-font);
		font-weight: var(--hud-title-weight, 900);
		text-align: center;
		line-height: 1.12;
		text-transform: uppercase;
	}
	.t {
		font-size: calc(20px * var(--gh-font-k, 1));
	}
	.v {
		margin-bottom: 6px;
		font-size: calc(30px * var(--gh-font-k, 1));
	}
	.ends {
		display: flex;
		justify-content: space-between;
		margin-top: 2px;
		font-size: 15px;
		font-weight: 800;
	}
	p {
		margin: 8px 0 0;
		font-size: 13.5px;
		font-weight: 700;
		line-height: 1.3;
		text-align: center;
	}
</style>
