<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	// Layered frost symbols (src/frost). Board, single and layer views, every animation state, quality profiles.
	const { Story } = defineMeta({
		title: 'FROST SYMBOLS/Candy canes',
		parameters: { layout: 'fullscreen' },
	});
</script>

<script lang="ts">
	import FrostLab from './FrostLab.svelte';
</script>

<Story name="Game board">
	<FrostLab view="board" />
</Story>

<Story name="Single symbol">
	<FrostLab view="single" />
</Story>

<Story name="Christmas Star">
	<FrostLab view="single" symbol="STAR" />
</Story>

<Story name="Christmas Star layers">
	<FrostLab view="layers" symbol="STAR" />
</Story>

<Story name="Christmas Bone">
	<FrostLab view="single" symbol="BONE" />
</Story>

<Story name="Christmas Bell">
	<FrostLab view="single" symbol="BELL" />
</Story>

<Story name="Santa Akita">
	<FrostLab view="single" symbol="AKITA" />
</Story>

<Story name="Layer inspector">
	<FrostLab view="layers" />
</Story>

<Story name="Mobile quality">
	<FrostLab view="board" quality="mobile" />
</Story>
