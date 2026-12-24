<script lang="ts">
	// The player's history, the last part of the game info page: the biggest wins, then the latest rounds.
	import type { HudAdapter, HudRound } from './types';

	type Props = { adapter: HudAdapter; onclose: () => void };
	const { adapter, onclose }: Props = $props();

	const all = $derived([...adapter.history()]);
	const biggest = $derived(all.filter((r) => r.win > 0).sort((a, b) => b.win - a.win).slice(0, 5));
	const recent = $derived([...all].sort((a, b) => b.time - a.time).slice(0, 50));

	const time = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
	const mult = (r: HudRound) => (r.bet > 0 ? r.win / r.bet : 0);
	const canReplay = $derived(!!adapter.replayRound && adapter.isIdle() && adapter.autoplayRemaining() === 0);
	const watch = (r: HudRound) => {
		if (!canReplay || !r.replayable) return;
		adapter.soundPress?.();
		onclose();
		adapter.replayRound!(r.id);
	};
</script>

{#snippet list(title: string, rows: HudRound[])}
	<table class="table">
		<caption>{title}</caption>
		<thead>
			<tr><th scope="col">Time</th><th scope="col">Mode</th><th scope="col" class="num">Bet</th><th scope="col" class="num">Win</th><th scope="col" class="num">×</th>{#if adapter.replayRound}<th scope="col" class="act"><span class="sr">Replay</span></th>{/if}</tr>
		</thead>
		<tbody>
			{#each rows as r (r.id)}
				<tr class:win={r.win > 0}>
					<td>{time(r.time)}</td>
					<td class="mode">{r.mode}</td>
					<td class="num">{adapter.format(r.bet)}</td>
					<td class="num strong">{adapter.format(r.win)}</td>
					<td class="num">{mult(r).toFixed(2)}×</td>
					{#if adapter.replayRound}
						<td class="act">
							{#if r.replayable}
								<button
									type="button"
									class="watch"
									disabled={!canReplay}
									aria-label="Replay the {r.mode} round from {time(r.time)}"
									title={canReplay ? 'Replay this round' : 'Available when the reels stop'}
									onclick={() => watch(r)}
								>
									<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true"><path d="M8 5.5v13a1 1 0 0 0 1.5.86l10.4-6.5a1 1 0 0 0 0-1.72L9.5 4.64A1 1 0 0 0 8 5.5Z" fill="currentColor" /></svg>
								</button>
							{/if}
						</td>
					{/if}
				</tr>
			{/each}
		</tbody>
	</table>
{/snippet}

<h3>History</h3>
{#if all.length === 0}
	<p>No rounds played yet this session.</p>
{:else}
	{#if biggest.length}{@render list('Biggest wins', biggest)}{/if}
	{@render list('Latest rounds', recent)}
{/if}

<style>
	h3 {
		margin: 52px 0 18px;
		font-family: var(--gh-font);
		font-weight: var(--hud-title-weight, 900);
		font-size: calc(27px * var(--gh-font-k, 1));
		line-height: 1.1;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: #fff;
	}
	h3::after {
		content: '';
		display: block;
		width: 42px;
		height: 5px;
		margin: 5px auto 0;
		background: var(--gh-tile);
	}
	.table {
		margin-top: 26px;
		width: 100%;
		border-collapse: collapse;
		font-size: 15px;
		font-variant-numeric: tabular-nums;
	}
	caption {
		padding-bottom: 6px;
		font-family: var(--gh-font);
		font-weight: var(--hud-title-weight, 900);
		font-size: calc(19px * var(--gh-font-k, 1));
		text-transform: uppercase;
		color: #fff;
	}
	th {
		padding: 8px 10px;
		text-align: left;
		font-size: 12px;
		font-weight: 800;
		text-transform: uppercase;
		color: var(--hud-muted);
	}
	td {
		padding: 10px;
		text-align: left;
		border-top: 1px solid var(--hud-line);
		white-space: nowrap;
	}
	.table .num {
		text-align: right;
	}
	.strong {
		font-weight: 800;
	}
	tr.win .strong {
		color: var(--hud-success);
	}
	.mode {
		max-width: 160px;
		overflow: hidden;
		text-overflow: ellipsis;
		color: var(--hud-muted);
	}
	.act {
		width: 1%;
		padding-left: 4px;
		padding-right: 4px;
		text-align: right;
	}
	.watch {
		display: inline-grid;
		place-items: center;
		width: 30px;
		height: 30px;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.08);
		color: #fff;
		cursor: pointer;
	}
	.watch:hover:not(:disabled) {
		background: var(--gh-tile);
		color: var(--gh-tile-ink);
	}
	.watch:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
	@container hud (max-width: 599px) {
		th:nth-child(2),
		td:nth-child(2) {
			display: none;
		}
		td,
		th {
			padding: 8px 6px;
		}
	}
</style>
