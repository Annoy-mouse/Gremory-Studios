<script lang="ts">
	// The board has no frame. Light takes its place:
	//   - soft rays fall from the top of the screen down to the Earth row (Heaven's light);
	//   - the Earth row carries a faint green glow;
	//   - a red glow rises from the bottom of the screen up to the Earth row (Hell's fire).
	// It sits behind the board, so tiles and symbols stay readable.
	// PLACEHOLDER LOOK: drawn in code until the art exists.
	import { Graphics } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import { EARTH_ROW } from '../game/soulBoard';

	const context = getContext();
	const board = $derived(context.stateGameDerived.boardLayout());
	const main = $derived(context.stateLayoutDerived.mainLayout());

	let now = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	// [where along the board's width it lands (0..1), width in cells, drift speed, phase]
	const RAYS = [
		[0.08, 1.3, 5200, 0.0],
		[0.3, 0.9, 6100, 1.7],
		[0.5, 1.6, 4700, 3.1],
		[0.72, 1.0, 5600, 4.4],
		[0.93, 1.4, 6800, 5.6],
	];
	const STEPS = 14;
</script>

<Graphics
	draw={(g) => {
		const left = board.x - board.width / 2;
		const top = board.y - board.height / 2;
		const earthY = top + (EARTH_ROW + 0.5) * SYMBOL_SIZE;
		const S = SYMBOL_SIZE;
		const above = -S * 2; // start above the top of the screen
		// the HUD covers the bottom of the screen on phones, so the red starts just under the board
		const below = Math.min(main.height + S * 2, top + board.height + S * 3);

		// Heaven's rays: narrow at the top of the screen, wider where they reach Earth
		for (const [at, w, speed, phase] of RAYS) {
			const sway = Math.sin(now / speed + phase);
			const alpha = 0.05 + 0.035 * Math.sin(now / (speed * 0.6) + phase * 2);
			const xEarth = left + board.width * at + sway * S * 0.25;
			const xTop = board.x + (xEarth - board.x) * 0.45 + sway * S * 0.1;
			const wTop = S * w * 0.35;
			const wEarth = S * w;
			g.moveTo(xTop - wTop / 2, above)
				.lineTo(xTop + wTop / 2, above)
				.lineTo(xEarth + wEarth / 2, earthY)
				.lineTo(xEarth - wEarth / 2, earthY)
				.closePath()
				.fill({ color: 0xfff1c4, alpha });
			// a brighter core
			g.moveTo(xTop - wTop * 0.15, above)
				.lineTo(xTop + wTop * 0.15, above)
				.lineTo(xEarth + wEarth * 0.18, earthY)
				.lineTo(xEarth - wEarth * 0.18, earthY)
				.closePath()
				.fill({ color: 0xffffff, alpha: alpha * 0.6 });
		}

		// Hell's glow: strongest at the bottom of the screen, fading out as it reaches Earth
		const flicker = 0.85 + 0.15 * Math.sin(now / 420) * Math.sin(now / 1130);
		// overlapping soft domes centred under the board: each one reaches a little less high, so the
		// red is deepest at the bottom and thins out to nothing at the Earth row
		const reach = below - earthY;
		for (let i = 0; i < STEPS; i++) {
			const k = (i + 1) / STEPS; // 1 = the tallest dome, reaching Earth
			g.ellipse(board.x, below, board.width * (0.55 + 0.35 * k), reach * k).fill({
				color: k < 0.45 ? 0xff4a1a : 0xc41c14,
				alpha: 0.055 * flicker,
			});
		}

		// Earth's faint green glow along the row
		const breathe = 0.8 + 0.2 * Math.sin(now / 1900);
		for (let i = 0; i < 5; i++) {
			const k = i / 5;
			g.ellipse(board.x, earthY, board.width * (0.72 - 0.1 * k), S * (1.5 - 1.1 * k)).fill({
				color: 0x4dffc8,
				alpha: 0.035 * breathe,
			});
		}
	}}
/>
