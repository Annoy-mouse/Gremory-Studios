<script lang="ts">
	import type { HudAdapter, HudBonus } from './types';
	import HudPanel from './HudPanel.svelte';
	import HudIcon from './HudIcon.svelte';
	import { gsap, dur } from './motion';

	type Props = {
		adapter: HudAdapter;
		onclose: () => void;
		returnFocus?: HTMLElement | null;
		/** 'grid': every card at once. 'wheel': one big card in the middle on a curved sliding track. */
		layout?: 'grid' | 'wheel';
	};
	const { adapter, onclose, returnFocus, layout = 'grid' }: Props = $props();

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
		const card = (e.currentTarget as HTMLElement).closest('.card');
		if (card) gsap.fromTo(card, { y: 0 }, { y: -6, duration: dur(0.12), yoyo: true, repeat: 1, ease: 'power2.out' });
		queueMicrotask(() => document.getElementById(`bonus-confirm-${b.id}`)?.focus());
	};
	const confirm = (b: HudBonus) => {
		adapter.buyBonus(b.id);
		confirming = null;
		onclose();
	};

	// ---- the wheel -------------------------------------------------------------------------------------
	// `pos` is the card in the middle (fractional while sliding). Each card sits at its distance from
	// it, wrapped round so the wheel has no end: the middle card faces you, the others step out to the
	// sides, tilt away, shrink and dim. Drag or swipe slides it; on release it settles on the nearest card.
	const bonuses = $derived(adapter.bonuses());
	const n = $derived(bonuses.length);
	let pos = $state(Math.max(0, adapter.bonuses().findIndex((b) => b.active)));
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
		if ((e.target as HTMLElement).closest('button')) return;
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
	const keys = (e: KeyboardEvent) => {
		if (e.key === 'ArrowLeft') (e.preventDefault(), go(-1));
		else if (e.key === 'ArrowRight') (e.preventDefault(), go(1));
	};
</script>

{#snippet cardBody(b: HudBonus, live: boolean)}
	<div class="art" aria-hidden="true">
		{#if b.icon}<img src={b.icon} alt="" draggable="false" />{:else}<HudIcon name="bonus" size={44} />{/if}
	</div>
	<h3 class="name">{b.title}</h3>
	<p class="desc">{b.description}</p>
	{#if b.volatility}
		<p class="vol">
			<span class="sr">Volatility {b.volatility} of 5</span>
			<span aria-hidden="true">Volatility</span>
			<span class="dots" aria-hidden="true">
				{#each [1, 2, 3, 4, 5] as d}<i class:on={d <= b.volatility}></i>{/each}
			</span>
		</p>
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
				{#each bonuses as b, i (b.id)}
					{@const live = i === current && Math.abs(offsetOf(i)) < 0.5}
					<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
					<li
						class="card wheel-card"
						class:active={b.active}
						class:live
						style={cardStyle(i)}
						aria-hidden={!live}
						aria-roledescription="slide"
						aria-label="{i + 1} of {n}: {b.title}"
						onclick={() => { if (!live && !drag?.moved) goToCard(i); }}
					>
						{@render cardBody(b, live)}
					</li>
				{/each}
			</ul>
			<button type="button" class="nav next" aria-label="Next bonus" onclick={() => go(1)}>
				<HudIcon name="chevron" size={22} />
			</button>
		</div>
		<div class="pips" aria-hidden="true">
			{#each bonuses as b, i (b.id)}
				<button type="button" tabindex="-1" class:on={i === current} onclick={() => goToCard(i)}></button>
			{/each}
		</div>
	{:else}
		<ul class="cards" aria-label="Bonus features">
			{#each bonuses as b (b.id)}
				<li class="card" class:active={b.active} data-stagger>
					{@render cardBody(b, true)}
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
	/* ---- the wheel ---- */
	.wheel {
		--wheel-card-w: 230px;
		position: relative;
		height: calc(var(--hud-bonus-art-h, 84px) * 0.8 + 232px);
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

	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
</style>
