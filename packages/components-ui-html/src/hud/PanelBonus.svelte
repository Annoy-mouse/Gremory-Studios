<script lang="ts">
	import { tick, untrack } from 'svelte';
	import type { HudAdapter, HudBonus } from './types';
	import HudPanel from './HudPanel.svelte';
	import HudIcon from './HudIcon.svelte';
	import { gsap, dur } from './motion';

	type Props = {
		adapter: HudAdapter;
		onclose: () => void;
		returnFocus?: HTMLElement | null;
		/** 'grid': every card at once. 'wheel': one big card in the middle on a curved sliding track.
		 *  'gallery': every card small on one page (sized so nothing scrolls); hover or tap one to enlarge it
		 *  with its details, price and button. */
		layout?: 'grid' | 'wheel' | 'gallery';
		/** 'tile': the picture in a box on a dark card. 'poster': a card with a picture is that picture in
		 *  full (its title and description are read out, not shown: the art carries them), with the
		 *  price and the button under it. Cards without a picture stay tiles. */
		cardKind?: 'tile' | 'poster';
	};
	const { adapter, onclose, returnFocus, layout = 'grid', cardKind = 'tile' }: Props = $props();
	const posterOf = (b: HudBonus) => cardKind === 'poster' && !!b.icon;

	let confirming = $state<string | null>(null);

	const options = $derived(adapter.betOptions());
	const betIndex = $derived(options.findIndex((v) => Math.abs(v - adapter.bet()) < 1e-9));
	const step = (d: 1 | -1) => {
		const i = betIndex < 0 ? options.findIndex((v) => v >= adapter.bet()) : betIndex;
		const next = options[Math.max(0, Math.min(options.length - 1, i + d))];
		if (next !== undefined) adapter.setBet(next);
		confirming = null;
	};

	const price = (b: HudBonus) => b.costMultiplier * adapter.bet();
	const affordable = (b: HudBonus) => price(b) <= adapter.balance();

	const ask = (b: HudBonus, e: MouseEvent) => {
		confirming = b.id;
		adapter.soundPress?.();
		const card = (e.currentTarget as HTMLElement).closest('.card, .pop');
		if (card) gsap.fromTo(card, { y: 0 }, { y: -6, duration: dur(0.12), yoyo: true, repeat: 1, ease: 'power2.out' });
		queueMicrotask(() => document.getElementById(`bonus-confirm-${b.id}`)?.focus());
	};
	const confirm = (b: HudBonus) => {
		adapter.buyBonus(b.id);
		confirming = null;
		onclose();
	};

	// ---- cards -----------------------------------------------------------------------------------------
	// One card per bonus, except a `group` (a ladder of levels, e.g. Enhancer 3× / 5× / MAX): its bonuses
	// share one card with a slider across them. The slider picks which level the card shows, prices and
	// buys; it starts on the active level, if any.
	type Card = { key: string; title: string; items: HudBonus[]; pick: number; b: HudBonus; anyActive: boolean };
	let picks = $state<Record<string, number>>({});
	const cards = $derived.by((): Card[] => {
		const order: { key: string; title?: string; items: HudBonus[] }[] = [];
		const groups = new Map<string, { key: string; title?: string; items: HudBonus[] }>();
		for (const b of adapter.bonuses()) {
			if (!b.group) {
				order.push({ key: b.id, items: [b] });
				continue;
			}
			let g = groups.get(b.group);
			if (!g) {
				g = { key: `group:${b.group}`, items: [] };
				groups.set(b.group, g);
				order.push(g);
			}
			g.items.push(b);
			g.title ??= b.groupTitle;
		}
		return order.map((g) => {
			const activeAt = g.items.findIndex((x) => x.active);
			const pick = Math.min(g.items.length - 1, picks[g.key] ?? Math.max(0, activeAt));
			const b = g.items[pick];
			const title = g.items.length > 1 ? (g.title ?? b.title) : b.title;
			return { key: g.key, title, items: g.items, pick, b, anyActive: activeAt >= 0 };
		});
	});
	const stepOf = (b: HudBonus) => b.step ?? b.title;
	const setPick = (c: Card, i: number) => {
		if (i === c.pick) return;
		picks = { ...picks, [c.key]: i };
		confirming = null;
		adapter.soundPress?.();
	};

	// ---- the wheel -------------------------------------------------------------------------------------
	// `pos` is the card in the middle (fractional while sliding). Each card sits at its distance from
	// it, wrapped round so the wheel has no end: the middle card faces you, the others step out to the
	// sides, tilt away, shrink and dim. Drag or swipe slides it; on release it settles on the nearest card.
	const n = $derived(cards.length);
	let pos = $state(Math.max(0, untrack(() => cards.findIndex((c) => c.anyActive))));
	let drag = $state<{ x: number; from: number; moved: boolean } | null>(null);
	let wheelEl = $state<HTMLElement | null>(null);
	const current = $derived(n ? (((Math.round(pos) % n) + n) % n) : 0);
	const offsetOf = (i: number) => {
		let d = i - pos;
		d = ((((d + n / 2) % n) + n) % n) - n / 2;
		return d;
	};
	const slideTo = (target: number) => {
		confirming = null;
		const from = { v: pos };
		gsap.to(from, {
			v: target,
			duration: dur(0.38),
			ease: 'back.out(1.4)',
			onUpdate: () => (pos = from.v),
		});
		adapter.soundPress?.();
	};
	const go = (d: number) => slideTo(Math.round(pos) + d);
	const goToCard = (i: number) => {
		const d = offsetOf(i);
		if (Math.abs(d) > 0.01) slideTo(pos + d);
	};
	const SPACING = 0.62; // card widths between neighbours
	const cardStyle = (i: number) => {
		const d = offsetOf(i);
		const a = Math.abs(d);
		return [
			`transform: translateX(calc(${d * SPACING} * var(--wheel-card-w))) translateZ(${-a * 120}px) rotateY(${-d * 32}deg) scale(${1 - Math.min(a, 3) * 0.12})`,
			`opacity: ${a > 2.6 ? 0 : 1 - Math.min(a, 2) * 0.28}`,
			`z-index: ${100 - Math.round(a * 10)}`,
			`filter: brightness(${1 - Math.min(a, 2) * 0.28})`,
			`pointer-events: ${a > 2.6 ? 'none' : 'auto'}`,
		].join(';');
	};
	const down = (e: PointerEvent) => {
		if ((e.target as HTMLElement).closest('button, input')) return;
		e.preventDefault(); // no text selection or native drag while sliding
		drag = { x: e.clientX, from: pos, moved: false };
		(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
	};
	const move = (e: PointerEvent) => {
		if (!drag || !wheelEl) return;
		const w = wheelEl.clientWidth * 0.36;
		const dx = e.clientX - drag.x;
		if (Math.abs(dx) > 6) drag.moved = true;
		pos = drag.from - dx / w;
	};
	const up = () => {
		if (!drag) return;
		const moved = drag.moved;
		drag = null;
		if (!moved) return;
		slideTo(Math.round(pos));
		// a drag is not a tap: swallow the click that follows it, wherever it lands
		const eat = (e: Event) => (e.stopPropagation(), e.preventDefault());
		window.addEventListener('click', eat, { capture: true, once: true });
		setTimeout(() => window.removeEventListener('click', eat, { capture: true }), 0);
	};
	// Fit on one screen, never a scroll to reach the buy button (Jessica, 2026-12-14): when the panel
	// is taller than the room above the dock, the wheel shrinks its cards (down to 55%) until the panel
	// fits. Measured straight on the page in one go (set full height, read the overflow, set the fitted
	// height), so nothing flickers. Sized for the tallest card, so it doesn't jump while sliding.
	const refit = () => {
		if (!wheelEl) return;
		const body = wheelEl.closest('.body') as HTMLElement | null;
		const all = [...wheelEl.querySelectorAll<HTMLElement>('.wheel-card')];
		if (!body || !all.length) return;
		const natural = Math.max(...all.map((c) => c.offsetHeight)) + 8;
		wheelEl.style.height = `${natural}px`;
		const overflow = Math.max(0, body.scrollHeight - body.clientHeight);
		const fit = Math.max(0.55, Math.min(1, (natural - overflow) / natural));
		wheelEl.style.setProperty('--wheel-fit', String(fit));
		wheelEl.style.height = `${Math.ceil(natural * fit)}px`;
	};
	$effect(() => {
		// again whenever a card's contents change (a level picked, Confirm / Cancel shown)
		void [wheelEl, cards, confirming];
		tick().then(refit);
	});
	$effect(() => {
		const onResize = () => {
			refit();
			fitGallery();
			if (open) closePop(false);
		};
		window.addEventListener('resize', onResize);
		return () => window.removeEventListener('resize', onResize);
	});
	const relayout = () => {
		refit();
		fitGallery();
	};

	// ---- the gallery -----------------------------------------------------------------------------------
	// Every card on one page (Jessica, 2026-12-20: "the bonus panels on one page"), small. Hovering a card
	// with a mouse enlarges it over the others with the mode's details, its price and its button; moving
	// off closes it. A tap or Enter does the same and keeps it open until the close button, a tap outside
	// it or Esc. Still one screen, no scrolling: the cards are sized to the room the panel has.
	const GAP = 12;
	const MAX_CARD_W = 190;
	let galleryEl = $state<HTMLElement | null>(null);
	let open = $state<{ key: string; pinned: boolean } | null>(null);
	let popAt = $state({ left: 0, top: 0, w: 0, maxH: 0 });
	let cardW = $state(150);
	let opener: HTMLElement | null = null;
	let closeTimer: ReturnType<typeof setTimeout> | undefined;
	let hoverTimer: ReturnType<typeof setTimeout> | undefined;
	// a card opens under a resting mouse, not one passing over it on the way to another card
	const HOVER_DELAY = 160;
	const openCard = $derived(open ? cards.find((c) => c.key === open!.key) : undefined);

	// The columns and card width that make the cards biggest while every one fits: the room is measured
	// by letting the gallery be very tall for a moment and seeing how much of it the panel cannot show.
	const fitGallery = () => {
		if (!galleryEl) return;
		const body = galleryEl.closest('.body') as HTMLElement | null;
		const grid = galleryEl.querySelector<HTMLElement>('.g-cards');
		const first = grid?.querySelector<HTMLElement>('.g-card');
		if (!body || !grid || !first) return;
		const count = cards.length;
		const W = grid.clientWidth;
		galleryEl.style.height = '4000px';
		const H = Math.max(160, 4000 - Math.max(0, body.scrollHeight - body.clientHeight));
		galleryEl.style.height = '';
		const thumb = first.querySelector<HTMLElement>('.thumb');
		const img = first.querySelector<HTMLImageElement>('.thumb-img');
		const ratio =
			img && img.naturalWidth
				? img.naturalHeight / img.naturalWidth
				: thumb && thumb.offsetWidth
					? thumb.offsetHeight / thumb.offsetWidth
					: 1.5;
		const caption = first.querySelector<HTMLElement>('.g-price')?.offsetHeight ?? 22;
		let best = { cols: count, w: 0 };
		for (let cols = 1; cols <= count; cols++) {
			const rows = Math.ceil(count / cols);
			const byWidth = (W - (cols - 1) * GAP) / cols;
			const byHeight = ((H - (rows - 1) * GAP) / rows - caption - 4) / ratio;
			const w = Math.min(MAX_CARD_W, byWidth, byHeight);
			if (w > best.w + 0.5) best = { cols, w };
		}
		galleryEl.style.setProperty('--g-cols', String(best.cols));
		cardW = Math.max(48, Math.floor(best.w));
		galleryEl.style.setProperty('--g-card-w', `${cardW}px`);
	};
	$effect(() => {
		void [galleryEl, cards.length];
		tick().then(fitGallery);
	});

	// The enlarged card sits over the card it came from, as near its centre as the panel allows, and
	// grows out of it. It may reach up over the bet row: on a short screen the gallery alone is too
	// low for the picture, the details and the button.
	const placePop = (from: HTMLElement) => {
		if (!galleryEl) return;
		const body = galleryEl.closest('.body') as HTMLElement | null;
		const g = galleryEl.getBoundingClientRect();
		const r = from.getBoundingClientRect();
		const above = body ? Math.max(0, g.top - body.getBoundingClientRect().top - body.clientTop - 8) : 0;
		const maxH = galleryEl.clientHeight + above;
		const w = Math.min(g.width, 560, Math.max(340, r.width * 2.8));
		const left = Math.max(0, Math.min(g.width - w, r.left - g.left + r.width / 2 - w / 2));
		popAt = { left, top: 0, w, maxH };
		tick().then(() => {
			const pop = galleryEl?.querySelector<HTMLElement>('.pop');
			if (!pop || !galleryEl) return;
			const h = pop.offsetHeight;
			const top = Math.max(-above, Math.min(galleryEl.clientHeight - h, r.top - g.top + r.height / 2 - h / 2));
			popAt = { left, top, w, maxH };
			gsap.fromTo(
				pop,
				{ scale: r.width / w, opacity: 0.5 },
				{
					scale: 1,
					opacity: 1,
					duration: dur(0.2),
					ease: 'back.out(1.5)',
					transformOrigin: `${r.left - g.left + r.width / 2 - left}px ${r.top - g.top + r.height / 2 - top}px`,
				},
			);
		});
	};
	const showPop = (c: Card, from: HTMLElement, pinned: boolean) => {
		clearTimeout(closeTimer);
		clearTimeout(hoverTimer);
		if (open?.key === c.key) {
			if (pinned && !open.pinned) open = { key: c.key, pinned: true };
			return;
		}
		confirming = null;
		opener = from;
		open = { key: c.key, pinned };
		adapter.soundPress?.();
		placePop(from);
		if (pinned) tick().then(() => galleryEl?.querySelector<HTMLElement>('.pop')?.focus());
	};
	/** mouse left: close soon (a move onto the enlarged card keeps it), unless it is held open */
	const leavePop = () => {
		clearTimeout(closeTimer);
		if (!open || open.pinned || confirming) return;
		closeTimer = setTimeout(() => {
			open = null;
			confirming = null;
		}, 140);
	};
	const hoverIn = (c: Card, from: HTMLElement) => {
		clearTimeout(hoverTimer);
		// another card already open: switch at once (the mouse is clearly browsing); else wait a moment
		if (open && !open.pinned) showPop(c, from, false);
		else hoverTimer = setTimeout(() => showPop(c, from, false), HOVER_DELAY);
	};
	const hoverOut = () => {
		clearTimeout(hoverTimer);
		leavePop();
	};
	const closePop = (refocus = true) => {
		clearTimeout(closeTimer);
		clearTimeout(hoverTimer);
		open = null;
		confirming = null;
		if (refocus) opener?.focus();
	};
	const popKeys = (e: KeyboardEvent) => {
		if (e.key !== 'Escape') return;
		e.stopPropagation(); // Esc closes the card first, the panel only after
		closePop();
	};
	const isMouse = (e: PointerEvent) => e.pointerType === 'mouse';
	const keys = (e: KeyboardEvent) => {
		if ((e.target as HTMLElement).closest('input')) return; // the arrows move a level slider
		if (e.key === 'ArrowLeft') (e.preventDefault(), go(-1));
		else if (e.key === 'ArrowRight') (e.preventDefault(), go(1));
	};
</script>

{#snippet posterStack(b: HudBonus)}
	<!-- the layers sit in a box the card picture's size, so the window's fractions are of the card and
	     not of the slot, which also holds the price below it -->
	<div class="poster-stack">
		<!-- the wheel measures its cards' height: again once the picture has its size -->
		<img class="poster-img" src={b.icon} alt="" aria-hidden="true" draggable="false" onload={() => relayout()} />
		{#if b.posterLive}
			{@const L = b.posterLive}
			{@const [x0, y0, x1, y1] = L.window}
			{@const [px, py, pw] = L.at}
			<div
				class="poster-window"
				aria-hidden="true"
				style="left:{x0 * 100}%;top:{y0 * 100}%;width:{(x1 - x0) * 100}%;height:{(y1 - y0) * 100}%"
			>
				<!-- the painting, placed relative to the whole card, then shifted into the window's frame -->
				<img
					class="poster-picture"
					src={L.picture}
					alt=""
					draggable="false"
					style="left:{((px - x0) / (x1 - x0)) * 100}%;top:{((py - y0) / (y1 - y0)) * 100}%;width:{(pw / (x1 - x0)) * 100}%"
				/>
			</div>
			<img class="poster-frame" src={L.frame} alt="" aria-hidden="true" draggable="false" />
		{/if}
	</div>
{/snippet}

{#snippet cardBody(c: Card, live: boolean)}
	{@const b = c.b}
	{#if posterOf(b)}
		{@render posterStack(b)}
		<h3 class="sr">{c.title}</h3>
		<p class="sr">{b.description}</p>
	{:else}
		<div class="art" aria-hidden="true">
			{#if b.icon}<img src={b.icon} alt="" draggable="false" />{:else}<HudIcon name="bonus" size={44} />{/if}
		</div>
		<h3 class="name">{c.title}</h3>
		<p class="desc">{b.description}</p>
	{/if}
	{@render controls(c, live)}
{/snippet}

<!-- volatility, the level slider, the price and the button: the same on every kind of card -->
{#snippet controls(c: Card, live: boolean)}
	{@const b = c.b}
	{#if b.volatility}
		<p class="vol">
			<span class="sr">Volatility {b.volatility} of 5</span>
			<span aria-hidden="true">Volatility</span>
			<span class="dots" aria-hidden="true">
				{#each [1, 2, 3, 4, 5] as d}<i class:on={d <= b.volatility}></i>{/each}
			</span>
		</p>
	{/if}
	{#if c.items.length > 1}
		<!-- the level slider: drag the knob or tap a level -->
		<div class="ladder" style="--steps: {c.items.length - 1}; --at: {c.pick}">
			<input
				type="range"
				min="0"
				max={c.items.length - 1}
				step="1"
				value={c.pick}
				disabled={!live}
				aria-label="{c.title} level"
				aria-valuetext={stepOf(b)}
				oninput={(e) => setPick(c, Number(e.currentTarget.value))}
			/>
			<div class="ticks" aria-hidden="true">
				{#each c.items as s, i (s.id)}
					<button
						type="button"
						tabindex="-1"
						class:on={i === c.pick}
						class:lit={s.active}
						style="--i: {i}"
						disabled={!live}
						onclick={() => setPick(c, i)}>{stepOf(s)}</button
					>
				{/each}
			</div>
		</div>
	{/if}
	<p class="price">
		<span class="sr">Price</span>{adapter.format(price(b))}
		<span class="mult">{b.costMultiplier}× bet</span>
	</p>

	{#if !live}
		<!-- a side card on the wheel: no buttons; tapping it slides it to the middle -->
	{:else if b.active}
		<p class="state">Active</p>
		{#if adapter.deactivateBonus}
			<button type="button" class="buy ghost" onclick={() => { adapter.deactivateBonus?.(b.id); }}>Turn off</button>
		{/if}
	{:else if confirming === b.id}
		<div class="confirm" role="group" aria-label="Confirm {b.title}">
			<button id="bonus-confirm-{b.id}" type="button" class="buy" onclick={() => confirm(b)}>
				Confirm {adapter.format(price(b))}
			</button>
			<button type="button" class="buy ghost" onclick={() => (confirming = null)}>Cancel</button>
		</div>
	{:else}
		<button
			type="button"
			class="buy"
			disabled={!adapter.isIdle() || !affordable(b)}
			aria-describedby={!affordable(b) ? `bonus-low-${b.id}` : undefined}
			onclick={(e) => ask(b, e)}
		>
			{b.type === 'activate' ? 'Activate' : 'Play'} · {adapter.format(price(b))}
		</button>
		{#if !affordable(b)}
			<p id="bonus-low-{b.id}" class="low">Balance too low</p>
		{/if}
	{/if}
{/snippet}

<HudPanel id="hud-bonus" title="Bonus" variant="dialog" {onclose} {returnFocus}>
	<div class="bet" data-stagger>
		<span class="bet-label" id="bonus-bet-label">Bet</span>
		<button type="button" class="step" aria-label="Lower bet" disabled={!adapter.isIdle() || betIndex <= 0} onclick={() => step(-1)}>
			<HudIcon name="minus" size={20} />
		</button>
		<output class="bet-value" aria-labelledby="bonus-bet-label" aria-live="polite">{adapter.format(adapter.bet())}</output>
		<button type="button" class="step" aria-label="Raise bet" disabled={!adapter.isIdle() || betIndex >= options.length - 1} onclick={() => step(1)}>
			<HudIcon name="plus" size={20} />
		</button>
	</div>

	{#if layout === 'wheel' && n > 1}
		<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
		<div
			class="wheel"
			class:dragging={!!drag}
			bind:this={wheelEl}
			role="region"
			aria-roledescription="carousel"
			aria-label="Bonus features"
			tabindex="-1"
			onpointerdown={down}
			onpointermove={move}
			onpointerup={up}
			onpointercancel={up}
			onkeydown={keys}
			data-stagger
		>
			<button type="button" class="nav prev" aria-label="Previous bonus" onclick={() => go(-1)}>
				<HudIcon name="chevron" size={22} />
			</button>
			<ul class="track">
				{#each cards as c, i (c.key)}
					{@const live = i === current && Math.abs(offsetOf(i)) < 0.5}
					<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
					<li
						class="card wheel-card"
						class:poster={posterOf(c.b)}
						class:active={c.anyActive}
						class:live
						style={cardStyle(i)}
						aria-hidden={!live}
						aria-roledescription="slide"
						aria-label="{i + 1} of {n}: {c.title}"
						onclick={() => { if (!live && !drag?.moved) goToCard(i); }}
					>
						{@render cardBody(c, live)}
					</li>
				{/each}
			</ul>
			<button type="button" class="nav next" aria-label="Next bonus" onclick={() => go(1)}>
				<HudIcon name="chevron" size={22} />
			</button>
		</div>
		<div class="pips" aria-hidden="true">
			{#each cards as c, i (c.key)}
				<button type="button" tabindex="-1" class:on={i === current} onclick={() => goToCard(i)}></button>
			{/each}
		</div>
	{:else if layout === 'gallery'}
		<div class="gallery" bind:this={galleryEl} data-stagger>
			<ul class="g-cards" aria-label="Bonus features">
				{#each cards as c (c.key)}
					{@const isOpen = open?.key === c.key}
					<li class="g-card" class:active={c.anyActive} class:open={isOpen}>
						<button
							type="button"
							class="thumb"
							class:poster={posterOf(c.b)}
							aria-haspopup="dialog"
							aria-expanded={isOpen}
							aria-label="{c.title}, {adapter.format(price(c.b))}: details"
							onpointerenter={(e) => { if (isMouse(e)) hoverIn(c, e.currentTarget); }}
							onpointerleave={(e) => { if (isMouse(e)) hoverOut(); }}
							onclick={(e) => showPop(c, e.currentTarget, true)}
						>
							{#if posterOf(c.b)}
								<img class="thumb-img" src={c.b.icon} alt="" draggable="false" onload={() => fitGallery()} />
							{:else}
								<span class="art" aria-hidden="true">
									{#if c.b.icon}<img src={c.b.icon} alt="" draggable="false" />{:else}<HudIcon name="bonus" size={36} />{/if}
								</span>
								<span class="name">{c.title}</span>
							{/if}
						</button>
						<!-- a narrow card shows the multiple: a long price would run into its neighbours -->
						<p class="g-price" aria-hidden="true">{cardW < 90 ? `${c.b.costMultiplier}×` : adapter.format(price(c.b))}</p>
					</li>
				{/each}
			</ul>
			{#if openCard}
				{@const c = openCard}
				{@const b = c.b}
				{#if open?.pinned}
					<!-- a tap outside the enlarged card closes it -->
					<button type="button" class="pop-backdrop" tabindex="-1" aria-hidden="true" onclick={() => closePop()}></button>
				{/if}
				<div
					class="pop"
					role="dialog"
					aria-label={c.title}
					tabindex="-1"
					style="left:{popAt.left}px;top:{popAt.top}px;width:{popAt.w}px;max-height:{popAt.maxH}px"
					onpointerenter={() => clearTimeout(closeTimer)}
					onpointerleave={(e) => { if (isMouse(e)) leavePop(); }}
					onkeydown={popKeys}
				>
					<div class="pop-art" aria-hidden="true">
						{#if posterOf(b)}
							{@render posterStack(b)}
						{:else}
							<div class="art">
								{#if b.icon}<img src={b.icon} alt="" draggable="false" />{:else}<HudIcon name="bonus" size={44} />{/if}
							</div>
						{/if}
					</div>
					<div class="pop-info">
						<h3 class="name">{c.title}</h3>
						<p class="desc">{b.details || b.description}</p>
						{@render controls(c, true)}
					</div>
					<button type="button" class="pop-close" aria-label="Close {c.title}" onclick={() => closePop()}>
						<HudIcon name="close" size={18} />
					</button>
				</div>
			{/if}
		</div>
	{:else}
		<ul class="cards" aria-label="Bonus features">
			{#each cards as c (c.key)}
				<li class="card" class:poster={posterOf(c.b)} class:active={c.anyActive} data-stagger>
					{@render cardBody(c, true)}
				</li>
			{/each}
		</ul>
	{/if}
</HudPanel>

<style>
	.bet {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		margin: 0 auto 12px;
		padding: 8px 10px 8px 18px;
		width: fit-content;
		border-radius: 999px;
		background: rgba(0, 0, 0, 0.35);
		border: 1px solid var(--hud-line);
	}
	.bet-label {
		font-size: 12px;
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

	/* centred rows: an incomplete last row sits in the middle */
	.cards {
		display: flex;
		flex-wrap: wrap;
		justify-content: center;
		gap: 14px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.cards > .card {
		flex: 0 1 214px;
		box-sizing: border-box;
	}
	@container hud (max-width: 599px) {
		.cards > .card {
			flex-basis: 100%;
		}
	}
	.card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 8px;
		padding: 18px 16px 16px;
		border-radius: 18px;
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.02));
		border: 1px solid var(--hud-line);
		text-align: center;
	}
	.card.active {
		border-color: var(--hud-accent);
		box-shadow: 0 0 0 3px var(--hud-accent-soft);
	}
	/* flex, not grid: a grid cell sizes to the picture, so a tall picture spilt over the title */
	.art {
		display: flex;
		align-items: center;
		justify-content: center;
		flex: none;
		width: var(--hud-bonus-art-w, 84px);
		height: var(--hud-bonus-art-h, 84px);
		border-radius: 22px;
		background: radial-gradient(circle at 50% 35%, var(--hud-accent-soft), transparent 70%);
		color: var(--hud-accent);
	}
	.art img {
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
	}
	.name {
		margin: 0;
		font-size: 15px;
		font-weight: 900;
		letter-spacing: 0.04em;
		text-transform: uppercase;
	}
	.desc {
		flex: 1;
		margin: 0;
		font-size: 13px;
		line-height: 1.45;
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
		background: var(--hud-accent);
	}
	.price {
		display: flex;
		align-items: baseline;
		gap: 8px;
		margin: 2px 0 4px;
		font-size: 22px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
	}
	.mult {
		font-size: 12px;
		font-weight: 700;
		color: var(--hud-muted);
	}
	.buy {
		width: 100%;
		min-height: 46px;
		border: 0;
		border-radius: 12px;
		background: var(--hud-accent);
		color: var(--hud-accent-ink);
		font: inherit;
		font-size: 14px;
		font-weight: 900;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		white-space: nowrap;
		cursor: pointer;
	}
	.buy:disabled {
		opacity: 0.35;
		cursor: not-allowed;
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
	.low,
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
	/* ---- the level slider (a grouped card) ---- */
	.ladder {
		--thumb: 26px;
		position: relative;
		width: 100%;
		padding-bottom: 18px;
	}
	.ladder input {
		display: block;
		width: 100%;
		height: var(--thumb);
		margin: 0;
		background: transparent;
		appearance: none;
		-webkit-appearance: none;
		touch-action: none;
		cursor: pointer;
	}
	.ladder input:disabled {
		cursor: inherit;
	}
	/* the track fills up to the knob */
	.ladder input::-webkit-slider-runnable-track {
		height: 6px;
		border-radius: 999px;
		background: linear-gradient(
			90deg,
			var(--hud-accent) calc(var(--at) / var(--steps) * 100%),
			rgba(255, 255, 255, 0.14) 0
		);
	}
	.ladder input::-moz-range-track {
		height: 6px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.14);
	}
	.ladder input::-moz-range-progress {
		height: 6px;
		border-radius: 999px;
		background: var(--hud-accent);
	}
	.ladder input::-webkit-slider-thumb {
		-webkit-appearance: none;
		width: var(--thumb);
		height: var(--thumb);
		margin-top: calc(3px - var(--thumb) / 2);
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.85);
		background: var(--hud-slider-thumb, radial-gradient(circle at 35% 30%, #fff, var(--hud-accent) 55%));
		background-size: cover;
		box-shadow: 0 0 0 4px var(--hud-accent-soft), 0 3px 8px rgba(0, 0, 0, 0.5);
		transition: transform 0.15s;
	}
	.ladder input::-moz-range-thumb {
		width: var(--thumb);
		height: var(--thumb);
		box-sizing: border-box;
		border-radius: 50%;
		border: 2px solid rgba(255, 255, 255, 0.85);
		background: var(--hud-slider-thumb, radial-gradient(circle at 35% 30%, #fff, var(--hud-accent) 55%));
		background-size: cover;
		box-shadow: 0 0 0 4px var(--hud-accent-soft), 0 3px 8px rgba(0, 0, 0, 0.5);
	}
	.ladder input:active::-webkit-slider-thumb {
		transform: scale(1.12);
	}
	.ladder input:focus-visible::-webkit-slider-thumb {
		outline: 2px solid var(--hud-text);
		outline-offset: 2px;
	}
	/* level labels, each under its stop (the knob's centre runs from thumb/2 to 100% - thumb/2) */
	.ticks {
		position: absolute;
		left: 0;
		right: 0;
		bottom: 0;
		height: 16px;
	}
	.ticks button {
		position: absolute;
		left: calc(var(--thumb) / 2 + (100% - var(--thumb)) * var(--i) / var(--steps));
		transform: translateX(-50%);
		padding: 0 2px;
		border: 0;
		background: none;
		font: inherit;
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.04em;
		color: var(--hud-muted);
		white-space: nowrap;
		cursor: pointer;
		transition: color 0.15s, transform 0.15s;
	}
	.ticks button:disabled {
		cursor: inherit;
	}
	.ticks button.lit {
		color: var(--hud-text);
	}
	.ticks button.on {
		color: var(--hud-accent);
		transform: translateX(-50%) scale(1.15);
	}

	/* ---- the wheel ---- */
	.wheel {
		--wheel-card-w: 230px;
		position: relative;
		height: calc(var(--hud-bonus-art-h, 84px) * 0.8 + 276px);
		perspective: 1100px;
		touch-action: pan-y;
		user-select: none;
		cursor: grab;
		outline: none;
		/* clip, not hidden: a hidden box can still be scrolled (by a drag), which slid the wheel off-centre */
		overflow: clip;
	}
	.wheel.dragging {
		cursor: grabbing;
	}
	.track {
		position: absolute;
		inset: 0;
		margin: 0;
		padding: 0;
		list-style: none;
		transform-style: preserve-3d;
		/* shrunk to fit the screen (refit) */
		transform: scale(var(--wheel-fit, 1));
		transform-origin: 50% 0;
	}
	.wheel-card {
		position: absolute;
		top: 4px;
		gap: 6px;
		padding: 14px 14px 12px;
		left: calc(50% - var(--wheel-card-w) / 2);
		width: var(--wheel-card-w);
		box-sizing: border-box;
		background: linear-gradient(180deg, #24202c, #15121b);
		box-shadow: 0 18px 40px rgba(0, 0, 0, 0.55);
		will-change: transform;
		backface-visibility: hidden;
	}
	/* the picture a little smaller on the wheel, so a tall card fits a short (landscape) panel */
	.wheel-card .art {
		width: calc(var(--hud-bonus-art-w, 84px) * 0.8);
		height: calc(var(--hud-bonus-art-h, 84px) * 0.8);
	}
	.wheel-card:not(.live) {
		cursor: pointer;
	}
	.wheel-card.live {
		border-color: var(--hud-accent);
		box-shadow:
			0 0 0 2px var(--hud-accent-soft),
			0 18px 50px rgba(0, 0, 0, 0.6),
			0 0 40px var(--hud-accent-soft);
	}
	.nav {
		position: absolute;
		top: 50%;
		z-index: 200;
		display: grid;
		place-items: center;
		width: 46px;
		height: 46px;
		margin-top: -23px;
		border-radius: 50%;
		border: 1px solid var(--hud-line);
		background: rgba(0, 0, 0, 0.6);
		color: var(--hud-text);
		cursor: pointer;
	}
	.nav.prev {
		left: 4px;
	}
	.nav.next {
		right: 4px;
	}
	/* the chevron points down: turn it to point left / right */
	.nav.prev :global(svg) {
		transform: rotate(90deg);
	}
	.nav.next :global(svg) {
		transform: rotate(-90deg);
	}
	.pips {
		display: flex;
		justify-content: center;
		gap: 7px;
		margin-top: 10px;
	}
	.pips button {
		width: 8px;
		height: 8px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.22);
		cursor: pointer;
		transition: transform 0.2s, background 0.2s;
	}
	.pips button.on {
		background: var(--hud-accent);
		transform: scale(1.4);
	}
	@container hud (max-width: 599px) {
		.wheel {
			--wheel-card-w: 200px;
		}
	}

	/* ---- the gallery: every card on one page; the open one enlarged over the others ---- */
	.gallery {
		position: relative;
	}
	.g-cards {
		display: grid;
		grid-template-columns: repeat(var(--g-cols, 4), var(--g-card-w, 150px));
		justify-content: center;
		gap: 12px;
		margin: 0;
		padding: 0;
		list-style: none;
	}
	.g-card {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 4px;
		min-width: 0;
	}
	.thumb {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 6px;
		width: 100%;
		padding: 0;
		border: 0;
		border-radius: 10px;
		background: none;
		color: inherit;
		font: inherit;
		cursor: pointer;
		transition: transform 0.18s ease-out, filter 0.18s;
	}
	.thumb:not(.poster) {
		padding: 12px 6px;
		border: 1px solid var(--hud-line);
		background: linear-gradient(180deg, rgba(255, 255, 255, 0.07), rgba(255, 255, 255, 0.02));
	}
	.thumb:not(.poster) .art {
		width: 70%;
		height: auto;
		aspect-ratio: 1;
	}
	.thumb:not(.poster) .name {
		font-size: 12px;
	}
	.thumb-img {
		display: block;
		width: 100%;
		height: auto;
		border-radius: 8px;
		filter: drop-shadow(0 8px 16px rgba(0, 0, 0, 0.55));
	}
	.thumb:hover,
	.thumb:focus-visible {
		transform: translateY(-3px) scale(1.04);
	}
	.thumb:focus-visible {
		outline: 2px solid var(--hud-accent);
		outline-offset: 3px;
	}
	.g-card.active .thumb-img,
	.g-card.active .thumb:not(.poster) {
		filter: drop-shadow(0 0 10px var(--hud-accent-soft)) drop-shadow(0 8px 16px rgba(0, 0, 0, 0.55));
		border-color: var(--hud-accent);
	}
	.g-price {
		margin: 0;
		font-size: 13px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		white-space: nowrap;
	}
	.pop-backdrop {
		position: absolute;
		inset: 0;
		z-index: 40;
		padding: 0;
		border: 0;
		background: rgba(0, 0, 0, 0.35);
		cursor: default;
	}
	.pop {
		position: absolute;
		z-index: 50;
		display: flex;
		align-items: flex-start;
		gap: 16px;
		box-sizing: border-box;
		padding: 14px 16px 14px 14px;
		overflow: auto;
		border-radius: 18px;
		border: 1px solid var(--hud-accent);
		background: linear-gradient(180deg, #24202c, #15121b);
		box-shadow:
			0 0 0 2px var(--hud-accent-soft),
			0 24px 60px rgba(0, 0, 0, 0.7),
			0 0 40px var(--hud-accent-soft);
		outline: none;
	}
	.pop-art {
		flex: 0 0 40%;
	}
	.pop-art .art {
		width: 100%;
		height: auto;
		aspect-ratio: 1;
	}
	.pop-info {
		display: flex;
		flex: 1;
		flex-direction: column;
		align-items: flex-start;
		gap: 8px;
		min-width: 0;
		padding-top: 4px;
		text-align: left;
	}
	.pop-info .name {
		padding-right: 28px; /* clear of the close button */
		font-size: 17px;
	}
	.pop-info .desc {
		flex: none;
		color: var(--hud-text);
		opacity: 0.85;
	}
	.pop-info .ladder {
		margin-top: 2px;
	}
	.pop-close {
		position: absolute;
		top: 8px;
		right: 8px;
		display: grid;
		place-items: center;
		width: 32px;
		height: 32px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.1);
		color: var(--hud-text);
		cursor: pointer;
	}
	/* narrow screens: a smaller picture beside the details, so the button stays in view */
	@container hud (max-width: 599px) {
		.pop {
			gap: 10px;
			padding: 10px 10px 10px 8px;
		}
		.pop-art {
			flex-basis: 32%;
		}
		.pop-info {
			gap: 6px;
		}
		.pop-info .name {
			font-size: 15px;
		}
		.pop-info .desc {
			font-size: 12px;
			line-height: 1.4;
		}
		.pop-info .price {
			font-size: 18px;
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.thumb {
			transition: none;
		}
		.thumb:hover,
		.thumb:focus-visible {
			transform: none;
		}
	}

	/* ---- poster cards: the picture is the card ---- */
	.card.poster {
		padding: 0 0 4px;
		gap: 6px;
		background: none;
		border: 0;
		box-shadow: none;
	}
	.poster-img {
		display: block;
		width: 100%;
		height: auto;
		border-radius: 10px;
		filter: drop-shadow(0 14px 26px rgba(0, 0, 0, 0.6));
	}
	/* posterLive: the painting drifts inside the card's window, under the frame */
	/* wheel cards are already positioned (absolute); grid cards need a box for the layers */
	.poster-stack {
		position: relative;
	}
	.poster-window {
		position: absolute;
		overflow: hidden;
		border-radius: 8%/5%;
		pointer-events: none;
	}
	.poster-picture {
		position: absolute;
		height: auto;
		max-width: none;
		transform-origin: 50% 45%;
		animation: poster-drift 16s ease-in-out infinite alternate;
	}
	.poster-frame {
		position: absolute;
		left: 0;
		top: 0;
		width: 100%;
		height: auto;
		pointer-events: none;
	}
	@keyframes poster-drift {
		0% {
			transform: scale(1.02) translate(0, 0);
		}
		50% {
			transform: scale(1.07) translate(-1.2%, -1.5%);
		}
		100% {
			transform: scale(1.04) translate(1.2%, 0.8%);
		}
	}
	@media (prefers-reduced-motion: reduce) {
		.poster-picture {
			animation: none;
			transform: scale(1.02);
		}
	}
	.card.poster.active .poster-img,
	.wheel-card.poster.live .poster-img {
		filter: drop-shadow(0 0 16px var(--hud-accent-soft)) drop-shadow(0 14px 26px rgba(0, 0, 0, 0.6));
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
</style>
