<script lang="ts">
	// A painted symbol (a still picture). A picture has no animation of its own, so the win and the
	// landing are played here: a winning symbol pulses twice in its frame before it bursts (the beat
	// that lets the player see what won), a landing symbol settles with a small squash. Turbo and a tap
	// to finish play them short.
	import { Tween } from 'svelte/motion';
	import { cubicOut, backOut } from 'svelte/easing';
	import { Container, Sprite } from 'pixi-svelte';
	import { stateBet } from 'state-shared';

	import { getSymbolInfo } from '../game/utils';
	import { SYMBOL_SIZE } from '../game/constants';
	import { isSkipping } from '../game/skip';
	import type { SymbolState } from '../game/types';

	type Props = {
		x?: number;
		y?: number;
		symbolInfo: ReturnType<typeof getSymbolInfo>;
		state?: SymbolState;
		oncomplete?: () => void;
	};

	const props: Props = $props();

	const scale = new Tween(1, { duration: 0 });
	// the Angel (H1) and the Demon (H2): light bursts behind the picture when they land and win;
	// golden for him, hellfire red for her (it spins the other way)
	const isAngel = $derived(props.symbolInfo.assetKey === 'symbol.H1');
	const isDemon = $derived(props.symbolInfo.assetKey === 'symbol.H2');
	const bursts = $derived(isAngel || isDemon);
	const glow = new Tween(0, { duration: 0 });
	const spin = new Tween(0, { duration: 0 });
	const flash = async (hold: number) => {
		if (!bursts) return;
		spin.set(0, { duration: 0 });
		spin.set(1.2, { duration: hold + 600, easing: cubicOut });
		await glow.set(0.9, { duration: quick() ? 60 : 140, easing: cubicOut });
		await new Promise((r) => setTimeout(r, quick() ? 0 : hold));
		await glow.set(0, { duration: quick() ? 120 : 380 });
	};
	const quick = () => stateBet.isTurbo || isSkipping();

	const pulse = async () => {
		const ms = quick() ? 90 : 200;
		for (let i = 0; i < (quick() ? 1 : 2); i++) {
			await scale.set(1.14, { duration: ms, easing: cubicOut });
			await scale.set(1, { duration: ms, easing: cubicOut });
		}
	};
	const settle = async () => {
		await scale.set(0.9, { duration: 0 });
		await scale.set(1, { duration: quick() ? 80 : 220, easing: backOut });
	};

	// each new state plays its moment, then says it is done
	$effect(() => {
		props.symbolInfo;
		const state = props.state;
		const done = props.oncomplete;
		if (state === 'win') {
			void flash(450);
			void pulse().then(() => done?.());
		} else if (state === 'land') {
			void flash(60);
			void settle().then(() => done?.());
		} else {
			scale.set(1, { duration: 0 });
			glow.set(0, { duration: 0 });
			done?.();
		}
	});
</script>

<!-- always present (hidden when unused) so it stays behind the picture -->
<Sprite
	key="angel.burst"
	anchor={0.5}
	x={props.x}
	y={props.y}
	width={SYMBOL_SIZE * 1.9}
	height={SYMBOL_SIZE * 1.9}
	rotation={isDemon ? -spin.current : spin.current}
	tint={isDemon ? 0xff3b1a : 0xffffff}
	alpha={glow.current}
	visible={bursts && glow.current > 0.01}
	blendMode="add"
/>
<Container x={props.x} y={props.y} scale={scale.current}>
	<Sprite
		anchor={0.5}
		key={props.symbolInfo.assetKey}
		width={SYMBOL_SIZE * props.symbolInfo.sizeRatios.width}
		height={SYMBOL_SIZE * props.symbolInfo.sizeRatios.height}
	/>
</Container>
