<script lang="ts">
	import { onMount } from 'svelte';

	import { EnablePixiExtension } from 'components-pixi';
	import { EnableHotkey } from 'components-shared';
	import { MainContainer } from 'components-layout';
	import { App } from 'pixi-svelte';
	import { stateModal } from 'state-shared';

	import { GameVersion, Modals, EngineHud, HUD_THEMES, createEngineHudAdapter } from 'components-ui-html';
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

	// during a feature the player can tuck the control bar away (Jessica, Dec 16 2026: "give the option to
	// collapse it during features"); features play themselves, so nothing is lost. It comes back by
	// itself when the feature ends.
	const inFeature = $derived(context.stateGame.featureActive || context.stateGame.gameType === 'freegame');
	let barTucked = $state(false);
	$effect(() => {
		if (!inFeature) barTucked = false;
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
		<div class="sf-hud" class:tucked={inFeature && barTucked}>
		<EngineHud
			info={stateUrlDerived.social() || stateConfig.jurisdiction.socialCasino
				? SOUL_FALL_HUD_INFO_SOCIAL
				: SOUL_FALL_HUD_INFO}
			bonusExtras={SOUL_FALL_BONUS_EXTRAS}
			theme={{ ...HUD_THEMES.gremory, bonusArt: { width: '150px', height: '200px' }, bonusLayout: 'gallery', bonusCard: 'poster' }}
			historyKey="soul-fall-history"
			stopOnFeature
			onadapter={(a) => (hud = a)}
			resume={resumeState.prompt}
		/>
		{#if inFeature}
			<button
				type="button"
				class="tuck"
				aria-label={barTucked ? 'Show controls' : 'Hide controls'}
				aria-pressed={barTucked}
				onclick={() => (barTucked = !barTucked)}
			>
				<svg viewBox="0 0 24 24" aria-hidden="true"><path d={barTucked ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} /></svg>
			</button>
		{/if}
		</div>
	{/if}

	<Modals>
		{#snippet version()}
			<GameVersion version="0.1.0" />
		{/snippet}
	</Modals>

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
	/* the control bar is faint so the board can use the whole screen (Jessica, 2026-12-15): it comes up while
	   the pointer is on it or a control has keyboard focus, and stays readable while a win is showing. The panels it
	   opens (bet, autoplay, menu) are not part of the dock and stay solid. */
	:global(.hud .dock) {
		opacity: 0.4;
		transition: opacity 0.25s ease;
	}
	:global(.hud .dock:has(.win.has-win)) {
		opacity: 0.85;
	}
	/* pointing at it brings it up only part way, so a mouse left resting on the spin button doesn't keep the bar
	   solid; and only on devices with a real pointer: a phone keeps a tapped button "hovered" until the next tap
	   elsewhere, which held the bar solid the whole time (Jessica, Dec 17 2026: "i thought we fixed the bet bar
	   transparency?"). Pressing a control, or keyboard focus, brings it up fully */
	@media (hover: hover) {
		:global(.hud .dock:hover) {
			opacity: 0.7;
		}
	}
	:global(.hud .dock:has(:focus-visible)),
	:global(.hud .dock:active) {
		opacity: 1;
	}
	/* a slimmer control bar (Jessica, Dec 16 2026: "can we make the bet bar a bit thinner"): the bar about
	   a fifth shorter at every screen size. The HUD sets these on .frame; this wins on specificity. */
	.sf-hud {
		display: contents;
	}
	:global(.sf-hud .hud .frame) {
		--hud-bar-h: 62px;
		--hud-ctl: 42px;
		--hud-spin: 88px;
		--hud-gap: 8px;
	}
	@container hud (max-width: 899px) {
		:global(.sf-hud .hud .frame) {
			--hud-spin: 80px;
		}
	}
	@container hud (max-width: 599px) {
		:global(.sf-hud .hud .frame) {
			--hud-bar-h: 124px;
			--hud-spin: 74px;
			--hud-ctl: 42px;
			--hud-gap: 6px;
		}
		:global(.sf-hud .hud .dock) {
			grid-template-rows: 46px 1fr;
		}
	}
	@media (max-height: 500px) and (orientation: landscape) {
		:global(.sf-hud .hud .frame) {
			--hud-bar-h: 52px;
			--hud-ctl: 38px;
			--hud-spin: 70px;
			--hud-gap: 6px;
		}
	}
	/* tucked away during a feature: the bar slides down out of sight */
	:global(.sf-hud .hud .dock) {
		transition:
			opacity 0.25s ease,
			transform 0.35s ease;
	}
	:global(.sf-hud.tucked .hud .dock) {
		transform: translateY(calc(100% + 120px));
		pointer-events: none;
	}
	.tuck {
		position: absolute;
		right: 14px;
		bottom: 112px;
		z-index: 41;
		width: 34px;
		height: 34px;
		padding: 0;
		border: 2px solid rgba(255, 215, 120, 0.7);
		border-radius: 50%;
		background: rgba(20, 14, 30, 0.55);
		color: #ffe2a0;
		cursor: pointer;
		opacity: 0.6;
		transition:
			opacity 0.2s ease,
			bottom 0.35s ease;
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
	.sf-hud.tucked .tuck {
		bottom: 14px;
	}
	@media (max-width: 599px) {
		.tuck {
			bottom: 160px;
		}
	}
	/* the game never scrolls: no scrollbars in the Storybook viewer */
	:global(body.sb-show-main) {
		overflow: hidden;
	}
</style>
