<script lang="ts">
	import type { HudAdapter } from './types';
	import HudPop from './HudPop.svelte';
	import HudSlider from './HudSlider.svelte';

	type Props = {
		adapter: HudAdapter;
		hasInfo: boolean;
		onclose: () => void;
		onopen: (panel: 'info' | 'history') => void;
		returnFocus?: HTMLElement | null;
	};
	const { adapter, hasInfo, onclose, onopen, returnFocus }: Props = $props();
	const caps = $derived(adapter.capabilities());
	// games without volumes get the same sliders, working as on / off
	const music = $derived(adapter.musicVolume?.() ?? (adapter.music() ? 1 : 0));
	const sound = $derived(adapter.soundVolume?.() ?? (adapter.sound() ? 1 : 0));
	const setMusic = (v: number) => (adapter.setMusicVolume ? adapter.setMusicVolume(v) : adapter.setMusic(v > 0));
	const setSound = (v: number) => (adapter.setSoundVolume ? adapter.setSoundVolume(v) : adapter.setSound(v > 0));
	// tapping the picture mutes, and brings back the level it had
	let lastMusic = 1;
	let lastSound = 1;
	const muteMusic = () => {
		if (music > 0) lastMusic = music;
		setMusic(music > 0 ? 0 : lastMusic);
	};
	const muteSound = () => {
		if (sound > 0) lastSound = sound;
		setSound(sound > 0 ? 0 : lastSound);
	};
</script>

<HudPop label="Menu" at="menu" light {onclose} {returnFocus}>
	{#if caps.music}
		<div class="row">
			<button type="button" class="pic" class:off={music === 0} aria-label={music > 0 ? 'Mute music' : 'Turn music on'} onclick={muteMusic}>
				<svg viewBox="0 0 100 100" aria-hidden="true">
					<path d="M36 74 V20 L84 10 V64" /><path d="M36 38 L84 28" /><circle cx="24" cy="76" r="12" /><circle cx="72" cy="66" r="12" />
					{#if music === 0}<path class="cut" d="M10 10 L90 90" />{/if}
				</svg>
			</button>
			<HudSlider light label="Music volume" value={music} max={1} step={0.05} valueText="{Math.round(music * 100)}%" oninput={setMusic} />
		</div>
	{/if}
	{#if caps.sound}
		<div class="row">
			<button type="button" class="pic" class:off={sound === 0} aria-label={sound > 0 ? 'Mute sound' : 'Turn sound on'} onclick={muteSound}>
				<svg viewBox="0 0 100 100" aria-hidden="true">
					<path d="M10 36 H28 L54 12 V88 L28 64 H10 Z" />
					{#if sound === 0}<path class="cut" d="M10 10 L90 90" />{:else}<path d="M70 32 L88 22 M72 50 H92 M70 68 L88 78" />{/if}
				</svg>
			</button>
			<HudSlider light label="Sound volume" value={sound} max={1} step={0.05} valueText="{Math.round(sound * 100)}%" oninput={setSound} onchange={() => adapter.soundPress?.()} />
		</div>
	{/if}
	{#if hasInfo || caps.history}<div class="rule"></div>{/if}
	{#if hasInfo}
		<button type="button" class="go" onclick={() => onopen('info')}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor" /><path d="M12 10.6 V18 M12 6 V7" stroke="#08070a" stroke-width="3.2" stroke-linecap="round" /></svg>
			Game info
		</button>
	{/if}
	{#if caps.history}
		<button type="button" class="go" onclick={() => onopen('history')}>
			<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11" fill="currentColor" /><path d="M12 6 V12.6 L16.4 15" fill="none" stroke="#08070a" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" /></svg>
			History
		</button>
	{/if}
</HudPop>

<style>
	.row {
		display: flex;
		align-items: center;
		gap: 10px;
	}
	.row + .row {
		margin-top: 8px;
	}
	.pic {
		flex: none;
		width: 38px;
		height: 38px;
		padding: 0;
		border: 0;
		background: none;
		color: #08070a;
		cursor: pointer;
	}
	.pic svg {
		display: block;
		width: 100%;
		height: 100%;
		fill: #fff;
		stroke: currentColor;
		stroke-width: 8;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	.pic.off {
		opacity: 0.55;
	}
	.pic .cut {
		stroke-width: 9;
	}
	.rule {
		height: 3px;
		margin: 13px 0 12px;
		border-radius: 2px;
		background: #d9d8dc;
	}
	.go[type] {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 9px;
		width: 100%;
		height: 44px;
		border: 0;
		border-radius: 16px;
		background: #08070a;
		color: #fff;
		font-family: var(--gh-font);
		font-weight: var(--hud-title-weight, 900);
		font-size: calc(18px * var(--gh-font-k, 1));
		letter-spacing: 0.03em;
		text-transform: uppercase;
		cursor: pointer;
	}
	.go + .go {
		margin-top: 8px;
	}
	.go:hover {
		background: #2a2730;
	}
	.go svg {
		width: 20px;
		height: 20px;
	}
</style>
