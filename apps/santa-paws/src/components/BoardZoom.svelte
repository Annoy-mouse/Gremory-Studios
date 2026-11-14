<script lang="ts">
	// Enlarges everything that belongs to the board (frame, reels, tumble board, multiplier board) around the board's
	// centre, by BOARD_ZOOM for the current layout. Wrap the contents of each board MainContainer in this so all
	// layers stay lined up. Board positions inside are unchanged, so symbol and effect maths is unaffected.
	import type { Snippet } from 'svelte';
	import { Container } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { BOARD_ZOOM } from '../game/constants';

	type Props = { children: Snippet };
	const props: Props = $props();
	const context = getContext();

	const zoom = $derived(BOARD_ZOOM[context.stateLayoutDerived.layoutType()]);
	const centre = $derived({
		x: context.stateGameDerived.boardLayout().x,
		y: context.stateGameDerived.boardLayout().y,
	});
</script>

<Container
	x={centre.x}
	y={centre.y + context.stateLayoutDerived.mainLayout().height * zoom.shiftY}
	pivot={centre}
	scale={zoom.scale}
>
	{@render props.children()}
</Container>
