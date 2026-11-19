<script lang="ts">
	// PLACEHOLDER backdrop: Jessica's cathedral picture (Heaven's windows above, mist at Earth, Hell's
	// crack below), until the final background art exists. It is a tall picture: on a phone it covers
	// the screen; on a wide screen it stands as a column behind the board and fades into darkness at the
	// sides. In a feature it dims a little so the board carries the scene.
	import { Graphics, Rectangle, Sprite } from 'pixi-svelte';

	import { getContext } from '../game/context';

	const RATIO = 768 / 1376; // the picture's width / height

	const context = getContext();
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const inFeature = $derived(context.stateGame.gameType === 'freegame');
	// cover the screen when it is narrower than the picture, otherwise fit its height
	const size = $derived.by(() => {
		const height = Math.max(canvas.height, canvas.width / RATIO);
		const wide = canvas.width > canvas.height * RATIO;
		const h = wide ? canvas.height : height;
		return { width: h * RATIO, height: h, wide };
	});
</script>

<Rectangle {...canvas} backgroundColor={0x07050d} zIndex={-3} />

<Sprite
	key="background"
	anchor={0.5}
	x={canvas.width / 2}
	y={canvas.height / 2}
	width={size.width}
	height={size.height}
	alpha={inFeature ? 0.6 : 0.9}
	zIndex={-2}
/>

{#if size.wide}
	<!-- soften the picture's left and right edges into the dark -->
	<Graphics
		zIndex={-1}
		draw={(g) => {
			const left = canvas.width / 2 - size.width / 2;
			const fade = size.width * 0.22;
			const STEPS = 12;
			for (let i = 0; i < STEPS; i++) {
				const w = (fade * (STEPS - i)) / STEPS;
				g.rect(left - 1, 0, w + 1, canvas.height).fill({ color: 0x07050d, alpha: 0.2 });
				g.rect(left + size.width - w, 0, w + 1, canvas.height).fill({ color: 0x07050d, alpha: 0.2 });
			}
		}}
	/>
{/if}
