<script lang="ts">
	import TumbleSymbol from './TumbleSymbol.svelte';
	import { getContext } from '../game/context';

	const context = getContext();
</script>

{#each context.stateGameDerived.tumbleBoardCombined() as tumbleSymbols, reelIndex (reelIndex)}
	{@const adding = context.stateGame.tumbleBoardAdding[reelIndex]?.length ?? 0}
	{#each tumbleSymbols as tumbleSymbol, index (tumbleSymbol)}
		<TumbleSymbol {reelIndex} rowIndex={index >= adding ? index - adding : undefined} {tumbleSymbol} />
	{/each}
{/each}
