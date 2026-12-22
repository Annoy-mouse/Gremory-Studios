<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'MODE_BASE/bookEvent',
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
	import events from './data/base_events';

	setContext();
</script>

{#snippet template(args: TemplateArgs<unknown>)}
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

<!-- the opening 30 positions; this example has 2+ Scatters -->
<Story
	name="reveal"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.reveal,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- a cluster win in a later wave: plaque at x2 or more, the win plate counts up -->
<Story
	name="winInfo"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.winInfo,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- queued: the cells open with the next cascade (play "cascade" after it) -->
<!-- the cascade plaque climbing the math's ladder: the same win at x1, x2, x3, x5 and x8 (the cap) -->
<Story
	name="winInfo (plaque x1 to x8)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.winInfo,
		action: async (data) => {
			await playBookEvent(events.reveal, { bookEvents: [] });
			for (const [i, m] of [1, 2, 3, 5, 8].entries()) {
				await playBookEvent(
					{ ...(data as object), cascadeIndex: i, cascadeMultiplier: m } as typeof data,
					{ bookEvents: [] },
				);
				await new Promise((r) => setTimeout(r, 900));
			}
		},
	})}
	{template}
/>

<Story
	name="unlock"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.unlock,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- winners explode, opened cells flash, survivors and fresh symbols fall (play "reveal" first, for the falls) -->
<Story
	name="cascade"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.cascade,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- a late Scatter lands on a refill -->
<Story
	name="scatterLanding"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.scatterLanding,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- the late drop (a showpiece): the Scatter that lands on a refill is the 3rd, so the feature arrives
     at the last second: the board holds its breath around it, then slams -->
<Story
	name="scatterLanding (late drop)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: { ...events.scatterLanding, scatterCount: 3 },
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

<!-- 15x or more: the Big / Super / Mega tier count-up -->
<Story
	name="finalWin (Big+)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.finalWinBig,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>

<!-- 100x or more: Epic, or Eternal Fortune from 500x -->
<Story
	name="finalWin (Epic+)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: events.finalWinEpic,
		action: async (data) => await playBookEvent(data, { bookEvents: [] }),
	})}
	{template}
/>
