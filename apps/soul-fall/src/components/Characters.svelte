<script lang="ts" module>
	import type { RigCue } from './CharacterRig.svelte';

	export type EmitterEventCharacters = {
		type: 'characterCue';
		who: 'angel' | 'demon' | 'both';
		cue: RigCue;
	};
</script>

<script lang="ts">
	// The Angel and the Demon on stage during play, behind the board and everything on it: beside the
	// board on a wide screen, in the top corners above it on a phone. They breathe and sway, lean in
	// while a feature is close (2+ Scatters), and react in small ways to what lands (characterCue).
	// They step back (fade out) while a panel or a big win shows its own copy of them.
	import { Tween } from 'svelte/motion';
	import { MainContainer } from 'components-layout';

	import { getContext } from '../game/context';
	import AngelRig from './AngelRig.svelte';
	import DemonRig from './DemonRig.svelte';

	const context = getContext();
	const layout = $derived(context.stateLayoutDerived.mainLayout());
	const wide = $derived(context.stateLayoutDerived.layoutType() !== 'portrait');

	let angelCue = $state<{ cue: RigCue; at: number }>();
	let demonCue = $state<{ cue: RigCue; at: number }>();
	context.eventEmitter.subscribeOnMount({
		characterCue: ({ who, cue }) => {
			// both get the cue a moment apart, so they never move as one
			const at = performance.now();
			if (who !== 'demon') angelCue = { cue, at };
			if (who !== 'angel') demonCue = { cue, at: at + (who === 'both' ? 180 : 0) };
		},
	});

	const away = $derived(context.stateGame.overlay || context.stateGame.bigWinShowing);
	const presence = new Tween(0, { duration: 600 });
	$effect(() => {
		presence.set(away ? 0 : 1, { duration: away ? 250 : 700 });
	});
	const tense = $derived(context.stateGame.anticipation >= 2);

	// a wide screen: the same places the feature panels use, so a panel's copy takes over seamlessly
	const at = $derived(
		wide
			? {
					angel: { x: layout.width * 0.14, y: layout.height * 0.86 },
					demon: { x: layout.width * 0.86, y: layout.height * 0.86 },
					height: layout.height * 0.76,
				}
			: {
					// the rows in view start about a third of the way down: they stand just above them
					angel: { x: layout.width * 0.2, y: layout.height * 0.325 },
					demon: { x: layout.width * 0.8, y: layout.height * 0.325 },
					height: layout.height * 0.27,
				},
	);
</script>

{#if presence.current > 0.01 && at.height > 40}
	<MainContainer>
		<AngelRig {...at.angel} height={at.height} cue={angelCue} {tense} alpha={presence.current} />
		<DemonRig {...at.demon} height={at.height} cue={demonCue} {tense} alpha={presence.current} />
	</MainContainer>
{/if}
