<script lang="ts" module>
	// Santa Paws title / loading screen: shown after the Gremory Studios ident while the game loads, then "press
	// anywhere to play". Built from crisp full-size layers (not one flattened picture), so it stays sharp at any size:
	//   - the village background (src/assets/background/village.webp) with snow falling
	//   - the studio's Santa Paws logo (src/assets/title/logo.webp)
	//   - two clean feature cards: the 1000x Multiplier Wild bauble with MULTIPLIER WILDS 2x - 1,000x, and MAX WIN
	//     91,500x - lettering in the icy gold of the logo and the big win signs (art/title/build_title_art.py)
	//   - a candy-cane loading bar whose stripes roll smoothly and whose fill eases to the progress
	//   - a VERY HIGH volatility warning in the bottom right corner
	// Figures from README-MATH.md: Multiplier Wilds 2x to 1,000x, max win 91,500x the bet, base game volatility very
	// high (SD 31.3x the bet).

	const rand = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

	const SNOW = (() => {
		const r = rand(11);
		return Array.from({ length: 70 }, () => ({
			left: r() * 100,
			size: 2 + r() * 5,
			dur: 8 + r() * 9,
			delay: -r() * 16,
			sway: 10 + r() * 40,
			blur: r() < 0.3 ? 1.2 : 0,
			alpha: 0.45 + r() * 0.5,
		}));
	})();
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';

	import villageUrl from '../assets/background/village.webp?url';
	import logoUrl from '../assets/title/logo.webp?url';
	import baubleUrl from '../assets/title/bauble.webp?url';
	import tMultiplierUrl from '../assets/title/t_multiplier.webp?url';
	import tMaxwinUrl from '../assets/title/t_maxwin.webp?url';
	import lilitaUrl from '../assets/fonts/lilita-one-latin-400-normal.woff?url';
	import { assetBytes } from '../game/assetBytes';

	type Props = {
		/** 0-100 */
		progress: number;
		loaded: boolean;
		onpress: () => void;
	};
	const props: Props = $props();

	let leaving = $state(false);
	/** the bar's fill, easing smoothly towards the real progress */
	let shown = $state(0);
	const target = $derived(props.loaded ? 100 : Math.max(0, Math.min(100, props.progress)));

	const press = () => {
		if (!props.loaded || leaving) return;
		leaving = true;
		props.onpress();
	};

	onMount(() => {
		// from the bytes, not a url(): the build inlines the font as a data: URL, and Stake's Content Security Policy
		// blocks data: fonts (font-src). A FontFace made from an ArrayBuffer is not a font load, so it is allowed.
		assetBytes(lilitaUrl)
			.then((bytes) => new FontFace('SantaPawsLilita', bytes).load())
			.then((f) => document.fonts.add(f))
			.catch(() => {});

		let raf = 0;
		let last = performance.now();
		const ease = () => {
			const now = performance.now();
			const dt = Math.min(0.1, (now - last) / 1000);
			last = now;
			shown += (target - shown) * (1 - Math.exp(-dt * 4));
			if (Math.abs(target - shown) < 0.05) shown = target;
			raf = requestAnimationFrame(ease);
		};
		raf = requestAnimationFrame(ease);

		const onKey = (e: KeyboardEvent) => {
			if (e.code === 'Space' || e.code === 'Enter') press();
		};
		window.addEventListener('keydown', onKey);
		return () => {
			window.removeEventListener('keydown', onKey);
			cancelAnimationFrame(raf);
		};
	});
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="title" class:leaving class:ready={props.loaded} role="button" tabindex="-1" onclick={press} out:fade|global={{ duration: 450 }}>
	<img class="bg" src={villageUrl} alt="" draggable="false" />
	<div class="shade" aria-hidden="true"></div>

	<div class="snow" aria-hidden="true">
		{#each SNOW as f}
			<span style="left:{f.left}%;width:{f.size}px;height:{f.size}px;opacity:{f.alpha};--dur:{f.dur}s;--delay:{f.delay}s;--sway:{f.sway}px;filter:blur({f.blur}px)"></span>
		{/each}
	</div>

	<div class="layout">
		<img class="logo" src={logoUrl} alt="Santa Paws" draggable="false" />

		<div class="features">
			<div class="card multiplier" style="--i:0">
				<img class="bauble" src={baubleUrl} alt="" draggable="false" />
				<div class="words">
					<img class="label" src={tMultiplierUrl} alt="Multiplier Wilds" draggable="false" />
					<span class="value"><span class="num">2</span><span class="x">×</span><span class="dash">–</span><span class="num">1,000</span><span class="x">×</span></span>
				</div>
			</div>
			<div class="card maxwin" style="--i:1">
				<div class="words">
					<img class="label short" src={tMaxwinUrl} alt="Max win" draggable="false" />
					<span class="value short"><span class="num">91,500</span><span class="x">×</span></span>
				</div>
			</div>
		</div>

		<div class="footer">
			<div class="cane" role="progressbar" aria-valuenow={Math.round(target)} aria-valuemin={0} aria-valuemax={100} aria-label="Loading">
				<div class="tube">
					<div class="fill" style="width:{Math.max(3, shown)}%">
						<div class="stripes"></div>
						<div class="shine"></div>
					</div>
				</div>
				<div class="cap left"></div>
				<div class="cap right"></div>
			</div>
			{#if props.loaded}
				<div class="press">PRESS ANYWHERE TO PLAY</div>
			{:else}
				<div class="loading">LOADING {Math.round(shown)}%</div>
			{/if}
		</div>
	</div>

	<div class="volatility" role="note" aria-label="Volatility: very high">
		<div class="v-icon" aria-hidden="true">
			<svg viewBox="0 0 24 24"><path d="M12 2.5 22.5 20.5H1.5Z" /><rect x="11" y="8.5" width="2" height="6.5" rx="1" /><circle cx="12" cy="17.6" r="1.25" /></svg>
		</div>
		<div class="v-text">
			<div class="v-label">VOLATILITY</div>
			<div class="v-value">VERY HIGH</div>
		</div>
		<div class="v-bars" aria-hidden="true">
			{#each [0, 1, 2, 3, 4] as i}
				<span style="--h:{40 + i * 15}%;--d:{i * 0.08}s"></span>
			{/each}
		</div>
	</div>
</div>

<style lang="scss">
	$font: 'SantaPawsLilita', 'Arial Black', 'Arial Rounded MT Bold', system-ui, sans-serif;
	$navy: #0d1846;
	/* one candy stripe period along the bar (45deg stripes 16 px + 16 px) */
	$period: 45.255px;

	.title {
		position: absolute;
		inset: 0;
		z-index: 50;
		overflow: hidden;
		background: #0a1033;
		font-family: $font;
		color: #fff;
		user-select: none;
		outline: none;
		animation: title-in 0.6s ease-out both;

		&.ready {
			cursor: pointer;
		}
		&.leaving {
			pointer-events: none;
		}
	}

	.bg {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		object-fit: cover;
		object-position: center 35%;
	}
	/* a calm, even darkening so the logo and the cards read cleanly */
	.shade {
		position: absolute;
		inset: 0;
		background:
			radial-gradient(ellipse 70% 60% at 50% 45%, rgba(8, 14, 48, 0.18), rgba(8, 14, 48, 0.55)),
			linear-gradient(rgba(8, 14, 48, 0.35), rgba(8, 14, 48, 0) 35%, rgba(8, 14, 48, 0) 70%, rgba(8, 14, 48, 0.5));
	}
	.snow span {
		position: absolute;
		top: -12px;
		border-radius: 50%;
		background: #fff;
		animation: fall var(--dur) linear var(--delay) infinite;
	}

	/* everything centred in one column */
	.layout {
		position: absolute;
		inset: 0;
		display: flex;
		flex-direction: column;
		align-items: center;
		justify-content: space-between;
		padding: 3vh 4vw 6vh;
		pointer-events: none;
	}

	.logo {
		width: min(62vw, 980px, 115vh);
		height: auto;
		filter: drop-shadow(0 14px 24px rgba(4, 8, 30, 0.6));
		animation:
			logo-in 0.9s cubic-bezier(0.34, 1.56, 0.64, 1) 0.1s both,
			logo-float 5s ease-in-out 1s infinite;
	}

	/* two clean cards: deep navy glass in a fine gold rim (like the logo's gold and navy) */
	.features {
		display: flex;
		align-items: stretch;
		justify-content: center;
		gap: clamp(16px, 3vw, 48px);
		width: min(88vw, 1100px);
		margin-top: -2vh;
	}
	.card {
		position: relative;
		flex: 1 1 0;
		display: flex;
		align-items: center;
		justify-content: center;
		min-height: clamp(110px, 20vh, 210px);
		padding: clamp(10px, 2vh, 22px) clamp(14px, 2vw, 32px);
		border-radius: 26px;
		border: 3px solid transparent;
		background:
			linear-gradient(160deg, rgba(30, 52, 128, 0.88), rgba(10, 18, 58, 0.92)) padding-box,
			linear-gradient(180deg, #fff3b8, #f2b934 45%, #a8640a) border-box;
		box-shadow:
			0 0 0 4px rgba(13, 24, 70, 0.85),
			0 18px 40px rgba(2, 6, 26, 0.55),
			inset 0 1px 0 rgba(255, 255, 255, 0.35),
			inset 0 0 40px rgba(110, 170, 255, 0.16);
		animation: card-in 0.8s cubic-bezier(0.34, 1.56, 0.64, 1) calc(0.55s + var(--i) * 0.15s) both;
	}
	.words {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: clamp(4px, 1vh, 10px);
		width: 100%;
	}
	.label {
		width: 78%;
		height: auto;
		filter: drop-shadow(0 3px 2px rgba(0, 0, 0, 0.35));
	}
	.words {
		container-type: inline-size;
	}
	/* the figures are live text: crisp at any size. A clean gold face, a fine dark-amber edge and a soft lift */
	.value {
		display: flex;
		align-items: baseline;
		justify-content: center;
		gap: 0.04em;
		font-family: $font;
		font-size: 17cqi;
		line-height: 1.05;
		letter-spacing: 0.01em;
		white-space: nowrap;
		color: #ffd75a;
		background: linear-gradient(180deg, #fffbe6 0%, #ffe48a 30%, #ffc531 58%, #f09a12 100%);
		-webkit-background-clip: text;
		background-clip: text;
		-webkit-text-fill-color: transparent;
		filter: drop-shadow(0 0 0.6px #5c2c02) drop-shadow(0 0 0.6px #5c2c02) drop-shadow(0 0.05em 0 #8a4706)
			drop-shadow(0 0.1em 0.12em rgba(0, 0, 0, 0.45)) drop-shadow(0 0 0.3em rgba(255, 196, 70, 0.28));
	}
	.value .x {
		font-size: 0.8em;
	}
	.value .dash {
		margin: 0 0.18em;
		font-size: 0.8em;
	}
	.label.short {
		width: 42%;
	}
	.value.short {
		font-size: 21cqi;
	}
	/* the multiplier card: the bauble hangs over its left side, the words take the rest */
	.card.multiplier {
		padding-left: clamp(96px, 12.5vw, 200px);
	}
	.bauble {
		position: absolute;
		left: clamp(-30px, -1.6vw, -10px);
		top: 50%;
		height: 118%;
		width: auto;
		transform: translateY(-58%) rotate(-6deg);
		transform-origin: 50% 0;
		filter: drop-shadow(0 10px 14px rgba(0, 0, 0, 0.5)) drop-shadow(0 0 18px rgba(120, 255, 230, 0.35));
		animation: bauble-swing 3.6s ease-in-out infinite;
	}

	/* the candy-cane loading bar, then press to play */
	.footer {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 12px;
		width: min(52vw, 620px);
	}
	.cane {
		position: relative;
		width: 100%;
		height: clamp(22px, 2.6vw, 32px);
	}
	.tube {
		position: absolute;
		inset: 0 15px;
		border-radius: 999px;
		background: linear-gradient(#0b1440, #1b2766);
		box-shadow:
			0 0 0 3px #fff,
			0 0 0 6px #b0151c,
			0 10px 20px rgba(0, 0, 0, 0.45),
			inset 0 3px 6px rgba(0, 0, 0, 0.6);
		overflow: hidden;
	}
	.fill {
		position: relative;
		height: 100%;
		border-radius: 999px;
		overflow: hidden;
		box-shadow: inset -3px 0 4px rgba(0, 0, 0, 0.25);
	}
	/* the stripes roll on the GPU: a transform of exactly one stripe period, seamless */
	.stripes {
		position: absolute;
		top: 0;
		bottom: 0;
		left: calc(-1 * #{$period});
		width: calc(100% + 2 * #{$period});
		background: repeating-linear-gradient(-45deg, #e3212b 0 16px, #fff7f2 16px 32px);
		animation: candy 0.8s linear infinite;
		will-change: transform;
	}
	.shine {
		position: absolute;
		inset: 0;
		background: linear-gradient(rgba(255, 255, 255, 0.55), rgba(255, 255, 255, 0.05) 42%, rgba(0, 0, 0, 0) 60%, rgba(0, 0, 0, 0.22));
	}
	.cap {
		position: absolute;
		top: 50%;
		width: clamp(26px, 3vw, 38px);
		height: clamp(26px, 3vw, 38px);
		border-radius: 50%;
		transform: translateY(-50%);
		background: radial-gradient(circle at 35% 30%, #fff6c2, #ffd23f 45%, #b06a00 100%);
		box-shadow: 0 0 0 3px #5a0a0d, 0 4px 8px rgba(0, 0, 0, 0.4);

		&::after {
			content: '';
			position: absolute;
			inset: 30%;
			border-radius: 50%;
			background: radial-gradient(circle at 35% 30%, #ff9a9a, #d81f26 60%, #6a0a0d);
		}
		&.left {
			left: -4px;
		}
		&.right {
			right: -4px;
		}
	}
	.loading,
	.press {
		letter-spacing: 3px;
		text-shadow: 0 2px 0 $navy, 0 0 12px rgba(0, 0, 0, 0.6);
	}
	.loading {
		font-size: clamp(13px, 1.6vw, 19px);
	}
	.press {
		font-size: clamp(15px, 2vw, 26px);
		white-space: nowrap;
		padding: 8px 26px;
		border-radius: 999px;
		border: 2px solid transparent;
		background:
			linear-gradient(rgba(16, 28, 84, 0.9), rgba(8, 14, 48, 0.92)) padding-box,
			linear-gradient(180deg, #fff3b8, #f2b934 45%, #a8640a) border-box;
		box-shadow: 0 8px 18px rgba(0, 0, 0, 0.4);
		animation: press-pulse 1.4s ease-in-out infinite;
	}

	/* the volatility warning, bottom right */
	.volatility {
		position: absolute;
		right: clamp(10px, 2vw, 32px);
		bottom: clamp(10px, 2.4vh, 30px);
		display: flex;
		align-items: center;
		gap: clamp(8px, 0.9vw, 14px);
		padding: clamp(6px, 0.9vh, 10px) clamp(12px, 1.2vw, 18px) clamp(6px, 0.9vh, 10px) clamp(8px, 0.8vw, 12px);
		border-radius: 16px;
		border: 2px solid transparent;
		background:
			linear-gradient(160deg, rgba(120, 12, 20, 0.92), rgba(60, 4, 10, 0.94)) padding-box,
			linear-gradient(180deg, #ffd2a0, #ff5a3c 50%, #9a1010) border-box;
		box-shadow: 0 10px 22px rgba(0, 0, 0, 0.45), 0 0 18px rgba(255, 70, 50, 0.35);
		animation:
			card-in 0.8s cubic-bezier(0.34, 1.56, 0.64, 1) 0.9s both,
			warn-glow 2s ease-in-out 1.7s infinite;
	}
	.v-icon {
		width: clamp(32px, 3.2vw, 48px);
		height: clamp(32px, 3.2vw, 48px);
		border-radius: 50%;
		display: grid;
		place-items: center;
		background: radial-gradient(circle at 35% 30%, #fff1b0, #ffc23a 55%, #c76b00);
		box-shadow: 0 0 0 2px rgba(60, 4, 10, 0.8);

		svg {
			width: 64%;
			height: 64%;
			fill: #7a0a0f;
		}
		svg path {
			fill: none;
			stroke: #7a0a0f;
			stroke-width: 2.2;
			stroke-linejoin: round;
		}
	}
	.v-label {
		font-size: clamp(11px, 1.05vw, 15px);
		letter-spacing: 2px;
		color: #ffd9c2;
	}
	.v-value {
		font-size: clamp(18px, 1.9vw, 28px);
		line-height: 1;
		letter-spacing: 1px;
		color: #fff;
		text-shadow: 0 2px 0 #4a0408;
	}
	.v-bars {
		display: flex;
		align-items: flex-end;
		gap: 3px;
		height: clamp(22px, 2.5vw, 36px);

		span {
			width: clamp(5px, 0.5vw, 8px);
			height: var(--h);
			border-radius: 2px;
			background: linear-gradient(#fff3b8, #ffb02e);
			box-shadow: 0 0 6px rgba(255, 180, 60, 0.7);
			animation: bar-up 0.4s ease-out calc(1.3s + var(--d)) both;
		}
	}

	/* phones held upright: the cards stack */
	@media (max-aspect-ratio: 1/1) {
		.layout {
			padding: 6vh 5vw 11vh;
		}
		.logo {
			width: min(92vw, 640px);
		}
		.features {
			flex-direction: column;
			width: min(86vw, 480px);
			gap: 22px;
			margin-top: 0;
		}
		.card {
			min-height: clamp(96px, 13vh, 150px);
		}
		.card.multiplier {
			padding-left: clamp(110px, 27vw, 180px);
		}
		.footer {
			width: min(80vw, 480px);
		}
		.volatility {
			left: 50%;
			right: auto;
			bottom: 2.2vh;
			transform: translateX(-50%);
			animation: warn-glow 2s ease-in-out 1.7s infinite;
		}
	}

	@keyframes title-in {
		from { opacity: 0; }
	}
	@keyframes fall {
		0% { transform: translate(0, 0); }
		25% { transform: translate(var(--sway), 27vh); }
		50% { transform: translate(0, 54vh); }
		75% { transform: translate(calc(var(--sway) * -1), 81vh); }
		100% { transform: translate(0, 108vh); }
	}
	@keyframes logo-in {
		from { opacity: 0; transform: translateY(-30px) scale(0.9); }
	}
	@keyframes logo-float {
		0%, 100% { transform: translateY(0); }
		50% { transform: translateY(-6px); }
	}
	@keyframes card-in {
		from { opacity: 0; transform: translateY(24px) scale(0.94); }
	}
	@keyframes bauble-swing {
		0%, 100% { transform: translateY(-58%) rotate(-6deg); }
		50% { transform: translateY(-58%) rotate(5deg); }
	}
	@keyframes candy {
		to { transform: translateX(#{$period}); }
	}
	@keyframes press-pulse {
		0%, 100% { opacity: 1; transform: scale(1); }
		50% { opacity: 0.7; transform: scale(0.97); }
	}
	@keyframes warn-glow {
		0%, 100% { box-shadow: 0 10px 22px rgba(0, 0, 0, 0.45), 0 0 12px rgba(255, 70, 50, 0.25); }
		50% { box-shadow: 0 10px 22px rgba(0, 0, 0, 0.45), 0 0 26px rgba(255, 90, 60, 0.6); }
	}
	@keyframes bar-up {
		from { transform: scaleY(0); }
	}

	@media (prefers-reduced-motion: reduce) {
		.title *,
		.title {
			animation: none !important;
		}
	}
</style>
