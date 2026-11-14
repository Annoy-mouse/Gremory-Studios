<script lang="ts">
	import { OnMount } from 'components-shared';

	import { getContext } from '../game/context';
	import SnowAnticipation from './SnowAnticipation.svelte';
	import { scatterGame } from '../scatter/game';

	const context = getContext();
	const hasAnticipation = $derived(
		context.stateGame.board.some((reel) => reel.reelState.anticipating),
	);
</script>

{#if hasAnticipation}
	<OnMount
		onmount={() => {
			// Santa Paws anticipates only for Scatters: the Christmas trees light up and their own music plays
			scatterGame.anticipationStart();
			return () => scatterGame.anticipationEnd();
		}}
	/>
{/if}

{#each context.stateGame.board as reel}
	{#if reel.reelState.anticipating}
		<!-- a snowstorm down the anticipating reel (replaces the light-beam Spine, Anticipation.svelte) -->
		<SnowAnticipation {reel} oncomplete={() => (reel.reelState.anticipating = false)} />
	{/if}
{/each}
