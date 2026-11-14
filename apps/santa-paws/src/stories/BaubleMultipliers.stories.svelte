<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	// Christmas bauble multipliers (src/baubles): globe spin, reveal, heartbeat, hold and the fall.
	const { Story } = defineMeta({
		title: 'BAUBLE MULTIPLIERS/Baubles',
		parameters: { layout: 'fullscreen' },
	});
</script>

<script lang="ts">
	import BaubleLab from './BaubleLab.svelte';
</script>

<Story name="Single">
	<BaubleLab view="single" />
</Story>

<Story name="All colours">
	<BaubleLab view="row" />
</Story>

<Story name="Every combination">
	<BaubleLab view="grid" />
</Story>

<Story name="Mobile quality">
	<BaubleLab view="row" quality="sd" />
</Story>
