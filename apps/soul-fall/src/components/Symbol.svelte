<script lang="ts">
	import SymbolSprite from './SymbolSprite.svelte';
	import type { SymbolState, RawSymbol } from '../game/types';
	import { getSymbolInfo } from '../game/utils';

	type Props = {
		x?: number;
		y?: number;
		state: SymbolState;
		rawSymbol: RawSymbol;
		oncomplete?: () => void;
		loop?: boolean;
		/** the symbol's cell (reel, and its height on the board): which zone it wins in */
		reel?: number;
		boardY?: number;
	};

	const props: Props = $props();
	const symbolInfo = $derived(getSymbolInfo({ rawSymbol: props.rawSymbol, state: props.state }));
</script>

<!-- every symbol is a painted picture (constants.ts painted()): the engine sample's Spine symbols are gone -->
<SymbolSprite
	{symbolInfo}
	state={props.state}
	x={props.x}
	y={props.y}
	reel={props.reel}
	boardY={props.boardY}
	oncomplete={props.oncomplete}
/>

<!-- no frame round a winning cell: the symbol's own win moment is enough (Jessica, 2026-12-10) -->
