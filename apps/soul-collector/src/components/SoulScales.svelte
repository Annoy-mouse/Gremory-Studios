<script lang="ts">
	// The 5-Scatter tie-break (Pearly Gates vs River Styx), shown as a pair of scales: Heaven pan on the
	// left, Hell pan on the right. The beam starts level, wobbles, then tips down towards the winning side.
	// PLACEHOLDER LOOK: drawn in code until the scales art exists.
	import { onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { elasticOut } from 'svelte/easing';
	import { Container, Graphics, Text } from 'pixi-svelte';

	// No side had 3+ Scatters, so the math draws the winner (run.py TIE_BREAK_PEARLY: 40% Heaven, 60% Hell):
	// the pans carry no counts, the scales just tip.
	type Props = { side: 'heaven' | 'hell'; size: number; turbo?: boolean };
	const props: Props = $props();

	const TILT = 0.32; // radians; + tips the right (Hell) pan down
	const tilt = new Tween(0);
	onMount(async () => {
		const d = props.turbo ? 0.4 : 1;
		await tilt.set(-0.12, { duration: 260 * d });
		await tilt.set(0.12, { duration: 300 * d });
		await tilt.set(-0.06, { duration: 260 * d });
		await tilt.set(props.side === 'hell' ? TILT : -TILT, { duration: 900 * d, easing: elasticOut });
	});

	const S = $derived(props.size);
	const arm = $derived(S * 0.42);
	// pans hang straight down from the beam ends
	const end = (dir: -1 | 1) => ({
		x: dir * arm * Math.cos(tilt.current),
		y: dir * arm * Math.sin(tilt.current),
	});
	const left = $derived(end(-1));
	const right = $derived(end(1));
	const drop = $derived(S * 0.3);
</script>

<Container>
	<Graphics
		draw={(g) => {
			// post and base
			g.moveTo(0, -S * 0.06)
				.lineTo(0, S * 0.5)
				.stroke({ color: 0xd9b54a, width: S * 0.03 });
			g.roundRect(-S * 0.16, S * 0.48, S * 0.32, S * 0.06, S * 0.03).fill(0xd9b54a);
			// beam
			g.moveTo(left.x, left.y)
				.lineTo(right.x, right.y)
				.stroke({ color: 0xf5e3a3, width: S * 0.025 });
			g.circle(0, 0, S * 0.04).fill(0xf5e3a3);
			// chains and pans
			for (const [p, color] of [
				[left, 0xbfe6ff],
				[right, 0xff6a4a],
			] as const) {
				g.moveTo(p.x, p.y)
					.lineTo(p.x - S * 0.1, p.y + drop)
					.stroke({ color: 0xd9b54a, width: 1.5 });
				g.moveTo(p.x, p.y)
					.lineTo(p.x + S * 0.1, p.y + drop)
					.stroke({ color: 0xd9b54a, width: 1.5 });
				g.ellipse(p.x, p.y + drop, S * 0.13, S * 0.035).fill({ color, alpha: 0.9 });
			}
		}}
	/>
	<Text
		anchor={0.5}
		x={left.x}
		y={left.y + drop + S * 0.11}
		text="HEAVEN"
		style={{ fill: 0xbfe6ff, fontSize: S * 0.065, fontWeight: '800', fontFamily: 'Arial' }}
	/>
	<Text
		anchor={0.5}
		x={right.x}
		y={right.y + drop + S * 0.11}
		text="HELL"
		style={{ fill: 0xff8a6a, fontSize: S * 0.065, fontWeight: '800', fontFamily: 'Arial' }}
	/>
</Container>
