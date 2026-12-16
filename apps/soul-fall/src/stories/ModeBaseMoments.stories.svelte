<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	// math rev 7: the base game's three moments (math/PLAN-rev7.md), one real round each
	const { Story } = defineMeta({
		title: 'MODE_BASE/moments',
	});
</script>

<script lang="ts">
	import { StoryGameTemplate, StoryLocale, type TemplateArgs, templateArgs } from 'components-storybook';

	import Game from '../components/Game.svelte';
	import { setContext } from '../game/context';
	import { playBet } from '../game/utils';
	import books from './data/moment_books';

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

<Story
	name="Soul Fall: Mercy (Heaven)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = books['soulFallMercy'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Soul Fall: Claim (Hell)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = books['soulFallClaim'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Soul Fall: tease (no win)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = books['soulFallTease'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Scales: Blessing (Heaven)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = books['scalesBlessing'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Scales: Burning (Hell)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = books['scalesBurning'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Rift"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = books['rift'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>
