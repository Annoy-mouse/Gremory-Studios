<script lang="ts">
	// Life on a resting board, behind the symbols (Jessica's particle sheet, particles.ts): in Heaven (the
	// rows above Earth) gold sparkles drift slowly down and twinkle, and now and then a feather falls,
	// rocking; in Hell (the rows below) embers rise and cool to ash as they go. Each mote
	// loops on its own clock, so the board never moves in step. Cheap: one clock, a few dozen sprites.
	import { onMount } from 'svelte';
	import { Sprite } from 'pixi-svelte';

	import { SYMBOL_SIZE, BOARD_SIZES } from '../game/constants';
	import { EARTH_ROW, ROWS } from '../game/soulBoard';
	import { SPARKS, FEATHERS, emberAt } from '../game/particles';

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
			feather: false,
			look: Math.floor(Math.random() * 6),
		}));
	// a few feathers among Heaven's sparkles: bigger, slower, drawn solid
	const feathers = make(4, HEAVEN, false).map((m) => ({
		...m,
		feather: true,
		size: S * (0.16 + Math.random() * 0.08),
		period: m.period * 1.4,
		sway: m.sway * 2,
	}));
	const MOTES = [...make(14, HEAVEN, false), ...feathers, ...make(18, HELL, true)];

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
	{@const x = m.x + Math.sin(p * Math.PI * 2 + m.phase * 6) * m.sway}
	{@const tw = 0.6 + 0.4 * Math.sin((now / 1000) * m.twinkle + m.phase * 9)}
	{#if m.feather}
		<Sprite
			key={FEATHERS[m.look]}
			anchor={0.5}
			{x}
			{y}
			width={m.size}
			height={m.size}
			rotation={Math.sin(p * Math.PI * 6 + m.phase * 6) * 0.6}
			alpha={edge * 0.6}
		/>
	{:else if m.rising}
		{@const e = emberAt(p)}
		<Sprite
			key={e.key}
			anchor={0.5}
			{x}
			{y}
			width={m.size * 1.3}
			height={m.size * 1.3}
			rotation={p * 4}
			alpha={edge * (e.glowing ? 0.8 * tw : 0.45)}
			blendMode={e.glowing ? 'add' : 'normal'}
		/>
	{:else}
		<Sprite
			key={SPARKS[m.look]}
			anchor={0.5}
			{x}
			{y}
			width={m.size * 1.5 * tw}
			height={m.size * 1.5 * tw}
			alpha={edge * 0.6 * tw}
			blendMode="add"
		/>
	{/if}
{/each}
