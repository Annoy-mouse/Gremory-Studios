<script lang="ts">
	// Life on a resting board, behind the symbols: in Heaven (the rows above Earth) motes of gold light
	// drift slowly down and twinkle; in Hell (the rows below) embers rise, flicker and go out. Each mote
	// loops on its own clock, so the board never moves in step. Cheap: one clock, a few dozen sprites.
	import { onMount } from 'svelte';
	import { Sprite } from 'pixi-svelte';

	import { SYMBOL_SIZE, BOARD_SIZES } from '../game/constants';
	import { EARTH_ROW, ROWS } from '../game/soulBoard';

	const S = SYMBOL_SIZE;
	const W = BOARD_SIZES.width;
	const HEAVEN = { top: 0, bottom: EARTH_ROW * S };
	const HELL = { top: (EARTH_ROW + 1) * S, bottom: ROWS * S };

	const make = (n: number, zone: typeof HEAVEN, rising: boolean) =>
		Array.from({ length: n }, () => ({
			x: Math.random() * W,
			sway: 6 + Math.random() * 14, // sideways drift, board units
			period: (rising ? 5200 : 9000) * (0.7 + Math.random() * 0.6), // ms for one trip
			phase: Math.random(),
			size: S * (rising ? 0.08 + Math.random() * 0.1 : 0.1 + Math.random() * 0.14),
			twinkle: 2 + Math.random() * 4,
			zone,
			rising,
		}));
	const MOTES = [...make(16, HEAVEN, false), ...make(18, HELL, true)];

	let now = $state(0);
	onMount(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
</script>

{#each MOTES as m}
	{@const p = (now / m.period + m.phase) % 1}
	{@const span = m.zone.bottom - m.zone.top}
	{@const y = m.rising ? m.zone.bottom - p * span : m.zone.top + p * span}
	{@const edge = Math.min(1, p / 0.15, (1 - p) / 0.2)}
	<Sprite
		key="angel.burst"
		anchor={0.5}
		x={m.x + Math.sin(p * Math.PI * 2 + m.phase * 6) * m.sway}
		{y}
		width={m.size}
		height={m.size}
		rotation={p * 4}
		tint={m.rising ? 0xff6a24 : 0xffe2a0}
		alpha={edge * (m.rising ? 0.75 : 0.55) * (0.6 + 0.4 * Math.sin(now / 1000 * m.twinkle + m.phase * 9))}
		blendMode="add"
	/>
{/each}
