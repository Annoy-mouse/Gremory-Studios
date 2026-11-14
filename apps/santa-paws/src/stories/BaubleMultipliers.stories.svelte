<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	// Christmas baubles (src/baubles): Wilds and Multiplier Wilds - one renderer, synchronised spin, reveal,
	// heartbeat and fall, and the bauble sounds mixed under the symbol shatter.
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

<Story name="WILD and 25x together">
	<BaubleLab view="pair" />
</Story>

<Story name="Five mixed">
	<BaubleLab view="mixed" />
</Story>

<Story name="All colours">
	<BaubleLab view="row" />
</Story>

<Story name="Every combination">
	<BaubleLab view="grid" />
</Story>

<Story name="Mobile quality">
	<BaubleLab view="mixed" quality="mobile" />
</Story>
