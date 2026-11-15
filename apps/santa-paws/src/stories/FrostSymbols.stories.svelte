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

<Story name="Teddy Bear">
	<FrostLab view="single" symbol="TEDDY" />
</Story>

<Story name="Teddy Bear layers">
	<FrostLab view="layers" symbol="TEDDY" />
</Story>

<Story name="Christmas Gift">
	<FrostLab view="single" symbol="GIFT" />
</Story>

<Story name="Christmas Gift layers">
	<FrostLab view="layers" symbol="GIFT" />
</Story>

<Story name="Snow Globe">
	<FrostLab view="single" symbol="GLOBE" />
</Story>

<Story name="Snow Globe layers">
	<FrostLab view="layers" symbol="GLOBE" />
</Story>

<Story name="Snow Globe (mobile)">
	<FrostLab view="board" symbol="GLOBE" quality="mobile" />
</Story>

<Story name="Layer inspector">
	<FrostLab view="layers" />
</Story>

<Story name="Mobile quality">
	<FrostLab view="board" quality="mobile" />
</Story>
