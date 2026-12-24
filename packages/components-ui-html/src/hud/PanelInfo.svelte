<script lang="ts">
	import type { HudAdapter, HudGameInfo } from './types';
	import HudPanel from './HudPanel.svelte';
	import PanelHistory from './PanelHistory.svelte';

	type Props = {
		adapter: HudAdapter;
		info?: HudGameInfo;
		/** 'history' opens the same page scrolled to the player's history */
		at?: 'info' | 'history';
		onclose: () => void;
		returnFocus?: HTMLElement | null;
	};
	const { adapter, info, at = 'info', onclose, returnFocus }: Props = $props();
	const caps = $derived(adapter.capabilities());

	// History: hold its heading at the top while the pictures above it load, until the player scrolls
	const jump = (node: HTMLElement) => {
		if (at !== 'history') return;
		const scroller = node.closest<HTMLElement>('.body');
		if (!scroller) return;
		const go = () => (scroller.scrollTop += (node.getBoundingClientRect().top - scroller.getBoundingClientRect().top) / (scroller.getBoundingClientRect().height / scroller.offsetHeight || 1) - 8);
		const seen = new ResizeObserver(go);
		seen.observe(scroller.querySelector('.content')!);
		const stop = () => seen.disconnect();
		for (const ev of ['wheel', 'touchstart', 'pointerdown', 'keydown']) scroller.addEventListener(ev, stop, { once: true, passive: true });
		requestAnimationFrame(go);
		return { destroy: stop };
	};

	// long pay lists (every cluster size) are shown compact: a handful of key sizes
	const COMPACT_ROWS = 5;
	/** the rows to show: all of them when short; otherwise the biggest and smallest sizes and three evenly
	 *  spread between, in the list's own order */
	const shownPays = <T,>(sym: { name: string; pays: T[] }) => {
		const all = sym.pays;
		if (all.length <= COMPACT_ROWS) return all;
		const pick = new Set<number>();
		for (let k = 0; k < COMPACT_ROWS; k++) pick.add(Math.round((k * (all.length - 1)) / (COMPACT_ROWS - 1)));
		return all.filter((_, i) => pick.has(i));
	};
</script>

