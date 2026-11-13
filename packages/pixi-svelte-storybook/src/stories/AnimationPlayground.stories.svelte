<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	// Gremory Studios GSAP animations (packages/animations-gsap). Open "ANIMATION PLAYGROUND" in Storybook's sidebar.
	const { Story } = defineMeta({
		title: 'ANIMATION PLAYGROUND/GSAP',
		parameters: { layout: 'fullscreen' },
	});
</script>

<script lang="ts">
	import AnimationPlayground from '../components/AnimationPlayground.svelte';
	import AnimationSelfTest from '../components/AnimationSelfTest.svelte';
</script>

<Story name="All animations">
	<AnimationPlayground />
</Story>

<Story name="Reel symbols">
	<AnimationPlayground category="Reel symbols" initial="winCelebration" />
</Story>

<Story name="Slot features">
	<AnimationPlayground category="Slot features" initial="multiplierReveal" />
</Story>

<Story name="Characters">
	<AnimationPlayground category="Characters" initial="celebrate" />
</Story>

<Story name="Self test">
	<AnimationSelfTest />
</Story>
