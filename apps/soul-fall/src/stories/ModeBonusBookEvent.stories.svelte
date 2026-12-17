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
	import type { BookEvent } from '../game/typesBookEvent';
	import events from './data/bonus_events';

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

<!-- three Blue Souls land, a Green Soul multiplies each in turn, then a Black Soul collects them all -->
<Story
	name="green multiplies, black collects"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const blues: [number, number, number][] = [[6, 1, 20], [8, 3, 50], [10, 2, 100]];
			for (const [r, c, v] of blues)
				await playBookEvent({ index: 1, type: 'soul', orb: 'BLUE', position: [r, c], value: v, remainingSpins: 3 } as unknown as BookEvent, { bookEvents: [] });
			await playBookEvent({ index: 2, type: 'soul', orb: 'GREEN', position: [7, 4], multiplier: 3, targets: blues.map(([r, c]) => [r, c]),
				affectedSouls: blues.map(([r, c, v]) => ({ position: [r, c], before: v, after: v * 3 })), remainingSpins: 2 } as unknown as BookEvent, { bookEvents: [] });
			await playBookEvent({ index: 3, type: 'soul', orb: 'BLACK', position: [9, 0], collected: 510,
				reopened: blues.map(([r, c]) => [r, c]), storedValue: 510, remainingSpins: 1 } as unknown as BookEvent, { bookEvents: [] });
		},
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
