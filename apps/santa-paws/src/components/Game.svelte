<script lang="ts">
	import { newBaubleRound } from '../baubles/game';
	import { onMount } from 'svelte';
	import { FROST_SYMBOL_IDS, QUALITY, loadFrostAtlas } from '../frost';
	import { defaultQuality } from '../frost/game';
	import { loadBaubleAtlas } from '../baubles';
	import { loadScatterAtlas } from '../scatter';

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
	import SceneSnow from './SceneSnow.svelte';
	import BonusTrain from './BonusTrain.svelte';
	import LoadingScreen from './LoadingScreen.svelte';
	import SantaPawsTitle from './SantaPawsTitle.svelte';
	import BoardFrame from './BoardFrame.svelte';
	import BoardZoom from './BoardZoom.svelte';
	import ScatterOverlay from './ScatterOverlay.svelte';
	import BoardArt from './BoardArt.svelte';
	import { resumeState } from '../game/resume.svelte';
	import Board from './Board.svelte';
	import Anticipations from './Anticipations.svelte';
	import ClusterWinAmounts from './ClusterWinAmounts.svelte';
	import TumbleBoard from './TumbleBoard.svelte';
	import GlobalMultiplier from './GlobalMultiplier.svelte';
	import MultiplierBoard from './MultiplierBoard.svelte';
	import MultiplierTotal from './MultiplierTotal.svelte';
	import Win from './Win.svelte';
	import FreeSpinIntro from './FreeSpinIntro.svelte';
	import SnowSign from './SnowSign.svelte';
	import FreeSpinOutro from './FreeSpinOutro.svelte';
	import Transition from './Transition.svelte';
	import SantaPawsInfo from './SantaPawsInfo.svelte';

	const context = getContext();

	onMount(() => {
		context.stateLayout.showLoadingScreen = true;
		// load every symbol atlas while the loading screen shows, so none decodes mid-spin the first time it lands
		const tier = QUALITY[defaultQuality()].tier;
		for (const id of FROST_SYMBOL_IDS) void loadFrostAtlas(id, tier);
		void loadBaubleAtlas(tier);
		void loadScatterAtlas(tier);
	});

	// title screen (HTML, over the canvas) -> transition -> game
	let titlePressed = $state(false);

	// Gremory HUD (components-ui-html/src/hud): its adapter, so the game can tell it when a feature triggers
	let hud = $state<ReturnType<typeof createEngineHudAdapter> | undefined>();

	context.eventEmitter.subscribeOnMount({
		buyBonusConfirm: () => {
			stateModal.modal = { name: 'buyBonusConfirm' };
		},
		// free spins starting: stops autoplay if the player chose "stop on feature"
		freeSpinIntroShow: () => hud?.notifyFeature(),
		// every spin starts with this: bauble colours are chosen afresh for the new spin
		tumbleWinAmountReset: () => newBaubleRound(),
	});
</script>

<App>
	<EnableSound />
	<EnableHotkey />
	<EnableGameActor />
	<EnablePixiExtension />

	<Background />
	<!-- snow falling over the scene, behind the board -->
	<SceneSnow layer="back" />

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

		<!-- BoardZoom: the board is drawn a little larger (BOARD_ZOOM in game/constants.ts) -->
		<MainContainer>
			<BoardZoom>
				<!-- the snow sign, planted at an angle behind the frame's left post: free spins left, or the Bonus Enhancer
				     switch (desktop / landscape) -->
				{#if ['desktop', 'landscape'].includes(context.stateLayoutDerived.layoutType())}
					<SnowSign {hud} />
				{/if}
				<BoardFrame />
			</BoardZoom>
		</MainContainer>

		<MainContainer>
			<BoardZoom>
				<Board />
				<Anticipations />
				<!-- no tumble win banner: each win's amount already rises off the winning symbols (ClusterWinAmounts) -->
				<GlobalMultiplier />
			</BoardZoom>
		</MainContainer>

		<MainContainer>
			<BoardZoom>
				<TumbleBoard />
				<!-- <TumbleAnticipations /> -->
				<ClusterWinAmounts />
			</BoardZoom>
		</MainContainer>

		<MainContainer>
			<BoardZoom>
				<MultiplierBoard />
				<MultiplierTotal />
			</BoardZoom>
		</MainContainer>

		<!-- landed Christmas tree Scatters, on top of the board and outside its mask (stars may rise over the frame) -->
		<MainContainer>
			<BoardZoom>
				<!-- fairy lights, ice and icicles and the snowdrift on the board frame, in front of the reels -->
				<BoardArt part="front" />
				<ScatterOverlay />
			</BoardZoom>
		</MainContainer>

		<!-- the bonus train on the snowfield (full-canvas, fitted to the background like Background): parked by the gifts,
		     it pulls in to the centre when the third Scatter lands (src/train) -->
		<BonusTrain />

		<!-- a light dusting of snow over the board (kept sparse and faint so the reels stay clear) -->
		<SceneSnow layer="front" />

		<Win />
		<FreeSpinIntro />
		<FreeSpinOutro />

	{/if}

	<!-- the blizzard transition (into the game from the title screen, and into and out of free spins): always mounted,
	     on top of everything in the canvas -->
	<Transition />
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
	<!-- a slimmer bar sitting low, so the bonus train's track stays clear above it (see the style below) -->
	<div class="sp-hud">
	<EngineHud
		info={SANTA_PAWS_HUD_INFO}
		bonusExtras={SANTA_PAWS_BONUS_EXTRAS}
		historyKey="santa-paws-history"
		stopOnFeature
		onadapter={(a) => (hud = a)}
		resume={resumeState.prompt}
	/>
	</div>
{/if}

<Modals>
	{#snippet version()}
		<SantaPawsInfo />
		<GameVersion version="1.0.0" />
	{/snippet}
</Modals>

<style>
	/* Santa Paws runs the shared Gremory HUD slimmer and lower than its default on desktop and landscape, so the bar
	   sits under the bonus train's track instead of over it (in the Stake 1200x675 frame the train's wheels sit
	   about 70px above the bottom). Phones held upright keep the HUD's own two-row layout. */
	/* the canvas laid out inline left a 5px text-baseline gap under it: the page grew past the window, scrollbars
	   appeared in the Stake viewer and the HUD (pinned to the visible area) sat above them */
	:global(#storybook-root canvas),
	:global(body > div canvas) {
		display: block;
	}
	/* and, as the live build's page does (app.html), the game never scrolls: no scrollbars in the Storybook viewer */
	:global(body.sb-show-main) {
		overflow: hidden;
	}
	.sp-hud {
		display: contents;
	}
	/* a little more see-through than the HUD's default (0.8, 16px blur), so the candy-cane track shows behind it */
	.sp-hud :global(.dock) {
		background: rgba(10, 9, 14, 0.62);
		backdrop-filter: blur(6px) saturate(1.2);
		-webkit-backdrop-filter: blur(6px) saturate(1.2);
	}
	@container hud (min-width: 600px) {
		.sp-hud :global(.frame) {
			--hud-bar-h: 60px;
			--hud-ctl: 42px;
			--hud-spin: 76px;
			--hud-gap: 4px;
		}
		/* as low as it goes: the bar sits 4px off the bottom, and the Spin button rises out of the top of the bar only
		   (the default breaks out evenly above and below, which held the bar up) */
		.sp-hud :global(.dock) {
			bottom: calc(4px + env(safe-area-inset-bottom, 0px));
		}
		.sp-hud :global(.spin) {
			top: auto;
			bottom: 0;
			translate: -50% 0;
		}
	}
</style>
