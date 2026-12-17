<script lang="ts" module>
	import { defineMeta } from '@storybook/addon-svelte-csf';

	const { Story } = defineMeta({
		title: 'COMPONENTS/<Angel>',
	});
</script>

<script lang="ts">
	// The jointed Angel rig in every pose, side by side. The one-shot poses (land, miss) replay every
	// few seconds so the joints can be checked at their widest.
	import { Text } from 'pixi-svelte';
	import { StoryPixiApp } from 'components-storybook';

	import AngelRig, { type AngelMode } from '../components/AngelRig.svelte';
	import { default as assets } from '../game/assets';

	const MODES: AngelMode[] = ['idle', 'land', 'claim', 'bigWin', 'tense', 'miss'];
	let round = $state(0);
	$effect(() => {
		const id = setInterval(() => round++, 3200);
		return () => clearInterval(id);
	});
</script>

<Story name="all poses">
	<StoryPixiApp {assets}>
		{#each MODES as mode, i (i)}
			{#key round}
				<AngelRig x={130 + i * 262} y={540} height={440} {mode} />
			{/key}
			<Text x={130 + i * 262} y={575} anchor={0.5} text={mode} style={{ fill: 0x222222, fontSize: 22 }} />
		{/each}
	</StoryPixiApp>
</Story>

<Story name="spin energy (idle, energy 1)">
	<StoryPixiApp {assets}>
		<AngelRig x={400} y={560} height={500} mode="idle" energy={1} />
		<AngelRig x={900} y={560} height={500} mode="idle" mood="sad" />
	</StoryPixiApp>
</Story>
