<script lang="ts">
	import type { HudAdapter, HudBonus } from './types';
	import HudPanel from './HudPanel.svelte';
	import HudIcon from './HudIcon.svelte';
	import { gsap, dur } from './motion';

	type Props = { adapter: HudAdapter; onclose: () => void; returnFocus?: HTMLElement | null };
	const { adapter, onclose, returnFocus }: Props = $props();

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
</script>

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

	<ul class="cards" aria-label="Bonus features">
		{#each adapter.bonuses() as b (b.id)}
			<li class="card" class:active={b.active} data-stagger>
				<div class="art" aria-hidden="true">
					{#if b.icon}<img src={b.icon} alt="" />{:else}<HudIcon name="bonus" size={44} />{/if}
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

				{#if b.active}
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
			</li>
		{/each}
	</ul>
</HudPanel>

<style>
	.bet {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 12px;
		margin: 0 auto 18px;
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
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
</style>
