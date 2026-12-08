<script lang="ts">
	// The big-win title (BIG WIN and above): slow rays of light, the tier's plaque (Jessica's plaques,
	// assets/wins) popping in over a pulse of light, and the amount counting up under it. A tier with no
	// plaque falls back to its name in gold text.
	import { TITLE_FONT } from '../game/fonts';
	import type { Snippet } from 'svelte';
	import { onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { backOut } from 'svelte/easing';
	import { Container, Graphics, Sprite, Text } from 'pixi-svelte';
	import { soulSfx } from '../game/soulSfx';
	import { shakeBoard } from '../game/juice.svelte';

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

	// the tier's plaque, its width / height, and its size against the others (the ETERNAL FORTUNE and
	// MAX WIN plaques carry wings out to the sides, so they are drawn wider to keep the sign itself as big)
	const PLAQUES: Record<string, { key: string; aspect: number; size?: number }> = {
		'BIG WIN': { key: 'win.plaque.big', aspect: 1.405 },
		'SUPER WIN': { key: 'win.plaque.super', aspect: 1.344 },
		'MEGA WIN': { key: 'win.plaque.mega', aspect: 1.337 },
		'EPIC WIN': { key: 'win.plaque.epic', aspect: 1.124 },
		'ETERNAL FORTUNE': { key: 'win.plaque.eternal', aspect: 1.788, size: 1.25 },
		'MAX WIN': { key: 'win.plaque.max', aspect: 1.942, size: 1.3 },
	};
	const plaque = $derived(PLAQUES[props.title]);
	// the tier's stinger, as the title arrives
	onMount(() => {
		const t = props.title;
		soulSfx(t === 'MEGA WIN' ? 'megawin' : t === 'BIG WIN' || t === 'SUPER WIN' ? 'bigwin' : 'epicwin');
		// the plaque slams in: the board jolts (harder for the top tiers)
		if (t !== 'BIG WIN' && t !== 'SUPER WIN') shakeBoard(t === 'MEGA WIN' ? 5 : 8, t === 'MEGA WIN' ? 360 : 520);
	});
	const PW = SYMBOL_SIZE * 5.6;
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
	{#if plaque}
		<!-- a pulse of light behind the plaque, then the plaque itself, breathing -->
		<Sprite
			key="angel.burst"
			anchor={0.5}
			y={-SYMBOL_SIZE * 1.9}
			width={PW * 1.5 * (1 + 0.06 * Math.sin(now / 300))}
			height={PW * 1.5 * (1 + 0.06 * Math.sin(now / 300))}
			rotation={now / 4000}
			tint={0xffd27a}
			alpha={0.55}
			blendMode="add"
		/>
		<Sprite
			key={plaque.key}
			anchor={0.5}
			y={-SYMBOL_SIZE * 1.9}
			rotation={0.015 * Math.sin(now / 900)}
			width={PW * (plaque.size ?? 1) * (1 + 0.02 * Math.sin(now / 420))}
			height={((PW * (plaque.size ?? 1)) / plaque.aspect) * (1 + 0.02 * Math.sin(now / 420))}
		/>
	{:else}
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
	{/if}
	<Container y={SYMBOL_SIZE * 0.55}>
		{@render props.children()}
	</Container>
</Container>
