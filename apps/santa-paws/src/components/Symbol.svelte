<script lang="ts">
	// Draws one Santa Paws symbol: framed art and all its animations (src/game/symbolView.ts).
	import type * as PIXI from 'pixi.js';

	import PixiNode from './PixiNode.svelte';
	import { SymbolView } from '../game/symbolView';
	import type { SymbolState, RawSymbol } from '../game/types';
	import { getContext } from '../game/context';

	type Props = {
		x?: number;
		y?: number;
		state: SymbolState;
		rawSymbol: RawSymbol;
		/** `${reel}:${row}` on the padded board; carries the win tier / paw-run order (game/santaFx.ts cellFx) */
		cellKey?: string;
		oncomplete?: () => void;
		loop?: boolean;
	};

	const props: Props = $props();
	const context = getContext();

	let view: SymbolView | undefined = $state();
	const symbolId = $derived(`${props.rawSymbol.name}:${props.rawSymbol.multiplier ?? ''}`);

	const setup = (node: PIXI.Container) => {
		view = new SymbolView(node, props.rawSymbol, {
			cellKey: props.cellKey,
			oncomplete: () => props.oncomplete?.(),
			isFreeSpins: () => context.stateGame.gameType === 'freeSpins',
		});
		view.setState(props.state);
		if (context.stateGame.scatterLightsOff) view.lightsOff(true);
		return () => view?.destroy();
	};

	// the board reuses symbol components while spinning: redraw when the symbol changes
	let lastId = '';
	$effect(() => {
		const id = symbolId;
		if (view && lastId && id !== lastId) {
			view.build(props.rawSymbol);
			view.setState(props.state);
		}
		lastId = id;
	});

	$effect(() => {
		const state = props.state;
		view?.setState(state);
	});

	// near miss: the Scatter's lights flicker off (set in bookEventHandlerMap's reveal)
	$effect(() => {
		const off = context.stateGame.scatterLightsOff;
		view?.lightsOff(off);
	});
</script>

<PixiNode x={props.x} y={props.y} {setup} />
