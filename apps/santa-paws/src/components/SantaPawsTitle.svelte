<script lang="ts" module>
	// Santa Paws title screen: shown after the Gremory Studios ident while the game loads, then "press anywhere".
	// Drawn in HTML/SVG/CSS from the art brief (READMEART.md): a snowy backyard at night with a dog house and a
	// Christmas tree, snow falling. Placeholder until the final key art arrives: swap the <svg class="scene"> for
	// an <img> of the real background and the logo block for the real logo.

	const rand = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

	const SNOW = (() => {
		const r = rand(11);
		return Array.from({ length: 70 }, () => ({
			left: r() * 100,
			size: 2 + r() * 5,
			dur: 6 + r() * 8,
			delay: -r() * 14,
			sway: 10 + r() * 40,
			blur: r() < 0.3 ? 1.5 : 0,
		}));
	})();

	const STARS = (() => {
		const r = rand(5);
		return Array.from({ length: 50 }, () => ({ x: r() * 1600, y: r() * 380, s: 0.8 + r() * 1.8, d: r() * 3 }));
	})();

	// fairy lights spiralling round the tree
	const LIGHTS = (() => {
		const out: { x: number; y: number; c: string; d: number }[] = [];
		const colours = ['#ff4d4d', '#ffd23f', '#4dc3ff', '#7dff7a', '#ff8af0'];
		for (let i = 0; i < 26; i++) {
			const t = i / 25;
			const y = 360 + t * 400;
			const half = 40 + t * 190;
			const x = 1180 + Math.sin(t * Math.PI * 7) * half * 0.85;
			out.push({ x, y, c: colours[i % colours.length], d: (i % 5) * 0.3 });
		}
		return out;
	})();

	// paw prints in the snow from the dog house towards the viewer
	const PAWS = Array.from({ length: 7 }, (_, i) => ({
		x: 470 + i * 52 + (i % 2) * 18,
		y: 790 + i * 14,
		r: -20 + i * 4,
		s: 0.7 + i * 0.07,
	}));
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import { fade } from 'svelte/transition';

	type Props = {
		/** 0-100 */
		progress: number;
		loaded: boolean;
		onpress: () => void;
	};
	const props: Props = $props();

	let leaving = $state(false);
	/** phones held upright: frame the dog house and tree (meet) instead of cropping the sides (slice) */
	let portrait = $state(false);

	const press = () => {
		if (!props.loaded || leaving) return;
		leaving = true;
		props.onpress();
	};

	onMount(() => {
		const onKey = (e: KeyboardEvent) => {
			if (e.code === 'Space' || e.code === 'Enter') press();
		};
		window.addEventListener('keydown', onKey);
		const mq = window.matchMedia('(max-aspect-ratio: 1/1)');
		const onAspect = () => (portrait = mq.matches);
		onAspect();
		mq.addEventListener('change', onAspect);
		return () => {
			window.removeEventListener('keydown', onKey);
			mq.removeEventListener('change', onAspect);
		};
	});
</script>

