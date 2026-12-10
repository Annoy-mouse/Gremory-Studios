<script lang="ts">
	// The backgrounds, always covering the screen without stretching (scaled to cover, cropped at the
	// edges).
	//   Base game: the loading screen's key art, sharp (background.keyArt, art/loading/key_art.png:
	//     Heaven's halls on the left, the portal in the middle, Hell on the right), upright and scaled to
	//     cover (Jessica, 2026-12-10; the cover's blurred copy looked smeared round the characters). On a wide screen Heaven sits behind the Angel and
	//     Heaven's side of the board, Hell behind the Demon. (It replaced the tall Heaven-over-Hell
	//     painting, art/background/soul_base_background.kra, which had to lie sideways on wide screens.)
	//   Heaven's features (Pearly Gates, Six to Heaven): Heaven's picture, the gates in the clouds, fills
	//     the screen upright (the wide version on a wide screen).
	//   River Styx: Hell's picture, the lava fields, fills the screen upright.
	// The feature's picture fades in over the base picture as the feature starts and out as it ends.
	// (These used to be boxes under the board, cut to the board's zones.)
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import { Rectangle, Sprite } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { hasArt } from '../game/dropInArt';

	const BASE_RATIO = 2048 / 1152; // the base picture's width / height (key_art.jpg)
	// the feature pictures' own sizes (width / height)
	const SIZES = {
		'zone.heaven': 1536 / 1792,
		'zone.heavenWide': 1792 / 1536,
		'zone.hell': 1,
	} as const;

	const context = getContext();
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const inFeature = $derived(context.stateGame.gameType === 'freegame');
	const wide = $derived(canvas.width > canvas.height);

	// the base picture, upright, scaled so it covers the screen
	const baseSize = $derived.by(() => {
		const height = Math.max(canvas.height, canvas.width / BASE_RATIO);
		return { width: height * BASE_RATIO, height };
	});

	// which feature picture, if any
	const feature = $derived(context.stateGame.featureActive ? context.stateGame.feature : undefined);
	const featureKey = $derived.by(() => {
		if (feature === 'PEARLY_GATES' || feature === 'SIX_TO_HEAVEN')
			return wide && hasArt('zone.heavenWide') ? 'zone.heavenWide' : 'zone.heaven';
		if (feature === 'RIVER_STYX') return 'zone.hell';
		return undefined;
	});
	// kept while it fades out, so the picture doesn't vanish the moment the feature ends
	let shownKey = $state<keyof typeof SIZES>('zone.heaven');
	$effect(() => {
		if (featureKey) shownKey = featureKey;
	});
	const featureShown = new Tween(0, { duration: 700, easing: cubicOut });
	$effect(() => {
		featureShown.target = featureKey ? 1 : 0;
	});
	const cover = (ratio: number) => {
		const width = Math.max(canvas.width, canvas.height * ratio);
		return { width, height: width / ratio };
	};
	const featureSize = $derived(cover(SIZES[shownKey]));
</script>

<Rectangle {...canvas} backgroundColor={0x07050d} zIndex={-3} />

<Sprite
	key="background.keyArt"
	anchor={0.5}
	x={canvas.width / 2}
	y={canvas.height / 2}
	width={baseSize.width}
	height={baseSize.height}
	alpha={(inFeature ? 0.6 : 0.9) * (1 - featureShown.current)}
	zIndex={-2}
/>

{#if featureShown.current > 0.01}
	<Sprite
		key={shownKey}
		anchor={0.5}
		x={canvas.width / 2}
		y={canvas.height / 2}
		width={featureSize.width}
		height={featureSize.height}
		alpha={0.85 * featureShown.current}
		zIndex={-2}
	/>
{/if}
