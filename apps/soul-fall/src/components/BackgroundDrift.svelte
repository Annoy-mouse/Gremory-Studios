<script lang="ts">
	// Weather over the background painting (Jessica, 2026-12-15: "the background clouds and smoke need some
	// movement"): on Heaven's side cloud puffs drift slowly across, on Hell's side smoke plumes rise, swell
	// and thin out. Heaven is the left half on a wide screen (the key art has Heaven left, Hell right) and the
	// top half on a phone (the clouds and smoke cover the screen there, ZoneFog.svelte). Drawn in screen space
	// right above Background.svelte, so the board, its fog and the characters are all in front of it.
	// Each puff loops on its own clock and fades in and out at the ends of its trip, so none ever pops.
	// Jessica's fog sprites (assets/fogtiles): fogtile.puff.*, white for the clouds and tinted smoky for the smoke.
	import { Container, Sprite } from 'pixi-svelte';

	import { getContext } from '../game/context';

	const context = getContext();
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const wide = $derived(['desktop', 'landscape'].includes(context.stateLayoutDerived.layoutType()));
	const hidden = $derived(context.stateGame.gameType === 'freegame' || context.stateGame.featureActive);

	const CLOUDS = 9;
	const SMOKES = 10;
	const rand = (i: number, k: number) => {
		const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
		return x - Math.floor(x);
	};
	// a share of the zone for every number: where along the trip, where across it, how big, how fast
	const clouds = Array.from({ length: CLOUDS }, (_, i) => ({
		key: `fogtile.puff.${i % 5}`,
		start: rand(i, 1),
		across: 0.08 + 0.84 * rand(i, 2),
		size: 0.45 + 0.35 * rand(i, 3),
		period: 55 + 35 * rand(i, 4), // seconds for one crossing
		alpha: 0.28 + 0.2 * rand(i, 5),
		tint: rand(i, 6) < 0.5 ? 0xfff6e6 : 0xf2e9ff,
	}));
	const smokes = Array.from({ length: SMOKES }, (_, i) => ({
		key: `fogtile.puff.${(i + 2) % 5}`, // the light puffs, tinted smoky: Hell's own plumes are too dark to show here
		start: rand(i, 11),
		across: 0.06 + 0.88 * rand(i, 12),
		size: 0.3 + 0.25 * rand(i, 13),
		period: 18 + 14 * rand(i, 14), // seconds for one rise
		alpha: 0.3 + 0.2 * rand(i, 15),
		spin: (rand(i, 16) - 0.5) * 0.5,
		tint: rand(i, 17) < 0.5 ? 0x9c7468 : 0x86685f,
	}));

	let now = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	/** 0 at both ends of a trip, 1 through its middle */
	const ends = (p: number, edge = 0.18) => Math.min(1, p / edge, (1 - p) / edge);

	// the zones: Heaven's and Hell's halves of the screen
	const zones = $derived.by(() => {
		const { width: w, height: h } = canvas;
		return wide
			? { heaven: { x: 0, y: 0, w: w / 2, h }, hell: { x: w / 2, y: 0, w: w / 2, h } }
			: { heaven: { x: 0, y: 0, w, h: h / 2 }, hell: { x: 0, y: h / 2, w, h: h / 2 } };
	});
	const fade = $derived(hidden ? 0 : 1);

	// weather events (display idea 8): every half a minute or so, on top of the drift, a sunbeam sweeps
	// slowly across Heaven's side, or lava flares up from the bottom of Hell's. They take turns.
	const EVENT_MS = 4200;
	let event = $state<{ kind: 'sunbeam' | 'lava'; start: number } | null>(null);
	$effect(() => {
		let kind: 'sunbeam' | 'lava' = 'sunbeam';
		let timer: ReturnType<typeof setTimeout>;
		const next = () => {
			timer = setTimeout(() => {
				if (!hidden) {
					event = { kind, start: performance.now() };
					kind = kind === 'sunbeam' ? 'lava' : 'sunbeam';
					setTimeout(() => (event = null), EVENT_MS);
				}
				next();
			}, 22000 + Math.random() * 14000);
		};
		next();
		return () => clearTimeout(timer);
	});
	/** 0 -> 1 -> 0 over the event, eased */
	const swell = (u: number) => Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 2;
</script>

{#if fade > 0}
	<Container>
		{#each clouds as c}
			{@const z = zones.heaven}
			{@const p = (c.start + now / 1000 / c.period) % 1}
			{@const s = Math.min(z.w, z.h) * c.size}
			<!-- left to right across Heaven, bobbing and swelling a little -->
			<Sprite
				key={c.key}
				anchor={0.5}
				x={z.x - s * 0.5 + p * (z.w + s)}
				y={z.y + c.across * z.h + Math.sin(now / 4000 + c.start * 9) * s * 0.06}
				width={s * (1 + 0.06 * Math.sin(now / 3000 + c.start * 5))}
				height={s * (1 + 0.06 * Math.sin(now / 3000 + c.start * 5))}
				tint={c.tint}
				alpha={c.alpha * ends(p)}
			/>
		{/each}
		{#each smokes as m}
			{@const z = zones.hell}
			{@const p = (m.start + now / 1000 / m.period) % 1}
			{@const s = Math.min(z.w, z.h) * m.size * (0.7 + 0.6 * p)}
			<!-- rising from the bottom of Hell, swelling and turning as it goes, thinning out near the top -->
			<Sprite
				key={m.key}
				anchor={0.5}
				x={z.x + m.across * z.w + Math.sin(now / 2500 + m.start * 7) * s * 0.12}
				y={z.y + z.h + s * 0.3 - p * (z.h + s * 0.6)}
				width={s}
				height={s}
				rotation={m.spin * p}
				tint={m.tint}
				alpha={m.alpha * ends(p, 0.25)}
			/>
		{/each}
		{#if event}
			{@const u = (now - event.start) / EVENT_MS}
			{#if event.kind === 'sunbeam'}
				{@const z = zones.heaven}
				{@const h = Math.hypot(z.w, z.h) * 1.1}
				<!-- Jessica's sunbeam (art/fx): a slanted shaft of light sweeping slowly across Heaven -->
				<Sprite
					key="moment.sunbeam"
					anchor={{ x: 0.5, y: 0 }}
					x={z.x + z.w * (-0.1 + 1.2 * u)}
					y={z.y - z.h * 0.08}
					width={h * 0.25}
					height={h}
					rotation={0.4}
					alpha={swell(u) * 0.75}
					blendMode="add"
				/>
			{:else}
				{@const z = zones.hell}
				{@const w = Math.max(z.w, z.h * 1.4) * (0.75 + 0.2 * u)}
				<!-- Jessica's lava flare (art/fx): fire welling up from the bottom of Hell, then sinking back -->
				<Sprite
					key="moment.lava"
					anchor={{ x: 0.5, y: 1 }}
					x={z.x + z.w * 0.5}
					y={z.y + z.h + w * 0.5 * 0.35 * (1 - swell(u))}
					width={w}
					height={w * 0.5 * (0.6 + 0.4 * swell(u))}
					alpha={swell(u) * (0.8 + 0.12 * Math.sin(now / 110))}
					blendMode="add"
				/>
			{/if}
		{/if}
	</Container>
{/if}
