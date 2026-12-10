<script lang="ts" module>
	// A spin ended on exactly two Scatters: the near miss (bookEventHandlerMap.ts, finalWin)
	export type EmitterEventBaseCharacters =
		| { type: 'nearMiss' }
		// a cheer from one side or both (x3+ cascade multiplier, a wild's multiplier, a big win)
		| { type: 'characterCheer'; who: 'angel' | 'demon' | 'both'; big?: boolean }
		// the first Scatter of a round has landed: both start up for a moment
		| { type: 'characterAlert' }
		// a feature was won: the winning side smiles, the other sulks ('both': both smile)
		| { type: 'characterVerdict'; winner: 'angel' | 'demon' | 'both' }
		// River Styx: the Demon cracks her whip (DemonWhip.svelte)
		| { type: 'demonCrack' };
</script>

<script lang="ts">
	// The Angel and the Demon watch the base game from beside the board, the way the gods watch in
	// Odin-style games: at rest they stand still (a small breath and blinks) and react to the Scatters.
	//   1st Scatter down: both start up for a moment (the 'land' pose), then settle
	//   2 Scatters down (stateGame.anticipation >= 2): both go tense - rise on raised, quivering wings,
	//     a soul / hellfire ready in hand, eyes kindling, leaning in toward the board
	//   the spin ends on two (nearMiss): the Angel's wings drop and he sighs, the Demon laughs
	//   wins: they stay still; wins are the board's moment, not theirs (characterCheer is ignored)
	//   in a feature they stay out (they step aside only while the feature's intro scene plays, which
	//   has its own Angel and Demon); in River Styx the Angel is gone and the Demon is her whip-holding
	//   self (DemonWhip), standing in his place over the locked Heaven side
	// Drawn after the board (Game.svelte), in front of its fog, which otherwise washes over them. They
	// never cover a symbol: on a wide screen they stand at either side, Heaven's Angel left and Hell's
	// Demon right; on a phone they stand above the board's top corners. Tune LAYOUT if that changes.
	import { MainContainer } from 'components-layout';
	import { Tween } from 'svelte/motion';

	import { getContext } from '../game/context';
	import AngelRig, { type AngelMode } from './AngelRig.svelte';
	import DemonRig, { type DemonMode } from './DemonRig.svelte';
	import DemonWhip from './DemonWhip.svelte';

	const context = getContext();
	const main = $derived(context.stateLayoutDerived.mainLayout());
	const portrait = $derived(context.stateLayoutDerived.layoutType() === 'portrait');
	// they step out while a big win counts up: the win has the screen to itself
	let bigWinShowing = $state(false);
	const hidden = $derived(context.stateGame.introShowing || bigWinShowing);
	const styx = $derived(context.stateGame.featureActive && context.stateGame.feature === 'RIVER_STYX');

	// x, feet y and height, as shares of the main frame
	const LAYOUT = {
		wide: { angel: { x: 0.1, y: 0.97, h: 0.78 }, demon: { x: 0.9, y: 0.97, h: 0.78 } },
		phone: { angel: { x: 0.18, y: 0.3, h: 0.24 }, demon: { x: 0.82, y: 0.3, h: 0.24 } },
	};
	// River Styx: the whip Demon stands in the Angel's place, smaller and further out, since Hell's side
	// can open right up to her (Jessica, 2026-12-09: she covered souls)
	const WHIP = { wide: { x: 0.075, y: 0.97, h: 0.6 }, phone: { x: 0.15, y: 0.27, h: 0.19 } };
	// Once Heaven's side opens past the opening rows, the board reaches all the way to her: she steps
	// back (smaller and see-through) so every soul under her can be read
	// the first open row (Heaven's end of the board): where it was when River Styx began, and now
	const firstOpenRow = $derived(
		Math.min(...context.stateGame.unlocked.map((reel) => { const r = reel.indexOf(true); return r < 0 ? 99 : r; })),
	);
	let styxStartRow = $state<number | undefined>(undefined);
	$effect(() => {
		if (!styx) styxStartRow = undefined;
		else if (styxStartRow === undefined) styxStartRow = firstOpenRow;
	});
	const crowded = $derived(styx && styxStartRow !== undefined && firstOpenRow < styxStartRow);
	const back = new Tween(0, { duration: 500 });
	$effect(() => {
		back.target = crowded ? 1 : 0;
	});
	const place = (who: 'angel' | 'demon' | 'whip') => {
		const p = who === 'whip' ? WHIP[portrait ? 'phone' : 'wide'] : LAYOUT[portrait ? 'phone' : 'wide'][who];
		return { x: main.width * p.x, y: main.height * p.y, height: main.height * p.h };
	};

	// what they are doing
	let missUntil = $state(0);
	let settled = $state(false); // the round ended on two: stay calm until the next deal
	let now = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
	const level = $derived(context.stateGame.anticipation);
	$effect(() => {
		if (level < 2) settled = false; // a new deal
	});
	// the first Scatter down is their first anticipation moment: both start up (the 'land' pose: wings
	// snap up, eyes blaze, a shout from him, a laugh from her), then settle; the second turns them tense
	let alertUntil = $state(0);
	let verdict = $state<{ winner: 'angel' | 'demon' | 'both'; until: number }>({ winner: 'both', until: 0 });
	const moodOf = (who: 'angel' | 'demon') =>
		now < verdict.until ? (verdict.winner === who || verdict.winner === 'both' ? 'happy' : 'sad') : undefined;
	context.eventEmitter.subscribeOnMount({
		winUpdate: (e) => {
			if (e.winLevelData.type === 'big') bigWinShowing = true;
		},
		winHide: () => {
			bigWinShowing = false;
		},
		characterVerdict: (e) => {
			verdict = { winner: e.winner, until: performance.now() + 4000 };
		},
		characterAlert: () => {
			alertUntil = performance.now() + 1100;
		},
		nearMiss: () => {
			settled = true;
			missUntil = performance.now() + 1500;
		},
	});
	const base = $derived<AngelMode & DemonMode>(
		now < missUntil
			? 'miss'
			: level >= 2 && !settled
				? 'tense'
				: now < alertUntil
					? 'land'
					: 'idle',
	);
	const angelMode = $derived<AngelMode>(base);
	const demonMode = $derived<DemonMode>(base);

	const fade = new Tween(1, { duration: 400 });
	$effect(() => {
		fade.set(hidden ? 0 : 1);
	});
</script>

{#if fade.current > 0.01}
	<MainContainer>
		{#if styx}
			<!-- River Styx opens Hell's side: the Angel steps away and the whip Demon takes his place over
			     Heaven's locked fog, clear of every cell that can pay -->
			{@const w = place('whip')}
			<DemonWhip
				alpha={fade.current * (1 - 0.55 * back.current)}
				x={w.x}
				y={w.y}
				height={w.height * (1 - 0.25 * back.current)}
			/>
		{:else}
			<AngelRig mode={angelMode} mood={moodOf('angel')} alpha={fade.current} {...place('angel')} />
			<DemonRig mode={demonMode} mood={moodOf('demon')} alpha={fade.current} {...place('demon')} />
		{/if}
	</MainContainer>
{/if}
