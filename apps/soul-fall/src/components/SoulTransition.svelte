<script lang="ts" module>
	export type TransitionTone = 'heaven' | 'hell' | 'soul';
	// Into and out of a feature: `soulTransitionCover` sinks the screen into darkness while a soft light
	// blooms in the middle (resolves once the screen is covered, so the scene can change unseen), then
	// `soulTransitionReveal` flares the light and clears (resolves once the game shows again).
	export type EmitterEventSoulTransition =
		| { type: 'soulTransitionCover'; tone: TransitionTone }
		| { type: 'soulTransitionReveal' };
</script>

<script lang="ts">
	// The feature transition (replaces the sample's falling-rock transition): drawn in code.
	// Heaven blooms gold, Hell blooms red, any other feature a soul's violet-blue. Turbo and a tap to
	// finish play it short.
	import { Tween } from 'svelte/motion';
	import { cubicIn, cubicOut } from 'svelte/easing';
	import { BaseSprite, Graphics } from 'pixi-svelte';
	import { softGlow } from '../game/softGlow';
	import { stateBet } from 'state-shared';

	import { getContext } from '../game/context';
	import { isSkipping } from '../game/skip';

	const context = getContext();
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());

	const LIGHT: Record<TransitionTone, number> = {
		heaven: 0xffe7a0,
		hell: 0xff5a24,
		soul: 0x9fd8ff,
	};
	let tone = $state<TransitionTone>('soul');
	const dark = new Tween(0, { duration: 0 }); // 0..1 how covered the screen is
	const bloom = new Tween(0, { duration: 0 }); // 0..1 how far the light has spread (1.4 = the flare)

	const ms = (normal: number) => (isSkipping() ? 0 : stateBet.isTurbo ? normal * 0.35 : normal);

	context.eventEmitter.subscribeOnMount({
		soulTransitionCover: async (e) => {
			tone = e.tone;
			bloom.set(0, { duration: 0 });
			await Promise.all([
				dark.set(1, { duration: ms(520), easing: cubicIn }),
				bloom.set(1, { duration: ms(650), easing: cubicOut }),
			]);
		},
		soulTransitionReveal: async () => {
			if (dark.target === 0) return; // nothing is covered
			// the light flares out, then the dark lifts off the new scene
			await bloom.set(1.4, { duration: ms(220), easing: cubicOut });
			await Promise.all([
				dark.set(0, { duration: ms(560), easing: cubicOut }),
				bloom.set(0, { duration: ms(560), easing: cubicIn }),
			]);
		},
	});
</script>

{#if dark.current > 0.001 || bloom.current > 0.001}
	<Graphics
		draw={(g) => {
			const { width, height } = canvas;
			g.rect(0, 0, width, height).fill({ color: 0x07050d, alpha: Math.min(1, dark.current) });
		}}
	/>
	<!-- the light: one smooth glow of the feature's colour, with a white-hot core -->
	<BaseSprite
		texture={softGlow()}
		anchor={0.5}
		x={canvas.width / 2}
		y={canvas.height / 2}
		width={Math.max(canvas.width, canvas.height) * 1.1 * bloom.current}
		height={Math.max(canvas.width, canvas.height) * 1.1 * bloom.current}
		tint={LIGHT[tone]}
		alpha={0.75 * Math.min(1, bloom.current)}
		blendMode="add"
	/>
	<BaseSprite
		texture={softGlow()}
		anchor={0.5}
		x={canvas.width / 2}
		y={canvas.height / 2}
		width={Math.max(canvas.width, canvas.height) * 0.3 * bloom.current}
		height={Math.max(canvas.width, canvas.height) * 0.3 * bloom.current}
		alpha={0.8 * Math.min(1, bloom.current)}
		blendMode="add"
	/>
{/if}
