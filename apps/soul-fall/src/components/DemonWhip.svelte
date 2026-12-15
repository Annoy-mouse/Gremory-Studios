<script lang="ts">
	// The Demon with her whip (Jessica's full-body art, src/assets/characters/demon_whip.png). In River
	// Styx she stands where her rig stands in the base game and cracks the whip on every spin and on a
	// Damnation verdict: she draws back, snaps forward, a hellfire flash and a ring burst at the lash's
	// tip, and she settles. Between cracks she breathes and the embers in her armour flicker.
	import { Tween } from 'svelte/motion';
	import { backOut, cubicIn, cubicOut, quadInOut } from 'svelte/easing';
	import { Container, Graphics, Sprite } from 'pixi-svelte';
	import { stateBet } from 'state-shared';

	import { getContext } from '../game/context';

	type Props = {
		x?: number;
		/** where her feet are */
		y?: number;
		/** her height on screen */
		height: number;
		alpha?: number;
	};
	const props: Props = $props();
	const context = getContext();

	// the picture (918 x 1200) and the lash's tip in it, as shares of the picture (measured from the art)
	const RATIO = 918 / 1200;
	const TIP = { x: 0.643, y: 0.171 };
	const H = $derived(props.height);
	const W = $derived(props.height * RATIO);
	const tipX = $derived((TIP.x - 0.5) * W);
	const tipY = $derived(-(1 - TIP.y) * H);

	const quick = () => stateBet.isTurbo;
	const ms = (n: number) => (quick() ? Math.round(n * 0.4) : n);

	// breathing
	let now = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
	const breath = $derived(1 + 0.008 * Math.sin(now / 900));

	// the crack
	const lean = new Tween(0, { duration: 0 }); // radians around her feet
	const squash = new Tween(1, { duration: 0 });
	const crack = new Tween(0, { duration: 0 });
	let busy = false;
	const crackWhip = async () => {
		if (busy) return;
		busy = true;
		await Promise.all([
			lean.set(-0.06, { duration: ms(180), easing: quadInOut }),
			squash.set(0.97, { duration: ms(180), easing: quadInOut }),
		]);
		await Promise.all([
			lean.set(0.05, { duration: ms(80), easing: cubicIn }),
			squash.set(1.03, { duration: ms(80), easing: cubicIn }),
		]);
		crack.set(0, { duration: 0 });
		void crack.set(1, { duration: ms(480), easing: cubicOut });
		await Promise.all([
			lean.set(0, { duration: ms(320), easing: backOut }),
			squash.set(1, { duration: ms(320), easing: backOut }),
		]);
		busy = false;
	};
	context.eventEmitter.subscribeOnMount({ demonCrack: () => void crackWhip() });
</script>

<Container x={props.x} y={props.y} rotation={lean.current} alpha={props.alpha ?? 1}>
	<Sprite
		key="character.demonWhip"
		anchor={{ x: 0.5, y: 1 }}
		width={W}
		height={H * breath * squash.current}
	/>
	{#if crack.current > 0.001 && crack.current < 0.999}
		{@const k = crack.current}
		<Graphics
			blendMode="add"
			draw={(g) => {
				g.circle(tipX, tipY, H * (0.02 + 0.13 * k)).stroke({
					color: 0xffb070,
					alpha: 0.85 * (1 - k),
					width: H * 0.012 * (1 - k) + 1,
				});
				g.circle(tipX, tipY, H * 0.05 * (1 - k)).fill({ color: 0xff7a2a, alpha: 0.6 * (1 - k) });
			}}
		/>
		<Sprite
			key="angel2.burst"
			anchor={0.5}
			x={tipX}
			y={tipY}
			width={H * (0.12 + 0.2 * k)}
			height={H * (0.12 + 0.2 * k)}
			rotation={k * 2}
			tint={0xff5a1f}
			alpha={1 - k}
			blendMode="add"
		/>
	{/if}
</Container>
