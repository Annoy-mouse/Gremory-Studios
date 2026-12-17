<script lang="ts" module>
	// Gremory Studios studio ident: shown after the Stake Engine loader, before the game.
	// Pure HTML/SVG/CSS (no PixiJS), so it plays while the game's assets load behind it.
	//
	// Timeline (seconds):            0.0  dark red glow + embers
	//   0.2-1.4  magic circle draws in: rings, ticks, runes, hexagram
	//   1.45     flash + shockwave, logo appears (blur -> sharp)
	//   2.0      gold shine sweeps across the logo; circle keeps turning
	//   3.7-4.4  everything fades out, then `oncomplete`
	// Tap/click skips after SKIP_AFTER. Reduced-motion devices get a simple fade.

	const TOTAL_MS = 4400;
	const OUT_MS = 650;
	const SKIP_AFTER_MS = 1000;
	// Audio (gremory-ident.mp3, taken from the studio's ident video): its big hit is ~1.05 s in, so it starts
	// AUDIO_DELAY_MS after the loader appears to land on the logo flash (1.45 s).
	const AUDIO_DELAY_MS = 400;
	const AUDIO_VOLUME = 0.8;

	// deterministic pseudo-random so the runes look the same every time
	const rand = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

	const CX = 500;
	const CY = 500;
	const polar = (r: number, deg: number) => {
		const a = ((deg - 90) * Math.PI) / 180;
		return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
	};

	// small angular glyphs made of 2-3 strokes, placed around the rune band
	const RUNES = (() => {
		const rnd = rand(7);
		const out: { d: string; x: number; y: number; rot: number; delay: number }[] = [];
		const n = 24;
		for (let i = 0; i < n; i++) {
			const [x, y] = polar(392, (360 / n) * i);
			const pts = () => [Math.round(rnd() * 2) * 9 - 9, Math.round(rnd() * 2) * 12 - 12];
			let d = 'M0 -12 L0 12';
			const strokes = 1 + Math.floor(rnd() * 2);
			for (let s = 0; s < strokes; s++) {
				const [x1, y1] = pts();
				const [x2, y2] = pts();
				d += ` M${x1} ${y1} L${x2} ${y2}`;
			}
			out.push({ d, x, y, rot: (360 / n) * i, delay: 0.55 + (i / n) * 0.6 });
		}
		return out;
	})();

	const TICKS = Array.from({ length: 72 }, (_, i) => {
		const deg = i * 5;
		const long = i % 6 === 0;
		const [x1, y1] = polar(452, deg);
		const [x2, y2] = polar(long ? 428 : 440, deg);
		return { x1, y1, x2, y2, long };
	});

	// hexagram: two triangles inside r=300
	const tri = (offset: number) =>
		[0, 120, 240].map((d) => polar(300, d + offset).map((v) => v.toFixed(1)).join(' ')).join(' L ');
	const HEX_A = `M ${tri(0)} Z`;
	const HEX_B = `M ${tri(180)} Z`;

	const EMBERS = (() => {
		const rnd = rand(42);
		return Array.from({ length: 36 }, () => ({
			left: rnd() * 100,
			size: 2 + rnd() * 4,
			dur: 2.6 + rnd() * 2.6,
			delay: rnd() * 2.4,
			drift: (rnd() - 0.5) * 120,
		}));
	})();
</script>

