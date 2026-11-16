<script lang="ts">
	import { onMount } from 'svelte';

	import { EnablePixiExtension } from 'components-pixi';
	import { EnableHotkey } from 'components-shared';
	import { MainContainer } from 'components-layout';
	import { App } from 'pixi-svelte';
	import { stateModal } from 'state-shared';

	import { GameVersion, Modals, EngineHud, createEngineHudAdapter } from 'components-ui-html';
	import { SANTA_PAWS_HUD_INFO, SANTA_PAWS_BONUS_EXTRAS } from '../game/hudInfo';

	import { getContext } from '../game/context';
	import EnableSound from './EnableSound.svelte';
	import EnableGameActor from './EnableGameActor.svelte';
	import ResumeBet from './ResumeBet.svelte';
	import Sound from './Sound.svelte';
	import Background from './Background.svelte';
	import LoadingScreen from './LoadingScreen.svelte';
	import SantaPawsTitle from './SantaPawsTitle.svelte';
	import BoardStage from './BoardStage.svelte';
	import BoardFrame from './BoardFrame.svelte';
	import Board from './Board.svelte';
	import Anticipations from './Anticipations.svelte';
	import ClusterWinAmounts from './ClusterWinAmounts.svelte';
	import TumbleBoard from './TumbleBoard.svelte';
	import TumbleWinAmount from './TumbleWinAmount.svelte';
	import GlobalMultiplier from './GlobalMultiplier.svelte';
	import MultiplierBoard from './MultiplierBoard.svelte';
	import MultiplierTotal from './MultiplierTotal.svelte';
	import Win from './Win.svelte';
	import FreeSpinIntro from './FreeSpinIntro.svelte';
	import FreeSpinCounter from './FreeSpinCounter.svelte';
	import FreeSpinOutro from './FreeSpinOutro.svelte';
	import Transition from './Transition.svelte';
	import SantaPawsInfo from './SantaPawsInfo.svelte';
	import SantaScene from './SantaScene.svelte';
	import SantaFxLayer from './SantaFxLayer.svelte';
	import { loadSantaFont } from '../game/santaFx';

	const context = getContext();

	onMount(() => {
		context.stateLayout.showLoadingScreen = true;
		loadSantaFont();
	});

	// title screen (HTML, over the canvas) -> transition -> game
	let titlePressed = $state(false);

	// Gremory HUD (components-ui-html/src/hud): its adapter, so the game can tell it when a feature triggers
	let hud: ReturnType<typeof createEngineHudAdapter> | undefined;

	context.eventEmitter.subscribeOnMount({
		buyBonusConfirm: () => {
			stateModal.modal = { name: 'buyBonusConfirm' };
		},
		// free spins starting: stops autoplay if the player chose "stop on feature"
		freeSpinIntroShow: () => hud?.notifyFeature(),
	});
</script>

<App>
	<EnableSound />
	<EnableHotkey />
	<EnableGameActor />
	<EnablePixiExtension />

	<Background />

	{#if context.stateLayout.showLoadingScreen}
		<LoadingScreen started={titlePressed} onloaded={() => (context.stateLayout.showLoadingScreen = false)} />
	{:else}
		<ResumeBet />
		<!--
			The reason why <Sound /> is rendered after clicking the loading screen:
			"Autoplay with sound is allowed if: The user has interacted with the domain (click, tap, etc.)."
			Ref: https://developer.chrome.com/blog/autoplay
		-->
		<Sound />

		<!-- BoardStage scales the board, its painted frame and the scene around it to fit above the HUD -->
		<MainContainer>
			<BoardStage>
				<BoardFrame />
			</BoardStage>
		</MainContainer>

		<MainContainer>
			<BoardStage>
				<Board />
				<Anticipations />
				<TumbleWinAmount />
				<GlobalMultiplier />
			</BoardStage>
		</MainContainer>

		<MainContainer>
			<BoardStage>
				<TumbleBoard />
				<!-- <TumbleAnticipations /> -->
				<ClusterWinAmounts />
			</BoardStage>
		</MainContainer>

		<MainContainer>
			<BoardStage>
				<MultiplierBoard />
				<MultiplierTotal />
			</BoardStage>
		</MainContainer>

		<!-- Santa Paws: the Akita and the gift beside the reels; particles and the shard pile on the frame's bottom ledge -->
		<MainContainer>
			<BoardStage>
				<SantaScene />
				<SantaFxLayer />
			</BoardStage>
		</MainContainer>

		<Win />
		<FreeSpinIntro />
		{#if ['desktop', 'landscape'].includes(context.stateLayoutDerived.layoutType())}
			<FreeSpinCounter />
		{/if}
		<FreeSpinOutro />
		<Transition />

	{/if}
</App>

{#if context.stateLayout.showLoadingScreen && !titlePressed}
	<SantaPawsTitle
		progress={context.stateApp.loadingProgress}
		loaded={context.stateApp.loaded}
		onpress={() => (titlePressed = true)}
	/>
{/if}

<!-- Gremory HUD: HTML controls over the canvas, wired to the engine (balance, bets, spin, autoplay, turbo, bonus buys) -->
{#if !context.stateLayout.showLoadingScreen}
	<EngineHud
		info={SANTA_PAWS_HUD_INFO}
		bonusExtras={SANTA_PAWS_BONUS_EXTRAS}
		historyKey="santa-paws-history"
		stopOnFeature
		onadapter={(a) => (hud = a)}
	/>
{/if}

<Modals>
	{#snippet version()}
		<SantaPawsInfo />
		<GameVersion version="1.0.0" />
	{/snippet}
</Modals>
