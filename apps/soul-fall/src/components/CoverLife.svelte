<script lang="ts">
	// Life behind the Angel and the Demon on the cover (CoverArt.svelte), all Jessica's sprites:
	//   Heaven's side (left): a slow wheel of holy light, gold sparkles twinkling, feathers falling
	//   the portal (centre): its light turning, and souls (her soul figures, every colour) drifting out of
	//     it, up and left into Heaven or down and right into Hell
	//   Hell's side (right): embers rising and cooling to ash, smoke rolling up
	// Screen space, the same size as the cover; it fades in with the characters once the game has loaded.
	// Kept deliberately calm: a few slow particles of each kind, so the cover breathes rather than bustles.
	import { Container, Sprite } from 'pixi-svelte';

	import { SPARKS, FEATHERS, SMOKE, emberAt } from '../game/particles';

	type Props = { width: number; height: number; portalY: number; alpha: number };
	const props: Props = $props();
	const W = $derived(props.width);
	const H = $derived(props.height);
	const U = $derived(Math.min(W, H));

	let now = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
	const clock = $derived(now / 1000);

	const rnd = (i: number, k = 0) => {
		const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
		return v - Math.floor(v);
	};
	const range = (n: number) => Array.from({ length: n }, (_, i) => i);
	// a looping life 0..1 for particle i, `period` seconds long, each on its own clock
	const life = (i: number, period: number, k = 0) =>
		(clock / (period * (0.75 + 0.5 * rnd(i, k + 1))) + rnd(i, k + 2)) % 1;
	const fade = (p: number, a = 0.15, b = 0.25) => Math.max(0, Math.min(1, p / a, (1 - p) / b));

	// the souls coming out of the portal: her figures, a man or a woman, any colour
	const SOUL_KEYS = [
		...[0, 1, 2, 3, 4, 5].flatMap((t) => [`soul.tier.${t}.m`, `soul.tier.${t}.f`]),
		'soul.GREEN.m',
		'soul.GOLDEN.f',
		'soul.wanderGold',
		'soul.wanderBlue',
	];
</script>

<Container alpha={props.alpha}>
	<!-- Heaven: a wheel of light turning slowly high on the left -->
	<Sprite
		key="angel.burst"
		anchor={0.5}
		x={W * 0.16}
		y={H * 0.1}
		width={Math.max(W, H) * 0.9 * (1 + 0.02 * Math.sin(clock * 0.4))}
		height={Math.max(W, H) * 0.9 * (1 + 0.02 * Math.sin(clock * 0.4))}
		rotation={clock * 0.02}
		tint={0xffe2a0}
		alpha={0.22 + 0.03 * Math.sin(clock * 0.35)}
		blendMode="add"
	/>
	<!-- the portal's light, turning -->
	<Sprite
		key="showpiece.burst"
		anchor={0.5}
		x={W / 2}
		y={props.portalY}
		width={U * 0.7 * (1 + 0.02 * Math.sin(clock * 0.5))}
		height={U * 0.7 * (1 + 0.02 * Math.sin(clock * 0.5))}
		rotation={clock * 0.08}
		alpha={0.3 + 0.04 * Math.sin(clock * 0.6)}
		blendMode="add"
	/>

	<!-- Hell: smoke rolling up on the right -->
	{#each range(3) as i}
		{@const p = life(i, 24, 10)}
		{@const s = U * (0.35 + 0.25 * rnd(i, 3)) * (0.7 + 0.6 * p)}
		<Sprite
			key={SMOKE[i % SMOKE.length]}
			anchor={0.5}
			x={W * (0.6 + 0.4 * rnd(i, 4)) + Math.sin(clock * 0.3 + i) * U * 0.03}
			y={H * (1.05 - 0.9 * p)}
			width={s}
			height={s}
			rotation={p * 0.8 * (rnd(i, 5) - 0.5)}
			tint={0x5a3a30}
			alpha={0.35 * fade(p, 0.25, 0.4)}
		/>
	{/each}
	<!-- Hell: embers rising and cooling to ash -->
	{#each range(7) as i}
		{@const p = life(i, 13, 20)}
		{@const e = emberAt(p)}
		{@const s = U * (0.025 + 0.03 * rnd(i, 3))}
		<Sprite
			key={e.key}
			anchor={0.5}
			x={W * (0.55 + 0.45 * rnd(i, 4)) + Math.sin(p * 6 + i) * U * 0.03}
			y={H * (1.02 - 0.95 * p)}
			width={s}
			height={s}
			rotation={p * 5}
			alpha={fade(p) * (e.glowing ? 0.9 : 0.5)}
			blendMode={e.glowing ? 'add' : 'normal'}
		/>
	{/each}

	<!-- Heaven: gold sparkles twinkling -->
	{#each range(5) as i}
		{@const tw = 0.5 + 0.5 * Math.sin(clock * (0.6 + 0.8 * rnd(i, 6)) + i * 2)}
		{@const s = U * (0.03 + 0.04 * rnd(i, 3)) * (0.6 + 0.4 * tw)}
		<Sprite
			key={SPARKS[i % SPARKS.length]}
			anchor={0.5}
			x={W * 0.45 * rnd(i, 4) + Math.sin(clock * 0.2 + i) * U * 0.02}
			y={H * 0.75 * rnd(i, 7)}
			width={s}
			height={s}
			alpha={0.75 * tw}
			blendMode="add"
		/>
	{/each}
	<!-- Heaven: feathers drifting down, rocking -->
	{#each range(2) as i}
		{@const p = life(i, 20, 30)}
		{@const s = U * (0.06 + 0.04 * rnd(i, 3))}
		<Sprite
			key={FEATHERS[i % FEATHERS.length]}
			anchor={0.5}
			x={W * 0.45 * rnd(i, 4) + Math.sin(p * Math.PI * 4 + i) * U * 0.06}
			y={H * (-0.05 + 1.0 * p)}
			width={s}
			height={s}
			rotation={Math.sin(p * Math.PI * 5 + i) * 0.7}
			alpha={0.8 * fade(p, 0.1, 0.2)}
		/>
	{/each}

	<!-- souls drifting out of the portal: up and left to Heaven, down and right to Hell -->
	{#each range(4) as i}
		{@const p = life(i, 16, 40)}
		{@const up = i % 2 === 0}
		{@const reach = 0.25 + 0.2 * rnd(i, 3)}
		{@const h = U * (0.05 + 0.05 * p) * (0.8 + 0.4 * rnd(i, 5))}
		<Sprite
			key={SOUL_KEYS[(i * 5 + Math.floor(clock / 16 + rnd(i, 9) * 3)) % SOUL_KEYS.length]}
			anchor={0.5}
			x={W / 2 + (up ? -1 : 1) * W * reach * p + Math.sin(clock * 1.5 + i) * U * 0.01}
			y={props.portalY + (up ? -1 : 1) * H * (0.15 + 0.2 * rnd(i, 6)) * p}
			width={h * 0.5}
			height={h}
			rotation={(up ? -1 : 1) * 0.15 * p}
			alpha={0.85 * fade(p, 0.15, 0.35)}
		/>
	{/each}
</Container>
