<script lang="ts">
	// The game's cover: what the player sees while it loads. Jessica's loading screen fills the screen
	// (the landscape picture on a wide screen, the portrait one on a phone: Heaven and the Angel, the
	// split portal, Hell and the Demon), her SOUL FALL logo breathes over it (on the portal's crown in
	// landscape, over the portal in portrait), a few souls drift up and down, and the loading bar, then
	// TAP TO ENTER, sit at the bottom. Drawn in screen space (LoadingScreen.svelte), not the game's frame.
	import { TEXT_FONT } from '../game/fonts';
	import { Graphics, Sprite, Text } from 'pixi-svelte';

	type Props = { progress: number; loaded: boolean; width: number; height: number };
	const props: Props = $props();

	const W = $derived(props.width);
	const H = $derived(props.height);
	const portrait = $derived(H > W);
	// the pictures' own sizes: each is scaled to cover the screen, centred
	const PIC = { landscape: { w: 1920, h: 1080 }, portrait: { w: 1080, h: 1920 } };
	const pic = $derived(PIC[portrait ? 'portrait' : 'landscape']);
	const k = $derived(Math.max(W / pic.w, H / pic.h));
	// a point on the picture (0..1) as a point on the screen
	const px = (u: number) => W / 2 + (u - 0.5) * pic.w * k;
	const py = (v: number) => H / 2 + (v - 0.5) * pic.h * k;
	const LOGO_RATIO = 1000 / 597;
	// the logo: on the portal's crown (landscape), over the portal (portrait); never wider than the screen
	const logoW = $derived(Math.min(W * 0.9, pic.w * k * (portrait ? 0.78 : 0.36)));
	const logoX = $derived(portrait ? W / 2 : px(0.5));
	const logoY = $derived(portrait ? py(0.43) : Math.max(py(0.13), logoW / LOGO_RATIO / 2 + 8));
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

<Sprite
	key={portrait ? 'cover.portrait' : 'cover.landscape'}
	anchor={0.5}
	x={W / 2}
	y={H / 2}
	width={pic.w * k}
	height={pic.h * k}
/>

<!-- souls drifting out of the portal: up into Heaven, down into Hell -->
<Graphics
	draw={(g) => {
		const ox = px(0.5),
			oy = portrait ? py(0.46) : py(0.45);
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

<Sprite
	key="cover.logo"
	anchor={0.5}
	x={logoX}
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
