<script lang="ts">
	import ReelSymbol from './ReelSymbol.svelte';
	import { getContext } from '../game/context';

	const context = getContext();
</script>

<!-- Locked cells show nothing (symbolIndexOfBoard is the board row; the padding rows are -1 and 14). -->
{#each context.stateGame.board as reel, reelIndex (reelIndex)}
	{#each reel.reelState.symbols as reelSymbol}
		{#if context.stateGameDerived.isUnlocked(reelIndex, reelSymbol.symbolIndexOfBoard)}
			<ReelSymbol {reelIndex} {reelSymbol} />
		{/if}
	{/each}
{/each}
