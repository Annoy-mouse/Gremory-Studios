<script lang="ts">
	// Autoplay's pop-up: pick the rounds, then the spin tile (which reads START) begins. The stop limits fold out below.
	import type { HudAdapter } from './types';
	import HudPop from './HudPop.svelte';

	type Props = { adapter: HudAdapter; onclose: () => void; returnFocus?: HTMLElement | null };
	const { adapter, onclose, returnFocus }: Props = $props();

	const ROUNDS = [10, 25, 50, 100, 500, Infinity];
	const LIMIT_PRESETS = [10, 25, 50, 100];
	type LimitChoice = number | 'none' | 'custom'; // number = multiple of bet

	// the player's last choices, kept for this session
	const store = globalThis as { __gremoryHudAutoplay?: Record<string, unknown> };
	const saved = store.__gremoryHudAutoplay ?? {};
	let rounds = $state<number>(ROUNDS.includes(saved.rounds as number) ? (saved.rounds as number) : 10);
	let stopOnFeature = $state<boolean>((saved.stopOnFeature as boolean) ?? false);
	let loss = $state<LimitChoice>((saved.loss as LimitChoice) ?? 'none');
	let lossCustom = $state<string>((saved.lossCustom as string) ?? '');
	let single = $state<LimitChoice>((saved.single as LimitChoice) ?? 'none');
	let singleCustom = $state<string>((saved.singleCustom as string) ?? '');
	const limited = $derived(loss !== 'none' || single !== 'none' || stopOnFeature);
	let limits = $state(!!saved.limited);

	$effect(() => {
		store.__gremoryHudAutoplay = { rounds, stopOnFeature, loss, lossCustom, single, singleCustom, limited };
	});

	const caps = $derived(adapter.capabilities());
	const bet = $derived(adapter.bet() * adapter.spinCostMultiplier());

	const parse = (s: string) => {
		const v = Number(String(s).replace(/[^0-9.]/g, ''));
		return Number.isFinite(v) && v > 0 ? v : null;
	};
	const resolve = (c: LimitChoice, custom: string) =>
		c === 'none' ? null : c === 'custom' ? parse(custom) : (c as number) * bet;

	const lossAmount = $derived(resolve(loss, lossCustom));
	const singleAmount = $derived(resolve(single, singleCustom));
	const lossError = $derived(
		loss === 'custom'
			? parse(lossCustom) === null
				? 'Enter an amount'
				: parse(lossCustom)! < bet
					? `At least one spin (${adapter.format(bet)})`
					: ''
			: '',
	);
	const singleError = $derived(
		single === 'custom' && parse(singleCustom) === null ? 'Enter an amount' : '',
	);

	export const canStart = () => adapter.isIdle() && !adapter.insufficientBalance() && !lossError && !singleError;
	/** called by the spin tile */
	export const start = () => {
		if (!canStart()) {
			if (lossError || singleError) limits = true;
			return;
		}
		adapter.startAutoplay({ rounds, lossLimit: lossAmount, singleWinLimit: singleAmount, stopOnFeature: caps.stopOnFeature && stopOnFeature });
		onclose();
	};
	const pick = (fn: () => void) => {
		fn();
		adapter.soundPress?.();
	};
</script>

