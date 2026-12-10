<script lang="ts">
	// Scatter suspense on a column that is still to land. Draws nothing now; it ends when the column stops.
	import { Tween } from 'svelte/motion';

	import type { Reel } from '../game/stateGame.svelte';

	type Props = {
		reel: Reel;
		oncomplete: () => void;
	};

	const props: Props = $props();
	const alpha = new Tween(0, { duration: 250 });
	alpha.set(1);

	$effect(() => {
		if (props.reel.reelState.motion === 'stopped')
			alpha.set(0, { duration: 300 }).then(() => props.oncomplete());
	});
</script>

<!-- no glow: the gold column read as a yellow haze bar across the board (Jessica, 2026-12-09). The
     suspense is the sound and the characters; this only times the column's stop. -->
