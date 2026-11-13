<script lang="ts">
	import type { HudAdapter, HudAutoplayOptions } from './types';
	import HudPanel from './HudPanel.svelte';
	import HudChips from './HudChips.svelte';
	import HudSwitch from './HudSwitch.svelte';
	import HudIcon from './HudIcon.svelte';

	type Props = { adapter: HudAdapter; onclose: () => void; returnFocus?: HTMLElement | null };
	const { adapter, onclose, returnFocus }: Props = $props();

	const ROUNDS = [10, 25, 50, 100, 250, 500, 1000, Infinity];
	const LIMIT_PRESETS = [10, 25, 50, 100];
	type LimitChoice = number | 'none' | 'custom'; // number = multiple of bet

	// remember the player's last choices for this session
	const saved = (globalThis as { __gremoryHudAutoplay?: Record<string, unknown> }).__gremoryHudAutoplay ?? {};
	let mode = $state<'quick' | 'limits'>((saved.mode as 'quick' | 'limits') ?? 'quick');
	let rounds = $state<number>((saved.rounds as number) ?? 10);
	let stopOnFeature = $state<boolean>((saved.stopOnFeature as boolean) ?? false);
	let loss = $state<LimitChoice>((saved.loss as LimitChoice) ?? 'none');
	let lossCustom = $state<string>((saved.lossCustom as string) ?? '');
	let single = $state<LimitChoice>((saved.single as LimitChoice) ?? 'none');
	let singleCustom = $state<string>((saved.singleCustom as string) ?? '');

	$effect(() => {
		(globalThis as { __gremoryHudAutoplay?: unknown }).__gremoryHudAutoplay = {
			mode, rounds, stopOnFeature, loss, lossCustom, single, singleCustom,
		};
	});

	const caps = $derived(adapter.capabilities());
	const bet = $derived(adapter.bet() * adapter.spinCostMultiplier());

	const limitOptions = (kind: string) => [
		{ value: 'none' as LimitChoice, label: 'No limit' },
		...LIMIT_PRESETS.map((m) => ({
			value: m as LimitChoice,
			label: `${m}×`,
			ariaLabel: `${kind} ${m} times the bet, ${adapter.format(m * bet)}`,
		})),
		{ value: 'custom' as LimitChoice, label: 'Custom' },
	];

	const parse = (s: string) => {
		const v = Number(String(s).replace(/[^0-9.]/g, ''));
		return Number.isFinite(v) && v > 0 ? v : null;
	};
	const resolve = (c: LimitChoice, custom: string) =>
		c === 'none' ? null : c === 'custom' ? parse(custom) : (c as number) * bet;

	const lossAmount = $derived(mode === 'limits' ? resolve(loss, lossCustom) : null);
	const singleAmount = $derived(mode === 'limits' ? resolve(single, singleCustom) : null);
	const lossError = $derived(
		mode === 'limits' && loss === 'custom'
			? parse(lossCustom) === null
				? 'Enter an amount'
				: parse(lossCustom)! < bet
					? `At least one spin (${adapter.format(bet)})`
					: ''
			: '',
	);
	const singleError = $derived(
		mode === 'limits' && single === 'custom' && parse(singleCustom) === null ? 'Enter an amount' : '',
	);

	const summary = $derived.by(() => {
		const parts = [rounds === Infinity ? 'Spins until you stop it' : `Spins ${rounds} times`];
		const stops: string[] = [];
		if (lossAmount) stops.push(`you lose ${adapter.format(lossAmount)}`);
		if (singleAmount) stops.push(`one win reaches ${adapter.format(singleAmount)}`);
		if (stopOnFeature) stops.push('a feature triggers');
		if (stops.length) parts.push(`or stops early if ${stops.join(', or ')}`);
		return parts.join(', ') + '.';
	});

	const canStart = $derived(adapter.isIdle() && !adapter.insufficientBalance() && !lossError && !singleError);

	const start = () => {
		if (!canStart) return;
		const options: HudAutoplayOptions = {
			rounds,
			lossLimit: lossAmount,
			singleWinLimit: singleAmount,
			stopOnFeature: caps.stopOnFeature && stopOnFeature,
		};
		adapter.startAutoplay(options);
		onclose();
	};
</script>

