<script lang="ts">
	// Particles (snow bursts, sparkles, paw prints, confetti) and the pile of smashed Wild ornaments
	// that builds up on the reel frame's bottom ledge. Lives in BoardStage, above the board.
	import * as PIXI from 'pixi.js';

	import PixiNode from './PixiNode.svelte';
	import { getContext } from '../game/context';
	import { registerFxLayer, type PileArea } from '../game/santaFx';

	const context = getContext();
	const PILE_FLOOR = 300;

	// the pile sits on the snow along the reel frame's bottom ledge, between the paw-print corners
	// (BoardStage units: the board is 600 x 400 centred on L.x, L.y; the ledge's snow is about 300 below the centre)
	const pileArea = (): PileArea => {
		const L = context.stateGameDerived.boardLayout();
		return {
			left: L.x - L.width / 2 + 10,
			right: L.x + L.width / 2 - 10,
			floor: L.y + PILE_FLOOR,
			maxHeight: 70,
		};
	};

	const setup = (node: PIXI.Container) => {
		const pile = new PIXI.Container();
		const fx = new PIXI.Container();
		node.addChild(pile, fx);
		return registerFxLayer(fx, pile, pileArea);
	};
</script>

<PixiNode {setup} />
