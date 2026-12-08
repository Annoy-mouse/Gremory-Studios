<script lang="ts">
	// The game's cover: what the player sees while it loads. Jessica's background is behind it (Heaven's
	// light above, Hell's fire below); souls drift up and down over it and the scales of judgement hang in
	// the middle with a soul on each pan. Title above, loading bar below.
	// PLACEHOLDER LOOK: scales, souls and title drawn in code until the cover art exists (art brief: LOGO, LOADING).
	import { TITLE_FONT, TEXT_FONT } from '../game/fonts';
	import { Container, Graphics, Text } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import AngelRig from './AngelRig.svelte';
	import DemonRig from './DemonRig.svelte';
	import { Tween } from 'svelte/motion';

	type Props = { progress: number; loaded: boolean };
	const props: Props = $props();

	const context = getContext();
	const main = $derived(context.stateLayoutDerived.mainLayout());
	const W = $derived(main.width);
	const H = $derived(main.height);
	const U = $derived(Math.min(W, H * 0.62)); // the cover's unit: it fits tall phones and wide desktops
	const cx = $derived(W / 2);
	const earthY = $derived(H * 0.53);

	let now = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	const seed = (i: number, k = 0) => {
		const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
		return x - Math.floor(x);
	};
	const WISPS = Array.from({ length: 16 }, (_, i) => i);
	const GOLD = 0xe9c46a;

	const wisp = (
		g: any,
		x: number,
		y: number,
		h: number,
		color: number,
		alpha: number,
		phase: number,
	) => {
		const w = h * 0.42;
		const tipX = x + Math.sin(phase) * w * 0.35;
		g.circle(x, y + h * 0.12, w * 1.6).fill({ color, alpha: alpha * 0.22 });
		g.moveTo(x - w, y + h * 0.15)
			.quadraticCurveTo(x - w * 0.9, y - h * 0.25, tipX, y - h * 0.6)
			.quadraticCurveTo(x + w * 0.9, y - h * 0.25, x + w, y + h * 0.15)
			.arc(x, y + h * 0.15, w, 0, Math.PI)
			.closePath()
			.fill({ color, alpha });
		g.circle(x, y + h * 0.12, w * 0.45).fill({ color: 0xffffff, alpha: alpha * 0.8 });
	};

	// the Angel (Heaven's side, left) and the Demon (Hell's side, right) stand beside the scales once
	// their pictures have loaded; on a phone they stand below the scales so the scales stay clear
	const portrait = $derived(context.stateLayoutDerived.layoutType() === 'portrait');
	const angelIn = new Tween(0, { duration: 900 });
	$effect(() => {
		if (props.loaded) angelIn.set(1);
	});

	// the scales sway gently, never settling
	const tilt = $derived(Math.sin(now / 2300) * 0.07);
	const beam = $derived(U * 0.3);
</script>

<!-- Jessica's background (Background.svelte) shows through: the cover adds only what moves over it -->
<Graphics
	draw={(g) => {
		// souls drifting: up into the light above Earth, down into the fire below
		for (const i of WISPS) {
			const up = i % 2 === 0;
			const t = (now / (9000 + seed(i, 1) * 6000) + seed(i, 2)) % 1;
			const x = cx + (seed(i, 3) - 0.5) * U * 1.5 + Math.sin(now / 1500 + i) * U * 0.02;
			const y = up ? earthY - t * earthY * 0.95 : earthY + t * (H - earthY) * 0.95;
			const a = 0.5 * Math.sin(t * Math.PI);
			wisp(g, x, y, U * (0.035 + 0.03 * seed(i, 4)), up ? 0xeee4ff : 0xffc2b0, a, now / 260 + i);
		}
	}}
/>

