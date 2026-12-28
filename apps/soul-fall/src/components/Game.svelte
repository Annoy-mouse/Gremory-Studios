<script lang="ts">
	import { onMount } from 'svelte';

	import { EnablePixiExtension } from 'components-pixi';
	import { EnableHotkey } from 'components-shared';
	import { MainContainer } from 'components-layout';
	import { App } from 'pixi-svelte';
	import { stateModal } from 'state-shared';

	import { EngineHud, HudNotices, HUD_THEMES, createEngineHudAdapter, type HudTheme } from 'components-ui-html';
	import {
		SOUL_FALL_HUD_INFO,
		SOUL_FALL_HUD_INFO_SOCIAL,
		SOUL_FALL_BONUS_EXTRAS,
	} from '../game/hudInfo';
	import { stateConfig, stateUrlDerived } from 'state-shared';
	import { resumeState } from '../game/resume.svelte';

	import { getContext } from '../game/context';
	import EnableSound from './EnableSound.svelte';
	import EnableGameActor from './EnableGameActor.svelte';
	import ResumeBet from './ResumeBet.svelte';
	import Sound from './Sound.svelte';
	import Background from './Background.svelte';
	import BackgroundDrift from './BackgroundDrift.svelte';
	import LoadingScreen from './LoadingScreen.svelte';
	import MultiplierGrid from './MultiplierGrid.svelte';
	import Board from './Board.svelte';
	import SpinsOrb from './SpinsOrb.svelte';
	import CascadePlaque from './CascadePlaque.svelte';
	import FeatureOverlay from './FeatureOverlay.svelte';
	import MomentBanner from './MomentBanner.svelte';
	import SoulWisps from './SoulWisps.svelte';
	import Anticipations from './Anticipations.svelte';
	import BaseCharacters from './BaseCharacters.svelte';
	import ClusterWinAmounts from './ClusterWinAmounts.svelte';
	import TumbleBoard from './TumbleBoard.svelte';
	import GlobalMultiplier from './GlobalMultiplier.svelte';
	import Win from './Win.svelte';
	import FreeSpinIntro from './FreeSpinIntro.svelte';
	import FreeSpinCounter from './FreeSpinCounter.svelte';
	import FreeSpinOutro from './FreeSpinOutro.svelte';
	import SoulTransition from './SoulTransition.svelte';
	import { preloadSoulSfx } from '../game/soulSfx';
	import { isDoubleTap, requestSkip } from '../game/skip';
	import { OnPressFullScreen } from 'components-layout';
	import Camera from './Camera.svelte';
	import TextSharpness from './TextSharpness.svelte';
	import BoardContainer from './BoardContainer.svelte';
	import BoardSpotlight from './BoardSpotlight.svelte';
	import FogGust from './FogGust.svelte';

	import { loadFonts } from '../game/fonts';

	const context = getContext();
	// the game's fonts (Cinzel) must be in before any text is drawn: Pixi bakes text with whatever font is loaded
	const fontsReady = loadFonts();

	onMount(() => {
		context.stateLayout.showLoadingScreen = true;
		preloadSoulSfx();
	});

	// Gremory HUD (components-ui-html/src/hud): its adapter, so the game can tell it when a feature triggers
	let hud = $state<ReturnType<typeof createEngineHudAdapter> | undefined>();

	// the new Gremory HUD (Dec 24 2026, from XAkenoX/gremory-engine gremory-main-hud): controls in the corners, no
	// bar. A game changes only its colours, lettering and bonus pictures: Soul Fall's lettering is Cinzel Decorative
	const theme: HudTheme = {
		...HUD_THEMES.gremory,
		titleFont: 'Cinzel Decorative',
		titleWeight: 700,
		titleWidth: 0.78,
	};

	// during a feature the HUD's corner controls would cover the board's edge columns, so they drop out of sight by
	// themselves when a feature starts and an arrow brings them back (Jessica, Dec 28 2026). Features play
	// themselves, so nothing is lost; they come back when the feature ends. Landscape only: upright, the controls
	// sit under the reels and cover nothing.
	const inFeature = $derived(context.stateGame.featureActive || context.stateGame.gameType === 'freegame');
	// follows inFeature (down when a feature starts, up when it ends); the arrow overrides it until the next change.
	// (A writable $derived would say this in one line, but this Svelte version can't assign to one.)
	// eslint-disable-next-line svelte/prefer-writable-derived
	let hudTucked = $state(false);
	$effect(() => {
		hudTucked = inFeature;
	});

	context.eventEmitter.subscribeOnMount({
		buyBonusConfirm: () => {
			stateModal.modal = { name: 'buyBonusConfirm' };
		},
		// free spins starting: stops autoplay if the player chose "stop on feature"
		freeSpinIntroShow: () => hud?.notifyFeature(),
		featureIntro: () => hud?.notifyFeature(),
	});
</script>

