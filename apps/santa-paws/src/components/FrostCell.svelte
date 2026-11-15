<script lang="ts">
	// A game symbol drawn with frost art (src/frost). Maps the board's symbol states onto frost animations:
	//   static / postWinStatic -> idle      spin -> still      land -> landing bounce
	//   win -> recognition glow (then reports complete)       explosion -> crack and shatter (then complete)
	// Staggered by reel so a win's energy travels left to right, the way ways wins connect.
	import { onDestroy } from 'svelte';
	import { gsap } from 'gsap';
	import { Container } from 'pixi.js';
	import { getContextApp, getContextParent } from 'pixi-svelte';

	import { FrostSymbol, loadFrostAtlas, peekFrostAtlas, QUALITY, WIN, type FrostSymbolId } from '../frost';
	import { getGameFrostFx } from '../frost/game';
	import { frostAudio } from '../frost/audio';
	import { stateBet } from 'state-shared';
	import { REEL_PADDING, SYMBOL_SIZE } from '../game/constants';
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

	// the reel this cell is on, from its position on the board (the symbol's own x plus its reel's x), so winning
	// symbols ripple left to right - and their shatter snapshots are spread over frames instead of one big spike
	const reelIndex = () => {
		const x = (holder.parent?.x ?? 0) + holder.x + (holder.parent?.parent?.x ?? 0);
		return Math.max(0, Math.min(5, Math.round(x / SYMBOL_SIZE - REEL_PADDING)));
	};
	const reelDelay = () => reelIndex() * WIN.pulseStagger;

	$effect(() => {
		holder.position.set(props.x ?? 0, props.y ?? 0);
	});

	// load the art (shared, cached) and build the symbol
	// If this cell is handed a different symbol (Svelte reuses cells when a reel's list changes), the old art is
	// replaced: a cell must never keep showing the symbol it was built for after its symbol changes.
	$effect(() => {
		const pixi = app.stateApp.pixiApplication;
		const id = props.id;
		if (sym && sym.id !== id) {
			pending?.kill();
			pending = undefined;
			sym.destroy();
			sym = undefined;
		}
		if (!pixi || sym) return;
		const fx = getGameFrostFx(pixi);
		const build = (atlas: NonNullable<ReturnType<typeof peekFrostAtlas>>) => {
			if (!alive || sym || atlas.id !== props.id) return;
			sym = new FrostSymbol({ atlas, fx, size: SYMBOL_SIZE * 0.97, seed: Math.floor(Math.random() * 1e9) });
			holder.addChild(sym);
		};
		// cells are rebuilt whenever the board is shown again (after a tumble): with the art already loaded, build it
		// on this frame so the cell can play its win straight away
		const cached = peekFrostAtlas(id, QUALITY[fx.quality].tier);
		if (cached) build(cached);
		else loadFrostAtlas(id, QUALITY[fx.quality].tier).then(build);
	});

	const done = () => props.oncomplete?.();
	/** a zero-delay GSAP call created mid-frame can complete without firing: run it directly when there's no delay */
	const later = (d: number, fn: () => void) => (d > 0 ? gsap.delayedCall(d, fn) : (fn(), pending));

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
			case 'postWinStatic': {
				if (s.cleared) s.reset();
				// a Gift that won but stays on the board: the robot goes back in and the lid back on, then idle
				const closing = s.close();
				if (closing) {
					pending = closing;
					closing.then(() => s.startIdle());
				} else s.startIdle();
				break;
			}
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
				pending = later(reelDelay(), () => {
					const own = s.connect();
					if (own) {
						// turbo: the connected moments play faster, like the rest of the round
						if (stateBet.isTurbo) own.timeScale(1.6);
						// the Star's / Bone's / Bell's / Akita's / Teddy's own connected moment, then it waits to shatter like the A K Q J
						if (s.isBone) frostAudio.bell();
						if (s.isBell) frostAudio.bellRing();
						if (s.isAkita) frostAudio.akita();
						if (s.isTeddy) frostAudio.teddy();
						if (s.isGift) gsap.delayedCall(0.18 / own.timeScale(), () => frostAudio.gift());
						own.then(() => {
							s.stopIdle();
							done();
						});
						return;
					}
					const a = s.anticipate();
					pending = gsap.delayedCall(0.9, () => {
						a.kill();
						s.reset();
						s.stopIdle();
						done();
					});
				});
				break;
			case 'explosion': {
				s.stopIdle();
				// the ice sounds follow the picture: a crackle as it splits, the shatter as it breaks apart
				const d = reelDelay();
				gsap.delayedCall(d + WIN.crack, () => frostAudio.crack());
				gsap.delayedCall(d + WIN.break, () => frostAudio.shatter());
				pending = later(d, () => {
					s.win().then(done);
				});
				break;
			}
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
