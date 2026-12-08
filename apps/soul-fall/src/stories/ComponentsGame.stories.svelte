<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'COMPONENTS/<Game>',
	});
</script>

<script lang="ts">
	import {
		StoryLocale,
		StoryGameTemplate,
		type TemplateArgs,
		templateArgs,
	} from 'components-storybook';

	import { stateGame, stateGameDerived } from '../game/stateGame.svelte';
	import Game from '../components/Game.svelte';
	import { setContext } from '../game/context';
	import { eventEmitter } from '../game/eventEmitter';

	setContext();
</script>

{#snippet template(args: TemplateArgs<any>)}
	<StoryGameTemplate
		skipLoadingScreen={args.skipLoadingScreen}
		action={async () => {
			await args.action?.(args.data);
		}}
	>
		<StoryLocale lang="en">
			<Game />
		</StoryLocale>
	</StoryGameTemplate>
{/snippet}

<Story name="component (loadingScreen)">
	<StoryLocale lang="en">
		<Game />
	</StoryLocale>
</Story>

<Story
	name="preSpin"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			await stateGameDerived.enhancedBoard.preSpin({});
		},
	})}
	{template}
/>

<Story
	name="emitterEvent: boardHide"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			eventEmitter.broadcast({ type: 'boardHide' });
		},
	})}
	{template}
/>

<!-- Soul Fall board zones (BoardZones.svelte). Positions are [row, col], as the math writes them. -->
<Story
	name="emitterEvent: boardUnlock (cluster opens Heaven and Hell)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			eventEmitter.broadcast({ type: 'boardUnlockReset' });
			eventEmitter.broadcast({
				type: 'boardUnlock',
				positions: [
					[4, 2],
					[4, 3],
					[3, 3],
					[10, 1],
					[10, 2],
					[11, 2],
					[7, 6],
				],
			});
		},
	})}
	{template}
/>

<!-- The ladder climb (a late Scatter upgrades the feature): the new cells' frames snap in and blow the
     fog away hard. Pearly Gates opens Heaven, River Styx opens Hell, Six to Heaven the whole grid. -->
<Story
	name="emitterEvent: boardUnlock (ladder climb: Pearly Gates blows Heaven's clouds away)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			eventEmitter.broadcast({ type: 'boardUnlockReset' });
			eventEmitter.broadcast({
				type: 'boardUnlock',
				positions: Array.from({ length: 5 }, (_, r) =>
					Array.from({ length: 6 }, (_, c) => [r, c] as [number, number]),
				).flat(),
				kind: 'heaven',
				gust: true,
			});
		},
	})}
	{template}
/>

<Story
	name="emitterEvent: boardUnlock (ladder climb: River Styx blows Hell's smoke away)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			eventEmitter.broadcast({ type: 'boardUnlockReset' });
			eventEmitter.broadcast({
				type: 'boardUnlock',
				positions: Array.from({ length: 4 }, (_, r) =>
					Array.from({ length: 6 }, (_, c) => [r + 10, c] as [number, number]),
				).flat(),
				kind: 'hell',
				gust: true,
			});
		},
	})}
	{template}
/>

<Story
	name="emitterEvent: boardUnlockAll (ladder climb into Six to Heaven)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			eventEmitter.broadcast({ type: 'boardUnlockReset' });
			eventEmitter.broadcast({ type: 'boardUnlockAll', columns: 7, gust: true });
		},
	})}
	{template}
/>

<Story
	name="emitterEvent: boardUnlockAll (Six to Heaven: the 7th column opens, gold rim)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			eventEmitter.broadcast({ type: 'boardUnlockAll', columns: 7 });
		},
	})}
	{template}
/>

<Story
	name="emitterEvent: boardUnlockAll (Eternal: six columns, 7th stays shut)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			eventEmitter.broadcast({ type: 'boardUnlockAll', columns: 6 });
		},
	})}
	{template}
/>

<Story
	name="emitterEvent: boardUnlockReset (opening 30)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			eventEmitter.broadcast({ type: 'boardUnlockReset' });
		},
	})}
	{template}
/>

<!-- The Angel and the Demon on stage (Characters.svelte): each of their reactions in turn -->
<Story
	name="emitterEvent: characterCue (every reaction)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
			await pause(1500);
			eventEmitter.broadcast({ type: 'characterCue', who: 'angel', cue: 'notice' });
			await pause(2200);
			eventEmitter.broadcast({ type: 'characterCue', who: 'demon', cue: 'notice' });
			await pause(2200);
			eventEmitter.broadcast({ type: 'characterCue', who: 'both', cue: 'nod' });
			await pause(2200);
			stateGame.anticipation = 2; // 2 Scatters: they lean in
			await pause(3000);
			eventEmitter.broadcast({ type: 'characterCue', who: 'both', cue: 'wince' });
			stateGame.anticipation = 0;
			await pause(2600);
			eventEmitter.broadcast({ type: 'characterCue', who: 'angel', cue: 'cheer' });
			await pause(2600);
			eventEmitter.broadcast({ type: 'characterCue', who: 'demon', cue: 'cheer' });
			await pause(2600);
		},
	})}
	{template}
/>
