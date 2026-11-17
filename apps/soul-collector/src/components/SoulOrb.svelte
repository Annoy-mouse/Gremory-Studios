<script lang="ts">
	// One held soul on the board (front-end brief, "Soul orbs"): pops in when it lands, pulses when it
	// activates, and draws its number on the lower third. PLACEHOLDER LOOK: coloured discs drawn in code
	// until the orb Spines exist.
	import { onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { backOut } from 'svelte/easing';
	import { Circle, Container, Graphics, Text } from 'pixi-svelte';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';

	import { SYMBOL_SIZE } from '../game/constants';
	import type { HeldSoul } from '../game/soulFeature';

	type Props = { x: number; y: number; soul: HeldSoul; pulse: number };
	const props: Props = $props();

	const LOOK: Record<HeldSoul['orb'], { fill: number; edge: number; ink: number }> = {
		BLUE: { fill: 0x2f7fe0, edge: 0xa9dcff, ink: 0xffffff },
		PURPLE: { fill: 0x7a3fd1, edge: 0xd9b8ff, ink: 0xffffff },
		GOLDEN: { fill: 0xe0a92a, edge: 0xfff0b0, ink: 0x2a1800 },
		GREEN: { fill: 0x2fae6a, edge: 0xb8ffd6, ink: 0xffffff },
		BLACK: { fill: 0x121018, edge: 0xc0283a, ink: 0xffd0d6 },
		PRISM: { fill: 0xf4f0ff, edge: 0xff6ad5, ink: 0x5a2a8a },
		SCATTER: { fill: 0xf2c14e, edge: 0x6b3d08, ink: 0x3a2200 },
	};

	const label = $derived.by(() => {
		const s = props.soul;
		switch (s.orb) {
			case 'BLUE':
				return bookEventAmountToCurrencyString(s.value ?? 0);
			case 'BLACK':
				return bookEventAmountToCurrencyString(s.stored ?? 0);
			case 'PURPLE':
				return `+${s.spins}`;
			case 'GOLDEN':
				return `+${s.opened}`;
			case 'GREEN':
			case 'PRISM':
				return `×${s.mult}`;
			case 'SCATTER':
				return 'S';
		}
	});

	const D = SYMBOL_SIZE * 0.84;
	const look = $derived(LOOK[props.soul.orb]);
	const scale = new Tween(0, { duration: 260, easing: backOut });
	onMount(() => void scale.set(1));
	// activate: a quick swell whenever `pulse` changes (Green boost, Prism, value_up)
	$effect(() => {
		if (props.pulse) scale.set(1.25, { duration: 110 }).then(() => scale.set(1, { duration: 180 }));
	});
</script>

<Container x={props.x} y={props.y} scale={scale.current}>
	<Circle
		anchor={0.5}
		diameter={D}
		backgroundColor={look.fill}
		borderColor={look.edge}
		borderWidth={2.5}
	/>
	{#if props.soul.orb === 'PURPLE'}
		<!-- the Hourglass Soul: it buys time -->
		<Graphics
			draw={(g) => {
				const w = D * 0.3, h = D * 0.26, y0 = -D * 0.12;
				g.moveTo(-w, y0 - h).lineTo(w, y0 - h).lineTo(0, y0).closePath().fill({ color: 0xffe39a, alpha: 0.9 });
				g.moveTo(0, y0).lineTo(w, y0 + h).lineTo(-w, y0 + h).closePath().fill({ color: 0xffe39a, alpha: 0.35 });
				g.moveTo(-w, y0 - h).lineTo(w, y0 - h).lineTo(-w, y0 + h).lineTo(w, y0 + h).closePath()
					.stroke({ color: 0xffd54a, width: 1.5 });
				g.moveTo(-w * 1.15, y0 - h).lineTo(w * 1.15, y0 - h).stroke({ color: 0xffd54a, width: 2.5 });
				g.moveTo(-w * 1.15, y0 + h).lineTo(w * 1.15, y0 + h).stroke({ color: 0xffd54a, width: 2.5 });
			}}
		/>
	{/if}
	{#if props.soul.orb === 'PRISM'}
		<Circle
			anchor={0.5}
			diameter={D * 0.62}
			backgroundColor={0xffffff}
			backgroundAlpha={0}
			borderColor={0x59d4ff}
			borderWidth={2}
		/>
	{/if}
	<Text
		anchor={0.5}
		y={props.soul.orb === 'SCATTER' ? 0 : props.soul.orb === 'PURPLE' ? D * 0.31 : D * 0.2}
		text={label}
		style={{
			fill: look.ink,
			fontSize: props.soul.orb === 'SCATTER' ? D * 0.5 : props.soul.orb === 'PURPLE' ? D * 0.22 : D * 0.26,
			fontWeight: '800',
			fontFamily: 'Arial',
		}}
	/>
</Container>
