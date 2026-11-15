<script lang="ts">
	// The title screen itself (logo, loading bar, "press anywhere") is HTML: SantaPawsTitle.svelte, rendered by
	// Game.svelte over the canvas. Once the player presses, the blizzard transition (Transition.svelte) whites out the
	// screen, the game appears underneath at the white-out, and the storm clears over it (it used to be the sample
	// game's falling rocks).
	import { getContext } from '../game/context';

	type Props = {
		/** true once the player has pressed "continue" on the title screen */
		started: boolean;
		onloaded: () => void;
	};

	const props: Props = $props();
	const context = getContext();
	let begun = false;

	$effect(() => {
		if (!props.started || begun) return;
		begun = true;
		void context.eventEmitter.broadcastAsync({ type: 'transition' }).then(() => props.onloaded());
	});
</script>
