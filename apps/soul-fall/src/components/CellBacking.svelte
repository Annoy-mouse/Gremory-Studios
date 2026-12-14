<script lang="ts">
	// A dark tile under every open cell, so each symbol has contrast behind it (Jessica, 2026-12-14:
	// "they look very small and blurry"). The backdrop behind the board is blurred and mid-bright (gold,
	// blue and orange), the same tones as the gold royals and the Scatter, so without this their edges
	// disappeared into it. Locked cells keep their fog and get nothing. Off during a feature: the board
	// holds souls then, not symbols (BoardBase).
	// PLACEHOLDER LOOK: drawn in code; a painted cell plate can replace it.
	import { Graphics } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import { getSymbolX, getSymbolY } from '../game/utils';

	const context = getContext();
	const S = SYMBOL_SIZE;
	/** how dark the tiles are (0 = invisible, 1 = solid) */
	const DARKNESS = 0.42;
	const INSET = S * 0.03;
	const RADIUS = S * 0.12;
</script>

<Graphics
	draw={(g) => {
		g.clear();
		if (context.stateGame.featureActive) return;
		context.stateGame.unlocked.forEach((rows, reel) => {
			rows.forEach((open, row) => {
				if (!open) return;
				const x = getSymbolX(reel) - S / 2 + INSET;
				const y = getSymbolY(row) - S / 2 + INSET;
				g.roundRect(x, y, S - INSET * 2, S - INSET * 2, RADIUS).fill({ color: 0x0a0610, alpha: DARKNESS });
			});
		});
	}}
/>
