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

	import { stateGameDerived } from '../game/stateGame.svelte';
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

<!-- Soul Collector board zones (BoardZones.svelte). Positions are [row, col], as the math writes them. -->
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
