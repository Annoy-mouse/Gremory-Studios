<script lang="ts" module>
	export type EmitterEventFreeSpinIntro =
		| { type: 'freeSpinIntroShow' }
		| { type: 'freeSpinIntroHide' }
		| { type: 'freeSpinIntroUpdate'; totalFreeSpins: number };
</script>

<script lang="ts">
	// The bonus screen: the Akita shows up in his Santa hat under the SANTA PAWS title, with the bonus tier
	// and the number of free spins. Press anywhere to start.
	import * as PIXI from 'pixi.js';
	import { CanvasSizeRectangle, MainContainer } from 'components-layout';
	import { FadeContainer } from 'components-pixi';
	import { waitForResolve } from 'utils-shared/wait';

	import PixiNode from './PixiNode.svelte';
	import PressToContinue from './PressToContinue.svelte';
	import { getContext } from '../game/context';
	import { Akita } from '../game/akita';
	import { gsap, SANTA_FONT, loadSantaFont, sprite } from '../game/santaFx';

	const context = getContext();

	let show = $state(false);
	let freeSpins = $state(0);
	let oncomplete = $state(() => {});

	const TIER_LABEL = { normal: 'BONUS', super: 'SUPER BONUS', legendary: 'LEGENDARY BONUS', hidden: 'HIDDEN BONUS' } as const;

	context.eventEmitter.subscribeOnMount({
		freeSpinIntroShow: () => (show = true),
		freeSpinIntroHide: () => {
			show = false;
			freeSpins = 0;
		},
		freeSpinIntroUpdate: async (emitterEvent) => {
			freeSpins = emitterEvent.totalFreeSpins;
			await waitForResolve((resolve) => (oncomplete = resolve));
		},
	});

	const text = (value: string, size: number, fill: number) =>
		new PIXI.Text({
			text: value,
			style: { fontFamily: SANTA_FONT, fontSize: size, fontWeight: 'bold', fill, align: 'center', stroke: { color: 0x2a1810, width: size / 7 }, dropShadow: { color: 0x000000, alpha: 0.45, distance: 5, blur: 3, angle: Math.PI / 2 } },
		});

	const setup = (node: PIXI.Container) => {
		loadSantaFont();
		const main = context.stateLayoutDerived.mainLayout();
		const cx = main.width / 2;
		const portrait = main.height > main.width;

		const glow = sprite('sp_glow', 100, node);
		glow.width = main.width * 0.9;
		glow.height = main.height * 0.9;
		glow.position.set(cx, main.height * 0.55);
		glow.blendMode = 'add';
		glow.tint = 0xffd46b;
		glow.alpha = 0.55;

		const title = text('SANTA PAWS', portrait ? 110 : 120, 0xffe08a);
		title.anchor.set(0.5);
		title.position.set(cx, main.height * (portrait ? 0.14 : 0.13));
		const tier = text(TIER_LABEL[context.stateGame.bonusTier ?? 'normal'], portrait ? 46 : 50, 0xfff8ec);
		tier.anchor.set(0.5);
		tier.position.set(cx, title.y + (portrait ? 95 : 100));
		const spins = text(`${freeSpins} FREE SPINS`, portrait ? 64 : 70, 0xffd23f);
		spins.anchor.set(0.5);
		spins.position.set(cx, tier.y + (portrait ? 75 : 78));

		// prompt sits under the spin count, well clear of the HUD bar at the bottom of the screen
		const prompt = text('PRESS ANYWHERE TO START', portrait ? 34 : 32, 0xfff8ec);
		prompt.anchor.set(0.5);
		prompt.position.set(cx, spins.y + (portrait ? 62 : 58));

		const dog = new Akita();
		dog.position.set(cx, main.height * (portrait ? 0.8 : 0.86));
		dog.scale.set(portrait ? 0.9 : 0.72);
		dog.putOnHat({ instant: true });
		node.addChild(dog, title, tier, spins, prompt);

		title.scale.set(0);
		tier.alpha = spins.alpha = prompt.alpha = 0;
		dog.y += 400;
		gsap
			.timeline()
			.to(dog, { y: dog.y - 400, duration: 0.6, ease: 'back.out(1.4)' })
			.to(title.scale, { x: 1, y: 1, duration: 0.6, ease: 'back.out(2)' }, 0.2)
			.to([tier, spins], { alpha: 1, duration: 0.3, stagger: 0.15 }, 0.5)
			.add(() => {
				dog.barkTwice();
				dog.wagTail(2);
			}, 0.7);
		gsap.to(prompt, { alpha: 1, duration: 0.5, delay: 1.2, onComplete: () => void gsap.to(prompt, { alpha: 0.35, duration: 0.7, yoyo: true, repeat: -1, ease: 'sine.inOut' }) });
		gsap.to(spins.scale, { x: 1.06, y: 1.06, duration: 0.6, yoyo: true, repeat: -1, ease: 'sine.inOut', delay: 1 });
		return () => {
			gsap.killTweensOf([title.scale, tier, spins, spins.scale, prompt, dog]);
			dog.destroy({ children: true });
		};
	};
</script>

<FadeContainer {show}>
	<CanvasSizeRectangle backgroundColor={0x050a2a} backgroundAlpha={0.7} />
	{#if show && freeSpins > 0}
		<MainContainer>
			<PixiNode {setup} />
		</MainContainer>
	{/if}
	<PressToContinue showText={false} onpress={() => oncomplete()} />
</FadeContainer>
