<script lang="ts" module>
	// River Styx opens with the Demon's whip crack (Jessica's video, made see-through by
	// art/characters/build_whip_crack.py):
	// she winds up, the whip snaps, Hell opens, she settles and is gone. bookEventHandlerMap starts it and
	// opens Hell on the crack.
	export type EmitterEventStyxCrack = { type: 'styxCrack' };
</script>

<script lang="ts">
	import * as PIXI from 'pixi.js';
	import { onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { Container, Rectangle } from 'pixi-svelte';

	import WhipCrackVideo from './WhipCrackVideo.svelte';
	import { getContext } from '../game/context';
	import { WHIP_CRACK_FEET, WHIP_CRACK_MID, WHIP_CRACK_RATIO } from '../game/whipCrack';
	import whipCrackUrl from '../assets/characters/whipcrack/whipcrack.mp4';

	const context = getContext();
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const wide = $derived(canvas.width > canvas.height);

	// one video for the whole game, loaded up front so the crack starts at once (24 fps, her full size:
	// Jessica, 2026-12-10, the 12 fps picture version looked choppy)
	let source = $state<PIXI.VideoSource>();
	onMount(() => {
		const video = document.createElement('video');
		video.src = whipCrackUrl;
		video.muted = true; // silent, so phones let it play without a tap
		video.playsInline = true;
		video.preload = 'auto';
		source = new PIXI.VideoSource({ resource: video, autoPlay: false, updateFPS: 0 });
		return () => source?.destroy();
	});

	let playing = $state(false);
	const shown = new Tween(0, { duration: 0 });
	const finish = () => void shown.set(0, { duration: 350 }).then(() => (playing = false));

	context.eventEmitter.subscribeOnMount({
		styxCrack: () => {
			const video = source?.resource as HTMLVideoElement | undefined;
			if (!video) return;
			video.currentTime = 0;
			video.onended = finish; // she holds her last pose a moment, then fades
			playing = true;
			void shown.set(1, { duration: 200 });
			video.play().catch(finish);
		},
	});

	// her size: tall on a wide screen; on a phone the frame (whip and all) fits the width
	const size = $derived.by(() => {
		const h = wide ? canvas.height * 0.74 : Math.min(canvas.height * 0.5, (canvas.width * 0.98) / WHIP_CRACK_RATIO);
		return { width: h * WHIP_CRACK_RATIO, height: h };
	});
</script>

{#if playing && source}
	<!-- the scene darkens behind her -->
	<Rectangle {...canvas} backgroundColor={0x0a0406} backgroundAlpha={0.55 * shown.current} />
	<Container alpha={shown.current}>
		<!-- her body's middle at the screen's middle, her feet just above the button bar -->
		<WhipCrackVideo
			{source}
			x={canvas.width / 2 - size.width * WHIP_CRACK_MID}
			y={(wide ? canvas.height * 0.83 : canvas.height * 0.62) - size.height * WHIP_CRACK_FEET}
			width={size.width}
			height={size.height}
		/>
	</Container>
{/if}
