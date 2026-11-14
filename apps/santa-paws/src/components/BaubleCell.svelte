<script lang="ts">
	// A Multiplier Wild or a Wild drawn as a Christmas bauble (src/baubles) - the same bauble; a Wild shows WILD.
	// Landing, heartbeat and falling go through the director, so baubles acting together share one master timeline. Maps the game's symbol states onto bauble states:
	//   spin / static / postWinStatic -> hanging, value readable     land -> land, globe spin, reveal, heartbeat
	//   win -> heartbeat (the game is using it)                      explosion -> falls off the tree (never breaks)
	// mode 'overlay' is the copy the game shows over the board while it collects multipliers: it pulses, then falls
	// when the game moves the multipliers to the total (instead of flying to the middle).
	import { onDestroy } from 'svelte';
	import { gsap } from 'gsap';
	import { Container } from 'pixi.js';
	import { getContextApp, getContextParent } from 'pixi-svelte';

	import { Bauble, baubleDirector, loadBaubleAtlas, type BaubleFace } from '../baubles';
	import { BAUBLE_SCALE, baubleColourAt, rememberBaubleColour, toBaubleValue } from '../baubles/game';
	import { defaultQuality, getGameFrostFx } from '../frost/game';
	import { QUALITY } from '../frost';
	import { getContext } from '../game/context';
	import { REEL_PADDING, SYMBOL_SIZE } from '../game/constants';
	import type { SymbolState } from '../game/types';

	type Props = {
		multiplier?: number;
		/** a Wild (W): the bauble shows WILD */
		wild?: boolean;
		state: SymbolState;
		taken?: boolean;
		mode?: 'board' | 'overlay';
		x?: number;
		y?: number;
		oncomplete?: () => void;
	};

	const props: Props = $props();
	const app = getContextApp();
	const parent = getContextParent();
	const context = getContext();
	const holder = new Container();
	holder.label = 'bauble-cell';
	parent.addToParent(holder);

	let bauble = $state.raw<Bauble | undefined>();
	let alive = true;
	let falling: Promise<void> | undefined;
	/** the board cell (reel, row) the bauble is in now, from its position in board coordinates */
	const boardCell = () => {
		const x = (holder.parent?.x ?? 0) + holder.x;
		const y = (holder.parent?.y ?? 0) + holder.y;
		return { reel: Math.round(x / SYMBOL_SIZE - REEL_PADDING), row: Math.round(y / SYMBOL_SIZE - 0.5) };
	};
	// keep writing this bauble's colour to its cell while it is on the board
	const tracker = () => {
		if (!bauble || holder.destroyed || falling || bauble.state === 'gone') return;
		const cell = boardCell();
		rememberBaubleColour(cell.reel, cell.row, bauble.colour);
	};
	gsap.ticker.add(tracker);

	const done = () => props.oncomplete?.();
	const face = (): BaubleFace => (props.wild ? 'WILD' : toBaubleValue(props.multiplier));

	$effect(() => {
		holder.position.set(props.x ?? 0, props.y ?? 0);
	});

	// build once the app exists (the atlas is shared and cached)
	$effect(() => {
		const pixi = app.stateApp.pixiApplication;
		if (!pixi || bauble || props.taken) return;
		const fx = getGameFrostFx(pixi);
		loadBaubleAtlas(QUALITY[defaultQuality()].tier).then((atlas) => {
			if (!alive) return;
			const cell = boardCell();
			const b = new Bauble({
				atlas,
				fx,
				size: SYMBOL_SIZE * BAUBLE_SCALE,
				// the string stops at the top of its own cell, so it never draws over the symbol above
				stringTop: -SYMBOL_SIZE / 2,
				colour: baubleColourAt(cell.reel, cell.row),
				value: face(),
			});
			holder.addChild(b);
			b.showSettled();
			bauble = b;
		});
	});

	// the value always follows the game result
	$effect(() => {
		bauble?.setLook(bauble.colour, face());
	});

	const fall = (b: Bauble) => (falling ??= baubleDirector.fall(b));
	// act once per real state change (the game refreshes symbol data often; that must not replay animations)
	let handled: { state: SymbolState; bauble: Bauble | undefined } | undefined;

	$effect(() => {
		const state = props.state;
		const b = bauble;
		if (props.taken) {
			// used and already collected by the game: the cell is empty
			if (state === 'win' || state === 'explosion' || state === 'land') queueMicrotask(done);
			return;
		}
		if (!b) {
			// still attaching; this effect runs again once the bauble exists
			return;
		}
		if (handled && handled.state === state && handled.bauble === b) return;
		handled = { state, bauble: b };
		if (props.mode === 'overlay') {
			if (state === 'win') baubleDirector.heartbeat(b).then(done);
			return;
		}
		switch (state) {
			case 'land':
				baubleDirector.land(b).then(done);
				break;
			case 'win':
				baubleDirector.heartbeat(b).then(done);
				break;
			case 'explosion':
				fall(b).then(done);
				break;
			default:
				if (b.state === 'gone') b.reset();
		}
	});

	// overlay copies fall off the tree when the game collects the multipliers into the total
	if (props.mode === 'overlay') {
		context.eventEmitter.subscribeOnMount({
			multiplierBoardMove: () => {
				if (bauble) fall(bauble);
			},
		});
	}

	onDestroy(() => {
		alive = false;
		gsap.ticker.remove(tracker);
		const b = bauble;
		if (!b) return;
		// a falling bauble finishes its fall (it lives on the effects layer by then), then is cleaned up
		if (falling) falling.then(() => b.destroy());
		else b.destroy();
	});
</script>
