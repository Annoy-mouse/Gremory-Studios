<script lang="ts">
	// The Santa Paws background: a snowy Christmas village at night (src/assets/background/village.webp, original in
	// art/background/original/). The picture always covers the whole canvas ("cover" fit, centred), so wide screens
	// show the cottages on both sides and tall phone screens show the middle strip: sky, mountains and snowfield.
	// A plain navy rectangle sits behind it while the picture loads. Free spins tint the scene slightly purple.
	import { onDestroy } from 'svelte';
	import { Assets, Sprite, Texture } from 'pixi.js';
	import { Rectangle, getContextParent } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import villageUrl from '../assets/background/village.webp?url';

	const context = getContext();
	const freeSpins = $derived(context.stateGame.gameType === 'freegame');
	const FREE_SPINS_TINT = 0xcbb8ff;

	const sprite = new Sprite();
	sprite.label = 'background';
	sprite.anchor.set(0.5);
	sprite.zIndex = -3;
	sprite.visible = false;
	getContextParent().addToParent(sprite);

	let alive = true;
	let size: [number, number] | undefined; // the picture's size in pixels, once loaded

	const layout = () => {
		const { width, height } = context.stateLayoutDerived.canvasSizes();
		if (!size) return;
		const k = Math.max(width / size[0], height / size[1]);
		sprite.scale.set(k);
		sprite.position.set(width / 2, height / 2);
	};

	Assets.load<Texture>(villageUrl).then((texture) => {
		if (!alive) return;
		sprite.texture = texture;
		size = [texture.width, texture.height];
		sprite.visible = true;
		layout();
	});

	$effect(() => {
		context.stateLayoutDerived.canvasSizes();
		layout();
	});

	$effect(() => {
		sprite.tint = freeSpins ? FREE_SPINS_TINT : 0xffffff;
	});

	onDestroy(() => {
		alive = false;
		sprite.destroy();
	});
</script>

<Rectangle {...context.stateLayoutDerived.canvasSizes()} backgroundColor={freeSpins ? 0x1a1033 : 0x111a30} zIndex={-4} />
