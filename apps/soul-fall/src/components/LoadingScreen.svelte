<script lang="ts">
	import { getContextApp } from 'pixi-svelte';
	import { FadeContainer } from 'components-pixi';
	import { MainContainer, OnPressFullScreen } from 'components-layout';
	import { OnHotkey } from 'components-shared';

	import { getContext } from '../game/context';
	import CoverArt from './CoverArt.svelte';

	type Props = {
		onloaded: () => void;
	};

	const props: Props = $props();
	const context = getContext();
	const appContext = getContextApp();

	let loadingType = $state<'start' | 'transition'>('start');
</script>

<!-- the cover, with the loading bar and then the invitation to start. Pressing to start fades it out
     over the background, then the game appears (the mining sample's falling-rock transition was removed). -->
<FadeContainer
	show={loadingType === 'start'}
	duration={500}
	oncomplete={() => {
		if (loadingType === 'transition') props.onloaded();
	}}
>
	<MainContainer>
		<CoverArt progress={appContext.stateApp.loadingProgress} loaded={context.stateApp.loaded} />
	</MainContainer>
</FadeContainer>

<!-- press anywhere (or Space) to continue -->
{#if loadingType === 'start' && context.stateApp.loaded}
	<OnHotkey hotkey="Space" onpress={() => (loadingType = 'transition')} />
	<OnPressFullScreen onpress={() => (loadingType = 'transition')} />
{/if}
