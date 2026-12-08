<script lang="ts">
	import type { HudAdapter, HudRound } from './types';
	import HudPanel from './HudPanel.svelte';

	type Props = { adapter: HudAdapter; onclose: () => void; returnFocus?: HTMLElement | null };
	const { adapter, onclose, returnFocus }: Props = $props();

	let tab = $state<'recent' | 'biggest'>('recent');
	const rows = $derived.by(() => {
		const list = [...adapter.history()];
		return tab === 'recent' ? list.sort((a, b) => b.time - a.time) : list.filter((r) => r.win > 0).sort((a, b) => b.win - a.win);
	});

	const time = (t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
	const mult = (r: HudRound) => (r.bet > 0 ? r.win / r.bet : 0);
	const TABS = [
		{ id: 'recent', label: 'Recent rounds' },
		{ id: 'biggest', label: 'Biggest wins' },
	] as const;
</script>

<HudPanel id="hud-history" title="History" variant="dialog" {onclose} {returnFocus}>
	<div class="tabs" role="tablist" aria-label="History views" data-stagger>
		{#each TABS as t, i}
			<button
				id="hist-tab-{t.id}"
				type="button"
				role="tab"
				aria-selected={tab === t.id}
				aria-controls="hist-panel"
				tabindex={tab === t.id ? 0 : -1}
				onclick={() => (tab = t.id)}
				onkeydown={(e) => {
					if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
						e.preventDefault();
						tab = TABS[(i + 1) % 2].id;
						queueMicrotask(() => document.getElementById(`hist-tab-${tab}`)?.focus());
					}
				}}
			>
				{t.label}
			</button>
		{/each}
	</div>

	<div id="hist-panel" role="tabpanel" aria-labelledby="hist-tab-{tab}">
		{#if rows.length === 0}
			<p class="empty">{tab === 'recent' ? 'No rounds played yet this session.' : 'No wins yet this session.'}</p>
		{:else}
			<table class="table">
				<caption class="cap">This session · {rows.length} {rows.length === 1 ? 'round' : 'rounds'}</caption>
				<thead>
					<tr><th scope="col">Time</th><th scope="col">Mode</th><th scope="col" class="num">Bet</th><th scope="col" class="num">Win</th><th scope="col" class="num">×</th></tr>
				</thead>
				<tbody>
					{#each rows as r (r.id)}
						<tr class:win={r.win > 0}>
							<td>{time(r.time)}</td>
							<td class="mode">{r.mode}</td>
							<td class="num">{adapter.format(r.bet)}</td>
							<td class="num strong">{adapter.format(r.win)}</td>
							<td class="num">{mult(r).toFixed(2)}×</td>
						</tr>
					{/each}
				</tbody>
			</table>
		{/if}
	</div>
</HudPanel>

<style>
	.tabs {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
		margin-bottom: 14px;
		padding: 4px;
		border-radius: 14px;
		background: rgba(255, 255, 255, 0.05);
	}
	.tabs button {
		height: 40px;
		border: 0;
		border-radius: 10px;
		background: none;
		color: var(--hud-muted);
		font: inherit;
		font-size: 13px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		cursor: pointer;
	}
	.tabs button[aria-selected='true'] {
		background: var(--hud-accent);
		color: var(--hud-accent-ink);
	}
	.table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}
	.cap {
		caption-side: top;
		text-align: left;
		padding-bottom: 8px;
		font-size: 12px;
		color: var(--hud-muted);
	}
	th {
		position: sticky;
		top: -16px;
		padding: 8px 10px;
		background: var(--hud-raised);
		text-align: left;
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--hud-muted);
	}
	td {
		padding: 10px;
		border-top: 1px solid var(--hud-line);
		white-space: nowrap;
	}
	.num {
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
	.empty {
		margin: 40px 0;
		text-align: center;
		color: var(--hud-muted);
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
