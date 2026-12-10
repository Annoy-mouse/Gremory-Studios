<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'MODE_BONUS/bookEvent',
	});
</script>

<script lang="ts">
	import {
		StoryGameTemplate,
		StoryLocale,
		type TemplateArgs,
		templateArgs,
	} from 'components-storybook';

	import Game from '../components/Game.svelte';
	import { setContext } from '../game/context';
	import { playBookEvent } from '../game/utils';
	import events from './data/bonus_events';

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

<!-- TODO(adapter step 2): not presented yet -->
<Story
	name="freegame_trigger"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.freegame_trigger,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- TODO(adapter step 2) -->
<Story
	name="featureSpin"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.featureSpin,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- TODO(adapter step 2) -->
<Story
	name="soul BLUE"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.soulBlue,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- TODO(adapter step 2) -->
<Story
	name="soul PURPLE"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.soulPurple,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- TODO(adapter step 2) -->
<Story
	name="soul GOLDEN"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.soulGolden,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- TODO(adapter step 2) -->
<Story
	name="soul GREEN"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.soulGreen,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- TODO(adapter step 2) -->
<Story
	name="soul BLACK"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.soulBlack,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- TODO(adapter step 2) -->
<Story
	name="soul PRISM"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.soulPrism,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- TODO(adapter step 2) -->
<Story
	name="scatterLanding (upgrade)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.scatterLandingUpgrade,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- TODO(adapter step 2) -->
<Story
	name="prism_resolution"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.prism_resolution,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- sets the round total -->
<Story
	name="setTotalWin"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.setTotalWin,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- the round ends; Big+ wins count up -->
<Story
	name="finalWin"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.finalWin,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>
