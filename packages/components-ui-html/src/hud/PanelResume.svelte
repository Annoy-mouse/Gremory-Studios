<script lang="ts">
	// "Unfinished round" prompt, shown when the game reloads with a round still open on the RGS (Stake requires that
	// an interrupted round can be restored). The player can resume it where it stopped, or - for bonus rounds - skip
	// straight to the result. The outcome and the payout are already decided; both choices pay exactly the same and
	// the round is closed through the RGS as usual. Esc = Resume (the safe default; the prompt can't be dismissed
	// without a choice).
	import type { HudAdapter, HudResume } from './types';
	import HudPanel from './HudPanel.svelte';
	import HudIcon from './HudIcon.svelte';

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

<HudPanel id="hud-resume" title="Unfinished round" variant="dialog" align="center" onclose={() => pick('resume')}>
	<div class="body">
		<span class="badge" aria-hidden="true"><HudIcon name="history" size={26} /></span>
		<p class="lead">Your last round didn't finish.</p>
		<dl class="facts">
			<div><dt>Round</dt><dd>{resume.title}</dd></div>
			<div><dt>Bet</dt><dd>{adapter.format(resume.bet)}</dd></div>
		</dl>
		<p class="note">
			{#if resume.onskip}
				{#if resume.skipLabel}
					Resume it where it stopped, or choose {resume.skipLabel} to go straight to the result. The result is already decided, so you win the same either way.
				{:else}
					Resume it where it stopped, or skip straight to the result. The result is already decided, so you win the same either way.
				{/if}
			{:else}
				It will continue where it stopped. The result is already decided.
			{/if}
		</p>
		<div class="actions">
			<button id="hud-resume-go" type="button" class="go" onclick={() => pick('resume')}>Resume</button>
			{#if resume.onskip}
				<button type="button" class="go ghost" onclick={() => pick('skip')}>{resume.skipLabel ?? 'Skip to result'}</button>
			{/if}
		</div>
	</div>
</HudPanel>

<style>
	.body {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
		text-align: center;
		max-width: 380px;
		margin: 0 auto;
	}
	.badge {
		display: grid;
		place-items: center;
		width: 52px;
		height: 52px;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.08);
		color: var(--hud-accent);
	}
	.lead {
		margin: 0;
		font-size: 18px;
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
		padding: 10px 12px;
		border-radius: 12px;
		background: rgba(255, 255, 255, 0.06);
	}
	dt {
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--hud-muted);
	}
	dd {
		margin: 2px 0 0;
		font-size: 16px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
	}
	.note {
		margin: 0;
		font-size: 13px;
		color: var(--hud-muted);
		line-height: 1.45;
	}
	.actions {
		display: grid;
		gap: 8px;
		width: 100%;
	}
	.go {
		width: 100%;
		min-height: 48px;
		border: 0;
		border-radius: 12px;
		background: var(--hud-accent);
		color: var(--hud-accent-ink);
		font: inherit;
		font-size: 15px;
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