<script lang="ts">
	import { onMount } from 'svelte';
	import logoUrl from '../assets/gremory/gremory-logo.png';
	import audioUrl from '../assets/gremory/gremory-ident.mp3';
	import { assetBytes } from '../game/assetBytes';

	type Props = { oncomplete?: () => void };
	const props: Props = $props();

	let leaving = $state(false);
	let done = $state(false);
	let canSkip = false;
	const timers: ReturnType<typeof setTimeout>[] = [];

	// The sound plays through Web Audio, decoded from the file's bytes: the build inlines it as a data: URL, and
	// Stake's Content Security Policy blocks data: media for <audio> (media-src), but not decoding bytes.
	let ctx: AudioContext | undefined;
	let gain: GainNode | undefined;
	let buffer: AudioBuffer | undefined;
	let source: AudioBufferSourceNode | undefined;
	let startedAt = 0;
	/** the intro is playing (animations run, timers started) */
	let running = $state(false);
	/** the browser blocks sound until the player taps: hold on the first frame and ask for a tap */
	let waiting = $state(false);
	let reduced = false;
	let soundDue = false;

	/** start the sound in step with the intro (late if it was still decoding: it joins at the right point) */
	const playAudio = () => {
		soundDue = true;
		if (!ctx || !gain || !buffer || source || leaving || ctx.state !== 'running') return;
		const offset = (performance.now() - startedAt - AUDIO_DELAY_MS) / 1000;
		if (offset < 0 || offset >= buffer.duration) return;
		source = ctx.createBufferSource();
		source.buffer = buffer;
		source.connect(gain);
		source.start(0, offset);
	};

	/** start the intro from its first frame (sound in sync) */
	const start = () => {
		if (running) return;
		running = true;
		waiting = false;
		startedAt = performance.now();
		timers.push(setTimeout(playAudio, AUDIO_DELAY_MS));
		timers.push(setTimeout(() => (canSkip = true), SKIP_AFTER_MS));
		timers.push(setTimeout(finish, (reduced ? 1800 : TOTAL_MS) - OUT_MS));
	};

	/** a tap (or key) while waiting unlocks sound for this page, then the intro plays */
	const unlockAndStart = () => {
		if (!ctx) return start();
		ctx.resume().catch(() => {}).finally(start);
	};

	const fadeOutAudio = () => {
		if (!ctx || !gain) return;
		const t = ctx.currentTime;
		gain.gain.cancelScheduledValues(t);
		gain.gain.setValueAtTime(gain.gain.value, t);
		gain.gain.linearRampToValueAtTime(0, t + OUT_MS / 1000);
	};

	const finish = () => {
		if (leaving) return;
		leaving = true;
		fadeOutAudio();
		timers.push(
			setTimeout(() => {
				done = true;
				props.oncomplete?.();
			}, OUT_MS),
		);
	};

	const onTap = () => {
		if (waiting) return unlockAndStart();
		if (canSkip) finish();
	};

	onMount(() => {
		reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
		try {
			ctx = new AudioContext();
			gain = ctx.createGain();
			gain.gain.value = AUDIO_VOLUME;
			gain.connect(ctx.destination);
			assetBytes(audioUrl)
				.then((bytes) => ctx!.decodeAudioData(bytes))
				.then((b) => {
					buffer = b;
					if (soundDue) playAudio();
				})
				.catch(() => {});
		} catch {
			ctx = undefined;
		}
		// may this page play sound yet? Without a tap the browser keeps a new audio context suspended
		if (!ctx || ctx.state === 'running') start();
		else waiting = true;
		const onKey = (e: KeyboardEvent) => {
			if (waiting && (e.code === 'Space' || e.code === 'Enter')) {
				e.preventDefault();
				unlockAndStart();
			}
		};
		window.addEventListener('keydown', onKey);
		return () => {
			window.removeEventListener('keydown', onKey);
			timers.forEach(clearTimeout);
			try {
				source?.stop();
			} catch {
				// already stopped or never started; nothing to clean up
			}
			void ctx?.close().catch(() => {});
			ctx = undefined;
		};
	});
</script>

