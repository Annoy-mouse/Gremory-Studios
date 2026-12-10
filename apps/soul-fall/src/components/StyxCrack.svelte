<script lang="ts" module>
	// River Styx opens with Jessica's whip crack video, played as it is (src/assets/characters/
	// demon_whip_crack.mp4, Jessica 2026-12-10: the cut-out version looked choppy). bookEventHandlerMap
	// starts it, opens Hell on the crack and waits for it to finish.
	export type EmitterEventStyxCrack = { type: 'styxCrack' };

	/** seconds into the video where the whip snaps (frame 94 at 24 fps) */
	export const STYX_CRACK_AT = 94 / 24;
	/** the video's length in seconds */
	export const STYX_CRACK_LENGTH = 10.03;

	// bookEventHandlerMap waits on the video itself, not a clock, so Hell opens on the real crack and the
	// first spin waits for the real end (a video that can't play resolves both at once)
	let crackWaiters: (() => void)[] = [];
	let endWaiters: (() => void)[] = [];
	const release = (list: (() => void)[]) => list.splice(0).forEach((resolve) => resolve());
	export const styxCrackSnap = () => new Promise<void>((resolve) => crackWaiters.push(resolve));
	export const styxCrackEnd = () => new Promise<void>((resolve) => endWaiters.push(resolve));
</script>

<script lang="ts">
	import * as PIXI from 'pixi.js';
	import { onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { BaseSprite, Container, Rectangle } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import whipCrackUrl from '../assets/characters/demon_whip_crack.mp4';

	const context = getContext();
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const wide = $derived(canvas.width > canvas.height);

	// one video for the whole game, loaded up front so it starts at once
	let texture = $state<PIXI.Texture>();
	onMount(() => {
		const video = document.createElement('video');
		video.src = whipCrackUrl;
		video.muted = true; // silent, so phones let it play without a tap
		video.playsInline = true;
		video.preload = 'auto';
		const source = new PIXI.VideoSource({ resource: video, autoPlay: false, updateFPS: 0 });
		texture = new PIXI.Texture({ source });
		return () => texture?.destroy(true);
	});

	let playing = $state(false);
	const shown = new Tween(0, { duration: 0 });
	const finish = () => {
		release(crackWaiters);
		void shown.set(0, { duration: 350 }).then(() => {
			playing = false;
			release(endWaiters);
		});
	};

	context.eventEmitter.subscribeOnMount({
		styxCrack: () => {
			const video = texture?.source.resource as HTMLVideoElement | undefined;
			if (!video) return finish();
			video.currentTime = 0;
			video.onended = finish;
			playing = true;
			void shown.set(1, { duration: 250 });
			video.play().catch(finish);
			const watch = () => {
				if (!playing) return;
				if (video.currentTime >= STYX_CRACK_AT) release(crackWaiters);
				else requestAnimationFrame(watch);
			};
			requestAnimationFrame(watch);
		},
	});

	// fills a wide screen; on a phone it fits the width, centred
	const size = $derived.by(() => {
		const ratio = 1280 / 720;
		const width = wide ? Math.max(canvas.width, canvas.height * ratio) : canvas.width;
		return { width, height: width / ratio };
	});
</script>

{#if playing && texture}
	<Rectangle {...canvas} backgroundColor={0x050203} backgroundAlpha={0.9 * shown.current} />
	<Container alpha={shown.current}>
		<BaseSprite
			{texture}
			anchor={0.5}
			x={canvas.width / 2}
			y={canvas.height / 2}
			width={size.width}
			height={size.height}
		/>
	</Container>
{/if}