{#await fontsReady then}
	<App maxResolution={2.5} loadWebFont={false}>
		<EnableSound />
		<EnableHotkey />
		<EnableGameActor />
		<EnablePixiExtension />
		<!-- every Text drawn at its real on-screen size, so zoomed text stays crisp -->
		<TextSharpness />

		<Background />

		{#if context.stateLayout.showLoadingScreen}
			<LoadingScreen onloaded={() => (context.stateLayout.showLoadingScreen = false)} />
		{:else}
			<!-- clouds drifting over Heaven's side of the painting, smoke rising over Hell's (once the art is loaded) -->
			<BackgroundDrift />
			<ResumeBet />
			<!--
				The reason why <Sound /> is rendered after clicking the loading screen:
				"Autoplay with sound is allowed if: The user has interacted with the domain (click, tap, etc.)."
				Ref: https://developer.chrome.com/blog/autoplay
			-->
			<Sound />

			<MainContainer>
				<MultiplierGrid />
			</MainContainer>

			<MainContainer>
				<Camera>
					<Board />
					<SpinsOrb />
					<!-- the cascade multiplier, base game: above the rows in view -->
					<CascadePlaque />
					<Anticipations />
					<GlobalMultiplier />
				</Camera>
			</MainContainer>

			<!-- the Angel and the Demon watching the base game, beside (or above) the board, in front of its fog -->
			<BaseCharacters />

			<MainContainer>
				<Camera>
					<TumbleBoard />
					<ClusterWinAmounts />
				</Camera>
			</MainContainer>

			<!-- the showpieces' spotlight: above every symbol, so the board darkens around the one cell -->
			<MainContainer>
				<Camera>
					<BoardContainer>
						<!-- fog blown off opening cells drifts over the symbols as it thins -->
						<FogGust />
						<!-- the soul freed by each winning cluster, in board space so it starts on the cluster -->
						<SoulWisps />
						<BoardSpotlight />
					</BoardContainer>
				</Camera>
			</MainContainer>

			<!-- double-tap to finish: two quick taps anywhere on the game while a round plays end it quickly; one
			     stray tap does nothing (game/skip.ts isDoubleTap) -->
			<OnPressFullScreen onpress={(e?: Parameters<typeof isDoubleTap>[0]) => isDoubleTap(e) && requestSkip()} />
			<!-- the base-game moments' names (Soul Fall, the Rift) as they start -->
			<MomentBanner />
			<FeatureOverlay />
			<Win />
			<FreeSpinIntro />
			{#if ['desktop', 'landscape'].includes(context.stateLayoutDerived.layoutType())}
				<FreeSpinCounter />
			{/if}
			<FreeSpinOutro />
			<!-- into and out of a feature: above everything, so the scene changes unseen -->
			<SoulTransition />
		{/if}
	</App>

	<!-- Gremory HUD: HTML controls over the canvas, wired to the engine (balance, bets, spin, autoplay, turbo, bonus buys) -->
	{#if !context.stateLayout.showLoadingScreen}
		<div class="sf-hud" class:tucked={inFeature && hudTucked}>
		<EngineHud
			info={stateUrlDerived.social() || stateConfig.jurisdiction.socialCasino
				? SOUL_FALL_HUD_INFO_SOCIAL
				: SOUL_FALL_HUD_INFO}
			bonusExtras={SOUL_FALL_BONUS_EXTRAS}
			{theme}
			historyKey="soul-fall-history"
			stopOnFeature
			onadapter={(a) => (hud = a)}
			resume={resumeState.prompt}
		/>
		{#if inFeature}
			<button
				type="button"
				class="tuck"
				aria-label={hudTucked ? 'Show controls' : 'Hide controls'}
				aria-pressed={hudTucked}
				onclick={() => (hudTucked = !hudTucked)}
			>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d={hudTucked ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} /></svg>
			</button>
		{/if}
		</div>
	{/if}

	<!-- errors and "autoplay stopped" as HUD dialogs (in place of the engine's Modals) -->
	<HudNotices {theme} />

{/await}

<!-- top level, so Svelte compiles it: the same rules nested inside {#await} were left as a plain <style>
     element, where :global(...) is not valid CSS, and none of them applied -->
<style>
	/* the canvas laid out inline left a 5px text-baseline gap under it: the page grew past the window and scrollbars
	   appeared in the Stake viewer (as in Santa Paws) */
	:global(#storybook-root canvas),
	:global(body > div canvas) {
		display: block;
	}
	/* tucked during a feature: the two corner groups slide down out of sight; the win under the reels stays */
	@media (orientation: landscape) {
		:global(.sf-hud .hud .dock .side) {
			transition: translate 0.4s cubic-bezier(0.4, 0, 0.2, 1);
		}
		:global(.sf-hud.tucked .hud .dock .side) {
			translate: 0 calc(100% + 60px);
			pointer-events: none;
		}
	}
	/* the arrow: in the bottom-left corner, under the menu button and left of the balance */
	.tuck {
		position: absolute;
		left: calc(max(16px, env(safe-area-inset-left, 0px)) + 4px);
		bottom: calc(14px + env(safe-area-inset-bottom, 0px));
		z-index: 41;
		width: 40px;
		height: 40px;
		padding: 0;
		border: 2px solid rgba(255, 215, 120, 0.75);
		border-radius: 50%;
		background: rgba(20, 14, 30, 0.6);
		color: #ffe2a0;
		cursor: pointer;
		opacity: 0.75;
		transition: opacity 0.2s ease;
	}
	.tuck:hover,
	.tuck:focus-visible {
		opacity: 1;
	}
	.tuck svg {
		width: 100%;
		height: 100%;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.6;
		stroke-linecap: round;
		stroke-linejoin: round;
	}
	@media (orientation: portrait) {
		.tuck {
			display: none;
		}
	}
	/* the game never scrolls: no scrollbars in the Storybook viewer */
	:global(body.sb-show-main) {
		overflow: hidden;
	}
</style>
