<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'Components/<Symbol>',
		component: Symbol,
		args: {
			x: 100,
			y: 100,
			rawSymbol: { name: 'S', scatter: true },
			state: 'static',
		},
	});
</script>

<script lang="ts">
	import { Container, Text } from 'pixi-svelte';
	import { StoryPixiApp } from 'components-storybook';

	import Symbol from '../components/Symbol.svelte';
	import { SYMBOL_STATES, type RawSymbol, type SymbolName } from '../game/types';
	import assets from '../game/assets';

	const BASE = 180;

	const SYMBOLS_LEFT: RawSymbol[] = [{ name: 'S' }];

	// the Scatter's landing, large and replayed every 2 s, so the soul dropping into its ring shows
	let landTick = $state(0);
	$effect(() => {
		const id = setInterval(() => (landTick += 1), 2000);
		return () => clearInterval(id);
	});

	const PAYING: SymbolName[] = ['J', 'Q', 'K', 'A', 'L1', 'L2', 'M1', 'M2', 'H1', 'H2'];
	const SYMBOLS_RIGHT: RawSymbol[] = PAYING.map((name) => ({ name }));
</script>

<Story name="component">
	{#snippet template(args)}
		<StoryPixiApp {assets}>
			<Symbol {...args} oncomplete={() => console.log('complete')} />
		</StoryPixiApp>
	{/snippet}
</Story>

<Story name="symbols">
	{#snippet template()}
		<StoryPixiApp {assets}>
			<Container scale={0.5}>
				{#each SYMBOLS_LEFT as symbol, rowIndex (rowIndex)}
					{#each SYMBOL_STATES as state, columnIndex (columnIndex)}
						{@const x = (columnIndex + 1) * BASE}
						{@const y = (rowIndex + 1) * BASE}
						<Text {x} y={y - 100} anchor={{ x: 0.5, y: 0 }} text={`${symbol.name}: ${state}`} />
						<Symbol {x} {y} rawSymbol={symbol} {state} loop />
					{/each}
				{/each}
			</Container>

			<Container scale={0.5} x={550}>
				{#each SYMBOLS_RIGHT as symbol, rowIndex (rowIndex)}
					{#each SYMBOL_STATES as state, columnIndex (columnIndex)}
						{@const x = (columnIndex + 1) * BASE}
						{@const y = (rowIndex + 1) * BASE}
						<Text {x} y={y - 100} anchor={{ x: 0.5, y: 0 }} text={`${symbol.name}: ${state}`} />
						<Symbol {x} {y} rawSymbol={symbol} {state} loop />
					{/each}
				{/each}
			</Container>
		</StoryPixiApp>
	{/snippet}
</Story>

<Story name="scatter landing">
	{#snippet template()}
		<StoryPixiApp {assets}>
			<Container x={200} y={200} scale={4}>
				{#key landTick}
					<Symbol x={0} y={0} rawSymbol={{ name: 'S', scatter: true }} state="land" />
				{/key}
			</Container>
		</StoryPixiApp>
	{/snippet}
</Story>

<Story name="shatter">
	{#snippet template()}
		<StoryPixiApp {assets}>
			<!-- a win's burst, large and replayed every 2 s: the picture breaks into irregular shards -->
			{#each ['K', 'L1', 'H1'] as name, i (name)}
				<Container x={220 + i * 360} y={260} scale={2.6}>
					{#key landTick}
						<Symbol x={0} y={0} rawSymbol={{ name: name as SymbolName }} state="explosion" />
					{/key}
				</Container>
			{/each}
		</StoryPixiApp>
	{/snippet}
</Story>

<Story name="win particles">
	{#snippet template()}
		<StoryPixiApp {assets}>
			<!-- the wins that throw particles, large and replayed every 2 s: the books' sparkles and embers,
			     the Angel's feathers and the Demon's embers -->
			{#each ['L1', 'L2', 'H1', 'H2'] as name, i (name)}
				<Container x={170 + i * 280} y={300} scale={2.2}>
					{#key landTick}
						<Symbol x={0} y={0} rawSymbol={{ name: name as SymbolName }} state="win" />
					{/key}
				</Container>
			{/each}
		</StoryPixiApp>
	{/snippet}
</Story>
