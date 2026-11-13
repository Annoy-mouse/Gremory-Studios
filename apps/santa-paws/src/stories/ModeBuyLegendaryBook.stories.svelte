<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'MODE_BUY_LEGENDARY/book',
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
	import books from './data/books_buy_legendary';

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
