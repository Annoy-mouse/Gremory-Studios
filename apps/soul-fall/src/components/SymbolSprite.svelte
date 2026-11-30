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
		if (state === 'win') void pulse().then(() => done?.());
		else if (state === 'land') void settle().then(() => done?.());
		else {
			scale.set(1, { duration: 0 });
			done?.();
		}
	});
</script>

<Container x={props.x} y={props.y} scale={scale.current}>
	<Sprite
		anchor={0.5}
		key={props.symbolInfo.assetKey}
		width={SYMBOL_SIZE * props.symbolInfo.sizeRatios.width}
		height={SYMBOL_SIZE * props.symbolInfo.sizeRatios.height}
	/>
</Container>
