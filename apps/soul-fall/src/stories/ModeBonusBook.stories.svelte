<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'MODE_BONUS/book',
	});
</script>

<script lang="ts">
	import {
		StoryGameTemplate,
		StoryLocale,
		type TemplateArgs,
		templateArgs,
	} from 'components-storybook';
	import { randomInteger } from 'utils-shared/random';

	import Game from '../components/Game.svelte';
	import { setContext } from '../game/context';
	import { playBet } from '../game/utils';
	import books from './data/bonus_books';
	import featureBooks from './data/feature_books';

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

<Story
	name="random"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const index = randomInteger({ min: 0, max: books.length - 1 });
			const data = books[index];
			console.log('Running a book at index', index);
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Soul Collect 3 (Blue, Green)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['soulCollect3'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="upgrade to Soul Collect 4"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['upgrade'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Black Soul"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['blackSoul'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Golden Soul (opens cells)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['goldenSoul'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="tie-break scales (trigger)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['tieBreakTrigger'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="tie-break scales (upgrade)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['tieBreakUpgrade'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Prisms"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['prism'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Six to Heaven (full grid)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['sixToHeaven'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Eternal (golden_replace)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['eternal'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="max win cap (Eternal)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['maxWin'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="max win: chain of Prisms"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['maxWinPrismChain'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="max win: one giant Prism"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['maxWinGiantPrism'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="max win: storm of Greens"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['maxWinGreenStorm'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="max win: Damnation finish"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['maxWinDamnation'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="max win: upgrades into Six to Heaven"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['maxWinUpgrade'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="max win: long round"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['maxWinLongHaul'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Soul's Choice: miss (Earth Bound)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['choiceEarthBound'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Soul's Choice: Pearly Gates"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['choicePearlyGates'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Soul's Choice: River Styx"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['choiceRiverStyx'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Soul's Choice: Six to Heaven (split)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['choiceSixToHeaven'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Judgement: Mercy (Heaven)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['judgementMercy'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Judgement: Damnation (Hell)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['judgementDamnation'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Pearly Gates opens Heaven"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['pearlyGatesOpensHeaven'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="River Styx opens Hell"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['riverStyxOpensHell'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="base Blue Souls"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = featureBooks['baseBlue'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>
