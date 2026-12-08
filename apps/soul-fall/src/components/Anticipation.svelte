<script lang="ts">
	// Scatter suspense on a column that is still to land: a soft column of gold light over the open rows.
	// (The sample game's beam of falling rocks was removed.) It fades out when the column stops.
	import { Graphics } from 'pixi-svelte';
	import { Tween } from 'svelte/motion';

	import { getContext } from '../game/context';
	import type { Reel } from '../game/stateGame.svelte';
	import { SYMBOL_SIZE } from '../game/constants';
	import { ROWS } from '../game/soulBoard';

	type Props = {
		reel: Reel;
		oncomplete: () => void;
	};

	const props: Props = $props();
	const context = getContext();
	const layout = $derived(context.stateGameDerived.boardLayout());
	const alpha = new Tween(0, { duration: 250 });
	alpha.set(1);

	// the rows of this column that are open
	const span = $derived.by(() => {
		let top = ROWS;
		let bottom = -1;
		for (let row = 0; row < ROWS; row++)
			if (context.stateGameDerived.isUnlocked(props.reel.reelIndex, row)) {
				top = Math.min(top, row);
				bottom = Math.max(bottom, row);
			}
		return bottom < 0 ? undefined : { top, bottom };
	});

	$effect(() => {
		if (props.reel.reelState.motion === 'stopped')
			alpha.set(0, { duration: 300 }).then(() => props.oncomplete());
	});
</script>

{#if span}
	<Graphics
		x={layout.x - layout.width / 2 + (props.reel.reelIndex + 0.5) * SYMBOL_SIZE}
		y={layout.y - layout.height / 2}
		alpha={alpha.current}
		draw={(g) => {
			const y0 = span.top * SYMBOL_SIZE - SYMBOL_SIZE * 0.4;
			const h = (span.bottom - span.top + 1) * SYMBOL_SIZE + SYMBOL_SIZE * 0.8;
			for (const [w, a] of [
				[1.3, 0.1],
				[0.95, 0.14],
				[0.5, 0.18],
			] as const)
				g.roundRect((-SYMBOL_SIZE * w) / 2, y0, SYMBOL_SIZE * w, h, SYMBOL_SIZE * 0.3).fill({
					color: 0xffd98a,
					alpha: a,
				});
		}}
	/>
{/if}
