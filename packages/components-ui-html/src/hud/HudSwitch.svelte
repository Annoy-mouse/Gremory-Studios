<script lang="ts">
	// Accessible on/off switch (role="switch"), whole row clickable.
	import type { Snippet } from 'svelte';
	type Props = { checked: boolean; label: string; description?: string; disabled?: boolean; onchange: (v: boolean) => void; icon?: Snippet };
	const props: Props = $props();
</script>

<button
	type="button"
	role="switch"
	class="row"
	aria-checked={props.checked}
	disabled={props.disabled}
	onclick={() => props.onchange(!props.checked)}
>
	{#if props.icon}<span class="icon">{@render props.icon()}</span>{/if}
	<span class="text">
		<span class="label">{props.label}</span>
		{#if props.description}<span class="desc">{props.description}</span>{/if}
	</span>
	<span class="track" aria-hidden="true"><span class="thumb"></span></span>
</button>

<style>
	.row {
		display: flex;
		align-items: center;
		gap: 14px;
		width: 100%;
		min-height: 52px;
		padding: 8px 4px;
		border: 0;
		background: none;
		color: var(--hud-text);
		font: inherit;
		text-align: left;
		cursor: pointer;
	}
	.row:disabled {
		opacity: 0.4;
		cursor: not-allowed;
	}
	.icon {
		display: grid;
		place-items: center;
		width: 38px;
		height: 38px;
		border-radius: 12px;
		background: rgba(255, 255, 255, 0.06);
		color: var(--hud-text);
		flex: none;
	}
	.text {
		flex: 1;
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
	}
	.label {
		font-size: 14px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
	}
	.desc {
		font-size: 12px;
		color: var(--hud-muted);
	}
	.track {
		position: relative;
		width: 46px;
		height: 26px;
		border-radius: 13px;
		background: rgba(255, 255, 255, 0.16);
		flex: none;
		transition: background 0.2s;
	}
	.thumb {
		position: absolute;
		top: 3px;
		left: 3px;
		width: 20px;
		height: 20px;
		border-radius: 50%;
		background: #fff;
		box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
		transition: transform 0.22s cubic-bezier(0.34, 1.56, 0.64, 1);
	}
	.row[aria-checked='true'] .track {
		background: var(--hud-accent);
	}
	.row[aria-checked='true'] .thumb {
		transform: translateX(20px);
	}
	@media (prefers-reduced-motion: reduce) {
		.thumb,
		.track {
			transition: none;
		}
	}
</style>
