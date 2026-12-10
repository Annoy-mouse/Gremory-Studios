<script lang="ts">
	// Life on the cover (CoverArt.svelte): only a few souls (Jessica's soul figures) drifting slowly out
	// of the portal, up and left into Heaven or down and right into Hell. The light wheels, sparkles
	// (the white orbs), feathers, embers and smoke were removed: too much going on (Jessica, 2026-12-09).
	// Screen space, the same size as the cover; it fades in with the characters once the game has loaded.
	import { Container, Sprite } from 'pixi-svelte';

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
		'soul.GOLDEN.m',
		'soul.GOLDEN.f',
	];
</script>

<Container alpha={props.alpha}>
	<!-- souls drifting out of the portal: up and left to Heaven, down and right to Hell -->
	{#each range(3) as i}
		{@const p = life(i, 22, 40)}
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
