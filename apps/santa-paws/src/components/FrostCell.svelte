<script lang="ts">
	// A game symbol drawn with frost art (src/frost). Maps the board's symbol states onto frost animations:
	//   static / postWinStatic -> idle      spin -> still      land -> landing bounce
	//   win -> recognition glow (then reports complete)       explosion -> crack and shatter (then complete)
	// Staggered by reel so a win's energy travels left to right, the way ways wins connect.
	import { onDestroy } from 'svelte';
	import { gsap } from 'gsap';
	import { Container } from 'pixi.js';
	import { getContextApp, getContextParent } from 'pixi-svelte';

	import { FrostSymbol, loadFrostAtlas, QUALITY, WIN, type FrostSymbolId } from '../frost';
	import { getGameFrostFx } from '../frost/game';
	import { SYMBOL_SIZE } from '../game/constants';
	import type { SymbolState } from '../game/types';

	type Props = {
		id: FrostSymbolId;
		state: SymbolState;
		x?: number;
		y?: number;
		oncomplete?: () => void;
	};

	const props: Props = $props();
	const app = getContextApp();
	const parent = getContextParent();
	const holder = new Container();
	holder.label = 'frost-cell';
	parent.addToParent(holder);

	let sym = $state.raw<FrostSymbol | undefined>();
	let alive = true;
	let pending: gsap.core.Animation | undefined;

	const reelDelay = () => Math.max(0, Math.floor((holder.parent?.x ?? 0) / SYMBOL_SIZE)) * WIN.pulseStagger;

	$effect(() => {
		holder.position.set(props.x ?? 0, props.y ?? 0);
	});

	// load the art (shared, cached) and build the symbol
	$effect(() => {
		const pixi = app.stateApp.pixiApplication;
		if (!pixi || sym) return;
		const fx = getGameFrostFx(pixi);
		loadFrostAtlas(props.id, QUALITY[fx.quality].tier).then((atlas) => {
			if (!alive) return;
			sym = new FrostSymbol({ atlas, fx, size: SYMBOL_SIZE * 0.97, seed: Math.floor(Math.random() * 1e9) });
			holder.addChild(sym);
		});
	});

	const done = () => props.oncomplete?.();

	$effect(() => {
		const state = props.state;
		const s = sym;
		pending?.kill();
		pending = undefined;
		if (!s) {
			// art still attaching (a tumble creates new cells and sets them exploding straight away): this effect runs
			// again once the symbol exists. Safety net: never hold up the round if the art cannot load.
			if (state === 'win' || state === 'explosion' || state === 'land') pending = gsap.delayedCall(2, done);
			return;
		}
		switch (state) {
			case 'static':
			case 'postWinStatic':
				if (s.cleared) s.reset();
				s.startIdle();
				break;
			case 'spin':
				s.stopIdle();
				break;
			case 'land':
				s.stopIdle();
				s.land().then(() => {
					s.startIdle();
					done();
				});
				break;
			case 'win':
				s.stopIdle();
				pending = gsap.delayedCall(reelDelay(), () => {
					const a = s.anticipate();
					pending = gsap.delayedCall(0.9, () => {
						a.kill();
						s.reset();
						s.stopIdle();
						done();
					});
				});
				break;
			case 'explosion':
				s.stopIdle();
				pending = gsap.delayedCall(reelDelay(), () => {
					s.win().then(done);
				});
				break;
			default:
				s.startIdle();
		}
	});

	onDestroy(() => {
		alive = false;
		pending?.kill();
		sym?.destroy();
	});
</script>