{#snippet limit(title: string, kind: string, value: LimitChoice, set: (v: LimitChoice) => void)}
	<div class="h">{title}</div>
	<div class="chips four" role="radiogroup" aria-label={title}>
		{#each ['none', ...LIMIT_PRESETS, 'custom'] as LimitChoice[] as v (v)}
			<button
				type="button"
				role="radio"
				aria-checked={value === v}
				aria-label={typeof v === 'number' ? `${kind} ${adapter.format(v * bet)}` : undefined}
				onclick={() => pick(() => set(v))}>{v === 'none' ? 'Off' : v === 'custom' ? 'Set' : `${v}×`}</button
			>
		{/each}
	</div>
{/snippet}

<HudPop label="Autoplay" at="spin" {onclose} {returnFocus}>
	<div class="t">Auto play<br />rounds</div>
	<div class="chips" role="radiogroup" aria-label="Number of rounds">
		{#each ROUNDS as r (r)}
			<button type="button" role="radio" aria-checked={rounds === r} aria-label={r === Infinity ? 'Until stopped' : `${r} rounds`} onclick={() => pick(() => (rounds = r))}
				>{r === Infinity ? '∞' : r}</button
			>
		{/each}
	</div>
	<button type="button" class="more" class:set={limited} aria-expanded={limits} onclick={() => pick(() => (limits = !limits))}>Stop limits{limited ? ' on' : ''}</button>
	{#if limits}
		{@render limit('Loss limit', 'Stop after losing', loss, (v) => (loss = v))}
		{#if loss === 'custom'}
			<input inputmode="decimal" placeholder="Amount" aria-label="Loss limit amount" bind:value={lossCustom} aria-invalid={!!lossError} />
			{#if lossError}<p role="status">{lossError}</p>{/if}
		{/if}
		{@render limit('Single win limit', 'Stop when one win reaches', single, (v) => (single = v))}
		{#if single === 'custom'}
			<input inputmode="decimal" placeholder="Amount" aria-label="Single win limit amount" bind:value={singleCustom} aria-invalid={!!singleError} />
			{#if singleError}<p role="status">{singleError}</p>{/if}
		{/if}
		{#if caps.stopOnFeature}
			<div class="chips one"><button type="button" role="switch" aria-checked={stopOnFeature} onclick={() => pick(() => (stopOnFeature = !stopOnFeature))}>Stop on a bonus: {stopOnFeature ? 'on' : 'off'}</button></div>
		{/if}
	{/if}
</HudPop>

<style>
	.t,
	.h {
		font-family: var(--gh-font);
		font-weight: var(--hud-title-weight, 900);
		text-transform: uppercase;
	}
	.t {
		margin-bottom: 10px;
		font-size: calc(23px * var(--gh-font-k, 1));
		line-height: 1.02;
		text-align: center;
	}
	.h {
		margin: 10px 0 6px;
		font-size: calc(15px * var(--gh-font-k, 1));
		line-height: 1.1;
		text-align: center;
	}
	.chips {
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 7px;
	}
	.chips.one {
		grid-template-columns: 1fr;
		margin-top: 10px;
	}
	.chips button {
		height: 38px;
		padding: 0;
		border: 3px solid #fff;
		border-radius: 13px;
		background: rgba(8, 7, 10, 0.6);
		color: #fff;
		/* numbers in the plain font: display lettering is hard to read this small */
		font-size: 18px;
		font-weight: 900;
		line-height: 1;
		cursor: pointer;
	}
	.chips.four button,
	.chips.one button {
		height: 32px;
		font-size: 15px;
	}
	.chips button:hover {
		background: rgba(255, 255, 255, 0.2);
	}
	.chips button[aria-checked='true'] {
		background: var(--gh-tile);
		color: var(--gh-tile-ink);
	}
	.more {
		display: block;
		margin: 9px auto -4px;
		padding: 5px 10px;
		border: 0;
		background: none;
		color: #fff;
		font-family: inherit;
		font-size: 14px;
		font-weight: 800;
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}
	.more.set {
		color: #ffcf4a;
	}
	input {
		box-sizing: border-box;
		width: 100%;
		height: 36px;
		margin-top: 7px;
		padding: 0 12px;
		border: 3px solid #fff;
		border-radius: 11px;
		background: #08070a;
		color: #fff;
		font: inherit;
		font-size: 16px;
		font-weight: 700;
	}
	p {
		margin: 5px 0 0;
		color: #ffcf4a;
		font-size: 13px;
		font-weight: 700;
		text-align: center;
	}
</style>
