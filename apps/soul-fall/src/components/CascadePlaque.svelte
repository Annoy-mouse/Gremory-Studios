<script lang="ts" module>
	export type EmitterEventCascadePlaque =
		| { type: 'cascadePlaqueReset' }
		| { type: 'cascadePlaqueUpdate'; multiplier: number };
</script>

<script lang="ts">
	// Cascade multiplier plaque on the top bar, x1 to x6 (front-end brief): an "increase" pulse when it
	// goes up, and the "max" state with flames at x6 (the math's CASCADE_MULT_CAP).
	// PLACEHOLDER LOOK: gold-trimmed dark plate, text and a flame glow drawn in code until the art exists.
	import { TEXT_FONT } from '../game/fonts';
	import { Container, Rectangle, Text } from 'pixi-svelte';
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';

	const MAX = 6;
	const context = getContext();

	let multiplier = $state(1);
	const pulse = new Tween(1, { duration: 260, easing: cubicOut });

	context.eventEmitter.subscribeOnMount({
		cascadePlaqueReset: () => (multiplier = 1),
		cascadePlaqueUpdate: async (e) => {
			if (e.multiplier > multiplier) {
				multiplier = e.multiplier;
				await pulse.set(1.25, { duration: 120 });
				await pulse.set(1);
			} else multiplier = e.multiplier;
		},
	});

	const W = SYMBOL_SIZE * 1.9;
	const H = SYMBOL_SIZE * 0.85;
	const layout = $derived(context.stateGameDerived.boardLayout());
	const isMax = $derived(multiplier >= MAX);
</script>

{#if !context.stateGame.featureActive}
	<Container x={layout.x} y={layout.y - layout.height / 2 - H * 0.75} scale={pulse.current}>
		{#if isMax}
			<Rectangle
				anchor={0.5}
				width={W + 14}
				height={H + 14}
				borderRadius={H / 2 + 7}
				backgroundColor={0xff5a14}
				backgroundAlpha={0.45}
			/>
		{/if}
		<Rectangle
			anchor={0.5}
			width={W}
			height={H}
			borderRadius={H / 2}
			backgroundColor={0x1a1426}
			backgroundAlpha={0.85}
			borderColor={isMax ? 0xffb347 : 0xd9b54a}
			borderWidth={2.5}
		/>
		<Text
			anchor={0.5}
			text={`×${multiplier}`}
			style={{
				fill: isMax ? 0xffcf6a : 0xf5e3a3,
				fontSize: H * 0.62,
				fontWeight: '800',
				fontFamily: TEXT_FONT,
			}}
		/>
	</Container>
{/if}
