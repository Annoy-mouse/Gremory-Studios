<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'TEST_BOOKS/scenario',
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
	import { playBet } from '../game/utils';
	import books from './data/test_books';

	const play = async (book: (typeof books)[number]) => {
		console.log('Playing test book', (book as any).name, 'paying', book.payoutMultiplier, 'x');
		await playBet({ ...book, state: book.events } as any);
	};
	const byName = (name: string) => books.find((b) => b.name === name)!;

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
	name="paid_feature_two_mults_zero_pay"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(byName('paid_feature_two_mults_zero_pay')),
	})}
	{template}
/>

<Story
	name="guaranteed_refill_ends_chain"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(byName('guaranteed_refill_ends_chain')),
	})}
	{template}
/>

<Story
	name="used_mult_clears"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(byName('used_mult_clears')),
	})}
	{template}
/>

<Story
	name="bonus_one_or_two_scatters_nothing"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(byName('bonus_one_or_two_scatters_nothing')),
	})}
	{template}
/>

<Story
	name="bonus_three_scatters_retrigger"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(byName('bonus_three_scatters_retrigger')),
	})}
	{template}
/>

<Story
	name="six_scatters_enter_hidden"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(byName('six_scatters_enter_hidden')),
	})}
	{template}
/>

<Story
	name="hidden_pays_guaranteed_max"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(byName('hidden_pays_guaranteed_max')),
	})}
	{template}
/>

<Story
	name="round_reaches_cap"
	args={templateArgs({
		skipLoadingScreen: true,
		data: {},
		action: async () => play(byName('round_reaches_cap')),
	})}
	{template}
/>

