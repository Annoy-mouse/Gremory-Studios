<script lang="ts" module>
	// A spin ended on exactly two Scatters: the near miss (bookEventHandlerMap.ts, finalWin)
	export type EmitterEventBaseCharacters = { type: 'nearMiss' };
</script>

<script lang="ts">
	// The Angel and the Demon watch the base game from beside the board, the way the gods watch in
	// Odin-style games: at rest they stand still (a small breath and blinks) and react to the Scatters.
	//   2 Scatters down (stateGame.anticipation >= 2): both go tense - rise on raised, quivering wings,
	//     a soul / hellfire ready in hand, eyes kindling, leaning in toward the board
	//   the spin ends on two (nearMiss): the Angel's wings drop and he sighs, the Demon laughs
	//   the third lands: the feature starts and its own scenes take over (they hide in a feature)
	// Drawn after the board (Game.svelte), in front of its fog, which otherwise washes over them. They
	// never cover a symbol: on a wide screen they stand at either side, Heaven's Angel left and Hell's
	// Demon right; on a phone they stand above the board's top corners. Tune LAYOUT if that changes.
	import { MainContainer } from 'components-layout';
	import { Tween } from 'svelte/motion';

	import { getContext } from '../game/context';
	import AngelRig, { type AngelMode } from './AngelRig.svelte';
	import DemonRig, { type DemonMode } from './DemonRig.svelte';

	const context = getContext();
	const main = $derived(context.stateLayoutDerived.mainLayout());
	const portrait = $derived(context.stateLayoutDerived.layoutType() === 'portrait');
	const hidden = $derived(context.stateGame.featureActive || context.stateGame.gameType === 'freegame');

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
	context.eventEmitter.subscribeOnMount({
		nearMiss: () => {
			settled = true;
			missUntil = performance.now() + 1500;
		},
	});
	const mode = $derived<AngelMode & DemonMode>(
		now < missUntil ? 'miss' : level >= 2 && !settled ? 'tense' : 'idle',
	);

	const fade = new Tween(1, { duration: 400 });
	$effect(() => {
		fade.set(hidden ? 0 : 1);
	});
</script>

{#if fade.current > 0.01}
	<MainContainer>
		<AngelRig {mode} alpha={fade.current} {...place('angel')} />
		<DemonRig {mode} alpha={fade.current} {...place('demon')} />
	</MainContainer>
{/if}