<!-- svelte-ignore a11y_click_events_have_key_events -->
<div class="title" class:leaving class:ready={props.loaded} role="button" tabindex="-1" onclick={press} out:fade|global={{ duration: 450 }}>
	<svg
		class="scene"
		viewBox={portrait ? '490 0 640 900' : '0 0 1600 900'}
		preserveAspectRatio={portrait ? 'xMidYMax meet' : 'xMidYMax slice'}
		aria-hidden="true"
	>
		<defs>
			<linearGradient id="sp-sky" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color="#0a1033" />
				<stop offset="0.55" stop-color="#23256b" />
				<stop offset="1" stop-color="#5a3f8f" />
			</linearGradient>
			<radialGradient id="sp-moon-glow">
				<stop offset="0" stop-color="#fff6d8" stop-opacity="0.55" />
				<stop offset="1" stop-color="#fff6d8" stop-opacity="0" />
			</radialGradient>
			<linearGradient id="sp-snow" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color="#ffffff" />
				<stop offset="1" stop-color="#cfdcff" />
			</linearGradient>
			<radialGradient id="sp-door">
				<stop offset="0" stop-color="#ffcf6b" />
				<stop offset="1" stop-color="#b8541c" />
			</radialGradient>
			<radialGradient id="sp-warm">
				<stop offset="0" stop-color="#ffb347" stop-opacity="0.45" />
				<stop offset="1" stop-color="#ffb347" stop-opacity="0" />
			</radialGradient>
		</defs>

		<rect width="1600" height="900" fill="url(#sp-sky)" />

		<!-- stars and moon -->
		{#each STARS as s}
			<circle class="star" cx={s.x} cy={s.y} r={s.s} style="--d:{s.d}s" />
		{/each}
		<g transform={portrait ? 'translate(760 200)' : undefined}>
			<circle cx="260" cy="160" r="170" fill="url(#sp-moon-glow)" />
			<circle cx="260" cy="160" r="62" fill="#fff6d8" />
			<circle cx="240" cy="145" r="10" fill="#efe2b8" />
			<circle cx="282" cy="180" r="14" fill="#efe2b8" />
		</g>

		<!-- distant hills -->
		<path d="M0 640 Q 250 560 520 620 T 1050 600 T 1600 610 V 900 H 0 Z" fill="#9fb1e6" opacity="0.55" />
		<path d="M0 690 Q 300 620 640 680 T 1250 660 T 1600 680 V 900 H 0 Z" fill="#c4d2f7" opacity="0.8" />

		<!-- fence -->
		<g fill="#7a4a2b" stroke="#3b1f10" stroke-width="5">
			{#each Array.from({ length: 16 }, (_, i) => i) as i}
				<path d="M{i * 104 + 10} 700 v -110 l 22 -24 l 22 24 v 110 z" />
			{/each}
			<rect x="0" y="618" width="1600" height="16" />
			<rect x="0" y="668" width="1600" height="16" />
		</g>
		<g fill="#fff">
			{#each Array.from({ length: 16 }, (_, i) => i) as i}
				<path d="M{i * 104 + 8} 570 l 24 -26 l 24 26 q -24 8 -48 0 z" />
			{/each}
		</g>

		<!-- snowy ground -->
		<path d="M0 720 Q 400 680 800 715 T 1600 705 V 900 H 0 Z" fill="url(#sp-snow)" stroke="#9fb1e6" stroke-width="4" />

		<!-- dog house -->
		<g class="doghouse" stroke="#3b1f10" stroke-width="7" stroke-linejoin="round" transform={portrait ? 'translate(250 0)' : undefined}>
			<ellipse cx="420" cy="770" rx="210" ry="80" fill="url(#sp-warm)" stroke="none" />
			<rect x="270" y="560" width="300" height="210" fill="#c8352e" />
			<path d="M 245 575 L 420 440 L 595 575 Z" fill="#8f1f1b" />
			<path d="M 235 580 Q 300 548 330 568 Q 380 530 420 548 Q 470 528 520 562 Q 570 548 605 580 L 420 438 Z" fill="#fff" />
			<path d="M 360 770 V 680 A 60 60 0 0 1 480 680 V 770 Z" fill="url(#sp-door)" />
			<!-- bone sign -->
			<g transform="translate(420 610)">
				<rect x="-48" y="-12" width="96" height="24" rx="12" fill="#fff3d6" />
				<circle cx="-50" cy="-12" r="14" fill="#fff3d6" />
				<circle cx="-50" cy="12" r="14" fill="#fff3d6" />
				<circle cx="50" cy="-12" r="14" fill="#fff3d6" />
				<circle cx="50" cy="12" r="14" fill="#fff3d6" />
			</g>
			<!-- wreath -->
			<circle cx="420" cy="500" r="22" fill="none" stroke="#1e7a3a" stroke-width="12" />
			<circle cx="420" cy="520" r="6" fill="#ff4d4d" stroke="none" />
		</g>

		<!-- paw prints -->
		<g fill="#a9b8e6" opacity="0.8" transform={portrait ? 'translate(200 0)' : undefined}>
			{#each PAWS as p}
				<g transform="translate({p.x} {p.y}) rotate({p.r}) scale({p.s})">
					<ellipse cx="0" cy="6" rx="11" ry="9" />
					<circle cx="-11" cy="-8" r="4.5" />
					<circle cx="-4" cy="-13" r="4.5" />
					<circle cx="4" cy="-13" r="4.5" />
					<circle cx="11" cy="-8" r="4.5" />
				</g>
			{/each}
		</g>

		<!-- Christmas tree -->
		<g class="tree" stroke="#0d3b1c" stroke-width="7" stroke-linejoin="round" transform={portrait ? 'translate(-290 0)' : undefined}>
			<rect x="1158" y="760" width="44" height="60" fill="#6b3b1f" />
			<path d="M 1180 360 L 1300 540 L 1060 540 Z" fill="#1f8a45" />
			<path d="M 1180 440 L 1340 660 L 1020 660 Z" fill="#1a7a3c" />
			<path d="M 1180 540 L 1380 780 L 980 780 Z" fill="#156b33" />
			<g fill="#fff" stroke="none">
				<path d="M 1090 528 q 30 -10 50 2 q 40 -14 70 0 q 40 -10 70 4 l 6 6 h -202 z" />
				<path d="M 1050 648 q 40 -12 70 2 q 60 -16 110 0 q 50 -10 90 6 l 8 6 h -282 z" />
				<path d="M 1010 768 q 50 -12 90 2 q 80 -16 150 0 q 60 -10 110 6 l 8 6 h -362 z" />
			</g>
			{#each LIGHTS as l}
				<circle class="light" cx={l.x} cy={l.y} r="9" fill={l.c} stroke="none" style="--d:{l.d}s; --c:{l.c}" />
			{/each}
			<path
				class="tree-star"
				d="M1180 300 l 16 34 l 37 4 l -28 25 l 8 37 l -33 -19 l -33 19 l 8 -37 l -28 -25 l 37 -4 z"
				fill="#ffd23f"
				stroke="#b8860b"
				stroke-width="4"
			/>
			<!-- presents -->
			<g stroke-width="5">
				<rect x="1020" y="760" width="80" height="64" fill="#e23b3b" />
				<rect x="1052" y="760" width="16" height="64" fill="#ffd23f" />
				<rect x="1250" y="740" width="100" height="84" fill="#3b7be2" />
				<rect x="1292" y="740" width="16" height="84" fill="#fff" />
				<rect x="1250" y="774" width="100" height="16" fill="#fff" />
			</g>
		</g>

		<!-- foreground snow drift -->
		<path d="M0 840 Q 300 800 620 835 T 1200 830 T 1600 820 V 900 H 0 Z" fill="#fff" />
	</svg>

	<div class="snow" aria-hidden="true">
		{#each SNOW as f}
			<span style="left:{f.left}%;width:{f.size}px;height:{f.size}px;--dur:{f.dur}s;--delay:{f.delay}s;--sway:{f.sway}px;filter:blur({f.blur}px)"></span>
		{/each}
	</div>

	<div class="logo" aria-label="Santa Paws">
		<svg viewBox="0 0 900 420" class="logo-svg" aria-hidden="true">
			<defs>
				<linearGradient id="sp-red" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stop-color="#ff5a4f" />
					<stop offset="0.55" stop-color="#d81f26" />
					<stop offset="1" stop-color="#8f0f14" />
				</linearGradient>
				<linearGradient id="sp-gold" x1="0" y1="0" x2="0" y2="1">
					<stop offset="0" stop-color="#fff3b0" />
					<stop offset="0.5" stop-color="#ffd23f" />
					<stop offset="1" stop-color="#d98a00" />
				</linearGradient>
			</defs>
			<text class="t-santa" x="450" y="130" text-anchor="middle">SANTA</text>
			<text class="t-paws" x="450" y="330" text-anchor="middle">PAWS</text>
			<!-- santa hat on the P -->
			<g transform="translate(196 206) rotate(-24) scale(0.68)">
				<path d="M -70 30 Q -20 -90 70 -60 Q 40 -30 60 30 Z" fill="url(#sp-red)" stroke="#5a0a0d" stroke-width="7" stroke-linejoin="round" />
				<rect x="-82" y="18" width="160" height="36" rx="18" fill="#fff" stroke="#c9d6ff" stroke-width="5" />
				<circle cx="76" cy="-62" r="24" fill="#fff" stroke="#c9d6ff" stroke-width="5" />
			</g>
			<!-- paw print badge -->
			<g transform="translate(790 120) rotate(14)">
				<circle r="54" fill="url(#sp-gold)" stroke="#7a4a00" stroke-width="7" />
				<g fill="#7a2a00">
					<ellipse cx="0" cy="12" rx="20" ry="16" />
					<circle cx="-20" cy="-12" r="8" />
					<circle cx="-7" cy="-22" r="8" />
					<circle cx="7" cy="-22" r="8" />
					<circle cx="20" cy="-12" r="8" />
				</g>
			</g>
		</svg>
	</div>

	<div class="footer">
		{#if props.loaded}
			<div class="press">PRESS ANYWHERE TO CONTINUE</div>
		{:else}
			<div class="bar" role="progressbar" aria-valuenow={Math.round(props.progress)} aria-valuemin={0} aria-valuemax={100}>
				<div class="fill" style="width:{Math.max(4, Math.min(100, props.progress))}%"></div>
			</div>
			<div class="loading">LOADING {Math.round(props.progress)}%</div>
		{/if}
	</div>
</div>

<style lang="scss">
	.title {
		position: absolute;
		inset: 0;
		z-index: 50;
		overflow: hidden;
		background: linear-gradient(#0a1033 0%, #0a1033 40%, #1a1d55 100%);
		font-family: 'Arial Black', 'Arial Rounded MT Bold', 'Segoe UI', system-ui, sans-serif;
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

	.scene {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
	}

	.star {
		fill: #fff;
		animation: twinkle 2.6s ease-in-out var(--d) infinite;
	}
	.light {
		filter: drop-shadow(0 0 6px var(--c));
		animation: blink 1.5s ease-in-out var(--d) infinite;
	}
	.tree-star {
		transform-box: fill-box;
		transform-origin: center;
		filter: drop-shadow(0 0 14px #ffd23f);
		animation: star-pulse 2s ease-in-out infinite;
	}

	/* falling snow */
	.snow span {
		position: absolute;
		top: -12px;
		border-radius: 50%;
		background: #fff;
		opacity: 0.9;
		animation: fall var(--dur) linear var(--delay) infinite;
	}

	/* logo */
	.logo {
		position: absolute;
		left: 50%;
		top: 6%;
		width: min(88vw, 820px);
		transform: translateX(-50%);
		animation: logo-drop 0.9s cubic-bezier(0.34, 1.56, 0.64, 1) 0.15s both;
	}
	.logo-svg {
		width: 100%;
		height: auto;
		overflow: visible;
		filter: drop-shadow(0 10px 0 rgba(20, 8, 40, 0.55)) drop-shadow(0 0 30px rgba(255, 210, 63, 0.35));
		animation: bob 3.2s ease-in-out 1.1s infinite;
	}
	.t-santa,
	.t-paws {
		font-weight: 900;
		paint-order: stroke fill;
		stroke-linejoin: round;
	}
	.t-santa {
		font-size: 120px;
		letter-spacing: 10px;
		fill: url(#sp-gold);
		stroke: #5a0a0d;
		stroke-width: 18px;
	}
	.t-paws {
		font-size: 210px;
		letter-spacing: 6px;
		fill: url(#sp-red);
		stroke: #fff;
		stroke-width: 26px;
	}

	/* footer: progress, then press to continue */
	.footer {
		position: absolute;
		left: 50%;
		bottom: 6%;
		transform: translateX(-50%);
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 10px;
		width: min(90vw, 560px);
	}
	.bar {
		width: 100%;
		height: 22px;
		border-radius: 11px;
		background: rgba(10, 16, 51, 0.7);
		border: 3px solid #fff;
		box-shadow: 0 0 0 3px #8f0f14, 0 6px 16px rgba(0, 0, 0, 0.4);
		overflow: hidden;
	}
	.fill {
		height: 100%;
		background: repeating-linear-gradient(-45deg, #e8262d 0 14px, #ffffff 14px 28px);
		background-size: 40px 40px;
		animation: candy 0.8s linear infinite;
		transition: width 0.3s ease;
	}
	.loading,
	.press {
		color: #fff;
		letter-spacing: 3px;
		text-shadow: 0 3px 0 #8f0f14, 0 0 12px rgba(0, 0, 0, 0.6);
	}
	.loading {
		font-size: clamp(12px, 1.6vw, 16px);
	}
	.press {
		font-size: clamp(13px, 2.2vw, 26px);
		white-space: nowrap;
		text-align: center;
		padding: 10px 22px;
		border-radius: 999px;
		background: rgba(10, 16, 51, 0.72);
		border: 3px solid rgba(255, 255, 255, 0.85);
		box-shadow: 0 6px 18px rgba(0, 0, 0, 0.35);
		animation: press-pulse 1.4s ease-in-out infinite;
	}

	@keyframes title-in {
		from { opacity: 0; }
	}
	@keyframes twinkle {
		0%, 100% { opacity: 0.25; }
		50% { opacity: 1; }
	}
	@keyframes blink {
		0%, 100% { opacity: 1; }
		50% { opacity: 0.35; }
	}
	@keyframes star-pulse {
		0%, 100% { transform: scale(1); }
		50% { transform: scale(1.12); }
	}
	@keyframes fall {
		0% { transform: translate(0, 0); }
		25% { transform: translate(var(--sway), 27vh); }
		50% { transform: translate(0, 54vh); }
		75% { transform: translate(calc(var(--sway) * -1), 81vh); }
		100% { transform: translate(0, 108vh); }
	}
	@keyframes logo-drop {
		from { opacity: 0; transform: translate(-50%, -60px) scale(0.85); }
	}
	@keyframes bob {
		0%, 100% { transform: translateY(0) rotate(-1deg); }
		50% { transform: translateY(-8px) rotate(1deg); }
	}
	@keyframes candy {
		to { background-position: 40px 0; }
	}
	@keyframes press-pulse {
		0%, 100% { opacity: 1; transform: scale(1); }
		50% { opacity: 0.6; transform: scale(0.97); }
	}

	@media (prefers-reduced-motion: reduce) {
		.title *,
		.title {
			animation: none !important;
		}
	}
</style>
