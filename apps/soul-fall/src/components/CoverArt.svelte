<script lang="ts">
	// The game's cover: what the player sees while it loads, built in layers (screen space,
	// LoadingScreen.svelte):
	//   1. the backdrop: Jessica's key art (Heaven, the split portal, Hell), blurred and darkened so
	//      it sits back (art/loading/key_art.png -> assets/cover/cover_backdrop.jpg)
	//   2. (nothing moves over the backdrop: no motes, no drifting souls)
	//   3. the Angel (Heaven's side) and the Demon (Hell's side), her full-body rigs, sharp and alive,
	//      each with a soul in hand; they step in once the game has loaded
	//   4. her SOUL FALL logo, breathing, and the loading bar, then TAP TO ENTER
	// The flat loading-screen pictures are kept in art/loading for reference.
	import { TEXT_FONT } from '../game/fonts';
	import { Graphics, Sprite, Text } from 'pixi-svelte';
	import { Tween } from 'svelte/motion';
	import AngelRig from './AngelRig.svelte';
	import DemonRig from './DemonRig.svelte';

	type Props = { progress: number; loaded: boolean; width: number; height: number };
	const props: Props = $props();

	const W = $derived(props.width);
	const H = $derived(props.height);
	const portrait = $derived(H > W);
	// the backdrop (2048 x 1152) covers the screen, centred on the portal
	const BG = { w: 2048, h: 1152 };
	const k = $derived(Math.max(W / BG.w, H / BG.h));
	// the logo with the Angel's and the Demon's wings (Jessica, 2026-12-14): 1600 x 640, wider than the
	// old one, so it gets a little more width for about the same height
	const LOGO_RATIO = 1600 / 640;
	const logoW = $derived(portrait ? W * 0.94 : Math.min(W * 0.42, H * 0.95));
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

	const GOLD = 0xe9c46a;
	const barY = $derived(H * 0.92);
	const barW = $derived(Math.min(W * 0.6, U * 0.9));
</script>

<Sprite key="cover.backdrop" anchor={0.5} x={W / 2} y={H / 2} width={BG.w * k} height={BG.h * k} />

<!-- no light motes over the cover: the white orbs were removed (Jessica, 2026-12-09) -->

{#if props.loaded}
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
