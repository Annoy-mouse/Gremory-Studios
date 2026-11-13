<script lang="ts">
	// Gremory Studios slot HUD. Reusable across titles: give it an adapter (engine or demo), a theme and the title's
	// game info. It is an HTML overlay that sits above the game canvas; only its controls take pointer events.
	import { onMount } from 'svelte';

	import type { HudAdapter, HudGameInfo, HudTheme } from './types';
	import { resolveTheme, themeStyle, type HudThemeName } from './themes';
	import { gsap, dur, pressPop, countTo, prefersReducedMotion, fitText } from './motion';
	import HudIcon from './HudIcon.svelte';
	import PanelMenu from './PanelMenu.svelte';
	import PanelAutoplay from './PanelAutoplay.svelte';
	import PanelBet from './PanelBet.svelte';
	import PanelBonus from './PanelBonus.svelte';
	import PanelInfo from './PanelInfo.svelte';
	import PanelHistory from './PanelHistory.svelte';
	import gremoryCrest from './assets/gremory-crest.png';

	type Panel = 'menu' | 'autoplay' | 'bet' | 'bonus' | 'info' | 'history' | null;
	type Props = {
		adapter: HudAdapter;
		info?: HudGameInfo;
		theme?: HudThemeName | HudTheme;
		/** Space / Enter spins when no control has focus. Turn off if the game already binds the spacebar. */
		keyboardSpin?: boolean;
		/** open a panel on mount (Storybook / tests) */
		initialPanel?: Panel;
		/** image used as the spin button (any transparent PNG/SVG; it is tinted with the theme's glyph colour). Defaults to the Gremory crest. */
		crest?: string;
	};
	const { adapter, info, theme = 'gremoryGold', keyboardSpin = true, initialPanel = null, crest = gremoryCrest }: Props = $props();

	const t = $derived(resolveTheme(theme));
	const caps = $derived(adapter.capabilities());
	const spinState = $derived(adapter.spinState());
	const idle = $derived(adapter.isIdle());
	const autoplay = $derived(adapter.autoplayRemaining());
	const autoRunning = $derived(autoplay !== 0);

	let panel = $state<Panel>(initialPanel);
	let opener = $state<HTMLElement | null>(null);
	const open = (p: Exclude<Panel, null>, e?: Event) => {
		opener = (e?.currentTarget as HTMLElement) ?? (document.activeElement as HTMLElement);
		panel = panel === p ? null : p;
		adapter.soundPress?.();
	};
	const close = () => (panel = null);

	// ---- bet stepping ----
	const options = $derived(adapter.betOptions());
	const betIndex = $derived.by(() => {
		const b = adapter.bet();
		const exact = options.findIndex((v) => Math.abs(v - b) < 1e-9);
		return exact >= 0 ? exact : options.findIndex((v) => v > b) - 1;
	});
	const canBet = $derived(idle && !autoRunning);
	const stepBet = (d: 1 | -1, e: Event) => {
		const next = options[Math.max(0, Math.min(options.length - 1, betIndex + d))];
		if (next === undefined || !canBet) return;
		adapter.setBet(next);
		adapter.soundPress?.();
		pressPop(e.currentTarget as Element, 0.86);
		if (betValueEl) gsap.fromTo(betValueEl, { y: d > 0 ? 6 : -6, opacity: 0.4 }, { y: 0, opacity: 1, duration: dur(0.22), ease: 'power2.out' });
	};

	// ---- spin, with duplicate-press protection ----
	let lastPress = 0;
	const spinLabel = $derived(
		spinState === 'stop' || spinState === 'stop_disabled'
			? autoRunning
				? 'Stop autoplay'
				: 'Stop'
			: adapter.insufficientBalance()
				? 'Spin (balance too low)'
				: 'Spin',
	);
	const spinDisabled = $derived(spinState === 'spin_disabled' || spinState === 'stop_disabled');
	const pressSpin = () => {
		const now = performance.now();
		if (now - lastPress < 300 || spinDisabled) return;
		lastPress = now;
		if (spinBtn) pressPop(spinBtn, 0.9);
		if (spinBurst && idle && !prefersReducedMotion())
			gsap.fromTo(spinBurst, { scale: 0.9, opacity: 0.9 }, { scale: 1.65, opacity: 0, duration: 0.6, ease: 'power2.out' });
		if (autoRunning) adapter.stopAutoplay();
		else adapter.spin();
	};

	// ---- live announcements for screen readers ----
	let announce = $state('');
	let lastWin = 0;
	$effect(() => {
		const w = adapter.win();
		if (w > lastWin && w > 0) announce = `You won ${adapter.format(w)}`;
		lastWin = w;
	});
	let wasAuto = false;
	$effect(() => {
		if (wasAuto && !autoRunning) announce = 'Autoplay stopped';
		if (!wasAuto && autoRunning) announce = autoplay === Infinity ? 'Autoplay started' : `Autoplay started, ${autoplay} spins`;
		wasAuto = autoRunning;
	});

	// ---- animated win readout ----
	let shownWin = $state(0);
	let winTween: gsap.core.Tween | undefined;
	$effect(() => {
		const target = adapter.win();
		winTween?.kill();
		if (target <= 0) {
			shownWin = 0;
			return;
		}
		winTween = countTo(shownWin, target, (v) => (shownWin = v), Math.min(1.4, 0.4 + target / (adapter.bet() * 20 || 1)));
		if (winEl) gsap.fromTo(winEl, { scale: 1.12 }, { scale: 1, duration: dur(0.5), ease: 'back.out(2)' });
	});

	// ---- elements + animations ----
	let root: HTMLElement;
	let spinBtn: HTMLButtonElement;
	let spinIcon: SVGElement | HTMLElement;
	let betValueEl: HTMLElement;
	let winEl: HTMLElement;
	let ring: SVGCircleElement;
	let spinTween: gsap.core.Tween | undefined;
	let sheenTween: gsap.core.Tween | undefined;
	let spinBurst: HTMLElement;
	let spinSheen: HTMLElement;
	let spinFace: HTMLElement;

	// spin animation: wind-up -> accelerate -> steady spin with a light sweeping the rim -> overshoot landing
	$effect(() => {
		const playing = !idle;
		const turbo = adapter.turbo();
		if (!spinIcon) return;
		if (prefersReducedMotion()) return;
		if (playing && !spinTween) {
			const period = turbo ? 0.42 : 0.7;
			gsap.killTweensOf(spinIcon);
			const wind = gsap.to(spinIcon, { rotation: '-=40', duration: 0.12, ease: 'power2.in' });
			spinTween = gsap.to(spinIcon, { rotation: '+=360', duration: period, ease: 'none', repeat: -1, paused: true });
			wind.eventCallback('onComplete', () => {
				if (!spinTween) return;
				spinTween.timeScale(0.15).play();
				gsap.to(spinTween, { timeScale: 1, duration: 0.45, ease: 'power2.in' });
			});
			if (spinSheen) {
				gsap.to(spinSheen, { opacity: 1, duration: 0.2 });
				sheenTween = gsap.to(spinSheen, { rotation: '+=360', duration: period * 1.6, ease: 'none', repeat: -1 });
			}
		} else if (!playing && spinTween) {
			const t = spinTween;
			spinTween = undefined;
			t.kill();
			const r = Number(gsap.getProperty(spinIcon, 'rotation')) || 0;
			// land upright on the next whole turn (the crest has a top)
			gsap.to(spinIcon, { rotation: Math.ceil((r + 90) / 360) * 360, duration: 0.8, ease: 'back.out(1.5)' });
			if (spinFace) gsap.fromTo(spinFace, { scale: 0.94 }, { scale: 1, duration: 0.6, ease: 'elastic.out(1, 0.45)', delay: 0.18 });
			sheenTween?.kill();
			sheenTween = undefined;
			if (spinSheen) gsap.to(spinSheen, { opacity: 0, duration: 0.35 });
		}
	});

	// autoplay progress ring
	const RING = 2 * Math.PI * 21;
	$effect(() => {
		if (!ring) return;
		const total = adapter.autoplayTotal();
		const frac = !autoRunning ? 0 : autoplay === Infinity || !total ? 1 : autoplay / total;
		gsap.to(ring, { strokeDashoffset: RING * (1 - frac), duration: dur(0.4), ease: 'power2.out' });
	});

	// keyboard: Space / Enter spins when nothing interactive has focus and no panel is open
	const onWindowKey = (e: KeyboardEvent) => {
		if (!keyboardSpin || !caps.spacebar || panel) return;
		if (e.code !== 'Space' && e.code !== 'Enter') return;
		const el = document.activeElement as HTMLElement | null;
		if (el && el !== document.body && el.closest('button, input, select, textarea, a, [role="dialog"]')) return;
		e.preventDefault();
		if (!e.repeat) pressSpin();
	};

	onMount(() => {
		const ctx = gsap.context(() => {
			gsap.from(root.querySelector('.dock'), { y: 40, opacity: 0, duration: dur(0.5), ease: 'power3.out' });
		}, root);
		return () => {
			ctx.revert();
			spinTween?.kill();
			sheenTween?.kill();
			winTween?.kill();
		};
	});
