<script lang="ts">
	// The big-win title (BIG WIN and above), drawn in code in Soul Fall's own look: slow rays of
	// light, the tier's name in gold and the amount counting up under it. PLACEHOLDER until the win
	// scenes are painted; it replaces the sample game's coin-and-banner animation.
	import { TITLE_FONT } from '../game/fonts';
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { backOut } from 'svelte/easing';
	import { Container, Graphics, Text } from 'pixi-svelte';

	import { SYMBOL_SIZE } from '../game/constants';
	import { getContext } from '../game/context';

	type Props = { title: string; children: Snippet };
	const props: Props = $props();

	const pop = new Tween(0, { duration: 0 });
	let now = $state(0);
	onMount(() => {
		pop.set(1, { duration: 520, easing: backOut });
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
	// a phone screen is narrow: the title is drawn smaller there so it never runs off the sides
	const portrait = $derived(getContext().stateLayoutDerived.layoutType() === 'portrait');
	const R = SYMBOL_SIZE * 9;
	const RAYS = 14;
</script>

<Graphics
	alpha={0.9 * Math.min(1, pop.current)}
	draw={(g) => {
		const turn = now / 9000;
		for (let i = 0; i < RAYS; i++) {
			const a = turn + (i * Math.PI * 2) / RAYS;
			const half = 0.075 + 0.02 * Math.sin(now / 700 + i);
			g.moveTo(0, 0)
				.lineTo(Math.cos(a - half) * R, Math.sin(a - half) * R)
				.lineTo(Math.cos(a + half) * R, Math.sin(a + half) * R)
				.closePath()
				.fill({ color: i % 2 ? 0xffd98a : 0xb48cff, alpha: 0.1 });
		}
		for (let i = 0; i < 6; i++)
			g.circle(0, 0, SYMBOL_SIZE * (4.2 - i * 0.6)).fill({ color: 0xffe6b0, alpha: 0.05 });
	}}
/>
<Container scale={pop.current * (portrait ? 0.68 : 1)}>
	<Text
		anchor={0.5}
		y={-SYMBOL_SIZE * 1.35}
		scale={1 + 0.025 * Math.sin(now / 420)}
		text={props.title}
		style={{
			fill: 0xffe39a,
			fontSize: SYMBOL_SIZE * 1.5,
			fontWeight: '900',
			fontFamily: TITLE_FONT,
			letterSpacing: 4,
			stroke: { color: 0x3a1c05, width: 8 },
			dropShadow: { color: 0xffb040, blur: 18, distance: 0, alpha: 0.9 },
		}}
	/>
	<Container y={SYMBOL_SIZE * 0.55}>
		{@render props.children()}
	</Container>
</Container>
