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
	import { Graphics, Sprite } from 'pixi-svelte';
	import { hasArt } from '../game/dropInArt';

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
		const c = TONES[tone];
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
			// a heartbeat: two quick swells, a rest
			const beat = (dt % 760) / 760;
			const k =
				beat < 0.14
					? Math.sin((beat / 0.14) * Math.PI)
					: beat > 0.24 && beat < 0.38
						? 0.6 * Math.sin(((beat - 0.24) / 0.14) * Math.PI)
						: 0;
			for (let i = 0; i < 3; i++)
				g.circle(cell.x, cell.y, S * (0.62 + 0.12 * i + 0.14 * k)).stroke({
					color: c.ring,
					width: 4 - i,
					alpha: (0.85 - i * 0.25) * (0.5 + 0.5 * k),
				});
		} else if (phase === 'slam' && dt < SLAM_MS) {
			const t = dt / SLAM_MS;
			const out = 1 - (1 - t) ** 3;
			// a shockwave and a burst of rays from the cell
			g.circle(cell.x, cell.y, S * (0.6 + 4.2 * out)).stroke({
				color: c.ring,
				width: 10 * (1 - t) + 1,
				alpha: 1 - t,
			});
			g.circle(cell.x, cell.y, S * (0.4 + 2.4 * out)).stroke({
				color: c.ray,
				width: 4 * (1 - t) + 1,
				alpha: (1 - t) * 0.8,
			});
			for (let i = 0; i < 16; i++) {
				const a = (i / 16) * Math.PI * 2 + 0.2;
				const r0 = S * (0.5 + 1.2 * out);
				const r1 = S * (0.9 + 3.4 * out);
				g.moveTo(cell.x + Math.cos(a) * r0, cell.y + Math.sin(a) * r0)
					.lineTo(cell.x + Math.cos(a) * r1, cell.y + Math.sin(a) * r1)
					.stroke({ color: c.ray, width: (i % 2 ? 3 : 6) * (1 - t), alpha: 1 - t });
			}
			g.circle(cell.x, cell.y, S * 0.7).fill({
				color: 0xffffff,
				alpha: Math.max(0, 0.9 - t * 2.2),
			});
		}
	}}
/>

<!-- the burst's drop-in art (dropInArt.ts), over the drawn shockwave -->
{#if phase === 'slam' && hasArt('showpiece.burst') && now - since < SLAM_MS}
	{@const t = (now - since) / SLAM_MS}
	<Sprite
		key="showpiece.burst"
		anchor={0.5}
		x={cell.x}
		y={cell.y}
		rotation={context.stateGameDerived.uprightTurn()}
		width={S * (1.5 + 7 * (1 - (1 - t) ** 3))}
		height={S * (1.5 + 7 * (1 - (1 - t) ** 3))}
		alpha={1 - t}
	/>
{/if}
