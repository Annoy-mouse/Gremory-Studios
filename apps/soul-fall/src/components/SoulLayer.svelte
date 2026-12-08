<script lang="ts" module>
	import type { MathPosition } from '../game/soulBoard';

	// Beams between souls: a Green Soul boosting Blue Souls, a Black Soul pulling them in.
	export type EmitterEventSoulLayer =
		| {
				type: 'soulBeams';
				from: MathPosition;
				to: MathPosition[];
				color: number;
				duration: number;
		  }
		// a short word at a cell, said the moment something happens ("×3", "+5 CELLS", "+2 SPINS")
		| { type: 'soulCallout'; position: MathPosition; text: string; color: number; big?: boolean }
		// the Black Soul collects: each Blue Soul is pulled into it, one after another
		| {
				type: 'soulCollect';
				to: MathPosition;
				from: MathPosition[];
				stagger: number; // ms between one soul leaving and the next
				flight: number; // ms each one takes to arrive
		  };
</script>

<script lang="ts">
	// The held souls of a feature, drawn over the board cells (state: stateGame.souls, kept by the book
	// handlers). Lives inside the board container, so positions match BoardZones' cells.
	import { TEXT_FONT } from '../game/fonts';
	import { Container, Graphics, Sprite, Text } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import { getSymbolX } from '../game/utils';
	import { unkey } from '../game/soulFeature';
	import SoulOrb from './SoulOrb.svelte';

	const context = getContext();
	const cx = (col: number) => getSymbolX(col);
	const cy = (row: number) => (row + 0.5) * SYMBOL_SIZE;

	let beams = $state<{ from: MathPosition; to: MathPosition[]; color: number; until: number }[]>(
		[],
	);
	const CALLOUT_MS = 1100;
	let callouts = $state<
		{
			id: number;
			position: MathPosition;
			text: string;
			color: number;
			big: boolean;
			start: number;
		}[]
	>([]);
	let pulled = $state<
		{ id: number; from: MathPosition; to: MathPosition; start: number; flight: number }[]
	>([]);
	let nextId = 0;
	let now = $state(performance.now());
	const busy = $derived(beams.length + callouts.length + pulled.length > 0);
	$effect(() => {
		if (!busy) return;
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			if (beams.some((b) => b.until <= t)) beams = beams.filter((b) => b.until > t);
			if (callouts.some((c) => c.start + CALLOUT_MS <= t))
				callouts = callouts.filter((c) => c.start + CALLOUT_MS > t);
			if (pulled.some((p) => p.start + p.flight <= t))
				pulled = pulled.filter((p) => p.start + p.flight > t);
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
	const ease = (t: number) => t * t * (3 - 2 * t);

	context.eventEmitter.subscribeOnMount({
		soulCallout: (e) => {
			callouts = [
				...callouts,
				{
					id: nextId++,
					position: e.position,
					text: e.text,
					color: e.color,
					big: !!e.big,
					start: performance.now(),
				},
			];
		},
		soulCollect: (e) => {
			const t0 = performance.now();
			pulled = [
				...pulled,
				...e.from.map((from, i) => ({
					id: nextId++,
					from,
					to: e.to,
					start: t0 + i * e.stagger,
					flight: e.flight,
				})),
			];
		},
		soulBeams: (e) => {
			beams = [
				...beams,
				{ from: e.from, to: e.to, color: e.color, until: performance.now() + e.duration },
			];
		},
	});
</script>

{#if context.stateGame.featureActive || Object.keys(context.stateGame.souls).length}
	<Container>
		{#each Object.entries(context.stateGame.souls) as [k, soul] (`${k}:${soul.orb}`)}
			{@const [row, col] = unkey(k)}
			<SoulOrb x={cx(col)} y={cy(row)} {soul} pulse={soul.value ?? soul.stored ?? 0} />
		{/each}
		<Graphics
			draw={(g) => {
				for (const b of beams) {
					const [fr, fc] = b.from;
					for (const [tr, tc] of b.to) {
						g.moveTo(cx(fc), cy(fr)).lineTo(cx(tc), cy(tr));
					}
					g.stroke({
						color: b.color,
						width: 4,
						alpha: Math.max(0, Math.min(1, (b.until - now) / 300)),
					});
				}
			}}
		/>
		<!-- Blue Souls being pulled into the Black Soul: they spiral in, shrinking -->
		{#each pulled as p (p.id)}
			{@const t = Math.max(0, Math.min(1, (now - p.start) / p.flight))}
			{@const k = ease(t)}
			{@const dx = cx(p.to[1]) - cx(p.from[1])}
			{@const dy = cy(p.to[0]) - cy(p.from[0])}
			{@const swirl = Math.sin(Math.PI * k) * 0.22}
			<Sprite
				key="soul.BLUE"
				anchor={0.5}
				x={cx(p.from[1]) + dx * k - dy * swirl}
				y={cy(p.from[0]) + dy * k + dx * swirl}
				width={SYMBOL_SIZE * (1 - 0.75 * k)}
				height={SYMBOL_SIZE * (1 - 0.75 * k)}
				rotation={k * 5}
				alpha={t <= 0 ? 1 : 1 - k * k * 0.6}
			/>
		{/each}
		<!-- callouts: rise from the cell, hold, fade -->
		{#each callouts as c (c.id)}
			{@const t = Math.max(0, Math.min(1, (now - c.start) / CALLOUT_MS))}
			<!-- upright on the portal board, so the callout rises up the screen -->
			<Container
				x={cx(c.position[1])}
				y={cy(c.position[0])}
				rotation={context.stateGameDerived.uprightTurn()}
			>
				<Text
					anchor={0.5}
					y={-SYMBOL_SIZE * (0.35 + 0.55 * Math.min(1, t * 2.2))}
					scale={t < 0.12 ? 0.6 + (t / 0.12) * 0.55 : 1.15 - Math.min(0.15, (t - 0.12) * 0.6)}
					alpha={t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1}
					text={c.text}
					style={{
						fill: c.color,
						fontSize: SYMBOL_SIZE * (c.big ? 0.5 : 0.4),
						fontWeight: '900',
						fontFamily: TEXT_FONT,
						stroke: { color: 0x0a0614, width: 5 },
					}}
				/>
			</Container>
		{/each}
	</Container>
{/if}
