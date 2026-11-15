<script lang="ts" module>
	export type EmitterEventBoardFrame =
		| { type: 'boardFrameGlowShow' }
		| { type: 'boardFrameGlowHide' };
</script>

<script lang="ts">
	// The board frame. The free spins glow (boardFrameGlowShow / Hide) was the sample game's purple reel-house glow
	// spine: sized for the old reel house, it showed as a pink band flashing under the frost frame's snow, so it is no
	// longer drawn (the events are still sent; nothing listens).
	import BoardArt from './BoardArt.svelte';
</script>

<!-- the frost doghouse frame, backing and grid (the ice and ornaments are drawn in front of the reels: BoardArt part="front") -->
<BoardArt part="back" />
