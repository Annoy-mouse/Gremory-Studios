<script lang="ts">
	import type { HudAdapter, HudGameInfo } from './types';
	import HudPanel from './HudPanel.svelte';

	type Props = { adapter: HudAdapter; info: HudGameInfo; onclose: () => void; returnFocus?: HTMLElement | null };
	const { adapter, info, onclose, returnFocus }: Props = $props();

	let tab = $state(info.sections[0]?.id ?? '');
	const section = $derived(info.sections.find((s) => s.id === tab) ?? info.sections[0]);
	let body: HTMLElement;

	const onTabKey = (e: KeyboardEvent, i: number) => {
		const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
		if (!d) return;
		e.preventDefault();
		const next = info.sections[(i + d + info.sections.length) % info.sections.length];
		tab = next.id;
		queueMicrotask(() => document.getElementById(`info-tab-${next.id}`)?.focus());
	};
	$effect(() => {
		void tab;
		body?.scrollTo?.({ top: 0 });
	});
</script>

<HudPanel id="hud-info" title="Game info · {info.title}" variant="dialog" {onclose} {returnFocus}>
	<div class="facts" data-stagger>
		{#if info.rtp}<span><b>RTP</b> {info.rtp}</span>{/if}
		{#if info.maxWin}<span><b>Max win</b> {info.maxWin}</span>{/if}
		<span><b>Bet</b> {adapter.format(adapter.bet())}</span>
	</div>

	{#if info.sections.length > 1}
		<div class="tabs" role="tablist" aria-label="Game info sections" data-stagger>
			{#each info.sections as s, i}
				<button
					id="info-tab-{s.id}"
					type="button"
					role="tab"
					aria-selected={s.id === tab}
					aria-controls="info-panel"
					tabindex={s.id === tab ? 0 : -1}
					onclick={() => (tab = s.id)}
					onkeydown={(e) => onTabKey(e, i)}
				>
					{s.label}
				</button>
			{/each}
		</div>
	{/if}

	<div id="info-panel" class="content" role="tabpanel" aria-labelledby="info-tab-{section?.id}" bind:this={body}>
		{#each section?.blocks ?? [] as block}
			{#if block.type === 'heading'}
				<h3>{block.text}</h3>
			{:else if block.type === 'text'}
				<p>{block.text}</p>
			{:else if block.type === 'list'}
				<ul>{#each block.items as item}<li>{item}</li>{/each}</ul>
			{:else if block.type === 'image'}
				<img class="img" src={block.src} alt={block.alt} />
			{:else if block.type === 'paytable'}
				<ul class="pays">
					{#each block.symbols as sym}
						<li class="sym">
							<div class="sym-art">
								{#if sym.image}<img src={sym.image} alt="" />{:else}<span>{sym.name.slice(0, 2)}</span>{/if}
							</div>
							<div class="sym-body">
								<h4>{sym.name}</h4>
								<table>
									<caption class="sr">{sym.name} pays at {adapter.format(adapter.bet())} bet</caption>
									<tbody>
										{#each sym.pays as p}
											<tr><th scope="row">{p.count}</th><td>{adapter.format(p.pays * adapter.bet())}</td></tr>
										{/each}
									</tbody>
								</table>
								{#if sym.note}<p class="note">{sym.note}</p>{/if}
							</div>
						</li>
					{/each}
				</ul>
			{/if}
		{/each}
		{#if info.version}<p class="version">Version {info.version}</p>{/if}
	</div>
</HudPanel>

<style>
	.facts {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
		margin-bottom: 14px;
	}
	.facts span {
		padding: 6px 12px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.06);
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}
	.facts b {
		color: var(--hud-accent);
		font-size: 11px;
		letter-spacing: 0.08em;
		margin-right: 4px;
		text-transform: uppercase;
	}
	.tabs {
		display: flex;
		gap: 6px;
		margin-bottom: 14px;
		overflow-x: auto;
		scrollbar-width: none;
	}
	.tabs button {
		flex: none;
		height: 38px;
		padding: 0 16px;
		border-radius: 999px;
		border: 1px solid var(--hud-line);
		background: rgba(255, 255, 255, 0.04);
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
		border-color: var(--hud-accent);
		color: var(--hud-accent-ink);
	}
	.content {
		line-height: 1.55;
		font-size: 14px;
		color: rgba(255, 255, 255, 0.86);
	}
	.content h3 {
		margin: 18px 0 6px;
		font-size: 14px;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--hud-accent);
	}
	.content h3:first-child {
		margin-top: 0;
	}
	.content p {
		margin: 0 0 10px;
	}
	.img {
		display: block;
		max-width: min(100%, 420px);
		margin: 10px auto;
		border-radius: 12px;
	}
	.pays {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
		gap: 12px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.sym {
		display: flex;
		gap: 12px;
		padding: 12px;
		border-radius: 14px;
		background: rgba(255, 255, 255, 0.05);
		border: 1px solid var(--hud-line);
	}
	.sym-art {
		display: grid;
		place-items: center;
		width: 64px;
		height: 64px;
		flex: none;
		border-radius: 12px;
		background: rgba(0, 0, 0, 0.3);
		font-weight: 900;
		color: var(--hud-accent);
	}
	.sym-art img {
		max-width: 100%;
		max-height: 100%;
	}
	.sym-body {
		min-width: 0;
		flex: 1;
	}
	.sym h4 {
		margin: 0 0 4px;
		font-size: 13px;
		font-weight: 900;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.sym table {
		width: 100%;
		border-collapse: collapse;
		font-size: 13px;
		font-variant-numeric: tabular-nums;
	}
	.sym th {
		text-align: left;
		font-weight: 700;
		color: var(--hud-muted);
		padding: 1px 0;
	}
	.sym td {
		text-align: right;
		font-weight: 800;
		white-space: nowrap;
	}
	.note {
		margin: 4px 0 0 !important;
		font-size: 12px;
		color: var(--hud-muted);
	}
	.version {
		margin-top: 18px !important;
		font-size: 12px;
		color: var(--hud-muted);
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
</style>
