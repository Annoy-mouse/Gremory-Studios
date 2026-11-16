<script lang="ts">
	// Scales its children about the board's centre by boardLayout().scale, so the board, the painted reel frame and the
	// scene drawn around it (the Akita, the gift, the ornament pile) fit above the HUD together. Children keep using
	// unscaled board coordinates (the board is 600 x 400 centred on boardLayout().x, y).
	import type { Snippet } from 'svelte';
	import { Container } from 'pixi-svelte';

	import { getContext } from '../game/context';

	type Props = { children: Snippet };

	const props: Props = $props();
	const context = getContext();
	const layout = $derived(context.stateGameDerived.boardLayout());
</script>

<Container x={layout.x} y={layout.y} scale={layout.scale} pivot={{ x: layout.x, y: layout.y }}>
	{@render props.children()}
</Container>
