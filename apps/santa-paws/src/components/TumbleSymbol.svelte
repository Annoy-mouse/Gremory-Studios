<script lang="ts">
	import Symbol from './Symbol.svelte';
	import SymbolWrap from './SymbolWrap.svelte';
	import { getSymbolX, getSymbolInfo } from '../game/utils';
	import type { TumbleSymbol } from '../game/stateGame.svelte';
	import { cellKey } from '../game/santaFx';

	type Props = {
		reelIndex: number;
		/** row on the padded board, or undefined for symbols dropping in from above */
		rowIndex?: number;
		tumbleSymbol: TumbleSymbol;
	};

	const props: Props = $props();
	const symbolInfo = $derived(
		getSymbolInfo({
			rawSymbol: props.tumbleSymbol.rawSymbol,
			state: props.tumbleSymbol.symbolState,
		}),
	);
</script>

<SymbolWrap
	x={getSymbolX(props.reelIndex)}
	y={props.tumbleSymbol.symbolY.current}
	animating={symbolInfo.type !== 'sprite'}
>
	<Symbol
		state={props.tumbleSymbol.symbolState}
		rawSymbol={props.tumbleSymbol.rawSymbol}
		cellKey={props.rowIndex === undefined ? undefined : cellKey(props.reelIndex, props.rowIndex)}
		oncomplete={props.tumbleSymbol.oncomplete}
	/>
</SymbolWrap>