{#if props.loaded}
	<AngelRig
		mode="idle"
		alpha={angelIn.current}
		x={portrait ? W * 0.25 : cx - U * 0.85}
		y={portrait ? H * 0.94 : H * 0.98}
		height={portrait ? H * 0.38 : H * 0.85}
	/>
	<DemonRig
		mode="idle"
		alpha={angelIn.current}
		x={portrait ? W * 0.75 : cx + U * 0.85}
		y={portrait ? H * 0.94 : H * 0.98}
		height={portrait ? H * 0.38 : H * 0.85}
	/>
{/if}

<!-- the scales of judgement -->
<Container x={cx} y={earthY - U * 0.13}>
	<Graphics
		draw={(g) => {
			// post and base
			g.rect(-U * 0.008, -U * 0.02, U * 0.016, U * 0.3).fill(GOLD);
			g.moveTo(-U * 0.09, U * 0.28)
				.lineTo(U * 0.09, U * 0.28)
				.lineTo(U * 0.05, U * 0.25)
				.lineTo(-U * 0.05, U * 0.25)
				.closePath()
				.fill(GOLD);
			g.circle(0, -U * 0.02, U * 0.022).fill(GOLD);
			// beam
			const lx = -Math.cos(tilt) * beam,
				ly = -Math.sin(tilt) * beam - U * 0.02;
			const rx = Math.cos(tilt) * beam,
				ry = Math.sin(tilt) * beam - U * 0.02;
			g.moveTo(lx, ly)
				.lineTo(rx, ry)
				.stroke({ color: GOLD, width: U * 0.012 });
			// pans: Heaven's on the left, Hell's on the right
			for (const [x, y, rim, glow] of [
				[lx, ly, 0xbfd8ff, 0xeee4ff],
				[rx, ry, 0xff7a5a, 0xff4a1a],
			] as const) {
				const py = y + U * 0.16;
				g.moveTo(x, y)
					.lineTo(x - U * 0.07, py)
					.stroke({ color: GOLD, width: 1.5, alpha: 0.8 });
				g.moveTo(x, y)
					.lineTo(x + U * 0.07, py)
					.stroke({ color: GOLD, width: 1.5, alpha: 0.8 });
				g.circle(x, py - U * 0.03, U * 0.085).fill({ color: glow, alpha: 0.1 });
				g.moveTo(x - U * 0.08, py)
					.quadraticCurveTo(x, py + U * 0.05, x + U * 0.08, py)
					.closePath()
					.fill(GOLD);
				g.moveTo(x - U * 0.08, py)
					.lineTo(x + U * 0.08, py)
					.stroke({ color: rim, width: 2 });
				wisp(g, x, py - U * 0.045, U * 0.075, glow, 0.9, now / 220 + x);
			}
		}}
	/>
</Container>

<!-- title -->
<Text
	anchor={0.5}
	x={cx}
	y={H * 0.15}
	text="SOUL"
	style={{
		fill: 0xffe9a8,
		fontSize: U * 0.2,
		fontWeight: '900',
		fontFamily: TITLE_FONT,
		letterSpacing: U * 0.035,
		stroke: { color: 0x3a2206, width: U * 0.012 },
		dropShadow: { color: 0xffc94a, alpha: 0.55, blur: U * 0.05, distance: 0 },
	}}
/>
<Text
	anchor={0.5}
	x={cx}
	y={H * 0.15 + U * 0.17}
	text="FALL"
	style={{
		fill: 0xffe9a8,
		fontSize: U * 0.1,
		fontWeight: '900',
		fontFamily: TITLE_FONT,
		letterSpacing: U * 0.02,
		stroke: { color: 0x3a2206, width: U * 0.008 },
		dropShadow: { color: 0xffc94a, alpha: 0.5, blur: U * 0.04, distance: 0 },
	}}
/>
<Text
	anchor={0.5}
	x={cx}
	y={H * 0.15 + U * 0.3}
	text="HEAVEN  ·  EARTH  ·  HELL"
	style={{
		fill: 0xcfc3e8,
		fontSize: U * 0.034,
		fontFamily: TEXT_FONT,
		letterSpacing: U * 0.012,
	}}
/>

<!-- loading bar, then the invitation to start -->
{#if !props.loaded}
	<Graphics
		draw={(g) => {
			const bw = U * 0.6,
				bh = U * 0.018,
				by = H * 0.86;
			g.roundRect(cx - bw / 2, by, bw, bh, bh / 2).fill({ color: 0x000000, alpha: 0.5 });
			g.roundRect(cx - bw / 2, by, Math.max(bh, bw * (props.progress / 100)), bh, bh / 2).fill(
				GOLD,
			);
			g.roundRect(cx - bw / 2, by, bw, bh, bh / 2).stroke({ color: GOLD, alpha: 0.6, width: 1.5 });
		}}
	/>
{:else}
	<Text
		anchor={0.5}
		x={cx}
		y={H * 0.86}
		alpha={0.55 + 0.45 * Math.sin(now / 450)}
		text="TAP TO ENTER"
		style={{
			fill: 0xffe9a8,
			fontSize: U * 0.05,
			fontWeight: '700',
			fontFamily: TEXT_FONT,
			letterSpacing: U * 0.02,
			stroke: { color: 0x3a2206, width: 3 },
		}}
	/>
{/if}
