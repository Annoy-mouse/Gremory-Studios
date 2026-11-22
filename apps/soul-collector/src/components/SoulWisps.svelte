<script lang="ts" module>
	import type { MathPosition } from '../game/soulBoard';

	// one wisp per winning cluster, from the cluster's middle into the Scatter meter
	export type EmitterEventSoulWisps = { type: 'soulWisps'; clusters: MathPosition[][] };
</script>

<script lang="ts">
	// A soul in the base game (change list item 7): each winning cluster lets a faint soul drift up into
	// the Scatter meter, so the theme shows on every win, not only in the features. Visual only.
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

	// where the meter sits (same placement as ScatterMeter.svelte)
	const target = () => {
		const layout = context.stateGameDerived.boardLayout();
		const S = SYMBOL_SIZE * 0.62;
		if (context.stateGameDerived.portal()) {
			// the portal board: the meter sits above the top open row in board space (the screen's left)
			const top = context.stateGameDerived.viewRows().top;
			return {
				x: layout.x - SYMBOL_SIZE / 2,
				y: layout.y - layout.height / 2 + top * SYMBOL_SIZE - S * 1.9,
			};
		}
		return context.stateLayoutDerived.layoutType() !== 'portrait'
			? { x: layout.x - layout.width / 2 - S * 1.6, y: layout.y }
			: { x: layout.x, y: layout.y - layout.height / 2 - S * 3.6 };
	};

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
			const to = target();
			for (const w of wisps) {
				const k = (now - w.start) / FLIGHT;
				if (k <= 0 || k >= 1) continue;
				// rise first, then curve into the meter
				const e = 1 - (1 - k) ** 2;
				const cx = (w.x0 + to.x) / 2 + w.drift * SYMBOL_SIZE * 1.5;
				const cy = Math.min(w.y0, to.y) - SYMBOL_SIZE * 2;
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
