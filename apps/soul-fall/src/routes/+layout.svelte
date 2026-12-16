<script lang="ts">
	import { type Snippet } from 'svelte';
	import { GlobalStyle } from 'components-ui-html';
	import { Authenticate, LoaderStakeEngine, LoadI18n } from 'components-shared';
	import GremoryLoader from '../components/GremoryLoader.svelte';
	import Game from '../components/Game.svelte';
	import { setContext } from '../game/context';
	import { enableDevLocalRgs } from '../game/devLocalRgs';

	import messagesMap from '../i18n/messagesMap';

	type Props = { children: Snippet };

	const props: Props = $props();

	let showYourLoader = $state(false);

	const loaderUrlStakeEngine = new URL(/* @vite-ignore */ '../../stake-engine-loader.gif', import.meta.url).href;

	// dev builds only: local Stake RGS over http (scripts/local_rgs.py); does nothing in production
	enableDevLocalRgs();
	setContext();
</script>

<GlobalStyle>
	<Authenticate>
		<LoadI18n {messagesMap}>
			<Game />
		</LoadI18n>
	</Authenticate>
</GlobalStyle>

<LoaderStakeEngine src={loaderUrlStakeEngine} oncomplete={() => (showYourLoader = true)} />

{#if showYourLoader}
	<!-- Gremory Studios ident (src/components/GremoryLoader.svelte), plays after the Stake Engine loader -->
	<GremoryLoader />
{/if}

{@render props.children()}