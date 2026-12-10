<script lang="ts" module>
	// River Styx opens with the Demon's whip crack (Jessica's video, art/characters/build_whip_crack.py):
	// she winds up, the whip snaps, Hell opens, she settles and is gone. bookEventHandlerMap starts it and
	// opens Hell on the crack.
	export type EmitterEventStyxCrack = { type: 'styxCrack' };
</script>

<script lang="ts">
	import { Tween } from 'svelte/motion';
	import { Container, Rectangle, Sprite } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import {
		WHIP_CRACK_FEET,
		WHIP_CRACK_FPS,
		WHIP_CRACK_FRAMES,
		WHIP_CRACK_MID,
		WHIP_CRACK_RATIO,
		whipCrackKey,
	} from '../game/whipCrack';

	const context = getContext();
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const wide = $derived(canvas.width > canvas.height);

	let frame = $state(-1); // -1 = not playing
	const shown = new Tween(0, { duration: 0 });
	context.eventEmitter.subscribeOnMount({
		styxCrack: () => {
			const t0 = performance.now();
			frame = 0;
			void shown.set(1, { duration: 200 });
			const tick = (t: number) => {
				const f = Math.floor(((t - t0) / 1000) * WHIP_CRACK_FPS);
				if (f >= WHIP_CRACK_FRAMES) {
					// she holds her last pose a moment, then fades
					frame = WHIP_CRACK_FRAMES - 1;
					void shown.set(0, { duration: 350 }).then(() => (frame = -1));
					return;
				}
				frame = f;
				requestAnimationFrame(tick);
			};
			requestAnimationFrame(tick);
		},
	});

	// her size: tall on a wide screen; on a phone the frame (whip and all) fits the width
	const size = $derived.by(() => {
		const h = wide ? canvas.height * 0.74 : Math.min(canvas.height * 0.5, (canvas.width * 0.98) / WHIP_CRACK_RATIO);
		return { width: h * WHIP_CRACK_RATIO, height: h };
	});
</script>

{#if frame >= 0}
	<!-- the scene darkens behind her -->
	<Rectangle {...canvas} backgroundColor={0x0a0406} backgroundAlpha={0.55 * shown.current} />
	<Container alpha={shown.current}>
		<!-- her body's middle at the screen's middle, her feet just above the button bar -->
		<Sprite
			key={whipCrackKey(frame)}
			x={canvas.width / 2 - size.width * WHIP_CRACK_MID}
			y={(wide ? canvas.height * 0.83 : canvas.height * 0.62) - size.height * WHIP_CRACK_FEET}
			width={size.width}
			height={size.height}
		/>
	</Container>
{/if}
