<script lang="ts">
	import gremoryMark from './assets/gremory-mark.webp';
	// the G of the studio's logo in white with a dark edge drawn in (a picture, so it stays sharp at any size)
	import gremoryG from './assets/gremory-g-white.webp';
	// a poster's twinkling sparkles (HudBonus.sparkles): where they sit round the art (% of the scene), their size and
	// timing, and the star they're drawn as
	const SPARKS = [
		{ x: 14, y: 20, s: 36, d: 0, t: 2.4 },
		{ x: 84, y: 16, s: 30, d: 0.7, t: 2.1 },
		{ x: 90, y: 52, s: 26, d: 1.4, t: 2.6 },
		{ x: 8, y: 58, s: 22, d: 1.9, t: 2.2 },
		{ x: 30, y: 8, s: 20, d: 1.1, t: 2.8 },
		{ x: 68, y: 6, s: 22, d: 2.3, t: 2.3 },
		{ x: 22, y: 84, s: 20, d: 0.4, t: 2.5 },
		{ x: 78, y: 82, s: 26, d: 1.6, t: 2.0 },
		{ x: 50, y: 4, s: 18, d: 2.8, t: 2.6 },
		{ x: 60, y: 30, s: 16, d: 0.9, t: 2.2 },
	];
	const STAR = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M50 0C53 37 63 47 100 50C63 53 53 63 50 100C47 63 37 53 0 50C37 47 47 37 50 0Z"/></svg>')}")`;
	import type { HudAdapter, HudBonus } from './types';
	import HudPanel from './HudPanel.svelte';
	import HudIcon from './HudIcon.svelte';
	import { gsap, dur } from './motion';

	type Props = { adapter: HudAdapter; digits?: string; onclose: () => void; returnFocus?: HTMLElement | null };
	const { adapter, digits, onclose, returnFocus }: Props = $props();

	let confirming = $state<string | null>(null);

	const options = $derived(adapter.betOptions());
	const betIndex = $derived(options.findIndex((v) => Math.abs(v - adapter.bet()) < 1e-9));
	const step = (d: 1 | -1) => {
		const i = betIndex < 0 ? options.findIndex((v) => v >= adapter.bet()) : betIndex;
		const next = options[Math.max(0, Math.min(options.length - 1, i + d))];
		if (next === undefined) return;
		// the same press sound as the bar's own − and + (owner 2026-12-19: it was silent here)
		if (next !== adapter.bet()) adapter.soundPress?.();
		adapter.setBet(next);
		confirming = null;
	};
	// social mode never says "bet" (Stake's social copy rules), as the bar's own buttons
	const betWord = $derived(adapter.social?.() ? 'play' : 'bet');

	// modes that share a group (e.g. the Bonus Hunt steps) show as one card with a slider; the rest one card each
	type Card = { key: string; steps: HudBonus[] };
	const cards = $derived.by(() => {
		const out: Card[] = [];
		const byGroup = new Map<string, Card>();
		for (const b of adapter.bonuses()) {
			if (!b.group) {
				out.push({ key: b.id, steps: [b] });
				continue;
			}
			let c = byGroup.get(b.group);
			if (!c) {
				c = { key: `group:${b.group}`, steps: [] };
				byGroup.set(b.group, c);
				out.push(c);
			}
			c.steps.push(b);
		}
		return out;
	});
	// the showcase (the house style for every game): posters in a row with the featured one in the middle, and bars
	// underneath. A bonus's place comes from the game (HudBonus.layout) or, left out, from what it is: grouped modes
	// with a slider are bars, everything else is a poster. A game can ask for the old plain grid ('card' on every bonus)
	const showcase = $derived(!cards.length || !cards.every((c) => c.steps[0].layout === 'card'));
	const roleOf = (c: Card) => c.steps[0].layout ?? (c.steps.length > 1 ? 'bar' : 'poster');
	const posters = $derived.by(() => {
		const list = cards.filter((c) => roleOf(c) === 'poster').sort((x, y) => (x.steps[0].order ?? 0) - (y.steps[0].order ?? 0));
		// the featured poster: the game's pick, or the most expensive one
		let f = list.findIndex((c) => c.steps[0].featured);
		if (f < 0 && list.length > 2) f = list.reduce((best, c, i) => (c.steps[0].costMultiplier > list[best].steps[0].costMultiplier ? i : best), 0);
		if (f < 0) return list;
		const [feat] = list.splice(f, 1);
		list.splice(Math.floor(list.length / 2), 0, feat);
		return list;
	});
	const bars = $derived(cards.filter((c) => roleOf(c) !== 'poster'));
	let picked = $state<Record<string, number>>({});
	const pickedIndex = (c: Card) => Math.min(c.steps.length - 1, picked[c.key] ?? Math.max(0, c.steps.findIndex((s) => s.active)));
	const pick = (c: Card, i: number) => {
		if (i === pickedIndex(c)) return;
		picked = { ...picked, [c.key]: i };
		confirming = null;
		adapter.soundPress?.();
	};

	// ---- the slider's handle ----
	// While it is held, the handle follows the finger exactly (anywhere along the rail, not only on the steps) and the
	// nearest step is the chosen one, so the price and odds change as it passes half way. Let go and it glides onto
	// that step. `drag` holds the held position (0 .. steps - 1) per card; null when it isn't held
	let drag = $state<Record<string, number | null>>({});
	const sliderValue = (c: Card) => drag[c.key] ?? pickedIndex(c);
	const sliderAt = (c: Card) => sliderValue(c) / Math.max(1, c.steps.length - 1);
	const slide = (c: Card, v: number) => {
		drag = { ...drag, [c.key]: v };
		pick(c, Math.round(v));
	};
	const release = (c: Card) => {
		if (drag[c.key] == null) return;
		drag = { ...drag, [c.key]: null };
	};
	/** the keyboard moves a whole step at a time */
	const sliderKey = (c: Card, e: KeyboardEvent) => {
		const i = pickedIndex(c);
		const last = c.steps.length - 1;
		const to =
			e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'PageUp'
				? i + 1
				: e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'PageDown'
					? i - 1
					: e.key === 'Home'
						? 0
						: e.key === 'End'
							? last
							: null;
		if (to === null) return;
		e.preventDefault();
		release(c);
		pick(c, Math.max(0, Math.min(last, to)));
	};

	const price = (b: HudBonus) => b.costMultiplier * adapter.bet();
	const affordable = (b: HudBonus) => price(b) <= adapter.balance();

	const ask = (b: HudBonus, e: MouseEvent) => {
		confirming = b.id;
		adapter.soundPress?.();
		const card = (e.currentTarget as HTMLElement).closest('.card, .poster, .bar');
		if (card) gsap.fromTo(card, { y: 0 }, { y: -6, duration: dur(0.12), yoyo: true, repeat: 1, ease: 'power2.out' });
		queueMicrotask(() => document.getElementById(`bonus-confirm-${b.id}`)?.focus());
	};
	// the menu never scrolls: on wide screens its content is scaled to fill the room the panel may take - up when
	// there's space to spare, down when it's tight. The size is solved in one go (a few quick passes, applied straight
	// to the elements) and then left alone until the window or the content really changes, so it never flickers
	let fitOuter = $state<HTMLDivElement>();
	let fitInner = $state<HTMLDivElement>();
	$effect(() => {
		const outer = fitOuter;
		const inner = fitInner;
		if (!outer || !inner) return;
		const panel = outer.closest('section') as HTMLElement | null;
		const body = outer.parentElement as HTMLElement | null;
		if (!panel || !body) return;
		let raf = 0;
		let applying = false;
		const setK = (k: number) => inner.style.setProperty('--fit', String(k));
		let curK = 1;
		let room = Infinity;
		let size = '';
		const solve = () => {
			raf = 0;
			const ps = getComputedStyle(panel);
			const bs = getComputedStyle(body);
			// phones and narrow windows: a plain vertical list that scrolls, no scaling
			if (outer.clientWidth < 740) {
				setK(1);
				outer.style.height = '';
				return;
			}
			// the panel's max height is a calc() against its containing block (e.g. "calc(100% - 154px)"): resolve it
			const host = (panel.offsetParent as HTMLElement | null) ?? document.documentElement;
			const m = /calc\(100% - ([\d.]+)px\)/.exec(ps.maxHeight);
			const maxH = m ? host.clientHeight - parseFloat(m[1]) : parseFloat(ps.maxHeight);
			if (!isFinite(maxH)) return;
			applying = true;
			// the panel's own chrome (border, head, the body's padding) around the content
			outer.style.height = '';
			const chrome = panel.offsetHeight - body.clientHeight + parseFloat(bs.paddingTop) + parseFloat(bs.paddingBottom);
			room = maxH - chrome - 2;
			// growing is capped by the width too, so the cards never get squeezed narrower than their design width
			const kMax = Math.min(1.3, Math.max(1, outer.clientWidth / 1120));
			// a few passes: each scale lays the cards out at a slightly different width, which can change the wrapping
			let k = 1;
			let best = 0.55;
			for (let i = 0; i < 6; i++) {
				setK(k);
				const natural = inner.offsetHeight;
				if (natural * k <= room) best = Math.max(best, k);
				const next = Math.max(0.55, Math.min(kMax, (room / natural) * 0.985));
				if (Math.abs(next - k) < 0.003) break;
				k = next;
			}
			// settle on the largest scale that was seen to fit
			setK(best);
			curK = best;
			outer.style.height = `${inner.offsetHeight * best}px`;
			requestAnimationFrame(() => (applying = false));
		};
		const queue = () => {
			if (applying || raf) return;
			raf = requestAnimationFrame(solve);
		};
		// the window changed size: solve again
		const onWindow = () => {
			const now = `${outer.clientWidth}x${document.documentElement.clientHeight}`;
			if (now === size) return;
			size = now;
			queue();
		};
		// the content changed (e.g. the slider's description wraps differently): keep the scale steady and just fit
		// the height to it; only solve again if it would no longer fit
		const onContent = () => {
			if (applying || raf || outer.clientWidth < 740) return;
			const h = inner.offsetHeight * curK;
			if (h > room) return queue();
			outer.style.height = `${h}px`;
		};
		const roWin = new ResizeObserver(onWindow);
		roWin.observe(document.documentElement);
		const roContent = new ResizeObserver(onContent);
		roContent.observe(inner);
		onWindow();
		return () => {
			roWin.disconnect();
			roContent.disconnect();
			if (raf) cancelAnimationFrame(raf);
		};
	});
	const confirm = (b: HudBonus) => {
		adapter.buyBonus(b.id);
		confirming = null;
		onclose();
	};
</script>

{#snippet sliderFor(c: Card, b: HudBonus)}
<!-- the slider: drag the handle or tap a step; the price and odds follow -->
{@const at = sliderAt(c)}
<div class="slider" class:dragging={drag[c.key] != null} style="--n: {c.steps.length}; --at: {at}">
	<p class="readout" aria-hidden="true">
		{#key b.id}<span class="lvl">{b.step ?? pickedIndex(c) + 1}</span>{/key}
		<span class="lbl">boost</span>
	</p>
	<div class="track">
	<!-- the drawn rail (recessed track, fill, a notch per step) and handle sit under the real range input, which
	     takes the pointer and the keyboard (its own handle is invisible, and lines up with the drawn one) -->
	<div class="rail" aria-hidden="true">
		<div class="fill"></div>
		{#each c.steps as _, i}<i class="notch" class:lit={i <= at * (c.steps.length - 1) + 0.02} style="--k: {i}"></i>{/each}
		<!-- the handle: the game's art if it gave some (it rolls as it moves), with the studio's G on its face in white
		     unless the game asks for none (knobMark: false) -->
		<span class="knob" class:art={!!b.knob}>
			<span class="roll">{#if b.knob}<img class="face" src={b.knob} alt="" draggable="false" />{/if}{#if b.knobMark !== false}<img class="mk" src={gremoryG} alt="" draggable="false" />{/if}</span>
		</span>
	</div>
	<input
		type="range"
		min="0"
		max={c.steps.length - 1}
		step="0.001"
		value={sliderValue(c)}
		aria-label="{b.title} level"
		aria-valuetext={b.step ?? b.title}
		oninput={(e) => slide(c, Number((e.currentTarget as HTMLInputElement).value))}
		onchange={() => release(c)}
		onpointerup={() => release(c)}
		onpointercancel={() => release(c)}
		onblur={() => release(c)}
		onkeydown={(e) => sliderKey(c, e)}
	/>
	<div class="ticks" aria-hidden="true">
		{#each c.steps as s, i}
			<button type="button" tabindex="-1" style="--k: {i}" class:on={i === pickedIndex(c)} class:live={s.active} onclick={() => pick(c, i)}>{s.step ?? i + 1}</button>
		{/each}
	</div>
	</div>
</div>
{/snippet}

{#snippet actionFor(c: Card, b: HudBonus, on: HudBonus | undefined)}
	{#if b.active}
		<p class="state">Active{c.steps.length > 1 && b.step ? ` · ${b.step}` : ''}</p>
		{#if adapter.deactivateBonus}
			<button type="button" class="buy ghost" onclick={() => { adapter.deactivateBonus?.(b.id); }}>Turn off</button>
		{/if}
	{:else if confirming === b.id}
		<div class="confirm" role="group" aria-label="Confirm {b.title}">
			<button id="bonus-confirm-{b.id}" type="button" class="buy two" onclick={() => confirm(b)}>
				<span>Confirm</span>
				<span class="buy-amount" style="--len: {adapter.format(price(b)).length}">{adapter.format(price(b))}</span>
			</button>
			<button type="button" class="buy ghost" onclick={() => (confirming = null)}>Cancel</button>
		</div>
	{:else}
		<button
			type="button"
			class="buy"
			class:short={!affordable(b)}
			disabled={!adapter.isIdle() || !affordable(b)}
			aria-describedby={!affordable(b) ? `bonus-low-${b.id}` : undefined}
			onclick={(e) => ask(b, e)}
		>
			{!affordable(b) ? 'Balance too low' : b.type === 'activate' ? (on ? `Switch to ${b.step ?? b.title}` : 'Activate') : 'Buy'}
		</button>
		{#if on && on !== b}
			<p class="state small">Active now: {on.step ?? on.title}</p>
		{/if}
		{#if !affordable(b)}
			<p id="bonus-low-{b.id}" class="sr">Balance too low</p>
		{/if}
	{/if}
{/snippet}

{#snippet bolts(v: number | undefined)}
	{#if v}
		<!-- volatility in Gremory marks (the studio's horned G): lit up to the level, dim after it. Each mark has its
		     own colour on a heat scale, yellow for the first up to red for the fifth, so a high rating ends in red -->
		<span class="bolts" role="img" aria-label="Volatility {v} of 5" style="--mark: url({gremoryMark})">
			{#each [1, 2, 3, 4, 5] as d}<i class:on={d <= v} aria-hidden="true"></i>{/each}
		</span>
	{/if}
{/snippet}

<HudPanel id="hud-bonus" title="Bonus games" variant="dialog" bare wide {onclose} {returnFocus}>
	<div class="fit" bind:this={fitOuter}>
	<div class="fit-in" bind:this={fitInner}>
	{#if showcase}
		<ul class="posters" aria-label="Bonus features">
			{#each posters as c (c.key)}
				{@const b = c.steps[pickedIndex(c)]}
				{@const on = c.steps.find((s) => s.active)}
				<li class="poster tile" class:buys={b.type !== 'activate'} class:active={!!on} style:--acc={b.accent} style:--hero-k={b.heroScale ?? 1} data-stagger>
					<div class="thead">
						<h3 class="ptitle" style="--tlen: {b.title.length}"><span>{b.title}</span></h3>
					</div>
					<div class="scene" aria-hidden="true">
						{#if b.backdrop}<img
								class="bg"
								src={b.backdrop}
								alt=""
								draggable="false"
								style:--fx={b.backdropFocus ? `${b.backdropFocus.x}%` : undefined}
								style:--fy={b.backdropFocus ? `${b.backdropFocus.y}%` : undefined}
								style:--fz={b.backdropFocus?.zoom}
							/>{/if}
						{#if b.heroParts?.length}<div class="hero layered" class:grounded={b.heroGrounded}>
								{#each b.heroParts as part, pi}<img
										class="part {part.motion ?? ''}"
										class:base={pi === 0}
										src={part.src}
										alt=""
										draggable="false"
										style:transform-origin={part.origin}
									/>{/each}
							</div>{:else if b.icon}<img class="hero" class:grounded={b.heroGrounded} src={b.icon} alt="" draggable="false" />{:else}<span class="hero hero-icon"><HudIcon name="bonus" size={96} /></span>{/if}
						{#if b.badge}<div class="badge" style:--by={b.badgeY ? `${b.badgeY}%` : undefined}>{#if !digits}<b>{b.badge}</b>{:else}{#each b.badge as ch}<img class:x={ch === 'x'} src={digits.replace('{ch}', ch)} alt="" draggable="false" />{/each}{/if}</div>{/if}
						{#if b.sparkles}
							<div class="sparks" style:--spk={typeof b.sparkles === 'string' ? b.sparkles : '#ffd85a'} style:--star={STAR}>
								{#each SPARKS as p}<i style="left: {p.x}%; top: {p.y}%; --s: {p.s}px; --d: {p.d}s; --t: {p.t}s"></i>{/each}
							</div>
						{/if}
					</div>
					<div class="info">
						{#if b.volatility}<p class="vbar" style="margin:0"><span>Volatility<span class="sr"> {b.volatility} of 5</span></span><span class="dots" aria-hidden="true">{#each [1, 2, 3, 4, 5] as d}<i class:on={d <= (b.volatility ?? 0)}></i>{/each}</span></p>{/if}
						<p class="pdesc">{b.description}</p>
						{#if c.steps.length > 1}{@render sliderFor(c, b)}{/if}
						<p class="pprice" style="--len: {adapter.format(price(b)).length}">
							<span class="amount"><span class="sr">Price </span>{adapter.format(price(b))}</span>
							<span class="mult">{b.costMultiplier}× bet</span>
						</p>
						<div class="pact">{@render actionFor(c, b, on)}</div>
					</div>
				</li>
			{/each}
		</ul>
		{#if bars.length}
			<ul class="bars" aria-label="Bonus modes">
				{#each bars as c (c.key)}
					{@const b = c.steps[pickedIndex(c)]}
					{@const on = c.steps.find((s) => s.active)}
					<li class="bar" class:wide-bar={c.steps.length > 1} class:active={!!on} style:--acc={b.accent} data-stagger>
						<div class="bart" aria-hidden="true">
							{#if b.icon}<img src={b.icon} alt="" draggable="false" />{:else}<HudIcon name="bonus" size={36} />{/if}
						</div>
						<div class="bmain">
							<div class="bhead">
								<h3 class="btitle">{b.title}</h3>
								{@render bolts(b.volatility)}
							</div>
							<p class="bdesc">{b.description}</p>
							{#if c.steps.length > 1}{@render sliderFor(c, b)}{/if}
						</div>
						<div class="bside">
							{#key b.id}<p class="bprice"><span class="sr">Price </span>{adapter.format(price(b))}<span class="mult">{b.costMultiplier}× bet</span></p>{/key}
							{@render actionFor(c, b, on)}
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	{:else}
	<ul class="cards" aria-label="Bonus features">
		{#each cards as c (c.key)}
			{@const b = c.steps[pickedIndex(c)]}
			{@const on = c.steps.find((s) => s.active)}
			<li class="card" class:active={!!on} class:has-art={!!b.icon} style:--acc={b.accent} data-stagger>
				<div class="art" aria-hidden="true">
					{#if b.icon}<img src={b.icon} alt="" draggable="false" />{:else}<HudIcon name="bonus" size={44} />{/if}
				</div>
				<h3 class="name">{b.title}</h3>
				<p class="desc">{b.description}</p>
				{#if c.steps.length > 1}{@render sliderFor(c, b)}{/if}
				{#if b.volatility}
					<p class="vol">
						<span class="sr">Volatility {b.volatility} of 5</span>
						<span aria-hidden="true">Volatility</span>
						<span class="dots" aria-hidden="true">
							{#each [1, 2, 3, 4, 5] as d}<i class:on={d <= b.volatility}></i>{/each}
						</span>
					</p>
				{/if}
				<!-- the price always fits its card, whatever the bet: it scales down to the card's width for big amounts, and
				     the multiplier sits on its own line, so every card looks the same at any balance -->
				<p class="price" style="--len: {adapter.format(price(b)).length}">
					<span class="mult">{b.costMultiplier}× bet</span>
					<span class="amount"><span class="sr">Price </span>{adapter.format(price(b))}</span>
				</p>

				{@render actionFor(c, b, on)}
			</li>
		{/each}
	</ul>
	{/if}
	<div class="purse" data-stagger>
		<div class="cell">
			<span class="bet-label" id="bonus-balance-label">Balance</span>
			<output class="bet-value" aria-labelledby="bonus-balance-label" style="--len: {adapter.format(adapter.balance()).length}">{adapter.format(adapter.balance())}</output>
		</div>
		<div class="turn">
			<button type="button" class="step" aria-label="Lower {betWord}" disabled={!adapter.isIdle() || betIndex <= 0} onclick={() => step(-1)}><i class="chev l" aria-hidden="true"></i></button>
			<div class="cell">
				<span class="bet-label" id="bonus-bet-label">Bet</span>
				<output class="bet-value" aria-labelledby="bonus-bet-label" aria-live="polite" style="--len: {adapter.format(adapter.bet()).length}">{adapter.format(adapter.bet())}</output>
			</div>
			<button type="button" class="step" aria-label="Raise {betWord}" disabled={!adapter.isIdle() || betIndex >= options.length - 1} onclick={() => step(1)}><i class="chev" aria-hidden="true"></i></button>
		</div>
		<input
			class="betbar"
			type="range"
			min="0"
			max={options.length - 1}
			step="1"
			value={Math.max(0, betIndex)}
			disabled={!adapter.isIdle()}
			aria-label="Choose {betWord}"
			aria-valuetext={adapter.format(adapter.bet())}
			style="--at: {(Math.max(0, betIndex) / Math.max(1, options.length - 1)) * 100}%"
			oninput={(e) => {
				const v = options[Number(e.currentTarget.value)];
				if (v === undefined || v === adapter.bet()) return;
				adapter.setBet(v);
				confirming = null;
			}}
			onchange={() => adapter.soundPress?.()}
		/>
	</div>
	</div>
	</div>
</HudPanel>

<style>
	/* the fit-to-room wrapper: the content is laid out at full size and scaled down as a whole when it's too tall
	   (its width is widened by the same factor, so the layout itself doesn't change) */
	.fit {
		position: relative;
	}
	.fit-in {
		width: calc(100% / var(--fit, 1));
		transform: scale(var(--fit, 1));
		transform-origin: 0 0;
	}
	/* the Bonus Hunt slider: a recessed rail with a glowing, glossy fill and a notch per step, a polished metal
	   handle, and the step names as pills under their notches (the chosen one lit). The rail and labels are inset
	   by the handle's radius so they line up exactly with the real range input's handle */
	.slider {
		/* the slider's own colour: warm gold by default (a game can set --hud-slider to its own) */
		--sl: var(--hud-slider, #ffc94a);
		--r: 12px;
		/* how the handle and fill move: gliding onto a step when let go (a soft settle, no bounce), and keeping
		   right up with the finger while held */
		--glide: 0.36s cubic-bezier(0.22, 1, 0.36, 1);
		width: 100%;
		margin: 2px 0 6px;
	}
	.track {
		position: relative;
		padding-bottom: 20px;
	}
	/* the chosen step, large, above the rail */
	.readout {
		display: flex;
		align-items: baseline;
		justify-content: center;
		gap: 6px;
		height: 24px;
		margin: 0 0 2px;
		line-height: 1;
		white-space: nowrap;
	}
	.readout .lvl {
		font-size: 22px;
		font-weight: 900;
		letter-spacing: 0.01em;
		background: linear-gradient(180deg, #fff6d6, var(--sl) 55%, color-mix(in srgb, var(--sl) 70%, #7a3d00));
		-webkit-background-clip: text;
		background-clip: text;
		color: transparent;
		filter: drop-shadow(0 1px 1px rgba(0, 0, 0, 0.6)) drop-shadow(0 0 8px color-mix(in srgb, var(--sl) 45%, transparent));
	}
	.readout .lbl {
		font-size: 10px;
		font-weight: 800;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--hud-muted);
	}
	.rail {
		position: absolute;
		left: var(--r);
		right: var(--r);
		top: 9px;
		height: 8px;
		border-radius: 999px;
		background: linear-gradient(180deg, rgba(0, 0, 0, 0.55), rgba(255, 255, 255, 0.06));
		box-shadow:
			inset 0 1px 3px rgba(0, 0, 0, 0.7),
			0 1px 0 rgba(255, 255, 255, 0.08);
		pointer-events: none;
	}
	.fill {
		position: absolute;
		left: -4px;
		top: 0;
		bottom: 0;
		width: calc(var(--at) * 100% + 4px);
		border-radius: 999px;
		background:
			linear-gradient(180deg, rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0) 55%),
			linear-gradient(90deg, color-mix(in srgb, var(--sl) 60%, #6b3300), var(--sl));
		box-shadow: 0 0 8px color-mix(in srgb, var(--sl) 55%, transparent);
		transition: width var(--glide);
	}
	.slider.dragging {
		--glide: 0.05s linear;
	}
	/* the handle. With art from the game (HudBonus.knob, e.g. one of its coins) it is that picture, and it rolls
	   along the rail: one full turn per step, so it always comes to rest upright. Without art it is a plain inked
	   disc in the slider's colour, drawn flat like the game art (no gloss). The studio's mark sits on its face. Either way it grows a touch while held */
	.knob {
		position: absolute;
		top: 50%;
		left: calc(var(--at) * 100%);
		width: calc(var(--r) * 2 + 2px);
		height: calc(var(--r) * 2 + 2px);
		border-radius: 50%;
		translate: -50% -50%;
		background: var(--sl);
		box-shadow:
			0 0 0 2.5px #2a1806,
			0 4px 6px rgba(0, 0, 0, 0.5);
		transition:
			left var(--glide),
			scale 0.18s cubic-bezier(0.3, 1.4, 0.5, 1);
	}
	.knob.art {
		width: calc(var(--r) * 2 + 18px);
		height: calc(var(--r) * 2 + 18px);
		background: none;
		box-shadow: none;
	}
	/* its shadow: a soft patch under it (drawn, not a filter: a filter would turn the handle into a small bitmap that
	   blurs when the menu is scaled up) */
	.knob.art::before {
		content: '';
		position: absolute;
		left: 6%;
		right: 6%;
		top: 58%;
		height: 52%;
		border-radius: 50%;
		background: radial-gradient(closest-side, rgba(0, 0, 0, 0.6), rgba(0, 0, 0, 0));
	}
	/* the picture and the mark on it turn together */
	.roll {
		position: absolute;
		inset: 0;
		rotate: calc(var(--at) * (var(--n) - 1) * 360deg);
		transition: rotate var(--glide);
	}
	.knob .face {
		display: block;
		width: 100%;
		height: 100%;
		object-fit: contain;
		user-select: none;
	}
	/* the studio's G in white on the handle's face */
	.mk {
		position: absolute;
		left: var(--mk-x, 50%);
		top: var(--mk-y, 50%);
		width: 64%;
		height: 64%;
		translate: -50% -50%;
		object-fit: contain;
		user-select: none;
	}
	.track:hover .knob {
		scale: 1.07;
	}
	.slider.dragging .knob {
		scale: 1.16;
	}
	.track:has(input:focus-visible) .knob {
		outline: 2px solid var(--hud-text);
		outline-offset: 3px;
	}
	/* the level beside the rail and the price give a small pop as the step changes */
	.readout .lvl,
	.bprice {
		animation: step-pop 0.3s cubic-bezier(0.25, 1.5, 0.45, 1);
	}
	@keyframes step-pop {
		from {
			scale: 0.82;
			opacity: 0.5;
		}
	}
	.notch {
		position: absolute;
		top: 50%;
		left: calc(var(--k) / (var(--n) - 1) * 100%);
		width: 6px;
		height: 6px;
		margin: -3px 0 0 -3px;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.22);
		box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.6);
		transition:
			background 0.2s,
			box-shadow 0.2s,
			scale 0.3s cubic-bezier(0.3, 1.6, 0.5, 1);
	}
	.notch.lit {
		background: #fff8e0;
		box-shadow: 0 0 6px var(--sl);
		scale: 1.2;
	}
	.slider input {
		position: relative;
		width: 100%;
		height: 26px;
		margin: 0;
		background: transparent;
		appearance: none;
		-webkit-appearance: none;
		cursor: grab;
	}
	.slider.dragging input {
		cursor: grabbing;
	}
	.slider input::-webkit-slider-runnable-track {
		height: 26px;
		background: transparent;
	}
	.slider input::-moz-range-track {
		height: 26px;
		background: transparent;
	}
	/* the real range input's own handle is invisible: it keeps its size, so the input's travel matches the rail's */
	.slider input::-webkit-slider-thumb {
		-webkit-appearance: none;
		width: calc(var(--r) * 2);
		height: calc(var(--r) * 2);
		border: 0;
		border-radius: 50%;
		background: transparent;
		box-shadow: none;
	}
	.slider input::-moz-range-thumb {
		width: calc(var(--r) * 2);
		height: calc(var(--r) * 2);
		border: 0;
		border-radius: 50%;
		background: transparent;
		box-shadow: none;
	}
	.slider input:focus-visible {
		outline: none;
	}
	/* the step names, each centred under its notch: small and quiet, the chosen one in gold */
	.ticks {
		position: absolute;
		left: var(--r);
		right: var(--r);
		bottom: 0;
		height: 16px;
	}
	.ticks button {
		position: absolute;
		left: calc(var(--k) / (var(--n) - 1) * 100%);
		transform: translateX(-50%);
		padding: 2px 1px;
		border: 0;
		background: none;
		color: var(--hud-muted);
		font: inherit;
		font-size: 9.5px;
		font-weight: 800;
		letter-spacing: 0;
		line-height: 1.1;
		white-space: nowrap;
		cursor: pointer;
		transition:
			color 0.18s,
			transform 0.18s;
	}
	.ticks button:hover {
		color: var(--hud-text);
	}
	.ticks button.on {
		color: var(--sl);
		transform: translateX(-50%) scale(1.12);
		text-shadow: 0 0 6px color-mix(in srgb, var(--sl) 55%, transparent);
	}
	/* the step that's switched on right now: a small green light */
	.ticks button.live::after {
		content: '';
		position: absolute;
		top: -4px;
		right: -5px;
		width: 6px;
		height: 6px;
		border-radius: 50%;
		background: var(--hud-success, #6ee7a8);
		box-shadow: 0 0 6px var(--hud-success, #6ee7a8);
		border: 1px solid rgba(0, 0, 0, 0.5);
	}
	.state.small {
		margin: 0;
		font-size: 11px;
		opacity: 0.8;
	}
	.bet {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 14px;
		margin: 2px auto 18px;
		width: fit-content;
	}
	.bet-read {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
	}
	.bet-label {
		font-size: 11px;
		line-height: 1;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--hud-muted);
	}
	.bet-value {
		min-width: 96px;
		text-align: center;
		font-size: 20px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.step {
		display: grid;
		place-items: center;
		width: 40px;
		height: 40px;
		border-radius: 50%;
		border: 0;
		background: rgba(255, 255, 255, 0.1);
		color: var(--hud-text);
		cursor: pointer;
	}
	.step:disabled {
		opacity: 0.3;
		cursor: not-allowed;
	}

	/* one row: every bonus side by side, sharing the width. When they don't fit (phones, narrow windows) the row
	   scrolls sideways and snaps card by card, with the next card peeking in so it's clear there is more */
	.cards {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: minmax(142px, 1fr);
		gap: 12px;
		margin: 0 -4px;
		padding: 4px 4px 10px;
		list-style: none;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scroll-snap-type: x mandatory;
		scroll-padding: 0 4px;
		scrollbar-width: thin;
		-webkit-overflow-scrolling: touch;
	}
	.cards > .card {
		box-sizing: border-box;
		min-width: 0;
		scroll-snap-align: start;
	}
	/* narrow screens (phones): a vertical list - two cards across where they fit, one on the narrowest - that
	   scrolls up and down, never sideways */
	@container hud (max-width: 759px) {
		.cards {
			grid-auto-flow: row;
			grid-auto-columns: auto;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			justify-content: center;
			max-width: 640px;
			margin: 0 auto;
			padding: 4px 0 8px;
			overflow: visible;
			scroll-snap-type: none;
		}
		.name {
			font-size: 15px;
		}
		.desc {
			font-size: 13.5px;
		}
	}
	@container hud (max-width: 439px) {
		.cards {
			grid-template-columns: minmax(0, 1fr);
			max-width: 360px;
		}
	}
	.card {
		/* the card is a size container, so the price can scale to its width */
		container-type: inline-size;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 7px;
		padding: 16px 12px 14px;
		border-radius: 18px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.015));
		border: 1px solid rgba(255, 222, 160, 0.1);
		text-align: center;
	}
	.card.active {
		border-color: var(--hud-accent);
		box-shadow: 0 0 0 3px var(--hud-accent-soft);
	}
	.art {
		display: grid;
		place-items: center;
		width: 68px;
		height: 68px;
		border-radius: 22px;
		background: radial-gradient(circle at 50% 35%, var(--hud-accent-soft), transparent 70%);
		color: var(--hud-accent);
	}
	.art img {
		max-width: 100%;
		max-height: 100%;
	}
	.name {
		margin: 0;
		font-size: 14px;
		font-weight: 900;
		line-height: 1.25;
		min-height: 2.5em;
		display: flex;
		align-items: center;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.desc {
		flex: 1;
		margin: 0;
		font-size: 12.5px;
		line-height: 1.4;
		color: var(--hud-muted);
	}
	.vol {
		display: flex;
		align-items: center;
		gap: 8px;
		margin: 0;
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		color: var(--hud-muted);
	}
	.dots {
		display: flex;
		gap: 3px;
	}
	.dots i {
		width: 8px;
		height: 8px;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.18);
	}
	.dots i.on {
		background: var(--v2, var(--hud-accent));
	}
	.price {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		width: 100%;
		margin: 2px 0 4px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	/* the amount shrinks to fit the card for long amounts (each character is about 0.62em wide), never above 20px */
	.amount {
		max-width: 100%;
		font-size: min(20px, calc(100cqi / (var(--len, 9) * 0.62)));
		line-height: 1.15;
	}
	.mult {
		font-size: 11px;
		font-weight: 700;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		color: var(--hud-muted);
	}
	.buy.two {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 1px;
		line-height: 1.1;
		padding: 6px 8px;
	}
	.buy-amount {
		font-size: min(12px, calc(100cqi / (var(--len, 9) * 0.66)));
		font-variant-numeric: tabular-nums;
		letter-spacing: 0;
	}
	.buy {
		width: 100%;
		min-height: 44px;
		padding: 0 8px;
		border: 0;
		border-radius: 12px;
		background: var(--hud-accent);
		color: var(--hud-accent-ink);
		font: inherit;
		font-size: 13px;
		font-weight: 900;
		letter-spacing: 0.04em;
		text-transform: uppercase;
		white-space: nowrap;
		cursor: pointer;
	}
	.buy:disabled {
		opacity: 0.35;
		cursor: not-allowed;
	}
	/* not enough balance: the button says so itself, in the warning colour */
	.buy.short:disabled {
		opacity: 1;
		background: rgba(255, 255, 255, 0.05);
		color: var(--hud-danger);
		box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.08);
	}
	.buy.ghost {
		background: rgba(255, 255, 255, 0.08);
		color: var(--hud-text);
	}
	.confirm {
		display: grid;
		gap: 8px;
		width: 100%;
	}
	.state {
		margin: 0;
		font-size: 12px;
		font-weight: 700;
		color: var(--hud-danger);
	}
	.state {
		color: var(--hud-accent);
		text-transform: uppercase;
		letter-spacing: 0.1em;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
	/* ---- roomy layout: wherever there is space the cards sit in a grid (3 across, 2 on medium widths), each laid
	   out compactly so the text can stay large: the icon beside the title and description; the Bonus Hunt slider
	   with its level beside it; then the price on the left and the button on the right. The whole menu is then
	   scaled to fill the panel (see fit), so it never scrolls ---- */
	@container hud (min-width: 760px) {
		.bet {
			gap: 18px;
			margin: 0 auto 12px;
		}
		.bet-label {
			font-size: 12px;
		}
		.bet-value {
			min-width: 130px;
			font-size: 26px;
		}
		.step {
			width: 44px;
			height: 44px;
		}
		.cards {
			grid-auto-flow: row;
			grid-template-columns: repeat(2, minmax(0, 1fr));
			grid-auto-columns: auto;
			gap: 14px;
			overflow: visible;
			scroll-snap-type: none;
		}
		.card {
			display: grid;
			grid-template-columns: 60px minmax(0, 1fr) minmax(0, 1.15fr);
			grid-template-rows: auto auto 1fr auto auto auto;
			grid-template-areas:
				'art name name'
				'art desc desc'
				'slider slider slider'
				'vol vol act'
				'price price act'
				'note note note';
			align-items: center;
			column-gap: 16px;
			row-gap: 0;
			padding: 16px 18px;
			text-align: left;
			border-radius: 20px;
		}
		.art {
			grid-area: art;
			align-self: start;
			width: 60px;
			height: 60px;
			border-radius: 20px;
		}
		.name {
			grid-area: name;
			align-self: end;
			justify-content: flex-start;
			min-height: 0;
			margin-bottom: 4px;
			font-size: 20px;
			letter-spacing: 0.03em;
		}
		.desc {
			grid-area: desc;
			align-self: start;
			font-size: 16px;
			line-height: 1.38;
		}
		.vol {
			grid-area: vol;
			align-self: end;
			margin-top: 12px;
			gap: 9px;
			font-size: 13px;
		}
		.dots {
			gap: 4px;
		}
		.dots i {
			width: 9px;
			height: 9px;
		}
		.price {
			grid-area: price;
			align-self: start;
			align-items: flex-start;
			flex-direction: row;
			align-items: baseline;
			flex-wrap: wrap;
			column-gap: 8px;
			row-gap: 0;
			margin: 4px 0 0;
		}
		.amount {
			font-size: min(32px, calc(52cqi / (var(--len, 9) * 0.62)));
		}
		.mult {
			order: 2;
			font-size: 13px;
		}
		.card > .buy,
		.card > .confirm {
			grid-area: act;
			align-self: end;
			margin-top: 12px;
		}
		.card > .state:not(.small) {
			grid-area: vol;
			align-self: end;
			margin-top: 12px;
			text-align: left;
		}
		.card > .state.small {
			grid-area: note;
			margin-top: 6px;
			text-align: right;
		}
		.buy {
			min-height: 52px;
			padding: 0 10px;
			border-radius: 14px;
			font-size: 16px;
			white-space: normal;
			line-height: 1.15;
		}
		.buy-amount {
			font-size: min(14px, calc(40cqi / (var(--len, 9) * 0.66)));
		}
		.state {
			font-size: 14px;
		}
		.state.small {
			font-size: 13px;
		}
		.buy.short {
			font-size: 14px;
			letter-spacing: 0.02em;
		}
		/* the slider: its level, large, on the left; the track on the right */
		.slider {
			grid-area: slider;
			display: grid;
			grid-template-columns: 60px minmax(0, 1fr);
			column-gap: 16px;
			align-items: center;
			margin: 12px 0 0;
			--r: 14px;
		}
		.readout {
			flex-direction: column;
			align-items: center;
			justify-content: center;
			gap: 3px;
			height: auto;
			margin: 0 0 18px;
		}
		.readout .lvl {
			font-size: 26px;
		}
		.readout .lbl {
			font-size: 10.5px;
		}
		.track {
			padding-bottom: 22px;
		}
		.rail {
			top: 10px;
			height: 10px;
		}
		.slider input {
			height: 30px;
		}
		.slider input::-webkit-slider-runnable-track {
			height: 30px;
		}
		.slider input::-moz-range-track {
			height: 30px;
		}
		.notch {
			width: 7px;
			height: 7px;
			margin: -3.5px 0 0 -3.5px;
		}
		.ticks {
			height: 20px;
		}
		.ticks button {
			font-size: 13.5px;
			letter-spacing: 0.02em;
		}
	}
	@container hud (min-width: 900px) {
		.cards {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
	/* ---- each card's own identity: the game's art for the feature (no tile behind it, a soft glow in the card's
	   colour), a faint wash of that colour from the art's corner, a stepped volatility meter and a button in the
	   card's colour. --acc comes from the game (HudBonus.accent); the HUD accent otherwise ---- */
	.card {
		--a: var(--acc, var(--hud-accent));
		position: relative;
		overflow: hidden;
		background:
			radial-gradient(130% 110% at 0% 0%, color-mix(in srgb, var(--a) 16%, transparent), transparent 52%),
			linear-gradient(180deg, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0.012));
		border: 1px solid color-mix(in srgb, var(--a) 20%, rgba(255, 255, 255, 0.06));
		transition:
			border-color 0.2s,
			transform 0.2s;
	}
	.card:hover {
		border-color: color-mix(in srgb, var(--a) 45%, rgba(255, 255, 255, 0.08));
	}
	.card.active {
		border-color: var(--a);
		box-shadow:
			0 0 0 1px var(--a),
			0 0 24px color-mix(in srgb, var(--a) 30%, transparent);
	}
	.card.has-art .art {
		position: relative;
		background: none;
		border-radius: 0;
		overflow: visible;
	}
	/* a soft pool of the card's colour behind the art */
	.card.has-art .art::before {
		content: '';
		position: absolute;
		inset: -18%;
		border-radius: 50%;
		background: radial-gradient(circle, color-mix(in srgb, var(--a) 38%, transparent), transparent 66%);
		filter: blur(2px);
	}
	.card.has-art .art img {
		position: relative;
		width: 118%;
		height: 118%;
		max-width: none;
		max-height: none;
		object-fit: contain;
		filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.55));
		transition: transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);
	}
	.card:hover .art img {
		transform: scale(1.06) rotate(-3deg);
	}
	.name {
		letter-spacing: 0.02em;
	}
	/* volatility: five bars stepping up, lit in the card's colour */
	.dots {
		align-items: flex-end;
		gap: 3px;
		height: 12px;
	}
	.dots i {
		width: 4px;
		border-radius: 2px;
		background: rgba(255, 255, 255, 0.16);
	}
	.dots i:nth-child(1) {
		height: 5px;
	}
	.dots i:nth-child(2) {
		height: 7px;
	}
	.dots i:nth-child(3) {
		height: 9px;
	}
	.dots i:nth-child(4) {
		height: 11px;
	}
	.dots i:nth-child(5) {
		height: 13px;
	}
	.dots i.on {
		background: var(--v2, var(--a));
		box-shadow: 0 0 6px color-mix(in srgb, var(--v2, var(--a)) 60%, transparent);
	}
	/* the button in the card's colour: a light top edge, the colour, a deeper bottom */
	.buy:not(.ghost):not(:disabled) {
		background: linear-gradient(180deg, color-mix(in srgb, var(--a) 70%, #fff), var(--a) 45%, color-mix(in srgb, var(--a) 78%, #000));
		color: #120d16;
		box-shadow:
			inset 0 1px 0 rgba(255, 255, 255, 0.5),
			0 4px 14px color-mix(in srgb, var(--a) 35%, transparent);
		text-shadow: 0 1px 0 rgba(255, 255, 255, 0.35);
	}
	.buy:not(.ghost):not(:disabled):hover {
		filter: brightness(1.08);
	}
	.state {
		color: var(--a);
	}
	@container hud (min-width: 760px) {
		.card.has-art .art {
			width: 64px;
			height: 64px;
		}
		.dots {
			height: 14px;
		}
		.dots i {
			width: 5px;
		}
		.dots i:nth-child(5) {
			height: 14px;
		}
	}
	/* ================= the showcase layout ================= */
	/* the volatility heat scale: each of the five marks has its own colour, from yellow (1) through amber and orange
	   to red (5). A mark shows its colour when lit, so a low rating reads yellow and the top rating ends in red.
	   --v1 / --v2 / --v3: the mark's light top, its colour, and its deeper foot */
	.bolts i:nth-child(1),
	.dots i:nth-child(1) {
		--v1: #fff4ae;
		--v2: #ffd84a;
		--v3: #e0a01c;
	}
	.bolts i:nth-child(2),
	.dots i:nth-child(2) {
		--v1: #ffe59a;
		--v2: #ffb838;
		--v3: #dc8416;
	}
	.bolts i:nth-child(3),
	.dots i:nth-child(3) {
		--v1: #ffd08c;
		--v2: #ff922e;
		--v3: #d2620f;
	}
	.bolts i:nth-child(4),
	.dots i:nth-child(4) {
		--v1: #ffb48c;
		--v2: #ff662c;
		--v3: #c2400c;
	}
	.bolts i:nth-child(5),
	.dots i:nth-child(5) {
		--v1: #ff9c8c;
		--v2: #f2382a;
		--v3: #a81414;
	}
	.bolts {
		display: inline-flex;
		align-items: center;
		gap: 3px;
	}
	.bolts i {
		width: 22px;
		height: 22px;
		background: rgba(255, 255, 255, 0.22);
		-webkit-mask: var(--mark) center / contain no-repeat;
		mask: var(--mark) center / contain no-repeat;
	}
	.bolts i.on {
		background: linear-gradient(180deg, var(--v1), var(--v2) 45%, var(--v3));
		filter: drop-shadow(0 0 4px color-mix(in srgb, var(--v2) 60%, transparent));
	}

	/* --- posters: tall illustrated cards in a row, the featured one in the middle and taller --- */
	/* every poster the same size (they stretch to the row's height, so their buttons line up), except the featured
	   one, which is wider and rises above the row */
	.posters {
		--rise: 30px;
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		align-items: stretch;
		gap: 14px;
		margin: 4px 0 0;
		padding: var(--rise) 0 0;
		list-style: none;
	}
	.poster {
		--a: var(--acc, var(--hud-accent));
		--scene-h: 176px;
		position: relative;
		flex: 1 1 0;
		max-width: 320px;
		min-width: 170px;
		display: flex;
		flex-direction: column;
		border-radius: 22px;
		overflow: hidden;
		background: linear-gradient(180deg, color-mix(in srgb, var(--a) 22%, #1b1020), #120a15 70%);
		border: 2px solid color-mix(in srgb, var(--a) 55%, rgba(255, 255, 255, 0.15));
		box-shadow:
			0 18px 40px rgba(0, 0, 0, 0.5),
			inset 0 1px 0 rgba(255, 255, 255, 0.12);
		text-align: center;
		transition:
			transform 0.25s cubic-bezier(0.3, 1.4, 0.5, 1),
			box-shadow 0.25s;
	}
	.poster:hover {
		transform: translateY(-4px);
		box-shadow:
			0 24px 50px rgba(0, 0, 0, 0.55),
			0 0 30px color-mix(in srgb, var(--a) 35%, transparent),
			inset 0 1px 0 rgba(255, 255, 255, 0.14);
	}
	.poster.featured {
		--scene-h: calc(176px + var(--rise));
		flex-grow: 1.4;
		max-width: 440px;
		margin-top: calc(var(--rise) * -1);
		border-width: 3px;
		border-color: color-mix(in srgb, var(--a) 75%, #fff);
		box-shadow:
			0 22px 50px rgba(0, 0, 0, 0.55),
			0 0 40px color-mix(in srgb, var(--a) 40%, transparent),
			inset 0 1px 0 rgba(255, 255, 255, 0.16);
	}
	.poster.active {
		border-color: var(--a);
		box-shadow:
			0 0 0 2px var(--a),
			0 0 40px color-mix(in srgb, var(--a) 55%, transparent);
	}
	/* the scene: the game's world cropped behind the hero art, tinted with the card's colour, and fading into the
	   card below (no turning rays: the art stands on its own; a game can add sparkles, HudBonus.sparkles) */
	.scene {
		position: relative;
		height: var(--scene-h);
		overflow: hidden;
	}
	.scene .bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		/* the part of the picture the game picked (HudBonus.backdropFocus): zoomed in around that point */
		object-position: var(--fx, 50%) var(--fy, 92%);
		transform: scale(var(--fz, 1.35));
		transform-origin: var(--fx, 50%) var(--fy, 100%);
		filter: saturate(1.2);
	}
	.scene::after {
		content: '';
		position: absolute;
		inset: 0;
		background:
			linear-gradient(180deg, color-mix(in srgb, var(--a) 30%, transparent), transparent 45%),
			linear-gradient(180deg, transparent 55%, #140b17 100%);
		pointer-events: none;
	}
	/* twinkling star sparkles round a poster's art (HudBonus.sparkles): each pops in, turns and fades on its own beat */
	.sparks {
		position: absolute;
		inset: 0;
		z-index: 2;
		pointer-events: none;
	}
	.sparks i {
		position: absolute;
		width: var(--s);
		height: var(--s);
		translate: -50% -50%;
		background: radial-gradient(circle, #fff 0 22%, color-mix(in srgb, var(--spk) 70%, #fff) 45%, var(--spk));
		-webkit-mask: var(--star) center / contain no-repeat;
		mask: var(--star) center / contain no-repeat;
		filter: drop-shadow(0 0 5px var(--spk)) drop-shadow(0 0 2px #fff);
		scale: 0;
		opacity: 0;
		animation: spark-twinkle var(--t) ease-in-out var(--d) infinite;
	}
	@keyframes spark-twinkle {
		0%,
		100% {
			scale: 0;
			opacity: 0;
			rotate: 0deg;
		}
		40% {
			scale: 1;
			opacity: 1;
			rotate: 45deg;
		}
		55% {
			scale: 0.85;
			opacity: 1;
		}
		80% {
			scale: 0.2;
			opacity: 0;
			rotate: 90deg;
		}
	}
	.hero {
		position: absolute;
		/* centred by left + right + auto margins, not left: 50% and translate: -50% (2026-12-16, Storm Area 51 on
		   iPhone and Android: the phones dropped the translate while hero-float animates the transform, so every
		   poster's art sat half its width to the right, the AREA 51 word cut off) */
		left: 0;
		right: 0;
		margin-inline: auto;
		bottom: 6%;
		/* --hero-k: the game can draw a poster's art bigger (HudBonus.heroScale); capped 14px short of the top so the float and tilt never clip it */
		height: min(calc(94% - 14px), calc(84% * var(--hero-k, 1)));
		max-width: min(100%, calc(86% * var(--hero-k, 1)));
		object-fit: contain;
		filter: drop-shadow(0 10px 14px rgba(0, 0, 0, 0.6)) drop-shadow(0 0 22px color-mix(in srgb, var(--a) 45%, transparent));
		animation: hero-float 3.2s ease-in-out infinite alternate;
		z-index: 1;
	}
	/* no art from the game: the HUD's bonus icon, large, in the card's colour */
	/* layered art: the first layer sets the size, the rest sit exactly over it, each with its own idle */
	/* shrunk to its first layer (left/right 0 + auto margins centre it): every layer then covers exactly the same box */
	.hero.layered {
		width: fit-content;
		aspect-ratio: auto;
	}
	.hero.layered .part {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: contain;
		will-change: transform;
	}
	.hero.layered .part.base {
		position: relative;
		display: block;
		width: auto;
		max-width: 100%;
	}
	.part.spin {
		animation: part-spin 22s linear infinite;
	}
	.part.sway-l {
		animation: part-sway-l 3.4s ease-in-out infinite alternate;
	}
	.part.sway-r {
		animation: part-sway-r 3.4s ease-in-out infinite alternate;
	}
	.part.breathe {
		transform-origin: 50% 100%;
		animation: part-breathe 3.4s ease-in-out infinite alternate;
	}
	/* (it breathes with the body, so the closed eyes stay on hers) */
	.part.blink {
		opacity: 0;
		transform-origin: 50% 100%;
		animation:
			part-blink 4.6s steps(1) infinite,
			part-breathe 3.4s ease-in-out infinite alternate;
	}
	@keyframes part-spin {
		to { transform: rotate(360deg); }
	}
	@keyframes part-sway-l {
		from { transform: rotate(2deg); }
		to { transform: rotate(-5deg); }
	}
	@keyframes part-sway-r {
		from { transform: rotate(-2deg); }
		to { transform: rotate(5deg); }
	}
	@keyframes part-breathe {
		from { transform: scale(1, 1); }
		to { transform: scale(1.006, 1.014); }
	}
	@keyframes part-blink {
		0%, 93% { opacity: 0; }
		94%, 97% { opacity: 1; }
		98% { opacity: 0; }
	}
	/* art cut off at the bottom stands on the scene's floor, and doesn't float up off it */
	.hero.grounded {
		bottom: 0;
		height: min(100%, calc(92% * var(--hero-k, 1)));
		animation: none;
		/* the cut line fades into the card instead of running into the title */
		-webkit-mask-image: linear-gradient(to bottom, #000 72%, transparent 97%);
		mask-image: linear-gradient(to bottom, #000 72%, transparent 97%);
	}
	.hero-icon {
		display: grid;
		place-items: center;
		width: 60%;
		color: var(--a);
	}
	@keyframes hero-float {
		to {
			transform: translateY(-7px) rotate(-1.5deg);
		}
	}
	.info {
		position: relative;
		z-index: 2;
		flex: 1;
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		/* owner 2026-12-22: the wording sits under the picture, never on it */
		margin-top: 0;
		padding: 12px 18px 18px;
	}
	/* card titles as game lettering, not interface text: the game's own display font (theme.titleFont), a
	   two-tone fill like cel-shaded cartoon letters (cream above, the card's own colour below, split per line), a
	   dark ink outline and a short solid drop under it. The outline and drop are drop-shadow filters, so they follow
	   the letters' real shapes */
	.ptitle > span,
	.btitle {
		--ink: #1b1024;
		font-family: var(--hud-title-font, inherit);
		font-weight: var(--hud-title-weight, 900);
		font-synthesis: none;
		color: transparent;
		background-image: linear-gradient(
			180deg,
			#fffdf4 0 54%,
			color-mix(in srgb, var(--a, #ffd34a) 46%, #fff6dc) 54% 100%
		);
		background-size: 100% var(--lh);
		background-repeat: repeat-y;
		-webkit-background-clip: text;
		background-clip: text;
		text-shadow: none;
		filter: drop-shadow(1.5px 0 0 var(--ink)) drop-shadow(-1.5px 0 0 var(--ink)) drop-shadow(0 1.5px 0 var(--ink)) drop-shadow(0 -1.5px 0 var(--ink))
			drop-shadow(0 3px 0 color-mix(in srgb, var(--a, #ffd34a) 35%, var(--ink)));
	}
	/* every title sits in the same two-line space, centred in it, and is sized to its card's width so its longest
	   line fits: the names line up across the row whatever their length, and so do the marks, text and prices
	   under them (a narrow card no longer breaks one name over three lines while its neighbour takes two) */
	.ptitle {
		--lh: 1.06em;
		display: grid;
		place-items: center;
		width: 100%;
		/* Valhalla Mystery (owner 2026-12-22): every name on one line, sized to fit its card (--tlen: its letters) */
		min-height: calc(var(--lh) + 6px);
		margin: 0;
		font-size: min(30px, calc(90cqi / (var(--tlen, 12) * 0.68)));
		line-height: 1.06;
		letter-spacing: 0.02em;
		text-transform: uppercase;
	}
	.ptitle > span {
		display: block;
		white-space: nowrap;
	}
	/* (the featured card stands taller than the row anyway: its name takes only the room it needs) */
	.featured .ptitle {
		min-height: 0;
		font-size: min(36px, calc(90cqi / (var(--tlen, 12) * 0.68)));
	}
	.pdesc {
		flex: 1;
		margin: 0;
		font-size: 17.5px;
		line-height: 1.32;
		color: rgba(255, 255, 255, 0.88);
	}
	.pprice {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 0;
		margin: 2px 0 0;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		line-height: 1.1;
	}
	.pprice .amount {
		font-size: min(34px, calc(100cqi / (var(--len, 9) * 0.62)));
		text-shadow: 0 2px 0 rgba(0, 0, 0, 0.5);
	}
	.featured .pprice .amount {
		font-size: min(42px, calc(100cqi / (var(--len, 9) * 0.62)));
	}
	.poster {
		container-type: inline-size;
	}
	.pact {
		display: grid;
		justify-items: center;
		gap: 6px;
		width: 100%;
	}
	/* the pill buttons: white with dark text, a coloured lip under them */
	.poster .buy,
	.bar .buy {
		border-radius: 999px;
		font-weight: 900;
		letter-spacing: 0.06em;
	}
	.poster .buy {
		width: 78%;
		min-height: 54px;
		font-size: 21px;
	}
	.featured .buy {
		min-height: 58px;
		font-size: 23px;
	}
	.poster .buy:not(.ghost):not(:disabled),
	.bar .buy:not(.ghost):not(:disabled) {
		background: linear-gradient(180deg, #ffffff, #ececf2);
		color: #1a1020;
		text-shadow: none;
		box-shadow:
			0 4px 0 color-mix(in srgb, var(--a) 70%, #000),
			0 10px 20px rgba(0, 0, 0, 0.45);
		transition:
			transform 0.12s,
			box-shadow 0.12s;
	}
	.poster .buy:not(.ghost):not(:disabled):hover,
	.bar .buy:not(.ghost):not(:disabled):hover {
		transform: translateY(-1px);
		filter: none;
		box-shadow:
			0 5px 0 color-mix(in srgb, var(--a) 70%, #000),
			0 0 22px color-mix(in srgb, var(--a) 45%, transparent),
			0 12px 22px rgba(0, 0, 0, 0.45);
	}
	.poster .buy:not(.ghost):not(:disabled):active,
	.bar .buy:not(.ghost):not(:disabled):active {
		transform: translateY(3px);
		box-shadow:
			0 1px 0 color-mix(in srgb, var(--a) 70%, #000),
			0 4px 10px rgba(0, 0, 0, 0.45);
	}
	.poster .buy.short,
	.bar .buy.short {
		background: rgba(0, 0, 0, 0.35);
		color: var(--hud-danger);
		box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, 0.12);
		font-size: 15px;
	}
	.poster .confirm,
	.bar .confirm {
		justify-items: center;
	}
	.poster .confirm .buy {
		width: 78%;
	}

	/* --- bars: slim rows under the posters for the modes you switch on --- */
	.bars {
		display: flex;
		flex-wrap: wrap;
		gap: 14px;
		margin: 16px 0 0;
		padding: 0;
		list-style: none;
	}
	.bar {
		--a: var(--acc, var(--hud-accent));
		flex: 1 1 300px;
		min-width: 0;
		display: grid;
		grid-template-columns: 100px minmax(0, 1fr) auto;
		align-items: center;
		gap: 14px;
		padding: 6px 14px 14px 10px;
		border-radius: 20px;
		background:
			radial-gradient(90% 140% at 0% 50%, color-mix(in srgb, var(--a) 30%, transparent), transparent 60%),
			linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.015)),
			#120b16;
		border: 1.5px solid color-mix(in srgb, var(--a) 40%, rgba(255, 255, 255, 0.08));
		box-shadow: 0 10px 24px rgba(0, 0, 0, 0.35);
		text-align: left;
		container-type: normal;
	}
	.bar.wide-bar {
		flex: 1.9 1 520px;
	}
	.bar.active {
		border-color: var(--a);
		box-shadow:
			0 0 0 1px var(--a),
			0 0 26px color-mix(in srgb, var(--a) 40%, transparent);
	}
	.bart {
		position: relative;
		width: 100px;
		height: 100px;
		margin-top: 4px;
		display: grid;
		place-items: center;
	}
	/* placed on the box itself: as a grid item a tall picture's 112% height did not resolve and it drew at its full
	   height, out of the row (Soul Fall's portrait cards, Dec 24 2026); square art looks the same either way */
	.bart img {
		position: absolute;
		inset: -6%;
		width: 112%;
		height: 112%;
		object-fit: contain;
		filter: drop-shadow(0 5px 7px rgba(0, 0, 0, 0.55)) drop-shadow(0 0 12px color-mix(in srgb, var(--a) 45%, transparent));
		transition: transform 0.25s cubic-bezier(0.3, 1.5, 0.5, 1);
	}
	.bar:hover .bart img {
		transform: scale(1.08) rotate(-4deg);
	}
	.bmain {
		min-width: 0;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.bhead {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		column-gap: 10px;
		row-gap: 2px;
	}
	.btitle {
		--lh: 1.1em;
		margin: 0;
		font-size: 23px;
		line-height: 1.1;
		letter-spacing: 0.03em;
		text-transform: uppercase;
	}
	.bar .bolts i {
		width: 18px;
		height: 18px;
	}
	.bdesc {
		margin: 0;
		font-size: 16px;
		line-height: 1.35;
		color: rgba(255, 255, 255, 0.78);
	}
	.bside {
		display: flex;
		flex-direction: column;
		align-items: flex-end;
		gap: 6px;
	}
	.bprice {
		display: flex;
		align-items: baseline;
		gap: 6px;
		margin: 0;
		font-size: 28px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.bprice .mult,
	.pprice .mult {
		font-size: 13.5px;
		font-weight: 700;
		letter-spacing: 0.05em;
		text-transform: uppercase;
		color: var(--hud-muted);
	}
	.bar .buy {
		width: auto;
		min-width: 170px;
		min-height: 52px;
		padding: 0 24px;
		font-size: 19px;
	}
	.bar .buy.short {
		font-size: 13px;
		min-width: 150px;
	}
	.bar .state,
	.poster .state {
		margin: 0;
		font-size: 13px;
	}
	/* the Bonus Hunt slider inside its bar: compact, beside the level */
	.bar .slider {
		/* fills its column, right up to the price */
		max-width: none;
		margin: 4px 0 0;
		display: grid;
		grid-template-columns: 52px minmax(0, 1fr);
		column-gap: 12px;
		align-items: center;
		--r: 13px;
	}
	.bar .readout {
		flex-direction: column;
		align-items: center;
		gap: 2px;
		height: auto;
		margin: 0 0 18px;
	}
	.bar .readout .lvl {
		font-size: 27px;
	}
	.bar .readout .lbl {
		font-size: 9.5px;
	}
	.bar .track {
		padding-bottom: 20px;
	}
	.bar .rail {
		top: 9px;
		height: 8px;
	}
	.bar .slider input {
		height: 26px;
	}
	.bar .ticks button {
		font-size: 14px;
	}

	/* phones and narrow windows: everything stacks, posters full width with a shorter scene */
	@container hud (max-width: 759px) {
		.posters {
			flex-direction: column;
			align-items: center;
			gap: 14px;
		}
		/* Bonus Hunt (the bar) comes first on phones, straight under the bet, then the posters */
		.fit-in {
			display: flex;
			flex-direction: column;
		}
		.bet {
			order: 0;
		}
		.bars {
			order: 1;
			margin-top: 0;
			margin-bottom: 14px;
		}
		.posters {
			order: 2;
			padding-top: 0;
		}
		/* stacked on a phone: in the game's order, Bonus Boost first (owner 2026-12-22), the featured card no longer
		   pulled to the top */
		.poster,
		.poster.featured {
			--scene-h: 170px;
			margin-top: 0;
			/* (its border inside the width: a 100% card plus its border was 4 px wider than the list, off centre) */
			box-sizing: border-box;
			width: 100%;
			max-width: 420px;
			flex: none;
		}
		.featured .ptitle {
			font-size: min(32px, calc(90cqi / (var(--tlen, 12) * 0.68)));
		}
		.bars {
			flex-direction: column;
			align-items: stretch;
			max-width: 420px;
			margin-inline: auto;
		}
		.bar,
		.bar.wide-bar {
			flex: none;
			grid-template-columns: 52px minmax(0, 1fr);
		}
		.bart {
			width: 52px;
			height: 52px;
		}
		.bside {
			grid-column: 1 / -1;
			flex-direction: row;
			flex-wrap: wrap;
			align-items: center;
			justify-content: space-between;
			row-gap: 10px;
		}
		/* (2026-12-01, found on a Galaxy Flip: asking to confirm, the bar's two buttons (Confirm with its price, and
		   Cancel), each at least 170 px wide, were put beside the price and ran out past the card's right edge.
		   There they take a row of their own under the price, side by side, sharing the card's whole width) */
		.bar .confirm {
			flex: 1 1 100%;
			grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
			justify-items: stretch;
		}
		.bar .confirm .buy {
			min-width: 0;
			width: 100%;
			padding: 0 10px;
		}
		.bar .buy {
			max-width: 100%;
		}
	}
	/* the narrowest phones: the Bonus Hunt slider's labels (5x 10x 20x 40x MAX) ran into each other. The big level
	   readout beside it goes (the lit label under the slider shows the level) and the slider takes its room */
	@container hud (max-width: 379px) {
		.bar .slider {
			grid-template-columns: minmax(0, 1fr);
		}
		.bar .readout {
			display: none;
		}
		.bar .ticks button {
			font-size: 12.5px;
		}

	}
	@media (prefers-reduced-motion: reduce) {
		.hero,
		.hero.layered .part,
		.sparks i,
		.readout .lvl,
		.bprice {
			animation: none;
		}
		.slider {
			--glide: 0s;
		}
	}
	/* ================= the house bonus menu (owner 2026-12-23) =================
	   The hall dimmed behind; equal cards edged in bone, the picture filling the top with the name across it; under it the
	   volatility bar, what it does, the price and one button. One colour (theme `on`) switches a mode on, another (`buy`) buys one round. The
	   balance and bet stand in their own panel below */
	.posters {
		--rise: 0px;
		gap: 18px;
		margin: 0;
	}
	.poster.tile {
		--scene-h: 236px;
		flex: 1 1 0;
		min-width: 200px;
		max-width: 400px;
		border-radius: 6px;
		background: var(--gh-card);
		border: 3px solid var(--gh-edge);
		box-shadow: 0 0 0 3px var(--gh-card);
	}
	.poster.tile:hover {
		transform: translateY(-4px);
		border-color: #f3e6c8;
		box-shadow: 0 0 0 3px var(--gh-card);
	}
	.poster.tile.active {
		border-color: var(--gh-buy);
		box-shadow: 0 0 0 3px var(--gh-card);
	}
	.tile .thead {
		position: absolute;
		inset: 0 0 auto;
		z-index: 3;
		display: grid;
		place-items: center;
		height: 46px;
		background: color-mix(in srgb, var(--gh-card) 86%, transparent);
	}
	.tile .ptitle {
		min-height: 0;
		padding-top: 3px;
		/* sized by the title's length and how wide the game's font runs (theme `titleWidth`) */
		font-size: min(33px, calc(88cqi / (var(--tlen, 12) * var(--gh-font-w, 0.82))));
		line-height: 1;
		letter-spacing: 0.03em;
	}
	.tile .ptitle > span {
		font-family: var(--gh-font);
		font-weight: 700;
		color: #f7ecd2;
		background: none;
		filter: none;
	}
	.tile .scene {
		border-bottom: 3px solid var(--gh-edge);
	}
	.tile.active .scene {
		border-bottom-color: var(--gh-buy);
	}
	.tile .scene::after {
		content: none;
	}
	.tile .hero {
		bottom: 3%;
		height: 78%;
		max-width: 92%;
		filter: drop-shadow(0 7px 5px rgba(0, 0, 0, 0.6));
	}
	.tile .hero.grounded {
		bottom: 0;
		height: 84%;
		max-width: 100%;
		-webkit-mask-image: none;
		mask-image: none;
	}
	/* the number over the picture: the game's own painted numerals (theme `digits`), or its lettering */
	.badge {
		position: absolute;
		left: 0;
		right: 0;
		bottom: var(--by, 5%);
		z-index: 2;
		display: flex;
		justify-content: center;
		align-items: flex-end;
		gap: 1px;
		text-transform: uppercase;
		filter: drop-shadow(0 4px 2px rgba(0, 0, 0, 0.8));
	}
	.badge b {
		font-family: var(--gh-font);
		font-size: 60px;
		line-height: 1;
		color: #ffcf4a;
		-webkit-text-stroke: 9px #08070a;
		paint-order: stroke fill;
	}
	.badge img {
		height: 66px;
		width: auto;
	}
	.badge img.x {
		height: 52px;
	}
	.tile .info {
		gap: 9px;
		padding: 13px 18px 16px;
	}
	/* volatility: five blocks filling from yellow to red */
	.vbar {
		display: grid;
		grid-template-columns: auto minmax(0, 1fr);
		align-items: center;
		gap: 12px;
		width: 100%;
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: #b3a58c;
	}
	.vbar .dots {
		display: grid;
		grid-template-columns: repeat(5, 1fr);
		align-items: stretch;
		gap: 3px;
		height: 8px;
	}
	.vbar .dots i:nth-child(n) {
		width: auto;
		height: 100%;
		border-radius: 0;
		background: color-mix(in srgb, var(--gh-card) 80%, #fff);
	}
	.vbar .dots i.on:nth-child(n) {
		background: var(--v2);
		box-shadow: none;
	}
	.tile .pdesc {
		font-size: 16.5px;
		line-height: 1.32;
		color: #d5c9b3;
		text-wrap: balance;
	}
	.tile .pprice {
		flex-direction: row;
		align-items: baseline;
		justify-content: center;
		gap: 10px;
		width: 100%;
		margin: 0;
	}
	.tile .pprice .amount {
		max-width: none;
		font-family: var(--gh-font);
		font-size: min(40px, calc(62cqi / (var(--len, 9) * 0.56)));
		line-height: 1;
		color: #fff6de;
		text-shadow: none;
	}
	.tile .pprice .mult {
		color: #b3a58c;
	}
	.tile .buy,
	.tile .confirm .buy {
		width: 100%;
		min-height: 52px;
		border-radius: 3px;
		font-family: var(--gh-font);
		font-size: 26px;
		font-weight: 700;
		letter-spacing: 0.06em;
		line-height: 1;
	}
	.tile .buy:not(.ghost):not(:disabled) {
		background: var(--gh-on);
		color: #fff;
		box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--gh-on) 68%, #000);
		text-shadow: none;
	}
	.tile.buys .buy:not(.ghost):not(:disabled) {
		background: var(--gh-buy);
		color: #21170a;
		box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--gh-buy) 74%, #000);
	}
	.tile .buy:not(.ghost):not(:disabled):hover {
		transform: none;
		background: color-mix(in srgb, var(--gh-on) 86%, #fff);
		box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--gh-on) 68%, #000);
	}
	.tile.buys .buy:not(.ghost):not(:disabled):hover {
		background: color-mix(in srgb, var(--gh-buy) 80%, #fff);
		box-shadow: inset 0 -4px 0 color-mix(in srgb, var(--gh-buy) 74%, #000);
	}
	.tile .buy:not(.ghost):not(:disabled):active {
		transform: translateY(2px);
		box-shadow: none;
	}
	.tile .buy.ghost {
		min-height: 40px;
		background: color-mix(in srgb, var(--gh-card) 86%, #fff);
		color: #e2d6c0;
		font-size: 21px;
	}
	/* confirm and cancel share the button's one row, so the card (and the row beside it) never grows */
	.tile .confirm {
		grid-template-columns: 1.6fr 1fr;
	}
	.tile .confirm .buy {
		min-height: 52px;
		font-size: 21px;
	}
	.tile .buy:disabled {
		opacity: 0.5;
	}
	.tile .buy.short:disabled {
		opacity: 1;
		background: color-mix(in srgb, var(--gh-card) 86%, #fff);
		color: #b3a58c;
		box-shadow: none;
		font-size: 21px;
	}
	.tile .buy-amount {
		font-size: min(19px, calc(46cqi / (var(--len, 9) * 0.6)));
	}
	.tile .state {
		color: var(--gh-buy);
		font-size: 16px;
	}
	.buy:focus-visible,
	.step:focus-visible,
	.betbar:focus-visible {
		outline: 3px solid #f3e6c8;
		outline-offset: 2px;
	}
	/* ---- the balance and bet panel ---- */
	.purse {
		display: grid;
		grid-template-columns: 1fr 1.25fr;
		align-items: center;
		gap: 8px 22px;
		box-sizing: border-box;
		width: min(500px, 100%);
		margin: 20px auto 4px;
		padding: 10px 20px 12px;
		border-radius: 6px;
		background: var(--gh-card);
		border: 3px solid var(--gh-edge);
		box-shadow: 0 0 0 3px var(--gh-card);
	}
	.purse .cell {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 5px;
		min-width: 0;
	}
	.purse .bet-label {
		font-size: 12px;
		color: #b3a58c;
	}
	.purse .bet-value {
		min-width: 0;
		max-width: 100%;
		font-family: var(--gh-font);
		font-size: min(30px, calc(200px / (var(--len, 9) * 0.56)));
		font-weight: 700;
		line-height: 1;
		color: #fff6de;
	}
	.purse .turn {
		display: grid;
		grid-template-columns: 44px minmax(0, 1fr) 44px;
		align-items: center;
	}
	.purse .step {
		width: 44px;
		height: 44px;
		border-radius: 3px;
		background: none;
		color: #f7ecd2;
	}
	.purse .step:not(:disabled):hover {
		background: color-mix(in srgb, var(--gh-card) 86%, #fff);
	}
	.chev {
		display: block;
		width: 13px;
		height: 13px;
		border: solid currentColor;
		border-width: 4px 4px 0 0;
		rotate: 45deg;
		translate: -3px 0;
	}
	.chev.l {
		rotate: -135deg;
		translate: 3px 0;
	}
	.betbar {
		grid-column: 1 / -1;
		-webkit-appearance: none;
		appearance: none;
		width: 100%;
		height: 26px;
		margin: 0;
		background: none;
		cursor: pointer;
	}
	.betbar::-webkit-slider-runnable-track {
		height: 8px;
		background: linear-gradient(to right, var(--gh-buy) var(--at), color-mix(in srgb, var(--gh-card) 80%, #fff) var(--at));
	}
	.betbar::-moz-range-track {
		height: 8px;
		background: linear-gradient(to right, var(--gh-buy) var(--at), color-mix(in srgb, var(--gh-card) 80%, #fff) var(--at));
	}
	.betbar::-webkit-slider-thumb {
		-webkit-appearance: none;
		width: 22px;
		height: 22px;
		margin-top: -7px;
		border-radius: 50%;
		border: 3px solid var(--gh-card);
		background: #f7ecd2;
	}
	.betbar::-moz-range-thumb {
		width: 17px;
		height: 17px;
		border-radius: 50%;
		border: 3px solid var(--gh-card);
		background: #f7ecd2;
	}
	.betbar:disabled {
		opacity: 0.4;
	}
	@container hud (max-width: 739px) {
		.poster.tile {
			--scene-h: 178px;
			flex: 1 1 100%;
			max-width: 400px;
		}
		.badge img {
			height: 54px;
		}
		.badge img.x {
			height: 42px;
		}
		/* the bet stays in reach while the cards scroll */
		.purse {
			order: 3;
			position: sticky;
			bottom: 0;
			z-index: 5;
			width: min(400px, 100%);
			margin: 16px auto 3px;
			padding: 8px 14px 6px;
		}
	}
</style>
