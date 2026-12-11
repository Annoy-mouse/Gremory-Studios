<script lang="ts">
	import * as PIXI from 'pixi.js';
	import { onMount, onDestroy, type Snippet } from 'svelte';
	import { devicePixelRatio } from 'svelte/reactivity/window';

	import { getContextApp } from '../context.svelte';
	import { preloadFont } from '../utils.svelte';

	type Props = { children: Snippet; maxResolution?: number; loadWebFont?: boolean };

	const props: Props = $props();
	const context = getContextApp();

	let wrap: HTMLDivElement;
	let initialised = $state(false);

	const initialiseApplication = async () => {
		PIXI.Assets.reset();

		// Yield even without the web font so App's mount-time reset runs before creating the renderer.
		await (props.loadWebFont === false ? Promise.resolve() : preloadFont());
		context.stateApp.pixiApplication = new PIXI.Application<PIXI.Renderer<HTMLCanvasElement>>();
		await context.stateApp.pixiApplication.init({
			autoDensity: true,
			backgroundAlpha: 0,
			hello: true,
			multiView: false,
			antialias: true,
			clearBeforeRender: true,
			// WebGL, not WebGPU: on Stake, PixiJS 8.8's WebGPU renderer could get a depth-stencil texture one pixel off the
			// canvas (e.g. 1320x744 vs 1320x743 at a fractional size), which invalidates every frame: a black game until
			// the window was resized. WebGL has no such check.
			preference: 'webgl',
			powerPreference: 'high-performance',
			resolution: Math.min(devicePixelRatio.current ?? 1, props.maxResolution ?? Infinity),
			resizeTo: window,
		});

		wrap.appendChild(context.stateApp.pixiApplication.canvas);

		// to prevent that you can't scroll the page with touch on the canvas. https://github.com/pixijs/pixijs/issues/4824
		context.stateApp.pixiApplication.renderer.events.autoPreventDefault = false;
		context.stateApp.pixiApplication.renderer.canvas.style.touchAction = 'auto';
	};

	onMount(async () => {
		try {
			if (!initialised) await initialiseApplication();
			initialised = true;
		} catch (error) {
			console.error(error);
		}
	});

	$effect(() => {
		const resolution = Math.min(devicePixelRatio.current ?? 1, props.maxResolution ?? Infinity);
		if (initialised && props.maxResolution !== undefined) {
			context.stateApp.pixiApplication.renderer.resize(window.innerWidth, window.innerHeight, resolution);
		}
	});

	onDestroy(() => {
		if (context.stateApp.pixiApplication) {
			context.stateApp.pixiApplication.destroy();
		}
	});
</script>

<div bind:this={wrap}>
	{#if initialised}
		{@render props.children()}
	{/if}
</div>
