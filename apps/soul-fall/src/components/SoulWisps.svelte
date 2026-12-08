<script lang="ts" module>
	import type { MathPosition } from '../game/soulBoard';

	// one wisp per winning cluster, rising from the cluster's middle and fading away
	export type EmitterEventSoulWisps = { type: 'soulWisps'; clusters: MathPosition[][] };
</script>

<script lang="ts">
	// A soul in the base game (change list item 7): each winning cluster frees a faint soul that drifts
	// up and away, so the theme shows on every win, not only in the features. Visual only.
	// PLACEHOLDER LOOK: soft glowing dots drawn in code until the wisp art exists.
	import { Graphics } from 'pixi-svelte';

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
			const layout = context.stateGameDerived.boardLayout();
			const left = layout.x - layout.width / 2;
			const top = layout.y - layout.height / 2;
			const start = performance.now();
			wisps = [
				...wisps,
				...clusters.map((cells, i) => ({
					x0: left + cells.reduce((s, [, c]) => s + getSymbolX(c), 0) / cells.length,
					y0: top + cells.reduce((s, [r]) => s + (r + 0.5) * SYMBOL_SIZE, 0) / cells.length,
					start: start + i * 120,
					drift: i % 2 ? 1 : -1,
				})),
			];
			now = start;
		},
	});
</script>

{#if wisps.length}
	<Graphics
		draw={(g) => {
			for (const w of wisps) {
				const to = target(w);
				const k = (now - w.start) / FLIGHT;
				if (k <= 0 || k >= 1) continue;
				// rise, curving off to one side
				const e = 1 - (1 - k) ** 2;
				const cx = w.x0 - w.drift * SYMBOL_SIZE * 0.4;
				const cy = (w.y0 + to.y) / 2;
				const at = (u: number) => ({
					x: (1 - u) ** 2 * w.x0 + 2 * (1 - u) * u * cx + u ** 2 * to.x,
					y: (1 - u) ** 2 * w.y0 + 2 * (1 - u) * u * cy + u ** 2 * to.y,
				});
				const fade = Math.sin(Math.PI * Math.min(1, k * 1.2));
				for (let j = 6; j >= 0; j--) {
					const p = at(Math.max(0, e - j * 0.03));
					g.circle(p.x, p.y, SYMBOL_SIZE * (0.16 - j * 0.015)).fill({
						color: j ? 0x9fd8ff : 0xffffff,
						alpha: fade * (j ? 0.18 : 0.75),
					});
				}
			}
		}}
	/>
{/if}
