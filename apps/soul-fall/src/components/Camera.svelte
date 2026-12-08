<script lang="ts">
	// The camera (stateGame.svelte.ts `camera`): zooms the board and everything attached to it in on the
	// open rows in the base game, and pulls back to the whole board when a feature starts. It glides
	// between views, so cells opening and a feature starting both read as the world getting bigger.
	import type { Snippet } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { cubicInOut } from 'svelte/easing';
	import { Container } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { focus } from '../game/juice.svelte';

	type Props = { children: Snippet };
	const props: Props = $props();
	const context = getContext();

	const target = $derived(context.stateGameDerived.camera());
	const view = new Tween(context.stateGameDerived.camera(), { duration: 0 });
	// the push-in's point, from board space into the camera's space
	const fx = $derived(
		context.stateGameDerived.boardLayout().x -
			context.stateGameDerived.boardLayout().width / 2 +
			focus.x,
	);
	const fy = $derived(
		context.stateGameDerived.boardLayout().y -
			context.stateGameDerived.boardLayout().height / 2 +
			focus.y,
	);
	let first = true;
	$effect(() => {
		const to = { ...target };
		view.set(to, { duration: first ? 0 : 700, easing: cubicInOut });
		first = false;
	});
</script>

<!-- a showpiece's push-in (juice.svelte.ts `focus`) leans the view toward a board point and zooms -->
<Container
	x={view.current.x}
	y={view.current.y}
	pivot={{
		x: view.current.focusX + (fx - view.current.focusX) * 0.55 * focus.amount,
		y: view.current.focusY + (fy - view.current.focusY) * 0.55 * focus.amount,
	}}
	scale={view.current.scale * (1 + 0.22 * focus.amount)}
	rotation={view.current.rotation}
>
	{@render props.children()}
</Container>