<HudPanel id="hud-autoplay" title="Autoplay" align="right" {onclose} {returnFocus}>
	{#snippet header()}
		<div class="seg" role="tablist" aria-label="Autoplay settings">
			<button type="button" role="tab" aria-selected={mode === 'quick'} onclick={() => (mode = 'quick')}>Quick</button>
			<button type="button" role="tab" aria-selected={mode === 'limits'} onclick={() => (mode = 'limits')}>Limits</button>
		</div>
	{/snippet}

	<div class="group" data-stagger>
		<h3 class="label" id="ap-rounds">Number of spins</h3>
		<HudChips
			label="Number of spins"
			columns={4}
			options={ROUNDS.map((r) => ({ value: r, label: r === Infinity ? '∞' : String(r), ariaLabel: r === Infinity ? 'Until stopped' : `${r} spins` }))}
			value={rounds}
			onchange={(v) => (rounds = v)}
		/>
	</div>

	{#if caps.stopOnFeature}
		<div class="group" data-stagger>
			<HudSwitch
				label="Stop on feature"
				description="Stop when free spins or a bonus triggers"
				checked={stopOnFeature}
				onchange={(v) => (stopOnFeature = v)}
			>
				{#snippet icon()}<HudIcon name="bonus" size={18} />{/snippet}
			</HudSwitch>
		</div>
	{/if}

	{#if mode === 'limits'}
		<div class="group" data-stagger>
			<h3 class="label">Loss limit</h3>
			<HudChips label="Loss limit" columns={3} options={limitOptions('Stop after losing')} value={loss} onchange={(v) => (loss = v)} />
			{#if loss === 'custom'}
				<label class="custom">
					<span class="sr">Custom loss limit amount</span>
					<input
						inputmode="decimal"
						placeholder="Amount"
						bind:value={lossCustom}
						aria-invalid={!!lossError}
						aria-describedby="ap-loss-err"
						data-autofocus
					/>
				</label>
				<p id="ap-loss-err" class="err" role="status">{lossError}</p>
			{/if}
		</div>

		<div class="group" data-stagger>
			<h3 class="label">Single win limit</h3>
			<HudChips label="Single win limit" columns={3} options={limitOptions('Stop when one win reaches')} value={single} onchange={(v) => (single = v)} />
			{#if single === 'custom'}
				<label class="custom">
					<span class="sr">Custom single win limit amount</span>
					<input inputmode="decimal" placeholder="Amount" bind:value={singleCustom} aria-invalid={!!singleError} aria-describedby="ap-single-err" />
				</label>
				<p id="ap-single-err" class="err" role="status">{singleError}</p>
			{/if}
		</div>
	{/if}

	{#snippet footer()}
		<p class="summary" aria-live="polite">{summary}</p>
		<button type="button" class="start" disabled={!canStart} onclick={start}>
			<HudIcon name="autoplay" size={22} />
			<span>Start autoplay</span>
		</button>
		{#if adapter.insufficientBalance()}
			<p class="err" role="alert">Your balance is too low for this bet.</p>
		{/if}
	{/snippet}
</HudPanel>

<style>
	.seg {
		display: flex;
		padding: 3px;
		border-radius: 999px;
		background: rgba(255, 255, 255, 0.07);
	}
	.seg button {
		min-width: 64px;
		height: 30px;
		padding: 0 12px;
		border: 0;
		border-radius: 999px;
		background: none;
		color: var(--hud-muted);
		font: inherit;
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.06em;
		text-transform: uppercase;
		cursor: pointer;
	}
	.seg button[aria-selected='true'] {
		background: var(--hud-accent);
		color: var(--hud-accent-ink);
	}
	.group + .group {
		margin-top: 18px;
		padding-top: 16px;
		border-top: 1px solid var(--hud-line);
	}
	.label {
		margin: 0 0 10px;
		font-size: 12px;
		font-weight: 800;
		letter-spacing: 0.1em;
		text-transform: uppercase;
		color: var(--hud-accent);
	}
	.custom input {
		width: 100%;
		height: 44px;
		margin-top: 10px;
		padding: 0 14px;
		border-radius: 12px;
		border: 1px solid var(--hud-line);
		background: rgba(0, 0, 0, 0.35);
		color: var(--hud-text);
		font: inherit;
		font-size: 16px;
		font-weight: 700;
		box-sizing: border-box;
	}
	.custom input[aria-invalid='true'] {
		border-color: var(--hud-danger);
	}
	.err {
		min-height: 1em;
		margin: 6px 0 0;
		font-size: 12px;
		color: var(--hud-danger);
	}
	.err:empty {
		display: none;
	}
	.summary {
		margin: 0 0 12px;
		font-size: 13px;
		line-height: 1.4;
		color: var(--hud-muted);
	}
	.start {
		display: flex;
		align-items: center;
		justify-content: center;
		gap: 10px;
		width: 100%;
		height: 52px;
		border: 0;
		border-radius: 14px;
		background: var(--hud-accent);
		color: var(--hud-accent-ink);
		font: inherit;
		font-size: 15px;
		font-weight: 900;
		letter-spacing: 0.08em;
		text-transform: uppercase;
		cursor: pointer;
		box-shadow: 0 8px 24px var(--hud-glow);
	}
	.start:disabled {
		opacity: 0.4;
		box-shadow: none;
		cursor: not-allowed;
	}
	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
	}
</style>
