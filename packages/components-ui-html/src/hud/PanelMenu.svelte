<script lang="ts">
	import type { HudAdapter } from './types';
	import HudPanel from './HudPanel.svelte';
	import HudSwitch from './HudSwitch.svelte';
	import HudIcon from './HudIcon.svelte';

	type Props = {
		adapter: HudAdapter;
		hasInfo: boolean;
		onclose: () => void;
		onopen: (panel: 'info' | 'history') => void;
		returnFocus?: HTMLElement | null;
	};
	const { adapter, hasInfo, onclose, onopen, returnFocus }: Props = $props();
	const caps = $derived(adapter.capabilities());
</script>

<HudPanel id="hud-menu" title="Menu" align="left" {onclose} {returnFocus}>
	<div class="list">
		{#if caps.sound}
			<div data-stagger>
				<HudSwitch label="Sound" description="Effects and wins" checked={adapter.sound()} onchange={(v) => adapter.setSound(v)}>
					{#snippet icon()}<HudIcon name={adapter.sound() ? 'sound' : 'soundOff'} size={20} />{/snippet}
				</HudSwitch>
			</div>
		{/if}
		{#if caps.music}
			<div data-stagger>
				<HudSwitch label="Music" description="Background music" checked={adapter.music()} onchange={(v) => adapter.setMusic(v)}>
					{#snippet icon()}<HudIcon name={adapter.music() ? 'music' : 'musicOff'} size={20} />{/snippet}
				</HudSwitch>
			</div>
		{/if}
		{#if caps.turbo}
			<div data-stagger>
				<HudSwitch label="Turbo" description="Faster spins and wins" checked={adapter.turbo()} onchange={(v) => adapter.setTurbo(v)}>
					{#snippet icon()}<HudIcon name="turbo" size={20} />{/snippet}
				</HudSwitch>
			</div>
		{/if}

		<div class="sep" role="presentation"></div>

		{#if hasInfo}
			<button type="button" class="link" data-stagger onclick={() => onopen('info')}>
				<span class="icon"><HudIcon name="info" size={20} /></span>
				<span>Game info &amp; paytable</span>
			</button>
		{/if}
		{#if caps.history}
			<button type="button" class="link" data-stagger onclick={() => onopen('history')}>
				<span class="icon"><HudIcon name="history" size={20} /></span>
				<span>History</span>
			</button>
		{/if}
	</div>
</HudPanel>

<style>
	.list {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}
	.sep {
		height: 1px;
		margin: 8px 0;
		background: var(--hud-line);
	}
	.link {
		display: flex;
		align-items: center;
		gap: 14px;
		min-height: 52px;
		padding: 8px 4px;
		border: 0;
		border-radius: 12px;
		background: none;
		color: var(--hud-text);
		font: inherit;
		font-size: 14px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-align: left;
		text-transform: uppercase;
		cursor: pointer;
	}
	.link:hover {
		background: rgba(255, 255, 255, 0.05);
	}
	.icon {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 12px;
		background: rgba(255, 255, 255, 0.06);
	}
</style>
