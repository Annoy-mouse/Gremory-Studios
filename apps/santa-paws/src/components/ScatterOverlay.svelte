<script lang="ts">
	// The layer landed Christmas tree Scatters are drawn on: above every board layer and outside the board mask, so a
	// top-row tree's star can rise over the frame instead of being cut off. Below the win screens and bonus intros.
	// ScatterCell moves its tree here once the reel has landed and back into the (masked) board while it spins.
	import { onDestroy } from 'svelte';
	import { Container } from 'pixi.js';
	import { getContextParent } from 'pixi-svelte';

	import { scatterGame } from '../scatter/game';

	const parent = getContextParent();
	const layer = new Container();
	layer.label = 'scatter-overlay';
	parent.addToParent(layer);
	scatterGame.setOverlay(layer);

	onDestroy(() => {
		scatterGame.setOverlay(undefined);
		layer.destroy({ children: false });
	});
</script>