<HudPanel id="hud-info" title={info ? 'Game info' : 'History'} variant="dialog" {onclose} {returnFocus}>
	<div class="content">
		{#if info}
			<h2>{info.title}</h2>
			<div class="facts">
				{#if info.rtp}<span><b>RTP</b> {info.rtp}</span>{/if}
				{#if info.maxWin}<span><b>Max win</b> {info.maxWin}</span>{/if}
				<span><b>Bet</b> {adapter.format(adapter.bet())}</span>
			</div>
			{#each info.sections as section (section.id)}
				<!-- a section that opens with its own large heading doesn't need its name over it too -->
				{#if !(section.blocks[0]?.type === 'heading' && section.blocks[0].major)}<h3 class="major">{section.label}</h3>{/if}
				{#each section.blocks as block}
				{#if block.type === 'heading'}
					<h3 class:major={block.major}>{block.text}</h3>
				{:else if block.type === 'text'}
					<p>{block.text}</p>
				{:else if block.type === 'list'}
					<ul class="list">{#each block.items as item}<li>{item}</li>{/each}</ul>
				{:else if block.type === 'image'}
					<figure class="fig" class:wide={block.wide}>
						<img class="img" src={adapter.social?.() && block.socialSrc ? block.socialSrc : block.src} alt={block.alt} decoding="async" />
						{#if block.caption}<figcaption>{block.caption}</figcaption>{/if}
					</figure>
				{:else if block.type === 'guide'}
					<ul class="guide">
						{#each block.items as item}
							<li>
								<span class="g-pic"><img src={adapter.social?.() && item.socialSrc ? item.socialSrc : item.src} alt="" decoding="async" /></span>
								<span class="g-body">
									<b>{item.title}</b>
									<span>{item.text}</span>
								</span>
							</li>
						{/each}
					</ul>
				{:else if block.type === 'lines'}
					<ol class="lines">
						{#each block.lines as line, li}
							<li aria-label="Line {li + 1}: rows {line.map((r) => r + 1).join(', ')} from the top">
								<span class="l-no">{li + 1}</span>
								<span class="l-grid" style:--cols={line.length}>
									{#each Array.from({ length: block.rows }, (_, r) => r) as r}
										{#each line as on}<i class:on={on === r}></i>{/each}
									{/each}
								</span>
							</li>
						{/each}
					</ol>
				{:else if block.type === 'paytable'}
					<ul class="pays">
						{#each block.symbols as sym}
							{#if sym.gallery}
								<li class="sym gallery">
									<h4>{sym.name}</h4>
									<div class="tiles">
										{#each sym.gallery as t}
											<div class="tile" style:--tile={t.color ?? 'var(--gh-tile)'}>
												<img src={t.image} alt="" />
												<span class="tname">{t.name}</span>
												<span class="tval">
													{#if t.upTo !== undefined && t.upTo !== t.pays}
														<span>{adapter.format(t.pays * adapter.bet())}</span>
														<span class="dash">to</span>
														<span>{adapter.format(t.upTo * adapter.bet())}</span>
													{:else}
														<span>{adapter.format(t.pays * adapter.bet())}</span>
													{/if}
												</span>
											</div>
										{/each}
									</div>
									{#if sym.note}<p class="note">{sym.note}</p>{/if}
								</li>
							{:else}
							<li class="sym">
								<div class="sym-art">
									{#if sym.image}<img src={sym.image} alt="" />{:else}<span>{sym.name.slice(0, 2)}</span>{/if}
								</div>
								<div class="sym-body">
									<h4>{sym.name}</h4>
									<table>
										<caption class="sr">{sym.name} pays at {adapter.format(adapter.bet())} bet</caption>
										<tbody>
											{#each shownPays(sym) as p}
												<tr>
													<th scope="row">{p.count}</th>
													<td>{adapter.format(p.pays * adapter.bet())}</td>
												</tr>
											{/each}
										</tbody>
									</table>
									{#if sym.note}<p class="note">{sym.note}</p>{/if}
								</div>
							</li>
							{/if}
						{/each}
					</ul>
				{/if}
				{/each}
			{/each}
		{/if}
		{#if caps.history}
			<div use:jump><PanelHistory {adapter} {onclose} /></div>
		{/if}
		{#if info?.version}<p class="version">Version {info.version}</p>{/if}
	</div>
</HudPanel>

<style>
	/* one page, one scroll (owner 2026-12-23): big centred headings with a short rule in the game's colour */
	.content {
		max-width: 860px;
		margin: 0 auto;
		font-size: 16px;
		font-weight: 600;
		line-height: 1.55;
		color: #c9c7cf;
		text-align: center;
	}
	.content h2,
	.content h3 {
		font-family: var(--gh-font);
		font-weight: var(--hud-title-weight, 900);
		line-height: 1.1;
		letter-spacing: 0.02em;
		text-transform: uppercase;
		color: #fff;
	}
	.content h2 {
		margin: 0 0 10px;
		font-size: calc(32px * var(--gh-font-k, 1));
	}
	.content h3 {
		margin: 26px 0 8px;
		font-size: calc(19px * var(--gh-font-k, 1));
	}
	.content h3.major {
		margin: 52px 0 18px;
		font-size: calc(27px * var(--gh-font-k, 1));
	}
	.content h3.major::after {
		content: '';
		display: block;
		width: 42px;
		height: 5px;
		margin: 5px auto 0;
		background: var(--gh-tile);
	}
	.content p {
		margin: 0 0 12px;
	}
	.content .list {
		margin: 0 0 14px;
		padding: 0;
		list-style: none;
	}
	.content .list li {
		margin-bottom: 9px;
	}
	.facts {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 4px 24px;
	}
	.facts b {
		color: #fff;
		font-weight: 900;
	}
	/* a screenshot or picture, framed, with its caption under it */
	.fig {
		margin: 12px auto 16px;
		max-width: min(100%, 480px);
	}
	.img {
		display: block;
		width: 100%;
		height: auto;
		margin: 0 auto;
		border-radius: 12px;
	}
	/* a wide picture (a whole control bar, a menu) uses the panel's full width */
	.fig.wide {
		max-width: 100%;
	}
	.fig figcaption {
		margin-top: 6px;
		font-size: 12px;
		line-height: 1.4;
		color: var(--hud-muted);
		text-align: center;
	}
	/* the paylines: each a small board of cells, its line's cells filled */
	.lines {
		margin: 6px 0 14px;
		padding: 0;
		list-style: none;
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
		gap: 10px 12px;
	}
	.lines li {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.l-no {
		flex: none;
		width: 18px;
		text-align: right;
		font-size: 12px;
		font-weight: 700;
		color: var(--hud-muted);
	}
	.l-grid {
		display: grid;
		grid-template-columns: repeat(var(--cols), 1fr);
		gap: 2px;
		flex: 1;
		max-width: 70px;
	}
	.l-grid i {
		aspect-ratio: 1;
		background: var(--hud-line);
	}
	.l-grid i.on {
		background: var(--gh-tile);
	}
	/* a picture guide: the control or symbol on the left, its name and job beside it */
	.guide {
		margin: 6px 0 14px;
		padding: 0;
		list-style: none;
		display: grid;
		gap: 0;
		text-align: left;
	}
	.guide li {
		display: flex;
		align-items: center;
		gap: 14px;
		padding: 10px 4px;
		border-bottom: 1px solid var(--hud-line);
	}
	.g-pic {
		flex: none;
		width: 132px;
		display: flex;
		justify-content: center;
	}
	.g-pic img {
		display: block;
		max-width: 132px;
		max-height: 72px;
		object-fit: contain;
		border-radius: 6px;
	}
	.g-body {
		display: flex;
		flex-direction: column;
		gap: 2px;
		font-size: 15px;
		line-height: 1.45;
	}
	.g-body b {
		font-size: 12px;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--gh-tile);
	}
	.pays {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 12px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.sym {
		box-sizing: border-box;
		flex: 0 1 270px;
		display: flex;
		gap: 12px;
		padding: 12px;
		border-radius: 14px;
		background: #17151c;
		text-align: left;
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
		color: var(--gh-tile);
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
	/* a gallery card (e.g. the game's coins): the panel's full width, one tile per member */
	.sym.gallery {
		flex-basis: 100%;
		flex-direction: column;
		gap: 10px;
	}
	/* as many tiles to a row as fit, the last row centred (never one tile stranded on its own at the left) */
	.tiles {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 8px;
	}
	.tile {
		flex: 1 1 96px;
		max-width: 180px;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		padding: 12px 8px 10px;
		border-radius: 12px;
		background:
			radial-gradient(circle at 50% 28%, color-mix(in srgb, var(--tile) 22%, transparent), transparent 62%),
			rgba(0, 0, 0, 0.28);
		border: 1px solid color-mix(in srgb, var(--tile) 30%, var(--hud-line));
		text-align: center;
	}
	.tile img {
		width: 54px;
		height: 54px;
		object-fit: contain;
		filter: drop-shadow(0 4px 6px rgba(0, 0, 0, 0.45));
		margin-bottom: 2px;
	}
	.tname {
		font-size: 11px;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--tile);
	}
	.tval {
		display: flex;
		flex-direction: column;
		align-items: center;
		font-size: 13px;
		font-weight: 800;
		line-height: 1.25;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.tval .dash {
		font-size: 10px;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--hud-muted);
	}
	.sym.gallery .note {
		margin: 0 !important;
		text-align: center;
	}
	@container hud (max-width: 599px) {
		.sym {
			flex-basis: 100%;
		}
		.g-pic {
			width: 84px;
		}
		.g-pic img {
			max-width: 84px;
		}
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
