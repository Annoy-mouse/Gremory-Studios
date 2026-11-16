<script lang="ts" module>
	export type EmitterEventBoardFrame =
		| { type: 'boardFrameGlowShow' }
		| { type: 'boardFrameGlowHide' };
</script>

<script lang="ts">
	// The reel frame: a dark panel behind the symbols and the painted frame (sp_reel_frame), centred on the board.
	// During free spins a warm glow pulses behind it. Drawn inside BoardStage, so in unscaled board units.
	import type * as PIXI from 'pixi.js';
	import { Rectangle } from 'pixi-svelte';

	import PixiNode from './PixiNode.svelte';
	import { getContext } from '../game/context';
	import { gsap, sprite } from '../game/santaFx';
	import { REEL_FRAME } from '../game/santaArt';
	import { FrameLights } from '../game/frameLights';

	const context = getContext();
	const layout = $derived(context.stateGameDerived.boardLayout());

	let glow: PIXI.Sprite | undefined;

	context.eventEmitter.subscribeOnMount({
		boardFrameGlowShow: () => {
			frameGlowOn = true;
			if (!glow) return;
			gsap.killTweensOf(glow);
			gsap.to(glow, { alpha: 0.9, duration: 0.6 });
			gsap.to(glow.scale, { x: glow.scale.x * 1.03, y: glow.scale.y * 1.03, duration: 1.2, yoyo: true, repeat: -1, ease: 'sine.inOut' });
		},
		boardFrameGlowHide: () => {
			frameGlowOn = false;
			if (!glow) return;
			gsap.killTweensOf(glow.scale);
			gsap.to(glow, { alpha: 0, duration: 0.6 });
		},
		// the string of bulbs round the frame: Scatters light it up and build anticipation (game/frameLights.ts)
		santaRevealStart: () => {
			lights?.setMode('idle');
			anticipation(0);
		},
		santaScatterLand: ({ count }) => {
			lights?.scatterLanded(count);
			anticipation(count >= 3 ? 0 : count);
		},
		santaRevealDone: ({ scatters }) => {
			anticipation(0);
			// short of a bonus: the lights calm down; a bonus keeps them blazing until the next spin
			if (scatters < 3) gsap.delayedCall(0.9, () => lights?.current !== 'blaze' && lights?.setMode('idle'));
		},
	});

	let lights: FrameLights | undefined;
	const setupLights = (node: PIXI.Container) => {
		lights = new FrameLights();
		node.addChild(lights);
		return () => {
			lights?.destroy({ children: true });
			lights = undefined;
		};
	};

	/** 1-2 Scatters: a warm glow swells behind the frame and breathes faster with each one. */
	const anticipation = (level: number) => {
		if (!glow || frameGlowOn) return;
		gsap.killTweensOf(glow);
		gsap.killTweensOf(glow.scale);
		if (!level) {
			gsap.to(glow, { alpha: 0, duration: 0.5 });
			return;
		}
		const peak = level === 1 ? 0.35 : 0.7;
		gsap.fromTo(glow, { alpha: peak * 0.4 }, { alpha: peak, duration: level === 1 ? 0.9 : 0.45, yoyo: true, repeat: -1, ease: 'sine.inOut' });
	};
	let frameGlowOn = false;

	const bounds = REEL_FRAME.bounds;

	const setupGlow = (node: PIXI.Container) => {
		glow = sprite('sp_glow', 100, node);
		glow.position.set((bounds.left + bounds.right) / 2, (bounds.top + bounds.bottom) / 2);
		glow.width = (bounds.right - bounds.left) * 1.15;
		glow.height = (bounds.bottom - bounds.top) * 1.15;
		glow.blendMode = 'add';
		glow.tint = 0xffd46b;
		glow.alpha = 0;
	};

	const setupFrame = (node: PIXI.Container) => {
		const frame = sprite('sp_reel_frame', undefined, node);
		frame.scale.set(REEL_FRAME.scale);
	};
</script>

<PixiNode x={layout.x} y={layout.y} setup={setupGlow} zIndex={-1} />

<Rectangle
	x={layout.x - layout.width / 2 - 6}
	y={layout.y - layout.height / 2 - 6}
	width={layout.width + 12}
	height={layout.height + 12}
	borderRadius={6}
	backgroundColor={0x1a0c08}
	backgroundAlpha={0.92}
/>

<PixiNode x={layout.x} y={layout.y} setup={setupFrame} />
<PixiNode x={layout.x} y={layout.y} setup={setupLights} />
