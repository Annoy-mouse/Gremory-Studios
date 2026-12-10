<script lang="ts">
	import { Rectangle } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';

	// openRows: on the portal board, mask to the open rows (the moving symbols' layers only: the locked
	// rows lie beside the open ones on screen there, not cropped off by the camera)
	type Props = { debug?: boolean; openRows?: boolean };

	const props: Props = $props();
	const context = getContext();
</script>

{#if props.debug}
	<Rectangle
		alpha={0.5}
		backgroundColor={0xffffff}
		width={context.stateGameDerived.boardLayout().width}
		height={context.stateGameDerived.boardLayout().height}
	/>
{/if}

<!-- the portal board (wide screens): the locked rows lie beside the open ones on screen, not cropped off
     by the camera, so symbols are masked to the open rows (moving ones too: they enter at the edge) -->
{#if props.openRows && context.stateGameDerived.portal()}
	{@const rows = context.stateGameDerived.viewRows()}
	<Rectangle
		isMask
		x={-SYMBOL_SIZE}
		y={rows.top * SYMBOL_SIZE}
		width={context.stateGameDerived.boardLayout().width + SYMBOL_SIZE * 2}
		height={(rows.bottom - rows.top + 1) * SYMBOL_SIZE}
	/>
{:else}
	<Rectangle
		isMask
		x={-SYMBOL_SIZE}
		width={context.stateGameDerived.boardLayout().width + SYMBOL_SIZE * 2}
		height={context.stateGameDerived.boardLayout().height}
	/>
{/if}
