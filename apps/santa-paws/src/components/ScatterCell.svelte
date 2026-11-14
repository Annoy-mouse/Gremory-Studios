<script lang="ts">
	// The Scatter drawn as the Christmas tree (src/scatter). Maps the board's symbol states onto tree states:
	//   spin / static / postWinStatic -> idle (or keeps anticipating)    land -> landing bounce (order from the game)
	//   win -> the bonus celebration with every other tree (freeSpinTrigger / retrigger), then reports complete
	//   explosion -> Scatters never break: reports complete straight away
	import { onDestroy } from 'svelte';
	import { gsap } from 'gsap';
	import { Container } from 'pixi.js';
	import { getContextApp, getContextParent } from 'pixi-svelte';

	import { ScatterTree, loadScatterAtlas } from '../scatter';
	import { scatterGame } from '../scatter/game';
	import { QUALITY } from '../frost';
	import { getGameFrostFx } from '../frost/game';
	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import type { SymbolState } from '../game/types';

	type Props = { state: SymbolState; x?: number; y?: number; oncomplete?: () => void };

	const props: Props = $props();
	const app = getContextApp();
	const parent = getContextParent();
	const context = getContext();
	const holder = new Container();
	holder.label = 'scatter-cell';
	parent.addToParent(holder);

	let tree = $state.raw<ScatterTree | undefined>();
	let alive = true;
	let pending: gsap.core.Animation | undefined;
	let handled: { state: SymbolState; tree: ScatterTree | undefined } | undefined;

	$effect(() => {
		holder.position.set(props.x ?? 0, props.y ?? 0);
	});

	$effect(() => {
		const pixi = app.stateApp.pixiApplication;
		if (!pixi || tree) return;
		const fx = getGameFrostFx(pixi);
		loadScatterAtlas(QUALITY[fx.quality].tier).then((atlas) => {
			if (!alive) return;
			const t = new ScatterTree({ atlas, fx, size: SYMBOL_SIZE });
			holder.addChild(t);
			t.startIdle();
			scatterGame.register(t);
			tree = t;
		});
	});

	const done = () => props.oncomplete?.();

	// Landed trees live on the unmasked overlay above the board (ScatterOverlay) so their stars are never cut off;
	// spinning trees stay inside the masked board (so they are not seen falling in above the board).
	let lifted = false;
	const shown = () => {
		for (let c: Container | null = holder; c; c = c.parent) if (!c.visible || !c.renderable || c.alpha === 0) return false;
		return true;
	};
	const follow = () => {
		const t = tree;
		const layer = scatterGame.overlay;
		if (!t || t.destroyed || !lifted || !layer || holder.destroyed) return;
		const p = layer.toLocal(holder.toGlobal({ x: 0, y: 0 }));
		t.position.set(p.x, p.y);
		const k = holder.worldTransform.a / (layer.worldTransform.a || 1);
		t.scale.set(k);
		t.visible = shown();
	};
	gsap.ticker.add(follow);
	const lift = (t: ScatterTree) => {
		const layer = scatterGame.overlay;
		if (lifted || !layer) return;
		lifted = true;
		layer.addChild(t);
		follow();
	};
	const lower = (t: ScatterTree) => {
		if (!lifted) return;
		lifted = false;
		holder.addChild(t);
		t.position.set(0, 0);
		t.scale.set(1);
		t.visible = true;
	};

	$effect(() => {
		const state = props.state;
		const t = tree;
		if (!t) {
			// still attaching: this runs again once the tree exists; never hold up the round if the art cannot load
			pending?.kill();
			if (state === 'win' || state === 'explosion' || state === 'land') pending = gsap.delayedCall(2.5, done);
			return;
		}
		pending?.kill();
		pending = undefined;
		if (handled && handled.state === state && handled.tree === t) return;
		handled = { state, tree: t };
		if (state === 'spin') lower(t);
		else lift(t);
		switch (state) {
			case 'land': {
				// the game counts Scatters as they land (scatterCounter); that count is this tree's order
				const order = Math.max(1, context.stateGame.scatterCounter);
				t.land(order).then(done);
				break;
			}
			case 'win':
				scatterGame.celebrate(app.stateApp.pixiApplication!, t).then(done);
				break;
			case 'explosion':
				queueMicrotask(done);
				break;
			default:
				if (t.state === 'celebrating') t.finishNow();
				t.startIdle();
		}
	});

	onDestroy(() => {
		alive = false;
		gsap.ticker.remove(follow);
		pending?.kill();
		const t = tree;
		if (t) {
			scatterGame.unregister(t);
			t.destroy();
		}
	});
</script>
