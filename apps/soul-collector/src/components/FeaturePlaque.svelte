<script lang="ts" module>
	export type EmitterEventFeaturePlaque =
		// a feature spin used up: the counter slams down (last = this is the final spin)
		| { type: 'spinsTick'; last: boolean }
		// an Hourglass Soul bought time: the counter fills back up
		| { type: 'spinsAdded'; spins: number };
</script>

<script lang="ts">
	// During a feature, the top bar shows the feature name and the feature's running total (Spins Left is
	// the sand number in SpinsOrb.svelte, on the bar's left end):
	// banked Black Soul totals + the Blue Souls on the board, before Prisms.
	// The countdown builds tension (change list item 10): Soul Collector's features never reset, so
	// every spin slams the counter down, an Hourglass Soul pours time back in with a flash, and the
	// last spin turns the bar red with LAST SPIN.
	// PLACEHOLDER LOOK: drawn in code until the art exists.
	import { Tween } from 'svelte/motion';
	import { backOut } from 'svelte/easing';
	import { Container, Rectangle, Sprite, Text } from 'pixi-svelte';
	import { hasArt } from '../game/dropInArt';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import {
		FEATURE_TITLES,
		featureRunningTotal,
		prismProduct,
		type FeatureName,
	} from '../game/soulFeature';

	const context = getContext();
	const layout = $derived(context.stateGameDerived.boardLayout());
	const s = context.stateGame;
	const total = $derived(featureRunningTotal(s.souls, s.banked));
	const prism = $derived(prismProduct(s.souls));
	const W = SYMBOL_SIZE * 6.6;
	const H = SYMBOL_SIZE * 1.15;

	const slam = new Tween(1, { duration: 0 });
	const glow = new Tween(0, { duration: 0 }); // gold flash: time bought
	const lastAlpha = new Tween(0, { duration: 250 });
	let added = $state(0);
	let lastSpin = $state(false);

	context.eventEmitter.subscribeOnMount({
		spinsTick: async ({ last }) => {
			lastSpin = last;
			lastAlpha.set(last ? 1 : 0);
			await slam.set(last ? 1.3 : 1.15, { duration: 70 });
			await slam.set(1, { duration: 260, easing: backOut });
		},
		spinsAdded: async ({ spins }) => {
			added = spins;
			lastSpin = false;
			lastAlpha.set(0);
			glow.set(1, { duration: 80 });
			await slam.set(1.25, { duration: 120 });
			await slam.set(1, { duration: 300, easing: backOut });
			await glow.set(0, { duration: 900 });
			added = 0;
		},
	});
	$effect(() => {
		if (!s.featureActive) {
			lastSpin = false;
			lastAlpha.set(0, { duration: 0 });
		}
	});
	const red = $derived(lastSpin || s.spinsLeft === 0);

	// small effect: the running total jumps and flashes gold each time it grows
	const totalPop = new Tween(0, { duration: 0 });
	let lastTotal = 0;
	$effect(() => {
		const now = total;
		if (now > lastTotal) {
			totalPop.set(1, { duration: 0 });
			void totalPop.set(0, { duration: 380 });
		}
		lastTotal = now;
	});
</script>

{#if s.featureActive}
	<Container
		x={context.stateGameDerived.plaqueLayout().x}
		y={context.stateGameDerived.plaqueLayout().y}
		rotation={context.stateGameDerived.uprightTurn()}
	>
		{#if glow.current > 0.02}
			<Rectangle
				anchor={0.5}
				width={W + 18 * glow.current}
				height={H + 18 * glow.current}
				borderRadius={16}
				backgroundColor={0xffd54a}
				backgroundAlpha={0.3 * glow.current}
			/>
		{/if}
		{#if hasArt('feature.plaque')}
			<!-- drop-in art (dropInArt.ts); tinted red on the last spin, like the drawn one -->
			<Sprite
				key="feature.plaque"
				anchor={0.5}
				width={W}
				height={H}
				tint={red ? 0xff8a8a : 0xffffff}
			/>
		{:else}
			<Rectangle
				anchor={0.5}
				width={W}
				height={H}
				borderRadius={12}
				backgroundColor={red ? 0x3a0c14 : 0x1a1426}
				backgroundAlpha={0.92}
				borderColor={red ? 0xff4a4a : glow.current > 0.05 ? 0xffe39a : 0xd9b54a}
				borderWidth={2.5 + glow.current * 2}
			/>
		{/if}
		<Text
			anchor={0.5}
			x={SYMBOL_SIZE * 0.6}
			y={-H * 0.24}
			text={FEATURE_TITLES[s.feature as FeatureName] ?? ''}
			style={{ fill: 0xf5e3a3, fontSize: H * 0.26, fontWeight: '800', fontFamily: 'Arial' }}
		/>
		<Text
			anchor={{ x: 1, y: 0.5 }}
			x={W / 2 - 10}
			y={H * 0.2}
			scale={1 + 0.28 * totalPop.current}
			text={bookEventAmountToCurrencyString(total) + (prism > 1 ? `  ×${prism}` : '')}
			style={{
				fill: totalPop.current > 0.15 ? 0xffe9a0 : 0x9fe0ff,
				fontSize: H * 0.26,
				fontWeight: '800',
				fontFamily: 'Arial',
			}}
		/>
		{#if lastAlpha.current > 0.02}
			<Text
				anchor={0.5}
				y={context.stateLayoutDerived.layoutType() === 'portrait' ? -H * 0.98 : H * 1.05}
				alpha={lastAlpha.current}
				scale={slam.current}
				text="LAST SPIN"
				style={{
					fill: 0xff4a4a,
					fontSize: H * 0.42,
					fontWeight: '900',
					fontFamily: 'Arial',
					stroke: { color: 0x1a0408, width: 5 },
				}}
			/>
		{/if}
	</Container>
{/if}
