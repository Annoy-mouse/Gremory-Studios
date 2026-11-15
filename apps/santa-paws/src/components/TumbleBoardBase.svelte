<script lang="ts">
	import TumbleSymbol from './TumbleSymbol.svelte';
	import { getContext } from '../game/context';

	const context = getContext();
</script>

{#each context.stateGameDerived.tumbleBoardCombined() as tumbleSymbols, reelIndex (reelIndex)}
	<!-- keyed by the symbol itself: when exploded symbols are removed, every cell stays with its own symbol as it slides
	     down (unkeyed, cells were reused by index and a cell could show another symbol's art at a new spot) -->
	{#each tumbleSymbols as tumbleSymbol (tumbleSymbol)}
		<TumbleSymbol {reelIndex} {tumbleSymbol} />
	{/each}
{/each}
