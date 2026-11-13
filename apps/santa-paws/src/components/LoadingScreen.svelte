<script lang="ts">
	// The title screen itself (logo, loading bar, "press anywhere") is HTML: SantaPawsTitle.svelte, rendered by
	// Game.svelte over the canvas. This component only plays the transition into the game once the player presses.
	import { FadeContainer } from 'components-pixi';

	import TransitionAnimation from './TransitionAnimation.svelte';

	type Props = {
		/** true once the player has pressed "continue" on the title screen */
		started: boolean;
		onloaded: () => void;
	};

	const props: Props = $props();
</script>

<!-- transition between the title screen and the game -->
<FadeContainer show={props.started}>
	<TransitionAnimation oncomplete={props.onloaded} />
</FadeContainer>
