<script lang="ts">
	// "Unfinished round" prompt, shown when the game reloads with a round still open on the RGS (Stake requires that
	// an interrupted round can be restored). The player can resume it where it stopped, or - for bonus rounds - skip
	// straight to the result. The outcome and the payout are already decided; both choices pay exactly the same and
	// the round is closed through the RGS as usual. Esc = Resume (the safe default; the prompt can't be dismissed
	// without a choice).
	import type { HudAdapter, HudResume } from './types';
	import HudPanel from './HudPanel.svelte';

	type Props = { adapter: HudAdapter; resume: HudResume };
	const { adapter, resume }: Props = $props();
	let chosen = false;

	const pick = (choice: 'resume' | 'skip') => {
		if (chosen) return;
		chosen = true;
		adapter.soundPress?.();
		if (choice === 'skip' && resume.onskip) resume.onskip();
		else resume.onresume();
	};
	$effect(() => {
		queueMicrotask(() => document.getElementById('hud-resume-go')?.focus());
	});
</script>

<HudPanel id="hud-resume" title="Unfinished round" variant="dialog" align="center" compact onclose={() => pick('resume')}>
	<div class="body">
		<p class="lead">Your last round didn't finish.</p>
		<dl class="facts">
			<div><dt>Round</dt><dd>{resume.title}</dd></div>
			<div><dt>Bet</dt><dd>{adapter.format(resume.bet)}</dd></div>
		</dl>
		<p class="note">
			{#if resume.onskip}
				The result is already decided: you win the same either way.
			{:else}
				It continues where it stopped.
			{/if}
		</p>
		<div class="actions">
			<button id="hud-resume-go" type="button" class="go" onclick={() => pick('resume')}>Resume</button>
			{#if resume.onskip}
				<button type="button" class="go ghost" onclick={() => pick('skip')}>Skip to result</button>
			{/if}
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
	.facts {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 8px;
		width: 100%;
		margin: 0;
	}
	.facts div {
		padding: 7px 10px;
		border-radius: 10px;
		background: rgba(255, 255, 255, 0.06);
	}
	dt {
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--hud-muted);
	}
	dd {
		margin: 1px 0 0;
		font-size: 14px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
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
	.go.ghost {
		background: rgba(255, 255, 255, 0.08);
		color: var(--hud-text);
	}
</style>
