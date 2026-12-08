<script lang="ts" module>
	import type { MathPosition } from '../game/soulBoard';

	// one wisp per winning cluster, rising from the cluster's middle and fading away
	export type EmitterEventSoulWisps = { type: 'soulWisps'; clusters: MathPosition[][] };
</script>

<script lang="ts">
	// A soul in the base game (change list item 7): each winning cluster frees a faint soul that drifts
	// up and away, so the theme shows on every win, not only in the features. Visual only.
	// The soul is Jessica's wisp trail (assets/wisp), flying head first along its curve.
	// Drawn inside a BoardContainer (Game.svelte), so positions are board space: a cell's centre is
	// (getSymbolX(column), (row + 0.5) * SYMBOL_SIZE), and the camera's turn and zoom apply to it.
	import { Container, Sprite } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import { getSymbolX } from '../game/utils';

	const context = getContext();
	const FLIGHT = 1100; // ms

	type Wisp = { x0: number; y0: number; start: number; drift: number };
	let wisps = $state<Wisp[]>([]);
	let now = $state(0);

	// where a wisp ends up: a few rows toward Heaven (up the board, which is the screen's left on the
	// portal board), drifting off to one side as it fades
	const target = (w: Wisp) => ({
		x: w.x0 + w.drift * SYMBOL_SIZE * 1.2,
		y: w.y0 - SYMBOL_SIZE * 3.5,
	});

	$effect(() => {
		if (!wisps.length) return;
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			wisps = wisps.filter((w) => t - w.start < FLIGHT);
			if (wisps.length) frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	context.eventEmitter.subscribeOnMount({
		soulWisps: ({ clusters }) => {
			const start = performance.now();
			wisps = [
				...wisps,
				...clusters.map((cells, i) => ({
					x0: cells.reduce((s, [, c]) => s + getSymbolX(c), 0) / cells.length,
					y0: cells.reduce((s, [r]) => s + (r + 0.5) * SYMBOL_SIZE, 0) / cells.length,
					start: start + i * 120,
					drift: i % 2 ? 1 : -1,
				})),
			];
			now = start;
		},
	});
</script>

{#if wisps.length}
	<Container>
		{#each wisps as w (w.start + w.x0)}
			{@const to = target(w)}
			{@const k = (now - w.start) / FLIGHT}
			{#if k > 0 && k < 1}
				<!-- rise, curving off to one side -->
				{@const e = 1 - (1 - k) ** 2}
				{@const cx = w.x0 - w.drift * SYMBOL_SIZE * 0.4}
				{@const cy = (w.y0 + to.y) / 2}
				{@const at = (u: number) => ({
					x: (1 - u) ** 2 * w.x0 + 2 * (1 - u) * u * cx + u ** 2 * to.x,
					y: (1 - u) ** 2 * w.y0 + 2 * (1 - u) * u * cy + u ** 2 * to.y,
				})}
				{@const p = at(e)}
				{@const q = at(Math.max(0, e - 0.05))}
				<!-- the head (the trail picture's left end) leads, turned to face the way it flies: a soft glow
				     under it, then the trail itself drawn solid and bright so it reads on Heaven's light too -->
				{@const fade = Math.sin(Math.PI * Math.min(1, k * 1.2))}
				{@const rot = Math.atan2(p.y - q.y, p.x - q.x) + Math.PI}
				<Sprite
					key="soul.wisp"
					anchor={{ x: 0.12, y: 0.5 }}
					x={p.x}
					y={p.y}
					width={SYMBOL_SIZE * 2.8}
					height={SYMBOL_SIZE * 2.8 * (187 / 640) * 1.6}
					rotation={rot}
					alpha={fade * 0.55}
					blendMode="add"
				/>
				<Sprite
					key="soul.wisp"
					anchor={{ x: 0.12, y: 0.5 }}
					x={p.x}
					y={p.y}
					width={SYMBOL_SIZE * 2.4}
					height={SYMBOL_SIZE * 2.4 * (187 / 640)}
					rotation={rot}
					alpha={fade}
				/>
			{/if}
		{/each}
	</Container>
{/if}
