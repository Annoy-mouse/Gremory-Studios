<script lang="ts">
	// Replay card (Stake replay links and History replays), in the HUD's own style.
	//   ready - Stake's Start Replay card: the round's mode, base bet, cost multiplier and the amount spent, in the
	//           player's currency (Stake's replay rules; the event id isn't shown)
	//   done  - the round's total win, Replay again, and Back to game for History replays
	//   error - the round couldn't be loaded
	// Closing the card shows the board; the spin button then starts / repeats the replay.
	import type { HudAdapter, HudReplay } from './types';
	import HudPanel from './HudPanel.svelte';

	type Props = { adapter: HudAdapter; replay: HudReplay; onclose: () => void };
	const { adapter, replay, onclose }: Props = $props();

	const cost = $derived(replay.bet > 0 ? replay.spent / replay.bet : 1);
	const costText = $derived(Number.isInteger(Math.round(cost * 100) / 100) ? `${Math.round(cost)}` : cost.toFixed(2));
	const title = $derived(replay.phase === 'done' ? 'Replay finished' : replay.phase === 'error' ? 'Replay unavailable' : 'Replay');

	const act = (fn?: () => void) => {
		adapter.soundPress?.();
		onclose();
		fn?.();
	};
	$effect(() => {
		void replay.phase;
		queueMicrotask(() => document.getElementById('hud-replay-go')?.focus());
	});
</script>

<HudPanel id="hud-replay" {title} variant="dialog" align="center" compact {onclose}>
	<div class="body">
		{#if replay.phase === 'ready'}
			<p class="lead">{replay.title}</p>
			<dl class="facts">
				<div><dt>Base bet</dt><dd>{adapter.format(replay.bet)}</dd></div>
				<div><dt>Cost</dt><dd>{costText}× bet</dd></div>
				<div class="wide hl"><dt>Amount spent</dt><dd>{adapter.format(replay.spent)}</dd></div>
			</dl>
			<p class="note">A replay of a finished round. No bet is placed and your balance doesn't change.</p>
			<div class="actions">
				<button id="hud-replay-go" type="button" class="go" onclick={() => act(replay.start)}>Start replay</button>
			</div>
		{:else if replay.phase === 'done'}
			<p class="lead">{replay.title}</p>
			<dl class="facts">
				<div class="wide"><dt>Total win</dt><dd class="total" class:win={replay.win > 0}>{adapter.format(replay.win)}</dd></div>
				<div><dt>{cost !== 1 ? 'Total bet' : 'Bet'}</dt><dd>{adapter.format(replay.spent)}</dd></div>
				<div><dt>Win ×</dt><dd>{(replay.spent > 0 ? replay.win / replay.spent : 0).toFixed(2)}×</dd></div>
			</dl>
			<div class="actions">
				<button id="hud-replay-go" type="button" class="go" onclick={() => act(replay.again)}>Replay again</button>
				{#if replay.exit}
					<button type="button" class="go ghost" onclick={() => act(replay.exit)}>Back to game</button>
				{/if}
			</div>
		{:else}
			<p class="lead">This round couldn't be loaded.</p>
			{#if replay.error}<p class="note">{replay.error}</p>{/if}
		{/if}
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
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 8px;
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
	.facts .wide {
		grid-column: 1 / -1;
	}
	.facts .hl dd {
		color: var(--hud-accent);
	}
	.total {
		font-size: 22px !important;
	}
	.total.win {
		color: var(--hud-success);
	}
	.go.ghost {
		background: rgba(255, 255, 255, 0.08);
		color: var(--hud-text);
	}
</style>
