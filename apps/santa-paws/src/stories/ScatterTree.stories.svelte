<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	// Christmas tree Scatter (src/scatter): idle, landings, anticipation, 3-6 Scatter bonus celebrations, sounds.
	const { Story } = defineMeta({
		title: 'SCATTER/Christmas tree',
		parameters: { layout: 'fullscreen' },
	});
</script>

<script lang="ts">
	import ScatterLab from './ScatterLab.svelte';
</script>

<Story name="Single tree">
	<ScatterLab view="single" />
</Story>

<Story name="Board">
	<ScatterLab view="board" />
</Story>

<Story name="Mobile">
	<ScatterLab view="board" quality="mobile" viewport="mobile" />
</Story>
