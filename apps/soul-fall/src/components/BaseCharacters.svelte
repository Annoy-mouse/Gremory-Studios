<script lang="ts" module>
	// A spin ended on exactly two Scatters: the near miss (bookEventHandlerMap.ts, finalWin)
	export type EmitterEventBaseCharacters =
		| { type: 'nearMiss' }
		// a cheer from one side or both (x3+ cascade multiplier, a wild's multiplier, a big win)
		| { type: 'characterCheer'; who: 'angel' | 'demon' | 'both'; big?: boolean }
		// River Styx: the Demon cracks her whip (DemonWhip.svelte)
		| { type: 'demonCrack' };
</script>

<script lang="ts">
	// The Angel and the Demon watch the base game from beside the board, the way the gods watch in
	// Odin-style games: at rest they stand still (a small breath and blinks) and react to the Scatters.
	//   2 Scatters down (stateGame.anticipation >= 2): both go tense - rise on raised, quivering wings,
	//     a soul / hellfire ready in hand, eyes kindling, leaning in toward the board
	//   the spin ends on two (nearMiss): the Angel's wings drop and he sighs, the Demon laughs
	//   a cascade multiplier of x3+: both shout; a wild's multiplier: its side's character cheers;
	//     a big win: both strike their big-win pose
	//   in a feature they stay out (they step aside only while the feature's intro scene plays, which
	//   has its own Angel and Demon); in River Styx the Demon is her whip-holding self (DemonWhip)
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
	const hidden = $derived(context.stateGame.introShowing);
	const styx = $derived(context.stateGame.featureActive && context.stateGame.feature === 'RIVER_STYX');

	// x, feet y and height, as shares of the main frame
	const LAYOUT = {
		wide: { angel: { x: 0.1, y: 0.97, h: 0.78 }, demon: { x: 0.9, y: 0.97, h: 0.78 } },
		phone: { angel: { x: 0.18, y: 0.3, h: 0.24 }, demon: { x: 0.82, y: 0.3, h: 0.24 } },
	};
	const place = (who: 'angel' | 'demon') => {
		const p = LAYOUT[portrait ? 'phone' : 'wide'][who];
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
	// cheers: each side's own until-time, so one can cheer while the other stays put
	let cheer = $state({ angel: 0, demon: 0, big: false });
	context.eventEmitter.subscribeOnMount({
		nearMiss: () => {
			settled = true;
			missUntil = performance.now() + 1500;
		},
		characterCheer: (e) => {
			const until = performance.now() + (e.big ? 2600 : 1150);
			cheer = {
				angel: e.who === 'demon' ? cheer.angel : until,
				demon: e.who === 'angel' ? cheer.demon : until,
				big: !!e.big,
			};
		},
	});
	const base = $derived<AngelMode & DemonMode>(
		now < missUntil ? 'miss' : level >= 2 && !settled ? 'tense' : 'idle',
	);
	const angelMode = $derived<AngelMode>(now < cheer.angel ? (cheer.big ? 'bigWin' : 'land') : base);
	const demonMode = $derived<DemonMode>(now < cheer.demon ? (cheer.big ? 'bigWin' : 'land') : base);

	const fade = new Tween(1, { duration: 400 });
	$effect(() => {
		fade.set(hidden ? 0 : 1);
	});
</script>

{#if fade.current > 0.01}
	<MainContainer>
		<AngelRig mode={angelMode} alpha={fade.current} {...place('angel')} />
		{#if styx}
			<DemonWhip alpha={fade.current} {...place('demon')} />
		{:else}
			<DemonRig mode={demonMode} alpha={fade.current} {...place('demon')} />
		{/if}
	</MainContainer>
{/if}
