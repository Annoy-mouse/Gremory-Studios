<script lang="ts">
	import type { HudAdapter } from './types';
	import HudPanel from './HudPanel.svelte';
	import HudChips from './HudChips.svelte';

	type Props = { adapter: HudAdapter; onclose: () => void; returnFocus?: HTMLElement | null };
	const { adapter, onclose, returnFocus }: Props = $props();
	const cost = $derived(adapter.spinCostMultiplier());
</script>

<HudPanel id="hud-bet" title="Bet" align="right" {onclose} {returnFocus}>
	<div data-stagger>
		<HudChips
			label="Bet amount"
			columns={4}
			options={adapter.betOptions().map((v) => ({
				value: v,
				label: adapter.format(v),
				disabled: !adapter.isIdle() || v * cost > adapter.balance(),
			}))}
			value={adapter.bet()}
			onchange={(v) => adapter.setBet(v)}
		/>
	</div>
	{#if cost !== 1}
		<p class="note" data-stagger>An active feature makes each spin cost {cost}× the bet ({adapter.format(adapter.bet() * cost)}).</p>
	{/if}
	{#snippet footer()}
		<button type="button" class="done" onclick={onclose}>Done</button>
	{/snippet}
</HudPanel>

<style>
	.note {
		margin: 14px 0 0;
		font-size: 13px;
		color: var(--hud-muted);
	}
	.done {
		width: 100%;
		height: 46px;
		border: 0;
		border-radius: 12px;
		background: rgba(255, 255, 255, 0.1);
		color: var(--hud-text);
		font: inherit;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		cursor: pointer;
	}
</style>
