<script lang="ts" module>
	import type { MathPosition } from '../game/soulBoard';

	// Beams between souls: a Green Soul boosting Blue Souls, a Black Soul pulling them in.
	export type EmitterEventSoulLayer = {
		type: 'soulBeams';
		from: MathPosition;
		to: MathPosition[];
		color: number;
		duration: number;
	};
</script>

<script lang="ts">
	// The held souls of a feature, drawn over the board cells (state: stateGame.souls, kept by the book
	// handlers). Lives inside the board container, so positions match BoardZones' cells.
	import { Container, Graphics } from 'pixi-svelte';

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
	let now = $state(performance.now());
	$effect(() => {
		if (!beams.length) return;
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			beams = beams.filter((b) => b.until > t);
			if (beams.length) frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	context.eventEmitter.subscribeOnMount({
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
	</Container>
{/if}