{#if !done}
	<!-- svelte-ignore a11y_click_events_have_key_events -->
	<div
		class="gremory-loader"
		class:leaving
		class:running
		role="img"
		aria-label="Gremory Studios"
		onclick={onTap}
		style="--out: {OUT_MS}ms"
	>
		<div class="glow"></div>

		<div class="embers" aria-hidden="true">
			{#each EMBERS as e, idx (idx)}
				<span
					style="left:{e.left}%;width:{e.size}px;height:{e.size}px;--dur:{e.dur}s;--delay:{e.delay}s;--drift:{e.drift}px"
				></span>
			{/each}
		</div>

		{#if waiting}
			<div class="tap" role="button" tabindex="0" aria-label="Tap to start">TAP TO START</div>
		{/if}

		<div class="stage">
			<svg class="circle" viewBox="0 0 1000 1000" aria-hidden="true">
				<defs>
					<filter id="gl-glow" x="-20%" y="-20%" width="140%" height="140%">
						<feGaussianBlur stdDeviation="6" result="b" />
						<feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
					</filter>
				</defs>

				<g filter="url(#gl-glow)">
					<!-- outer band turns clockwise -->
					<g class="spin-cw">
						<circle class="draw ring r1" cx="500" cy="500" r="470" pathLength="1" />
						<circle class="draw ring r2" cx="500" cy="500" r="452" pathLength="1" />
						<g class="ticks">
							{#each TICKS as t, idx (idx)}
								<line x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} class:long={t.long} />
							{/each}
						</g>
						<circle class="draw ring r3" cx="500" cy="500" r="345" pathLength="1" />
						<g class="runes">
							{#each RUNES as r, idx (idx)}
								<path d={r.d} transform="translate({r.x} {r.y}) rotate({r.rot})" style="--d:{r.delay}s" />
							{/each}
						</g>
					</g>

					<!-- inner star turns the other way -->
					<g class="spin-ccw">
						<circle class="draw ring r4" cx="500" cy="500" r="318" pathLength="1" />
						<path class="draw hex h1" d={HEX_A} pathLength="1" />
						<path class="draw hex h2" d={HEX_B} pathLength="1" />
						<circle class="draw ring r5" cx="500" cy="500" r="120" pathLength="1" />
					</g>
				</g>
			</svg>

			<div class="shockwave"></div>
			<div class="flash"></div>

			<div class="logo-wrap">
				<img class="logo" src={logoUrl} alt="" draggable="false" />
				<div class="shine" style="--logo: url({logoUrl})"></div>
			</div>
		</div>
	</div>
{/if}

<style lang="scss">
	$red: #d4202a;
	$red-deep: #6e0a10;
	$gold: #ffd27a;

	.gremory-loader {
		position: absolute;
		inset: 0;
		z-index: 999;
		overflow: hidden;
		background: #050102;
		display: flex;
		align-items: center;
		justify-content: center;
		cursor: pointer;
		user-select: none;
		transition:
			opacity var(--out) ease,
			transform var(--out) ease;

		&.leaving {
			opacity: 0;
			transform: scale(1.06);
		}
	}

	/* nothing animates until the intro starts (so a tap-to-start begins from the first frame) */
	.gremory-loader:not(.running) :global(*:not(.tap)),
	.gremory-loader:not(.running) .glow {
		animation-play-state: paused !important;
	}
	.tap {
		position: absolute;
		left: 50%;
		bottom: 12%;
		z-index: 3;
		transform: translateX(-50%);
		padding: 12px 26px;
		border-radius: 999px;
		border: 2px solid rgba(255, 255, 255, 0.85);
		background: rgba(10, 2, 4, 0.6);
		color: #fff;
		font-family: 'Arial Black', 'Segoe UI', system-ui, sans-serif;
		font-size: clamp(14px, 2.4vmin, 20px);
		letter-spacing: 0.2em;
		box-shadow: 0 0 18px rgba(212, 32, 42, 0.7);
		animation: tap-pulse 1.4s ease-in-out infinite !important;
		animation-play-state: running !important;
	}
	@keyframes tap-pulse {
		0%,
		100% {
			opacity: 1;
		}
		50% {
			opacity: 0.55;
		}
	}

	.glow {
		position: absolute;
		inset: -20%;
		background: radial-gradient(circle at 50% 50%, rgba($red-deep, 0.75) 0%, rgba($red-deep, 0.25) 35%, transparent 65%);
		opacity: 0;
		animation: glow-in 1.4s ease-out 0.1s forwards, glow-pulse 2.4s ease-in-out 1.5s infinite;
	}

	.stage {
		position: relative;
		width: min(82vmin, 680px);
		aspect-ratio: 1;
	}

	/* ---------- magic circle ---------- */
	.circle {
		position: absolute;
		inset: 0;
		width: 100%;
		height: 100%;
		overflow: visible;
		fill: none;
		stroke: $red;
		stroke-linecap: round;
		stroke-linejoin: round;
		animation: circle-brighten 0.5s ease-out 1.35s both;
	}

	.spin-cw,
	.spin-ccw {
		transform-origin: 500px 500px;
		transform-box: view-box;
	}
	.spin-cw {
		animation: spin 40s linear infinite;
	}
	.spin-ccw {
		animation: spin 28s linear infinite reverse;
	}

	.draw {
		stroke-dasharray: 1;
		stroke-dashoffset: 1;
		animation: draw var(--dur, 0.9s) cubic-bezier(0.65, 0, 0.35, 1) var(--at, 0s) forwards;
	}
	.ring {
		stroke-width: 5;
	}
	.r1 { --at: 0.2s; --dur: 1s; stroke-width: 7; }
	.r2 { --at: 0.3s; --dur: 1s; stroke-width: 3; }
	.r3 { --at: 0.4s; --dur: 0.9s; }
	.r4 { --at: 0.5s; --dur: 0.8s; stroke-width: 3; }
	.r5 { --at: 0.95s; --dur: 0.5s; stroke-width: 3; }
	.hex { stroke-width: 6; }
	.h1 { --at: 0.6s; --dur: 0.75s; }
	.h2 { --at: 0.75s; --dur: 0.75s; }

	.ticks line {
		stroke-width: 3;
		opacity: 0;
		animation: fade-in 0.4s ease-out 0.7s forwards;
		&.long {
			stroke-width: 5;
		}
	}

	.runes path {
		stroke-width: 4;
		opacity: 0;
		animation: rune-in 0.35s ease-out var(--d) forwards;
	}

	/* ---------- impact ---------- */
	.flash {
		position: absolute;
		inset: 10%;
		border-radius: 50%;
		background: radial-gradient(circle, #fff 0%, rgba(255, 210, 190, 0.85) 20%, rgba($red, 0.4) 45%, transparent 70%);
		opacity: 0;
		animation: flash 0.7s ease-out 1.42s forwards;
		pointer-events: none;
	}

	.shockwave {
		position: absolute;
		inset: 25%;
		border-radius: 50%;
		border: 3px solid rgba(255, 190, 170, 0.9);
		box-shadow: 0 0 30px rgba($red, 0.9), inset 0 0 30px rgba($red, 0.6);
		opacity: 0;
		animation: shockwave 0.9s cubic-bezier(0.2, 0.7, 0.3, 1) 1.45s forwards;
		pointer-events: none;
	}

	/* ---------- logo ---------- */
	.logo-wrap {
		position: absolute;
		left: 50%;
		top: 50%;
		width: 64%;
		aspect-ratio: 900 / 871;
		transform: translate(-50%, -50%);
	}

	.logo {
		width: 100%;
		height: 100%;
		display: block;
		opacity: 0;
		filter: drop-shadow(0 0 18px rgba($red, 0.9)) drop-shadow(0 0 4px rgba(0, 0, 0, 0.9));
		animation: logo-in 0.9s cubic-bezier(0.16, 1, 0.3, 1) 1.45s forwards;
	}

	.shine {
		position: absolute;
		inset: 0;
		background: linear-gradient(105deg, transparent 35%, rgba($gold, 0) 40%, rgba($gold, 0.95) 50%, rgba(#fff, 0.9) 52%, rgba($gold, 0) 62%, transparent 70%);
		background-size: 300% 100%;
		background-position: 120% 0;
		-webkit-mask: var(--logo) center / contain no-repeat;
		mask: var(--logo) center / contain no-repeat;
		mix-blend-mode: screen;
		opacity: 0;
		animation: shine 1.1s ease-in-out 2.05s forwards;
	}

	/* ---------- embers ---------- */
	.embers span {
		position: absolute;
		bottom: -10px;
		border-radius: 50%;
		background: radial-gradient(circle, #ffe0a0 0%, #ff7a2a 45%, rgba(255, 60, 20, 0) 70%);
		opacity: 0;
		animation: ember var(--dur) linear var(--delay) infinite;
	}

	/* ---------- keyframes ---------- */
	@keyframes draw {
		to { stroke-dashoffset: 0; }
	}
	@keyframes fade-in {
		to { opacity: 1; }
	}
	@keyframes rune-in {
		from { opacity: 0; }
		60% { opacity: 1; stroke: #ff8a7a; }
		to { opacity: 0.9; }
	}
	@keyframes spin {
		to { transform: rotate(360deg); }
	}
	@keyframes glow-in {
		to { opacity: 1; }
	}
	@keyframes glow-pulse {
		0%, 100% { opacity: 1; }
		50% { opacity: 0.7; }
	}
	@keyframes circle-brighten {
		0% { filter: brightness(1); }
		40% { filter: brightness(2.2); }
		100% { filter: brightness(1.15); }
	}
	@keyframes flash {
		0% { opacity: 0; transform: scale(0.4); }
		20% { opacity: 1; }
		100% { opacity: 0; transform: scale(1.4); }
	}
	@keyframes shockwave {
		0% { opacity: 0.95; transform: scale(0.3); }
		100% { opacity: 0; transform: scale(2.3); }
	}
	@keyframes logo-in {
		0% { opacity: 0; transform: scale(1.35); filter: blur(14px) brightness(3) drop-shadow(0 0 18px rgba($red, 0.9)); }
		60% { opacity: 1; }
		100% { opacity: 1; transform: scale(1); filter: blur(0) brightness(1) drop-shadow(0 0 18px rgba($red, 0.9)) drop-shadow(0 0 4px rgba(0, 0, 0, 0.9)); }
	}
	@keyframes shine {
		0% { opacity: 1; background-position: 120% 0; }
		100% { opacity: 1; background-position: -20% 0; }
	}
	@keyframes ember {
		0% { opacity: 0; transform: translate(0, 0) scale(1); }
		10% { opacity: 1; }
		80% { opacity: 0.8; }
		100% { opacity: 0; transform: translate(var(--drift), -105vh) scale(0.4); }
	}

	@media (prefers-reduced-motion: reduce) {
		.gremory-loader *,
		.gremory-loader *::before {
			animation: none !important;
		}
		.glow, .logo, .ticks line, .runes path { opacity: 1 !important; }
		.draw { stroke-dashoffset: 0 !important; }
	}
</style>
