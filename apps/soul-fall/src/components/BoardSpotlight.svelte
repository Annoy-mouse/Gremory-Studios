<script lang="ts" module>
	import type { MathPosition } from '../game/soulBoard';

	// The showpieces' spotlight (the late Scatter drop, the ladder climb):
	//   hold = the board darkens except one cell, which beats like a heart;
	//   slam = the dark lifts at once and the cell bursts (rays and a shockwave);
	//   off  = clear it.
	export type EmitterEventBoardSpotlight = {
		type: 'boardSpotlight';
		phase: 'hold' | 'slam' | 'off';
		position?: MathPosition;
		tone?: 'gold' | 'heaven' | 'hell';
	};
</script>

<script lang="ts">
	// Lives in the board's container (Board.svelte), so the cell lines up on any board, sideways or not.
	// PLACEHOLDER LOOK: drawn in code until the effect art exists.
	import { onMount } from 'svelte';
	import { Graphics } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import { fromMath } from '../game/soulBoard';
	import { getSymbolX } from '../game/utils';

	const context = getContext();
	const S = SYMBOL_SIZE;
	const TONES = {
		gold: { ring: 0xffd54a, ray: 0xfff0b0 },
		heaven: { ring: 0xbfe6ff, ray: 0xffffff },
		hell: { ring: 0xff5a2a, ray: 0xffb36b },
	};

	let phase = $state<'hold' | 'slam' | 'off'>('off');
	let tone = $state<keyof typeof TONES>('gold');
	let cell = $state({ x: 0, y: 0 });
	let since = $state(0);
	let now = $state(0);

	onMount(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	context.eventEmitter.subscribeOnMount({
		boardSpotlight: (e) => {
			if (e.position) {
				const { reel, row } = fromMath(e.position);
				cell = { x: getSymbolX(reel), y: row * S + S / 2 };
			}
			tone = e.tone ?? 'gold';
			phase = e.phase;
			since = performance.now();
		},
	});

	const VEIL_IN_MS = 380;
	const SLAM_MS = 800;
</script>

<Graphics
	draw={(g) => {
		const dt = now - since;
		const layout = context.stateGameDerived.boardLayout();
		if (phase === 'hold') {
			// the board goes dark, all but the one cell
			const veil = Math.min(1, dt / VEIL_IN_MS) * 0.74;
			const pad = S * 6;
			// four panels around the lit cell (a square hole a little bigger than the cell)
			const L = -pad,
				T = -pad,
				R = layout.width + pad,
				B = layout.height + pad;
			const h = S * 0.62;
			const x0 = cell.x - h,
				x1 = cell.x + h,
				y0 = cell.y - h,
				y1 = cell.y + h;
			const dark = { color: 0x05020c, alpha: veil };
			g.rect(L, T, R - L, y0 - T).fill(dark);
			g.rect(L, y1, R - L, B - y1).fill(dark);
			g.rect(L, y0, x0 - L, y1 - y0).fill(dark);
			g.rect(x1, y0, R - x1, y1 - y0).fill(dark);
			// no gold rings round the cell (Jessica, 2026-12-10)
			// the slam: no gold shockwave, rays or white flash (Jessica, 2026-12-10)
		}
	}}
/>

<!-- no burst picture on the slam either: it poured gold rays over the board (Jessica, 2026-12-10) -->
