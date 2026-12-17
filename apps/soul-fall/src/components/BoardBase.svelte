<script lang="ts">
	import ReelSymbol from './ReelSymbol.svelte';
	import { getContext } from '../game/context';

	const context = getContext();
</script>

<!-- Locked cells show nothing (symbolIndexOfBoard is the board row; the padding rows are -1 and 14).
     During a feature the board holds souls, not symbols: SoulLayer draws them. -->
{#each context.stateGame.board as reel, reelIndex (reelIndex)}
	{#each reel.reelState.symbols as reelSymbol, idx (idx)}
		{#if !context.stateGame.featureActive && context.stateGameDerived.isUnlocked(reelIndex, reelSymbol.symbolIndexOfBoard)}
			<ReelSymbol {reelIndex} {reelSymbol} />
		{/if}
	{/each}
{/each}
