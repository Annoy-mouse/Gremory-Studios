<script lang="ts">
	// The game's cover: what the player sees while it loads, built in layers (screen space,
	// LoadingScreen.svelte):
	//   1. the backdrop: Jessica's key art (Heaven, the split portal, Hell), blurred and darkened so
	//      it sits back (art/loading/key_art.png -> assets/cover/cover_backdrop.jpg)
	//   2. light motes drifting out of the portal while it loads; once loaded, CoverLife.svelte: Heaven's
	//      light, sparkles and feathers, the portal turning, souls drifting out, Hell's embers and smoke
	//   3. the Angel (Heaven's side) and the Demon (Hell's side), her full-body rigs, sharp and alive,
	//      each with a soul in hand; they step in once the game has loaded
	//   4. her SOUL FALL logo, breathing, and the loading bar, then TAP TO ENTER
	// The flat loading-screen pictures are kept in art/loading for reference.
	import { TEXT_FONT } from '../game/fonts';
	import { Graphics, Sprite, Text } from 'pixi-svelte';
	import { Tween } from 'svelte/motion';
	import AngelRig from './AngelRig.svelte';
	import DemonRig from './DemonRig.svelte';
	import CoverLife from './CoverLife.svelte';

	type Props = { progress: number; loaded: boolean; width: number; height: number };
	const props: Props = $props();

	const W = $derived(props.width);
	const H = $derived(props.height);
	const portrait = $derived(H > W);
	// the backdrop (2048 x 1152) covers the screen, centred on the portal
	const BG = { w: 2048, h: 1152 };
	const k = $derived(Math.max(W / BG.w, H / BG.h));
	const LOGO_RATIO = 1000 / 597;
	const logoW = $derived(portrait ? W * 0.86 : Math.min(W * 0.4, H * 0.62));
	const logoY = $derived(portrait ? H * 0.17 : H * 0.17);
	// the characters: either side of the portal on a wide screen; side by side under the logo on a phone
	const U0 = $derived(Math.min(W, H * 0.62));
	const angel = $derived(
		portrait
			? { x: W * 0.27, y: H * 0.87, height: H * 0.42 }
			: { x: W / 2 - U0 * 0.85, y: H * 0.99, height: H * 0.86 },
	);
	const demon = $derived(
		portrait
			? { x: W * 0.73, y: H * 0.87, height: H * 0.42 }
			: { x: W / 2 + U0 * 0.85, y: H * 0.99, height: H * 0.86 },
	);
	const stepIn = new Tween(0, { duration: 900 });
	$effect(() => {
		if (props.loaded) stepIn.set(1);
	});
	const U = $derived(Math.min(W, H));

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
	const WISPS = Array.from({ length: 12 }, (_, i) => i);
	const GOLD = 0xe9c46a;
	const barY = $derived(H * 0.92);
	const barW = $derived(Math.min(W * 0.6, U * 0.9));
</script>

<Sprite key="cover.backdrop" anchor={0.5} x={W / 2} y={H / 2} width={BG.w * k} height={BG.h * k} />

<!-- souls drifting out of the portal: up into Heaven, down into Hell -->
<Graphics
	draw={(g) => {
		const ox = W / 2,
			oy = H / 2 + (0.47 - 0.5) * BG.h * k;
		for (const i of WISPS) {
			const up = i % 2 === 0;
			const t = (now / (7000 + seed(i, 1) * 5000) + seed(i, 2)) % 1;
			const spread = (seed(i, 3) - 0.5) * (portrait ? W * 0.7 : W * 0.5);
			const x = ox + spread * t + Math.sin(now / 1300 + i) * U * 0.01;
			const y = oy + (up ? -1 : 1) * t * H * 0.4;
			const a = 0.55 * Math.sin(t * Math.PI);
			const r = U * (0.006 + 0.006 * seed(i, 4));
			g.circle(x, y, r * 3).fill({ color: up ? 0xfff0c8 : 0xff7a3a, alpha: a * 0.25 });
			g.circle(x, y, r).fill({ color: 0xffffff, alpha: a });
		}
	}}
/>

{#if props.loaded}
	<CoverLife width={W} height={H} portalY={H / 2 + (0.47 - 0.5) * BG.h * k} alpha={stepIn.current} />
	<AngelRig mode="idle" alpha={stepIn.current} {...angel} />
	<DemonRig mode="idle" alpha={stepIn.current} {...demon} />
{/if}

<Sprite
	key="cover.logo"
	anchor={0.5}
	x={W / 2}
	y={logoY + Math.sin(now / 1400) * U * 0.004}
	width={logoW * (1 + 0.012 * Math.sin(now / 900))}
	height={(logoW / LOGO_RATIO) * (1 + 0.012 * Math.sin(now / 900))}
/>

<!-- loading bar, then the invitation to start -->
{#if !props.loaded}
	<Graphics
		draw={(g) => {
			const bh = Math.max(6, U * 0.014);
			const x0 = W / 2 - barW / 2;
			g.roundRect(x0 - 3, barY - 3, barW + 6, bh + 6, bh).fill({ color: 0x000000, alpha: 0.55 });
			g.roundRect(x0, barY, Math.max(bh, barW * (props.progress / 100)), bh, bh / 2).fill(GOLD);
			g.roundRect(x0, barY, barW, bh, bh / 2).stroke({ color: GOLD, alpha: 0.7, width: 1.5 });
		}}
	/>
{:else}
	<Text
		anchor={0.5}
		x={W / 2}
		y={barY}
		alpha={0.55 + 0.45 * Math.sin(now / 450)}
		text="TAP TO ENTER"
		style={{
			fill: 0xffe9a8,
			fontSize: U * 0.045,
			fontWeight: '700',
			fontFamily: TEXT_FONT,
			letterSpacing: U * 0.015,
			stroke: { color: 0x2a1404, width: 5 },
			dropShadow: { color: 0x000000, alpha: 0.7, blur: 8, distance: 0 },
		}}
	/>
{/if}
