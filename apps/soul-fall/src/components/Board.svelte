<script lang="ts" module>
	import type { RawSymbol, Position } from '../game/types';

	export type EmitterEventBoard =
		| { type: 'boardSettle'; board: RawSymbol[][] }
		| { type: 'boardShow' }
		| { type: 'boardHide' }
		| {
				type: 'boardWithAnimateSymbols';
				symbolPositions: Position[];
		  };
</script>

<script lang="ts">
	import { waitForResolve } from 'utils-shared/wait';
	import { BoardContext } from 'components-shared';
	import { Container } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import BoardContainer from './BoardContainer.svelte';
	import BoardMask from './BoardMask.svelte';
	import BoardBase from './BoardBase.svelte';
	import BoardZones from './BoardZones.svelte';
	import SoulLayer from './SoulLayer.svelte';
	import BaseMoments from './BaseMoments.svelte';
	import BoardAnticipation from './BoardAnticipation.svelte';
	import CellBacking from './CellBacking.svelte';
	import { symbolFilters } from '../game/symbolLook';

	const context = getContext();

	let show = $state(true);

	context.eventEmitter.subscribeOnMount({
		stopButtonClick: () => context.stateGameDerived.enhancedBoard.stop(),
		boardSettle: ({ board }) => context.stateGameDerived.enhancedBoard.settle(board),
		boardShow: () => (show = true),
		boardHide: () => (show = false),
		boardWithAnimateSymbols: async ({ symbolPositions }) => {
			const getPromises = () =>
				symbolPositions.map(async (position) => {
					const reelSymbol = context.stateGame.board[position.reel].reelState.symbols[position.row];
					reelSymbol.symbolState = 'win';
					await waitForResolve((resolve) => (reelSymbol.oncomplete = resolve));
					reelSymbol.symbolState = 'postWinStatic';
				});

			await Promise.all(getPromises());
		},
	});

	context.stateGameDerived.enhancedBoard.readyToSpinEffect();
</script>

{#if show}
	<BoardContext animate={false}>
		<!-- the zones (the veil of clouds and smoke) are not cropped to the board: the veil runs on past it
		     over the whole background, and clears as the board opens (ZoneFog.svelte, EXT) -->
		<BoardContainer>
			<BoardZones />
		</BoardContainer>
		<BoardContainer>
			<BoardMask />
			<!-- a dark tile under each open cell, and an outline and shadow on the symbols (symbolLook.ts) -->
			<CellBacking />
			<Container filters={symbolFilters()}>
				<BoardBase />
			</Container>
		</BoardContainer>
	</BoardContext>

	<BoardContext animate={true}>
		<BoardContainer>
			{#if context.stateGameDerived.portal()}<BoardMask openRows />{/if}
			<Container filters={symbolFilters()}>
				<BoardBase />
			</Container>
		</BoardContainer>
		<BoardContainer>
			<SoulLayer />
			<BaseMoments />
			<BoardAnticipation />
		</BoardContainer>
	</BoardContext>
{/if}
