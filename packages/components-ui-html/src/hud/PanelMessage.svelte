<script lang="ts">
	// A message from the game server (Stake RGS): a lost connection, a balance too low, a session that ended. The game
	// can't go on without the player seeing it; the button either closes it or reloads the game.
	import type { HudAdapter, HudMessage } from './types';
	import HudPanel from './HudPanel.svelte';

	type Props = { adapter: HudAdapter; message: HudMessage };
	const { adapter, message }: Props = $props();

	const act = () => {
		adapter.soundPress?.();
		message.onaction();
	};
	$effect(() => {
		queueMicrotask(() => document.getElementById('hud-message-go')?.focus());
	});
</script>

<HudPanel id="hud-message" title={message.title} variant="dialog" align="center" compact onclose={act}>
	<div class="body">
		<p class="lead">{message.text}</p>
		{#if message.note}<p class="note">{message.note}</p>{/if}
		<div class="actions">
			<button id="hud-message-go" type="button" class="go" onclick={act}>{message.action}</button>
		</div>
	</div>
</HudPanel>

<style>
	.body {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		text-align: center;
		max-width: 300px;
		margin: 0 auto;
	}
	.lead {
		margin: 0;
		font-size: 15px;
		font-weight: 900;
	}
	.note {
		margin: 0;
		font-size: 12px;
		color: var(--hud-muted);
		line-height: 1.45;
	}
	.actions {
		display: grid;
		gap: 6px;
		width: 100%;
	}
	.go {
		width: 100%;
		min-height: 40px;
		border: 0;
		border-radius: 10px;
		background: var(--hud-accent);
		color: var(--hud-accent-ink);
		font: inherit;
		font-size: 13px;
		font-weight: 900;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		cursor: pointer;
	}
</style>