</script>

<svelte:window onkeydown={onWindowKey} />

<div class="hud" bind:this={root} style={themeStyle(t)} data-theme={t.name}>
	<div class="frame">
	<div class="sr" aria-live="polite" aria-atomic="true">{announce}</div>

	<div class="dock" role="toolbar" aria-label="Game controls">
		<!-- bonus -->
		{#if caps.buyBonus && adapter.bonuses().length}
			<button
				type="button"
				class="bonus"
				aria-label="Bonus"
				aria-haspopup="dialog"
				aria-expanded={panel === 'bonus'}
				disabled={!idle || autoRunning}
				onclick={(e) => open('bonus', e)}
			>
				<!-- graffiti-style "BONUS": tilted, bouncing letters, dark outline, raised shadow, theme-colour fill, drips -->
				<svg class="tag" viewBox="0 0 168 56" aria-hidden="true">
					<defs>
						<linearGradient id="tag-fill-{t.name}" x1="0" y1="0" x2="0" y2="1">
							<stop offset="0" style="stop-color: color-mix(in srgb, var(--hud-accent) 55%, #fff)" />
							<stop offset="0.5" style="stop-color: var(--hud-accent)" />
							<stop offset="1" style="stop-color: color-mix(in srgb, var(--hud-accent) 65%, #000)" />
						</linearGradient>
					</defs>
					<!-- paint drips: tapered necks ending in glossy beads; slowly stretch, a drop falls now and then -->
					<g class="drips">
						<g class="drip d1" style="transform-origin: 37px 37px">
							<path d="M33.8 37 C33.8 40 35.9 42 35.9 47.8 A3.04 3.04 0 1 0 38.1 47.8 C38.1 42 40.2 40 40.2 37 Z" fill="url(#tag-fill-{t.name})" />
							<ellipse class="gloss" cx="35.9" cy="47.9" rx="0.97" ry="1.37" />
						</g>
						<g class="drip d2" style="transform-origin: 88px 39px">
							<path d="M84.4 39 C84.4 42 86.7 44 86.7 53.8 A3.42 3.42 0 1 0 89.3 53.8 C89.3 44 91.6 42 91.6 39 Z" fill="url(#tag-fill-{t.name})" />
							<ellipse class="gloss" cx="86.8" cy="53.8" rx="1.09" ry="1.54" />
						</g>
						<g class="drip d3" style="transform-origin: 115px 40px">
							<path d="M112.4 40 C112.4 43 114.1 45 114.1 45.8 A2.47 2.47 0 1 0 115.9 45.8 C115.9 45 117.6 43 117.6 40 Z" fill="url(#tag-fill-{t.name})" />
							<ellipse class="gloss" cx="114.1" cy="46.1" rx="0.79" ry="1.11" />
						</g>
						<g class="drip d4" style="transform-origin: 137px 38px">
							<path d="M134.0 38 C134.0 41 135.9 43 135.9 47.8 A2.85 2.85 0 1 0 138.1 47.8 C138.1 43 140.0 41 140.0 38 Z" fill="url(#tag-fill-{t.name})" />
							<ellipse class="gloss" cx="136.0" cy="47.9" rx="0.91" ry="1.28" />
						</g>
						<circle class="drop drop-a" cx="88" cy="55.5" r="2.4" fill="url(#tag-fill-{t.name})" />
						<circle class="drop drop-b" cx="37" cy="50" r="2" fill="url(#tag-fill-{t.name})" />
						<!-- stray splatter -->
						<circle class="splat" cx="62" cy="47" r="1.3" fill="url(#tag-fill-{t.name})" />
						<circle class="splat" cx="150" cy="44" r="1" fill="url(#tag-fill-{t.name})" />
					</g>
					<!-- raised shadow -->
					<text class="tag-shadow" x="84" y="42" text-anchor="middle" rotate="-9 6 -5 8 -6" dy="0 -3 4 -4 3">BONUS</text>
					<!-- outline + fill -->
					<text class="tag-text" x="82" y="39" text-anchor="middle" rotate="-9 6 -5 8 -6" dy="0 -3 4 -4 3" fill="url(#tag-fill-{t.name})">BONUS</text>
					<!-- highlight -->
					<text class="tag-shine" x="82" y="39" text-anchor="middle" rotate="-9 6 -5 8 -6" dy="0 -3 4 -4 3">BONUS</text>
				</svg>
			</button>
		{/if}

		<!-- menu -->
		<button
			type="button"
			class="icon-btn menu"
			aria-label="Menu"
			aria-haspopup="dialog"
			aria-expanded={panel === 'menu'}
			onclick={(e) => open('menu', e)}
		>
			<HudIcon name="menu" size={24} />
		</button>

		<div class="info">
		<!-- readouts -->
		<div class="readout balance" class:low={adapter.insufficientBalance()}>
			<span class="r-label" id="hud-balance-label">Balance</span>
			<output class="r-value" aria-labelledby="hud-balance-label" use:fitText>{adapter.format(adapter.balance())}</output>
		</div>
		<div class="readout win" class:has-win={shownWin > 0}>
			<span class="r-label" id="hud-win-label">Win</span>
			<output class="r-value" aria-labelledby="hud-win-label" bind:this={winEl} use:fitText>{adapter.format(shownWin)}</output>
		</div>

		<!-- bet -->
		<div class="bet" role="group" aria-label="Bet">
			<button type="button" class="step" aria-label="Lower bet" disabled={!canBet || betIndex <= 0} onclick={(e) => stepBet(-1, e)}>
				<HudIcon name="minus" size={18} />
			</button>
			<button
				type="button"
				class="bet-value"
				aria-label="Bet {adapter.format(adapter.bet())}, choose bet"
				aria-haspopup="dialog"
				aria-expanded={panel === 'bet'}
				disabled={!canBet}
				onclick={(e) => open('bet', e)}
			>
				<span class="r-label">Bet</span>
				<span class="r-value" bind:this={betValueEl} use:fitText>{adapter.format(adapter.bet())}</span>
			</button>
			<button type="button" class="step" aria-label="Raise bet" disabled={!canBet || betIndex >= options.length - 1} onclick={(e) => stepBet(1, e)}>
				<HudIcon name="plus" size={18} />
			</button>
		</div>

		</div>

		<!-- spin -->
		<div class="spin-slot">
			<button
				bind:this={spinBtn}
				type="button"
				class="spin"
				class:stopping={spinState.startsWith('stop')}
				class:low={adapter.insufficientBalance() && idle}
				aria-label={spinLabel}
				aria-keyshortcuts={keyboardSpin && caps.spacebar ? 'Space' : undefined}
				disabled={spinDisabled}
				onclick={pressSpin}
			>
				<span class="spin-burst" aria-hidden="true" bind:this={spinBurst}></span>
				<span class="spin-ring" aria-hidden="true"></span>
				<span class="spin-sheen" aria-hidden="true" bind:this={spinSheen}></span>
				<span class="spin-face" aria-hidden="true" bind:this={spinFace}>
					{#if autoRunning}
						<span class="auto-count">{autoplay === Infinity ? '∞' : autoplay}</span>
						<HudIcon name="stop" size={18} class="auto-stop" />
					{/if}
				</span>
				{#if !autoRunning}
					<!-- the button is the Gremory pentagram; the theme colour glows behind it -->
					<span class="spin-icon" aria-hidden="true" bind:this={spinIcon}><span class="crest" style="--crest: url({crest})"></span></span>
				{/if}
			</button>
		</div>

		<!-- autoplay -->
		{#if caps.autoplay}
			<button
				type="button"
				class="icon-btn round autoplay"
				class:running={autoRunning}
				aria-label={autoRunning ? `Autoplay running, ${autoplay === Infinity ? 'until stopped' : `${autoplay} spins left`}. Stop autoplay` : 'Autoplay settings'}
				aria-haspopup={autoRunning ? undefined : 'dialog'}
				aria-expanded={autoRunning ? undefined : panel === 'autoplay'}
				disabled={!autoRunning && !idle}
				onclick={(e) => (autoRunning ? adapter.stopAutoplay() : open('autoplay', e))}
			>
				<svg class="ring" viewBox="0 0 48 48" aria-hidden="true">
					<circle cx="24" cy="24" r="21" class="ring-track" />
					<circle bind:this={ring} cx="24" cy="24" r="21" class="ring-fill" stroke-dasharray={RING} stroke-dashoffset={RING} />
				</svg>
				<HudIcon name={autoRunning ? 'close' : 'autoplay'} size={22} />
			</button>
		{/if}

		<!-- turbo -->
		{#if caps.turbo}
			<button
				type="button"
				class="icon-btn round turbo"
				aria-label="Turbo"
				aria-pressed={adapter.turbo()}
				onclick={(e) => {
					adapter.setTurbo(!adapter.turbo());
					pressPop(e.currentTarget as Element, 0.85);
				}}
			>
				<HudIcon name="turbo" size={22} />
			</button>
		{/if}
	</div>

	{#if panel === 'menu'}
		<PanelMenu {adapter} hasInfo={!!info} onclose={close} returnFocus={opener} onopen={(p) => (panel = p)} />
	{:else if panel === 'autoplay'}
		<PanelAutoplay {adapter} onclose={close} returnFocus={opener} />
	{:else if panel === 'bet'}
		<PanelBet {adapter} onclose={close} returnFocus={opener} />
	{:else if panel === 'bonus'}
		<PanelBonus {adapter} onclose={close} returnFocus={opener} />
	{:else if panel === 'info' && info}
		<PanelInfo {adapter} {info} onclose={close} returnFocus={opener} />
	{:else if panel === 'history'}
		<PanelHistory {adapter} onclose={close} returnFocus={opener} />
	{/if}
	</div>
</div>

<style>
	.frame {
		position: absolute;
		inset: 0;
		/* geometry: every size derives from these (set inside the container so container queries can change them) */
		--hud-bar-h: 68px;
		--hud-ctl: 44px;
		--hud-spin: 92px;
		--hud-gap: 12px;
		--hud-dock-w: min(1000px, calc(100% - 24px));
		/* how far the spin button pokes out below the bar */
		--hud-lift: max(0px, calc((var(--hud-spin) - var(--hud-bar-h)) / 2));
		--hud-safe-b: env(safe-area-inset-bottom, 0px);
		--hud-safe-t: env(safe-area-inset-top, 0px);
	}
	.hud {
		position: absolute;
		inset: 0;
		z-index: 40;
		pointer-events: none;
		container: hud / inline-size;
		color: var(--hud-text);
		font-family: var(--hud-font, 'proxima-nova', 'Segoe UI', system-ui, -apple-system, sans-serif);
		-webkit-font-smoothing: antialiased;
		-webkit-tap-highlight-color: transparent;
	}
	.hud :global(button) {
		font-family: inherit;
	}
	.hud :global(:focus-visible) {
		outline: 3px solid var(--hud-accent);
		outline-offset: 3px;
	}

	/* ---------- dock ---------- */
	.dock {
		position: absolute;
		left: 50%;
		bottom: calc(var(--hud-gap) + var(--hud-lift) + var(--hud-safe-b));
		translate: -50% 0;
		width: var(--hud-dock-w);
		height: var(--hud-bar-h);
		box-sizing: border-box;
		display: grid;
		grid-template-columns: auto auto minmax(110px, max-content) minmax(110px, max-content) minmax(0, 1fr) auto var(--hud-spin) auto auto;
		grid-template-areas: 'bonus menu bal win . bet spin autoplay turbo';
		align-items: center;
		column-gap: 12px;
		padding: 0 12px;
		border-radius: 22px;
		background: var(--hud-surface);
		backdrop-filter: blur(16px) saturate(1.3);
		-webkit-backdrop-filter: blur(16px) saturate(1.3);
		border: 1px solid color-mix(in srgb, var(--hud-neon) 45%, transparent);
		box-shadow:
			0 18px 40px rgba(0, 0, 0, 0.5),
			0 0 0 1px color-mix(in srgb, var(--hud-neon) 18%, transparent),
			0 0 28px color-mix(in srgb, var(--hud-neon) 32%, transparent),
			0 0 70px color-mix(in srgb, var(--hud-neon) 16%, transparent),
			inset 0 0 22px color-mix(in srgb, var(--hud-neon) 10%, transparent),
			inset 0 1px 0 rgba(255, 255, 255, 0.07);
		pointer-events: auto;
	}
	/* neon tube along the top edge */
	.dock::after {
		content: '';
		position: absolute;
		left: 22px;
		right: 22px;
		top: -1px;
		height: 2px;
		border-radius: 2px;
		background: linear-gradient(90deg, transparent, var(--hud-neon) 18%, color-mix(in srgb, var(--hud-neon) 60%, #fff) 50%, var(--hud-neon) 82%, transparent);
		box-shadow: 0 0 8px var(--hud-neon), 0 0 18px color-mix(in srgb, var(--hud-neon) 60%, transparent);
		pointer-events: none;
		z-index: 1;
	}

	button {
		-webkit-user-select: none;
		user-select: none;
		touch-action: manipulation;
	}
	button:disabled {
		cursor: not-allowed;
	}

	/* ---------- bonus: just the word, graffiti style ---------- */
	.bonus {
		grid-area: bonus;
		position: relative;
		height: calc(var(--hud-ctl) + 10px);
		width: 124px;
		margin: 0 -4px;
		padding: 0;
		border: 0;
		background: none;
		cursor: pointer;
		filter: drop-shadow(0 0 5px color-mix(in srgb, var(--hud-neon) 75%, transparent))
			drop-shadow(0 0 14px color-mix(in srgb, var(--hud-neon) 35%, transparent));
		transition:
			transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1),
			filter 0.2s;
	}
	.bonus:hover:not(:disabled) {
		transform: rotate(-3deg) scale(1.06);
		filter: drop-shadow(0 0 8px var(--hud-neon)) drop-shadow(0 0 20px color-mix(in srgb, var(--hud-neon) 55%, transparent));
	}
	.bonus:active:not(:disabled) {
		transform: rotate(2deg) scale(0.94);
	}
	.bonus:disabled {
		filter: grayscale(0.85) brightness(0.55);
	}
	.bonus:disabled .drip,
	.bonus:disabled .drop {
		animation: none;
	}
	.tag {
		display: block;
		width: 100%;
		height: 100%;
		overflow: visible;
	}
	.tag text {
		font-family: 'Arial Black', 'Arial Rounded MT Bold', Impact, 'Segoe UI Black', system-ui, sans-serif;
		font-size: 33px;
		font-weight: 900;
		letter-spacing: -1px;
		paint-order: stroke fill;
		stroke-linejoin: round;
	}
	.tag-shadow {
		fill: #050407;
		stroke: #050407;
		stroke-width: 7px;
	}
	.tag-text {
		stroke: #0c0a10;
		stroke-width: 6px;
	}
	/* a thin bright edge along the top of each letter */
	.tag-shine {
		fill: none;
		stroke: rgba(255, 255, 255, 0.55);
		stroke-width: 1px;
		transform: translate(-0.6px, -0.8px);
	}
	.drips path,
	.drips .drop,
	.drips .splat {
		stroke: #0c0a10;
		stroke-width: 1.3px;
		paint-order: stroke fill;
	}
	.drips .gloss {
		fill: rgba(255, 255, 255, 0.75);
	}
	.drip {
		animation: drip-stretch 5s ease-in-out infinite;
	}
	.d2 {
		animation-duration: 6.2s;
		animation-delay: -1.5s;
	}
	.d3 {
		animation-duration: 4.4s;
		animation-delay: -3s;
	}
	.d4 {
		animation-duration: 5.6s;
		animation-delay: -0.7s;
	}
	@keyframes drip-stretch {
		0%,
		100% {
			transform: scaleY(1);
		}
		50% {
			transform: scaleY(1.18);
		}
	}
	.drop {
		opacity: 0;
		animation: drop-fall 6.2s ease-in infinite;
	}
	.drop-b {
		animation-duration: 5s;
		animation-delay: 2.4s;
	}
	@keyframes drop-fall {
		0%,
		62% {
			opacity: 0;
			transform: translateY(0) scale(0.6);
		}
		70% {
			opacity: 1;
			transform: translateY(0) scale(1);
		}
		100% {
			opacity: 0;
			transform: translateY(16px) scale(0.9);
		}
	}

	/* ---------- icon buttons ---------- */
	.icon-btn {
		position: relative;
		display: grid;
		place-items: center;
		width: var(--hud-ctl);
		height: var(--hud-ctl);
		padding: 0;
		border: 1px solid var(--hud-line);
		border-radius: 14px;
		background: rgba(255, 255, 255, 0.06);
		color: var(--hud-text);
		cursor: pointer;
		transition: background 0.15s, color 0.15s, border-color 0.15s;
	}
	.icon-btn:hover:not(:disabled) {
		background: rgba(255, 255, 255, 0.12);
	}
	.icon-btn:disabled {
		opacity: 0.4;
	}
	.icon-btn.round {
		border-radius: 50%;
	}
	.menu {
		grid-area: menu;
	}
	.menu[aria-expanded='true'] {
		background: var(--hud-accent-soft);
		border-color: var(--hud-accent);
	}
	.autoplay {
		grid-area: autoplay;
	}
	.turbo {
		grid-area: turbo;
	}
	.turbo[aria-pressed='true'] {
		background: var(--hud-accent);
		border-color: var(--hud-accent);
		color: var(--hud-accent-ink);
		box-shadow: 0 0 0 1px var(--hud-neon), 0 0 14px var(--hud-neon), 0 0 30px color-mix(in srgb, var(--hud-neon) 50%, transparent);
	}
	.ring {
		position: absolute;
		inset: -3px;
		width: calc(100% + 6px);
		height: calc(100% + 6px);
		rotate: -90deg;
		pointer-events: none;
	}
	.ring-track {
		fill: none;
		stroke: transparent;
		stroke-width: 3;
	}
	.ring-fill {
		fill: none;
		stroke: var(--hud-neon);
		filter: drop-shadow(0 0 4px var(--hud-neon));
		stroke-width: 3;
		stroke-linecap: round;
	}
	.autoplay.running {
		border-color: transparent;
		background: var(--hud-accent-soft);
	}

	/* readouts + bet: part of the dock grid on wide screens, their own row on phones */
	.info {
		display: contents;
	}

	/* ---------- readouts ---------- */
	.readout {
		display: flex;
		flex-direction: column;
		justify-content: center;
		gap: 3px;
		min-width: 0;
		padding: 0 18px 0 16px;
		border-left: 1px solid var(--hud-line);
	}
	.balance {
		grid-area: bal;
	}
	.win {
		grid-area: win;
	}
	.r-label {
		font-size: 11px;
		font-weight: 800;
		letter-spacing: 0.14em;
		line-height: 1;
		text-transform: uppercase;
		color: var(--hud-muted);
	}
	.r-value {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		font-size: clamp(15px, 1.7cqi, 20px);
		font-weight: 800;
		line-height: 1.1;
		font-variant-numeric: tabular-nums;
		letter-spacing: 0.01em;
		transform-origin: left center;
	}
	.balance.low .r-value {
		color: var(--hud-danger);
	}
	.win.has-win .r-value {
		color: var(--hud-accent);
		text-shadow: 0 0 10px var(--hud-neon), 0 0 22px color-mix(in srgb, var(--hud-neon) 50%, transparent);
	}

	/* ---------- bet ---------- */
	.bet {
		grid-area: bet;
		display: flex;
		align-items: center;
		gap: 4px;
		height: calc(var(--hud-ctl) + 6px);
		padding: 0 4px;
		border-radius: 16px;
		background: rgba(0, 0, 0, 0.35);
		border: 1px solid var(--hud-line);
	}
	.step {
		display: grid;
		place-items: center;
		width: 36px;
		height: 36px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: rgba(255, 255, 255, 0.08);
		color: var(--hud-text);
		cursor: pointer;
		flex: none;
	}
	.step:hover:not(:disabled) {
		background: rgba(255, 255, 255, 0.16);
	}
	.step:disabled {
		opacity: 0.3;
	}
	.bet-value {
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: center;
		gap: 3px;
		min-width: 92px;
		height: 100%;
		padding: 0 6px;
		border: 0;
		border-radius: 10px;
		background: none;
		color: var(--hud-text);
		cursor: pointer;
	}
	.bet-value .r-value {
		transform-origin: center;
	}
	.bet-value:disabled {
		cursor: default;
	}
	.bet-value:disabled .r-value {
		opacity: 0.7;
	}

	/* ---------- spin: breaks out of the bar evenly above and below ---------- */
	.spin-slot {
		grid-area: spin;
		position: relative;
		z-index: 2; /* above the dock's neon edge line */
		width: var(--hud-spin);
		height: 100%;
	}
	.spin {
		position: absolute;
		left: 50%;
		top: 50%;
		width: var(--hud-spin);
		height: var(--hud-spin);
		translate: -50% -50%;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: var(--hud-accent-ink);
		cursor: pointer;
	}
	/* no bezel: the pentagram's own ring is the button's edge */
	.spin-ring {
		display: none;
	}
	.spin-burst {
		position: absolute;
		inset: 0;
		border-radius: 50%;
		border: 3px solid var(--hud-neon);
		box-shadow: 0 0 16px var(--hud-neon), inset 0 0 16px color-mix(in srgb, var(--hud-neon) 60%, transparent);
		opacity: 0;
		pointer-events: none;
	}
	/* a band of light that sweeps round the pentagram's ring while a round plays */
	.spin-sheen {
		position: absolute;
		inset: 0;
		z-index: 1;
		border-radius: 50%;
		background: conic-gradient(from 0deg, transparent 0deg, rgba(255, 255, 255, 0) 250deg, rgba(255, 255, 255, 0.95) 320deg, transparent 360deg);
		-webkit-mask: radial-gradient(circle, transparent calc(50% - 7px), #000 calc(50% - 6px), #000 calc(50% - 2px), transparent calc(50% - 1px));
		mask: radial-gradient(circle, transparent calc(50% - 7px), #000 calc(50% - 6px), #000 calc(50% - 2px), transparent calc(50% - 1px));
		opacity: 0;
		pointer-events: none;
		mix-blend-mode: screen;
	}
	/* the theme colour behind the pentagram: a deep disc with a neon bloom */
	.spin-face {
		position: absolute;
		inset: 5%;
		display: grid;
		place-items: center;
		border-radius: 50%;
		background: radial-gradient(
			circle at 50% 42%,
			color-mix(in srgb, var(--hud-accent) 92%, #000) 0%,
			color-mix(in srgb, var(--hud-accent) 74%, #000) 60%,
			color-mix(in srgb, var(--hud-accent) 52%, #000) 100%
		);
		color: var(--hud-text);
		box-shadow:
			0 0 16px color-mix(in srgb, var(--hud-neon) 55%, transparent),
			0 0 40px color-mix(in srgb, var(--hud-neon) 28%, transparent),
			inset 0 0 18px color-mix(in srgb, var(--hud-accent) 45%, transparent);
	}
	.spin:not(:disabled):not(.stopping) .spin-face {
		animation: spin-breathe 3.2s ease-in-out infinite;
	}
	@keyframes spin-breathe {
		0%,
		100% {
			box-shadow:
				0 0 12px color-mix(in srgb, var(--hud-neon) 45%, transparent),
				0 0 30px color-mix(in srgb, var(--hud-neon) 22%, transparent),
				inset 0 0 16px color-mix(in srgb, var(--hud-accent) 40%, transparent);
		}
		50% {
			box-shadow:
				0 0 22px color-mix(in srgb, var(--hud-neon) 70%, transparent),
				0 0 56px color-mix(in srgb, var(--hud-neon) 38%, transparent),
				inset 0 0 22px color-mix(in srgb, var(--hud-accent) 60%, transparent);
		}
	}
	/* mid-round the colour burns brightest */
	.spin.stopping .spin-face {
		box-shadow:
			0 0 26px var(--hud-neon),
			0 0 64px color-mix(in srgb, var(--hud-neon) 50%, transparent),
			inset 0 0 26px color-mix(in srgb, var(--hud-accent) 70%, transparent);
	}
	/* the pentagram itself, filling the whole button */
	.spin-icon {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		color: var(--hud-glyph);
		filter: drop-shadow(0 0 1.5px rgba(0, 0, 0, 0.95)) drop-shadow(0 0 2px rgba(0, 0, 0, 0.6))
			drop-shadow(0 0 5px color-mix(in srgb, currentColor 55%, transparent));
		transition: color 0.18s ease;
		pointer-events: none;
	}
	/* the crest image, tinted with the glyph colour (the image is used as a mask) */
	.crest {
		display: block;
		width: 100%;
		height: 100%;
		background: currentColor;
		-webkit-mask: var(--crest) center / contain no-repeat;
		mask: var(--crest) center / contain no-repeat;
	}
	/* pressed or mid-round: the crest lights up in its active colour */
	.spin:active:not(:disabled) .spin-icon,
	.spin.stopping .spin-icon {
		color: var(--hud-glyph-active);
	}
	.spin:hover:not(:disabled) .spin-face {
		filter: brightness(1.12);
	}
	/* stopping not allowed right now */
	.spin.stopping:disabled .spin-face,
	.spin.stopping:disabled .spin-icon {
		filter: brightness(0.7);
	}
	.spin:disabled {
		cursor: not-allowed;
	}
	.spin:not(.stopping):disabled .spin-face,
	.spin:not(.stopping):disabled .spin-icon {
		filter: grayscale(0.85) brightness(0.6);
	}
	.spin.low:disabled .spin-face {
		box-shadow: 0 0 0 3px var(--hud-danger);
	}
	.auto-count {
		font-size: 26px;
		font-weight: 900;
		font-variant-numeric: tabular-nums;
		line-height: 1;
	}
	.spin-face :global(.auto-stop) {
		position: absolute;
		bottom: 14px;
		opacity: 0.7;
	}

	/* ---------- tablet ---------- */
	@container hud (max-width: 899px) {
		.frame {
			--hud-spin: 84px;
		}
		.dock {
			column-gap: 8px;
			padding: 0 10px;
		}
		.bonus {
			width: 108px;
		}
		.readout {
			padding-left: 10px;
		}
		.bet-value {
			min-width: 80px;
		}
	}

	/* ---------- phones (portrait): two rows ---------- */
	@container hud (max-width: 599px) {
		.frame {
			--hud-bar-h: 142px;
			--hud-spin: 80px;
			--hud-ctl: 46px;
			--hud-gap: 8px;
			--hud-dock-w: calc(100% - 16px);
		}
		.dock {
			grid-template-columns: minmax(0, 1fr) auto var(--hud-spin) auto minmax(0, 1fr);
			grid-template-rows: 52px 1fr;
			grid-template-areas:
				'info info info info info'
				'menu autoplay spin turbo bonus';
			column-gap: 8px;
			row-gap: 0;
			padding: 6px 10px 8px;
			border-radius: 20px;
		}
		.readout {
			padding-left: 0;
			border-left: 0;
		}
		.win {
			padding-left: 10px;
			border-left: 1px solid var(--hud-line);
		}
		.r-value {
			font-size: clamp(13px, 4.2cqi, 16px);
		}
		.bet {
			height: 44px;
		}
		.bet {
			gap: 2px;
			padding: 0 3px;
		}
		.bet-value {
			min-width: 0;
			width: 70px;
			padding: 0 2px;
		}
		.step {
			width: 30px;
			height: 30px;
		}
		.win {
			padding-right: 4px;
		}
		.balance {
			padding-right: 4px;
		}
		.menu {
			justify-self: start;
		}
		.info {
			grid-area: info;
			display: grid;
			grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr) auto;
			align-items: center;
			column-gap: 10px;
			min-width: 0;
		}
		.balance,
		.win,
		.bet {
			grid-area: auto;
		}
		/* phones: the tag shrinks to fit its slot */
		.bonus {
			width: 58px;
			height: var(--hud-ctl);
			margin: 0;
		}
		.bonus {
			justify-self: end;
		}
		.autoplay {
			justify-self: end;
			margin-right: 6px;
		}
		.turbo {
			justify-self: start;
			margin-left: 6px;
		}
		.spin-slot {
			align-self: stretch;
		}
		.dock::before {
			content: '';
			position: absolute;
			left: 12px;
			right: 12px;
			top: 58px;
			height: 1px;
			background: var(--hud-line);
		}
	}
	@container hud (max-width: 359px) {
		.step {
			width: 28px;
			height: 28px;
		}
		.bet-value {
			min-width: 64px;
		}
	}

	/* ---------- short landscape screens (phones on their side) ---------- */
	@media (max-height: 500px) and (orientation: landscape) {
		.frame {
			--hud-bar-h: 56px;
			--hud-ctl: 40px;
			--hud-spin: 74px;
			--hud-gap: 8px;
		}
		.r-value {
			font-size: 15px;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bonus,
		.icon-btn {
			transition: none;
		}
		.drip,
		.drop {
			animation: none !important;
		}

		.spin .spin-face {
			animation: none !important;
		}
	}

	.sr {
		position: absolute;
		width: 1px;
		height: 1px;
		overflow: hidden;
		clip: rect(0 0 0 0);
		white-space: nowrap;
	}
</style>
