<script lang="ts">
	// Placeholder background: a plain colour while the new Santa Paws background is made. The old mine background
	// (Spine "foregroundAnimation" / "foregroundFeatureAnimation") was removed.
	import { Rectangle } from 'pixi-svelte';

	import { getContext } from '../game/context';

	const context = getContext();
	const colour = $derived(context.stateGame.gameType === 'freegame' ? 0x1a1033 : 0x111a30);
</script>

<Rectangle {...context.stateLayoutDerived.canvasSizes()} backgroundColor={colour} zIndex={-3} />
