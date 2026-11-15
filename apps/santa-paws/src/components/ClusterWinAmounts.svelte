<script lang="ts" module>
	import ClusterWinAmount, { type RawWin, type Win } from './ClusterWinAmount.svelte';

	export type EmitterEventClusterWinAmounts = {
		type: 'showClusterWinAmounts';
		wins: RawWin[];
	};
</script>

<script lang="ts">
	import BoardContainer from './BoardContainer.svelte';
	import { getContext } from '../game/context';

	const context = getContext();

	let wins: Win[] = $state.raw([]); // raw: each amount is found again by identity when it removes itself

	// The amounts rise off the winning symbols on their own: the game does not wait for them, so the symbols shatter
	// as soon as their connected moments end (the amounts keep floating over the shatter). Each amount removes itself
	// when it has faded; amounts from the next tumble are added alongside any still rising.
	context.eventEmitter.subscribeOnMount({
		showClusterWinAmounts: (emitterEvent) => {
			const added: Win[] = emitterEvent.wins.map((rawWin) => {
				const win: Win = { ...rawWin, oncomplete: () => (wins = wins.filter((w) => w !== win)) };
				return win;
			});
			wins = [...wins, ...added];
		},
	});
</script>

<BoardContainer>
	{#each wins as win (win)}
		<ClusterWinAmount {win} />
	{/each}
</BoardContainer>
