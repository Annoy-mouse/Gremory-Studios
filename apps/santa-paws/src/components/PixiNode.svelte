<script lang="ts">
	// A plain PixiJS container placed in the pixi-svelte tree, for code-driven (GSAP) content.
	// `setup` receives the container once it is on stage and may return a clean-up function.
	import * as PIXI from 'pixi.js';
	import { onMount } from 'svelte';
	import { getContextParent } from 'pixi-svelte';

	type Props = {
		setup: (node: PIXI.Container) => void | (() => void);
		x?: number;
		y?: number;
		scale?: number;
		zIndex?: number;
		alpha?: number;
	};

	const props: Props = $props();
	const parent = getContextParent();
	const node = new PIXI.Container();

	$effect(() => {
		node.position.set(props.x ?? 0, props.y ?? 0);
		node.scale.set(props.scale ?? 1);
		node.zIndex = props.zIndex ?? 0;
		node.alpha = props.alpha ?? 1;
	});

	parent.addToParent(node); // destroys the node when this component unmounts
	onMount(() => props.setup(node));
</script>
