<script lang="ts">
	// The camera (stateGame.svelte.ts `camera`): zooms the board and everything attached to it in on the
	// open rows in the base game, and pulls back to the whole board when a feature starts. It glides
	// between views, so cells opening and a feature starting both read as the world getting bigger.
	import type { Snippet } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicInOut } from 'svelte/easing';
	import { Container } from 'pixi-svelte';

	import { getContext } from '../game/context';

	type Props = { children: Snippet };
	const props: Props = $props();
	const context = getContext();

	const target = $derived(context.stateGameDerived.camera());
	const view = new Tween(context.stateGameDerived.camera(), { duration: 0 });
	let first = true;
	$effect(() => {
		const to = { ...target };
		view.set(to, { duration: first ? 0 : 700, easing: cubicInOut });
		first = false;
	});
</script>

<Container
	x={view.current.x}
	y={view.current.y}
	pivot={{ x: view.current.focusX, y: view.current.focusY }}
	scale={view.current.scale}
	rotation={view.current.rotation}
>
	{@render props.children()}
</Container>
