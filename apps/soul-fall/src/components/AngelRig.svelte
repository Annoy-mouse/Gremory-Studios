<script lang="ts">
	// The Angel (H1): see CharacterRig.svelte for how both characters move.
	import type { ComponentProps } from 'svelte';
	import CharacterRig from './CharacterRig.svelte';

	const props: Omit<ComponentProps<typeof CharacterRig>, 'who'> = $props();
</script>

<CharacterRig who="angel" {...props} />
