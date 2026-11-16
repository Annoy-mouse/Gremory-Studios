<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'MODE_BONUS_XDROP/book',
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
	import books from './data/books_bonus_xdrop';

	const play = async (book: (typeof books)[number]) => {
		console.log('Playing book', book.id, 'paying', book.payoutMultiplier, 'x');
		await playBet({ ...book, state: book.events } as any);
	};
	const withBonus = (tier: string) =>
		books.find((b) => b.events.some((e: any) => e.type === 'bonusStart' && e.bonus === tier));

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
	name="random"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(books[randomInteger({ min: 0, max: books.length - 1 })]),
	})}
	{template}
/>

<!-- two bauble multipliers land (25x, 10x); the 25x is used in a win and falls off the tree, the 10x keeps hanging -->
<Story
	name="bauble multipliers"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(books.find((b) => b.id === 2951)!),
	})}
	{template}
/>

<!-- a WILD bauble and two multiplier baubles on one grid: the Wild wins, beats with the multipliers and falls with them -->
<Story
	name="wild and multiplier baubles"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(books.find((b) => b.id === 2825)!),
	})}
	{template}
/>

<!-- a Christmas Bell (H3) win: the bell rings, then shatters like the A K Q J -->
<Story
	name="christmas bell win"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(books.find((b) => b.id === 2722)!),
	})}
	{template}
/>
