<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'MODE_BASE/book',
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
	import books from './data/books_base';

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

<Story
	name="normal bonus"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(withBonus('normal')!),
	})}
	{template}
/>

<Story
	name="super bonus"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(withBonus('super')!),
	})}
	{template}
/>

<Story
	name="legendary bonus"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(withBonus('legendary')!),
	})}
	{template}
/>

<Story
	name="hidden bonus"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(withBonus('hidden')!),
	})}
	{template}
/>

<!-- a real base round whose win includes the frost Ace (L1): recognition glow, then the crack-and-shatter on tumble -->
<Story
	name="frost ace win"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(books.find((b) => b.id === 2100)!),
	})}
	{template}
/>

<!-- a real base round (23x) where A, K, Q and J all win and shatter across several tumbles -->
<Story
	name="frost akqj wins"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(books.find((b) => b.id === 2549)!),
	})}
	{template}
/>

<!-- a Christmas Star (H4) win: the gingerbread stars connect, then shatter like the A K Q J -->
<Story
	name="christmas star win"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(books.find((b) => b.id === 3669)!),
	})}
	{template}
/>

<!-- a Christmas Bone (H6) win: the bone wags, its bell rings, then it shatters like the A K Q J -->
<Story
	name="christmas bone win"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(books.find((b) => b.id === 3900)!),
	})}
	{template}
/>
