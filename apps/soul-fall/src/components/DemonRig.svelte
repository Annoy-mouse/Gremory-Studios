<script lang="ts">
	// The Demon (H2): see CharacterRig.svelte for how both characters move.
	import type { ComponentProps } from 'svelte';
	import CharacterRig from './CharacterRig.svelte';

	const props: Omit<ComponentProps<typeof CharacterRig>, 'who'> = $props();
</script>

<CharacterRig who="demon" {...props} />
