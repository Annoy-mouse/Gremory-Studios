import type { EmitterEventBoard } from '../components/Board.svelte';
import type { EmitterEventBoardZones } from '../components/BoardZones.svelte';
import type { EmitterEventCascadePlaque } from '../components/CascadePlaque.svelte';
import type { EmitterEventSpinsVial } from '../components/SpinsOrb.svelte';
import type { EmitterEventSoulWisps } from '../components/SoulWisps.svelte';
import type { EmitterEventBoardAnticipation } from '../components/BoardAnticipation.svelte';
import type { EmitterEventBoardSpotlight } from '../components/BoardSpotlight.svelte';
import type { EmitterEventFeatureOverlay } from '../components/FeatureOverlay.svelte';
import type { EmitterEventSoulLayer } from '../components/SoulLayer.svelte';
import type { EmitterEventBaseMoments } from '../components/BaseMoments.svelte';
import type { EmitterEventMomentBanner } from '../components/MomentBanner.svelte';
import type { EmitterEventClusterWinAmounts } from '../components/ClusterWinAmounts.svelte';
import type { EmitterEventTumbleBoard } from '../components/TumbleBoard.svelte';
import type { EmitterEventGlobalMultiplier } from '../components/GlobalMultiplier.svelte';
import type { EmitterEventFreeSpinIntro } from '../components/FreeSpinIntro.svelte';
import type { EmitterEventFreeSpinCounter } from '../components/FreeSpinCounter.svelte';
import type { EmitterEventFreeSpinOutro } from '../components/FreeSpinOutro.svelte';
import type { EmitterEventWin } from '../components/Win.svelte';
import type { EmitterEventSound } from '../components/Sound.svelte';
import type { EmitterEventMultiplierGrid } from '../components/MultiplierGrid.svelte';
import type { EmitterEventSoulTransition } from '../components/SoulTransition.svelte';
import type { EmitterEventBaseCharacters } from '../components/BaseCharacters.svelte';

export type EmitterEventGame =
	| EmitterEventBaseCharacters
	| EmitterEventBoard
	| EmitterEventBoardZones
	| EmitterEventCascadePlaque
	| EmitterEventFeatureOverlay
	| EmitterEventBoardAnticipation
	| EmitterEventBoardSpotlight
	| EmitterEventSoulWisps
	| EmitterEventSpinsVial
	| EmitterEventSoulLayer
	| EmitterEventBaseMoments
	| EmitterEventMomentBanner
	| EmitterEventClusterWinAmounts
	| EmitterEventTumbleBoard
	| EmitterEventGlobalMultiplier
	| EmitterEventWin
	| EmitterEventFreeSpinIntro
	| EmitterEventFreeSpinCounter
	| EmitterEventFreeSpinOutro
	| EmitterEventSound
	| EmitterEventMultiplierGrid
	| EmitterEventSoulTransition;
