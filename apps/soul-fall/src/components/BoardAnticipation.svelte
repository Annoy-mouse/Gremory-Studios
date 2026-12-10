<script lang="ts" module>
	// A late Scatter landing (or the 2nd Scatter of the deal): the board flashes.
	export type EmitterEventBoardAnticipation = { type: 'boardFlash'; strength: number };
</script>

<script lang="ts">
	// A Scatter landing flashes the open board. (The gold border that pulsed round the board while 2+
	// Scatters were down is gone.) Lives inside the board container, so it lines up with BoardZones.
	// PLACEHOLDER LOOK: drawn in code until the effect art exists.
	import { Tween } from 'svelte/motion';
	import { Container, Rectangle } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import { ROWS, COLS } from '../game/soulBoard';
	import { getSymbolX } from '../game/utils';

	const context = getContext();

	const flash = new Tween(0, { duration: 0 });
	context.eventEmitter.subscribeOnMount({
		boardFlash: async ({ strength }) => {
			await flash.set(strength, { duration: 60 });
			await flash.set(0, { duration: 420 });
		},
	});

	// the open area's bounding box, in board coordinates (cells are SYMBOL_SIZE squares)
	const box = $derived.by(() => {
		let r0 = ROWS, r1 = -1, c0 = COLS, c1 = -1;
		for (let c = 0; c < COLS; c++)
			for (let r = 0; r < ROWS; r++)
				if (context.stateGameDerived.isUnlocked(c, r)) {
					r0 = Math.min(r0, r); r1 = Math.max(r1, r);
					c0 = Math.min(c0, c); c1 = Math.max(c1, c);
				}
		if (r1 < 0) return { x: 0, y: 0, w: 0, h: 0 };
		const x = getSymbolX(c0) - SYMBOL_SIZE / 2;
		return { x, y: r0 * SYMBOL_SIZE, w: getSymbolX(c1) + SYMBOL_SIZE / 2 - x, h: (r1 - r0 + 1) * SYMBOL_SIZE };
	});

</script>

<Container>
	<!-- no gold border while Scatters are down (Jessica, 2026-12-09); a Scatter landing still flashes -->
	{#if flash.current > 0.01 && box.w > 0}
		<Rectangle x={box.x} y={box.y} width={box.w} height={box.h} backgroundColor={0xfff3c4} backgroundAlpha={flash.current} />
	{/if}
</Container>
