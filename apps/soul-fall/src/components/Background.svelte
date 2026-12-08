<script lang="ts">
	// Jessica's background: Heaven's light pouring down at the top, dark Earth in the middle, Hell's fire
	// at the bottom (source: art/background/soul_base_background.kra). It always covers the screen.
	// On a phone it stands upright behind the upright board. On a wide screen the board lies sideways
	// (Heaven on the left, Hell on the right), so the picture turns a quarter turn the same way and Heaven
	// stays behind Heaven. In a feature it dims a little so the board carries the scene.
	import { Rectangle, Sprite } from 'pixi-svelte';

	import { getContext } from '../game/context';

	const RATIO = 1440 / 2935; // the picture's width / height

	const context = getContext();
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const inFeature = $derived(context.stateGame.gameType === 'freegame');
	const sideways = $derived(context.stateGameDerived.portal());
	// the picture's own width and height (before turning), scaled so it covers the screen
	const size = $derived.by(() => {
		// on screen, a turned picture is as wide as it is tall and as tall as it is wide
		const screenW = sideways ? canvas.height : canvas.width;
		const screenH = sideways ? canvas.width : canvas.height;
		const height = Math.max(screenH, screenW / RATIO);
		return { width: height * RATIO, height };
	});
</script>

<Rectangle {...canvas} backgroundColor={0x07050d} zIndex={-3} />

<Sprite
	key="background"
	anchor={0.5}
	x={canvas.width / 2}
	y={canvas.height / 2}
	width={size.width}
	height={size.height}
	rotation={sideways ? -Math.PI / 2 : 0}
	alpha={inFeature ? 0.6 : 0.9}
	zIndex={-2}
/>
