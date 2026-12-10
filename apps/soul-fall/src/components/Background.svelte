<script lang="ts">
	// The backgrounds, always covering the screen without stretching (scaled to cover, cropped at the
	// edges).
	//   Base game: Jessica's Heaven light pouring down at the top, dark Earth in the middle, Hell's fire
	//     at the bottom (art/background/soul_base_background.kra). On a phone it stands upright behind
	//     the upright board. On a wide screen the board lies sideways (Heaven on the left, Hell on the
	//     right), so the picture turns a quarter turn the same way and Heaven stays behind Heaven.
	//   Heaven's features (Pearly Gates, Six to Heaven): Heaven's picture, the gates in the clouds, fills
	//     the screen upright (the wide version on a wide screen).
	//   River Styx: Hell's picture, the lava fields, fills the screen upright.
	// The feature's picture fades in over the base picture as the feature starts and out as it ends.
	// (These used to be boxes under the board, cut to the board's zones.)
	// Base game scenery (Jessica, 2026-12-09: without it the characters float): Heaven's picture behind
	// the Angel and Hell's behind the Demon, each covering its own side of the screen, blending into each
	// other behind the board (left / right on a wide screen, top / bottom on a phone). The base painting
	// stays underneath, showing through where the pictures fade.
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import * as PIXI from 'pixi.js';
	import { BaseSprite, Container, Rectangle, Sprite } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { hasArt } from '../game/dropInArt';

	const BASE_RATIO = 1440 / 2935; // the base picture's width / height
	// the feature pictures' own sizes (width / height)
	const SIZES = {
		'zone.heaven': 1536 / 1792,
		'zone.heavenWide': 1792 / 1536,
		'zone.hell': 1,
	} as const;

	const context = getContext();
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const inFeature = $derived(context.stateGame.gameType === 'freegame');
	const sideways = $derived(context.stateGameDerived.portal());
	const wide = $derived(canvas.width > canvas.height);

	// the base picture's own width and height (before turning), scaled so it covers the screen
	const baseSize = $derived.by(() => {
		// on screen, a turned picture is as wide as it is tall and as tall as it is wide
		const screenW = sideways ? canvas.height : canvas.width;
		const screenH = sideways ? canvas.width : canvas.height;
		const height = Math.max(screenH, screenW / BASE_RATIO);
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

	// --- base game scenery -------------------------------------------------------------------------
	const SPLIT = 0.6; // each side's picture covers this share of the screen (they overlap in the middle)
	const BLEND_FROM = 0.38; // Heaven fades into Hell between these shares of the screen
	const BLEND_TO = 0.62;
	const ramp = (vertical: boolean) => {
		const c = document.createElement('canvas');
		c.width = vertical ? 2 : 256;
		c.height = vertical ? 256 : 2;
		const g = c.getContext('2d')!;
		const grad = vertical ? g.createLinearGradient(0, 0, 0, 256) : g.createLinearGradient(0, 0, 256, 0);
		for (let i = 0; i <= 10; i++) {
			const t = i / 10;
			const at = BLEND_FROM + (BLEND_TO - BLEND_FROM) * t;
			const v = Math.round(255 * (1 - t * t * (3 - 2 * t)));
			grad.addColorStop(at, `rgb(${v},${v},${v})`);
		}
		grad.addColorStop(0, '#fff');
		grad.addColorStop(1, '#000');
		g.fillStyle = grad;
		g.fillRect(0, 0, c.width, c.height);
		return PIXI.Texture.from(c);
	};
	const RAMP = { wide: ramp(false), tall: ramp(true) };
	// a soft dark shade behind the middle of the screen, where the board is, so the symbols read clearly
	// against the scenery
	const SHADE = (() => {
		const c = document.createElement('canvas');
		c.width = c.height = 256;
		const g = c.getContext('2d')!;
		const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
		for (let i = 0; i <= 10; i++) {
			const t = i / 10;
			const k = t < 0.45 ? 1 : 1 - ((t - 0.45) / 0.55) ** 2 * (3 - 2 * ((t - 0.45) / 0.55));
			grad.addColorStop(t, `rgba(10,6,18,${(0.6 * k).toFixed(3)})`);
		}
		g.fillStyle = grad;
		g.fillRect(0, 0, 256, 256);
		return PIXI.Texture.from(c);
	})();
	// a picture covering a region of the screen, centred in it
	const fill = (ratio: number, x: number, y: number, w: number, h: number) => {
		const width = Math.max(w, h * ratio);
		return { x: x + w / 2, y: y + h / 2, width, height: width / ratio };
	};
	const heavenKey = $derived(wide && hasArt('zone.heavenWide') ? 'zone.heavenWide' : 'zone.heaven');
	const scenery = $derived.by(() => {
		const W = canvas.width,
			H = canvas.height;
		return wide
			? {
					heaven: fill(SIZES[heavenKey], 0, 0, W * SPLIT, H),
					hell: fill(SIZES['zone.hell'], W * (1 - SPLIT), 0, W * SPLIT, H),
				}
			: {
					heaven: fill(SIZES[heavenKey], 0, 0, W, H * SPLIT),
					hell: fill(SIZES['zone.hell'], 0, H * (1 - SPLIT), W, H * SPLIT),
				};
	});
</script>

<Rectangle {...canvas} backgroundColor={0x07050d} zIndex={-3} />

<Sprite
	key="background"
	anchor={0.5}
	x={canvas.width / 2}
	y={canvas.height / 2}
	width={baseSize.width}
	height={baseSize.height}
	rotation={sideways ? -Math.PI / 2 : 0}
	alpha={(inFeature ? 0.6 : 0.9) * (1 - featureShown.current)}
	zIndex={-2}
/>

<!-- base game scenery: Hell under, Heaven over it, fading into Hell across the middle -->
<Container alpha={0.85 * (1 - featureShown.current)} zIndex={-2}>
	<Sprite key="zone.hell" anchor={0.5} {...scenery.hell} />
	<Container>
		<Sprite key={heavenKey} anchor={0.5} {...scenery.heaven} />
		<!-- white = Heaven, black = Hell -->
		<BaseSprite texture={wide ? RAMP.wide : RAMP.tall} width={canvas.width} height={canvas.height} isMask />
	</Container>
	<BaseSprite
		texture={SHADE}
		anchor={0.5}
		x={canvas.width / 2}
		y={wide ? canvas.height / 2 : canvas.height * 0.52}
		width={wide ? canvas.width * 0.62 : canvas.width * 1.5}
		height={wide ? canvas.height * 1.6 : canvas.height * 0.75}
	/>
</Container>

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
