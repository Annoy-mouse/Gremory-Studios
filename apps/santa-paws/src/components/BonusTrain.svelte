<script lang="ts">
	// The bonus train (src/train): parked by the gifts on the right of the snowfield, it pulls in to the centre when
	// the third Scatter of a reveal lands (src/train/game.ts). Mounted in the full-canvas context like Background, in
	// front of the board art and behind the front snow (Game.svelte).
	// The approved animation is laid out in a 2048 x 1104 design space: the village picture cover-fitted into a
	// 2048 x 1104 canvas. Here that space is tied to the background's own cover fit (the same scale and centre as
	// Background.svelte), so the train stays on the same spot of the picture on every screen shape.
	import { onDestroy } from 'svelte';
	import { Assets, Container, Texture } from 'pixi.js';
	import { getContextParent } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { createTrainScene, DESIGN, type TrainForeground, type TrainScene } from '../train/scene';
	import { trainGame } from '../train/game';
	import atlasUrl from '../assets/train/parts.webp?url';
	import villageUrl from '../assets/background/village.webp?url';
	import foregroundUrl from '../assets/train/foreground.webp?url';
	import foregroundData from '../assets/train/foreground.json';

	const context = getContext();
	// as Background.svelte: free spins tint the scene, and the foreground cut from it must match
	const freeSpins = $derived(context.stateGame.gameType === 'freegame');
	const FREE_SPINS_TINT = 0xcbb8ff;
	// added to the scene now (it must be during the component's set-up); the train goes in once its art has loaded
	const holder = new Container();
	holder.label = 'bonus-train';
	holder.eventMode = 'none';
	getContextParent().addToParent(holder);
	let alive = true;
	let scene: TrainScene | undefined;
	let unmount: (() => void) | undefined;
	/** the background picture's size: the design space is that picture cover-fitted to 2048 x 1104 */
	let picture: { width: number; height: number } | undefined;

	const layout = () => {
		if (!scene || !picture) return;
		const { width, height } = context.stateLayoutDerived.canvasSizes();
		const cover = Math.max(width / picture.width, height / picture.height); // Background.svelte's fit
		const k = cover * (picture.width / DESIGN.width); // design px -> canvas px
		scene.root.scale.set(k);
		scene.root.position.set(width / 2 - (DESIGN.width / 2) * k, height / 2 - (DESIGN.height / 2) * k);
	};

	// mipmaps: the atlas is drawn at about a quarter of its size, and shrinks smoothly with them (sharp, not rough)
	Promise.all([
		Assets.load<Texture>({ src: atlasUrl, data: { autoGenerateMipmaps: true } }),
		Assets.load<Texture>(villageUrl),
		Assets.load<Texture>({ src: foregroundUrl, data: { autoGenerateMipmaps: true } }),
	])
		.then(([atlas, village, front]) => {
			if (!alive) return;
			picture = { width: village.width, height: village.height };
			const foreground: TrainForeground = { texture: front, rect: foregroundData.rect as TrainForeground['rect'] };
			scene = createTrainScene(atlas, foreground);
			scene.setTint(freeSpins ? FREE_SPINS_TINT : 0xffffff);
			holder.addChild(scene.root);
			const s = scene;
			unmount = trainGame.mount(s);
			// mounted mid-bonus (a resumed round): the train is already at the centre
			if (context.stateGame.gameType !== 'basegame') s.park();
			layout();
			if (import.meta.env.DEV) (window as unknown as { __santaPawsTrain?: TrainScene }).__santaPawsTrain = s;
		})
		.catch((error) => console.warn('Santa Paws train could not start', error));

	$effect(() => {
		context.stateLayoutDerived.canvasSizes();
		layout();
	});

	$effect(() => {
		const tint = freeSpins ? FREE_SPINS_TINT : 0xffffff;
		scene?.setTint(tint);
	});

	onDestroy(() => {
		alive = false;
		unmount?.();
		scene?.destroy();
		holder.destroy();
	});
</script>
