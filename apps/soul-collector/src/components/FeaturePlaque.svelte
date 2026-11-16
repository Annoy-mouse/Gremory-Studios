<script lang="ts">
	// During a feature, the top bar shows the feature name, Spins Left (red on the last spin) and the
	// feature's running total: banked Black Soul totals + the Blue Souls on the board, before Prisms.
	// PLACEHOLDER LOOK: drawn in code until the art exists.
	import { Container, Rectangle, Text } from 'pixi-svelte';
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
	const last = $derived(s.spinsLeft <= 1);
	const W = SYMBOL_SIZE * 6.6;
	const H = SYMBOL_SIZE * 1.15;
</script>

{#if s.featureActive}
	<Container x={layout.x} y={layout.y - layout.height / 2 - H * 0.75}>
		<Rectangle
			anchor={0.5}
			width={W}
			height={H}
			borderRadius={12}
			backgroundColor={0x1a1426}
			backgroundAlpha={0.9}
			borderColor={0xd9b54a}
			borderWidth={2.5}
		/>
		<Text
			anchor={0.5}
			y={-H * 0.24}
			text={FEATURE_TITLES[s.feature as FeatureName] ?? ''}
			style={{ fill: 0xf5e3a3, fontSize: H * 0.26, fontWeight: '800', fontFamily: 'Arial' }}
		/>
		<Text
			anchor={{ x: 0, y: 0.5 }}
			x={-W / 2 + 10}
			y={H * 0.2}
			text={`SPINS LEFT ${s.spinsLeft}`}
			style={{
				fill: last ? 0xff4a4a : 0xffffff,
				fontSize: H * 0.26,
				fontWeight: '800',
				fontFamily: 'Arial',
			}}
		/>
		<Text
			anchor={{ x: 1, y: 0.5 }}
			x={W / 2 - 10}
			y={H * 0.2}
			text={bookEventAmountToCurrencyString(total) + (prism > 1 ? `  ×${prism}` : '')}
			style={{ fill: 0x9fe0ff, fontSize: H * 0.26, fontWeight: '800', fontFamily: 'Arial' }}
		/>
	</Container>
{/if}
