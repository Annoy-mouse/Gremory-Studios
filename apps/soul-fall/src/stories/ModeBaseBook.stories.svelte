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
	import { playBet, playBookEvent } from '../game/utils';
	import books from './data/base_books';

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

<!-- Every book in order, logging each event as it starts: if the game stalls, the console shows where. -->
<Story
	name="all in order"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => {
			for (const [index, book] of books.entries()) {
				console.log('Running a book at index', index);
				for (const bookEvent of book.events) {
					console.log(`[book ${index}] ${bookEvent.type}`);
					await playBookEvent(bookEvent, { bookEvents: book.events });
				}
			}
		},
	})}
	{template}
/>
