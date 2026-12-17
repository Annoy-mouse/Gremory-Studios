<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	// math rev 7: the base game's three moments (math/PLAN-rev7.md), one real round each;
	// rev 7c: Max or Nothing and a Soul Fall spin's max win
	const { Story } = defineMeta({
		title: 'MODE_BASE/moments',
	});
</script>

<script lang="ts">
	import { StoryGameTemplate, StoryLocale, type TemplateArgs, templateArgs } from 'components-storybook';

	import Game from '../components/Game.svelte';
	import { getContext, setContext } from '../game/context';
	import { playBet } from '../game/utils';
	import books from './data/moment_books';

	setContext();
	const ctx = getContext();
	const BANNERS = [
		{ type: 'momentBanner', title: 'SOUL FALL', line: 'HEAVEN OR HELL?', side: 'both' },
		{ type: 'momentBanner', title: 'MERCY', line: 'THE ANGEL UPGRADES THE COLUMN', side: 'heaven' },
		{ type: 'momentBanner', title: 'CLAIM', line: "THE DEMON'S WILDS ×3", side: 'hell' },
		{ type: 'momentBanner', title: 'THE RIFT', side: 'both' },
		{ type: 'momentBanner', title: 'MAX OR NOTHING', line: 'HEAVEN OR HELL?', side: 'both' },
		{ type: 'momentBanner', title: 'HEAVEN', line: 'THE MAX WIN', side: 'heaven' },
		{ type: 'momentBanner', title: 'HELL', line: 'THE DEMON KEEPS THIS SOUL', side: 'hell' },
	] as const;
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

<Story
	name="Max or Nothing: Heaven (max win)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = books['maxOrNothingHeaven'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Max or Nothing: Hell (nothing)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = books['maxOrNothingHell'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<Story
	name="Soul Fall spin: max win (x500 Wilds)"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			const data = books['soulFallMaxWin'];
			await playBet({ ...data, state: data.events });
		},
	})}
	{template}
/>

<!-- the moment banners on their own, one after another -->
<Story
	name="banners"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			for (const e of BANNERS) {
				ctx.eventEmitter.broadcast({ ...e });
				await new Promise((r) => setTimeout(r, 2200));
			}
		},
	})}
	{template}
/>
