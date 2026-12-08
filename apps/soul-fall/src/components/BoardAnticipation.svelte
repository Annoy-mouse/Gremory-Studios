<script lang="ts" module>
	// A late Scatter landing (or the 2nd Scatter of the deal): the board flashes.
	export type EmitterEventBoardAnticipation = { type: 'boardFlash'; strength: number };
</script>

<script lang="ts">
	// Anticipation in the base game (change list item 6): while 2 or more Scatters sit on the board and
	// no feature has started, the open cells' frame pulses gold, faster and hotter with every Scatter:
	// 2 = "one more and the feature starts", 3+ = "one more and it upgrades". A Scatter landing flashes
	// the board. Lives inside the board container, so it lines up with BoardZones.
	// PLACEHOLDER LOOK: drawn in code until the effect art exists.
	import { onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { Container, Graphics, Rectangle } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import { ROWS, COLS } from '../game/soulBoard';
	import { getSymbolX } from '../game/utils';

	const context = getContext();
	const level = $derived(context.stateGame.featureActive ? 0 : context.stateGame.anticipation);

	let t = $state(0);
	onMount(() => {
		let frame = requestAnimationFrame(function tick(now) {
			t = now / 1000;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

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

	// 2 Scatters: a slow gold breath; every Scatter after that beats faster and hotter
	const speed = $derived(1.6 + (level - 2) * 0.9);
	const pulse = $derived(level >= 2 ? 0.5 + 0.5 * Math.sin(t * Math.PI * speed) : 0);
	const colour = $derived(level >= 4 ? 0xff5a2a : level >= 3 ? 0xffa531 : 0xffd54a);
</script>

<Container>
	{#if level >= 2 && box.w > 0}
		<Graphics
			draw={(g) => {
				const pad = 4;
				for (let i = 0; i < 4; i++) {
					const grow = pad + i * 5 + pulse * 6;
					g.roundRect(box.x - grow, box.y - grow, box.w + grow * 2, box.h + grow * 2, 10 + grow)
						.stroke({ color: colour, width: 3, alpha: (0.55 - i * 0.12) * (0.45 + 0.55 * pulse) });
				}
			}}
		/>
	{/if}
	{#if flash.current > 0.01 && box.w > 0}
		<Rectangle x={box.x} y={box.y} width={box.w} height={box.h} backgroundColor={0xfff3c4} backgroundAlpha={flash.current} />
	{/if}
</Container>
