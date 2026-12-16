<script lang="ts">
	// Drop-in Gremory HUD for engine games: creates the engine adapter and renders the HUD.
	// Place it next to <Modals /> in the game's root component (outside the Pixi <App>). Hidden in replay mode.
	import { stateUi } from 'state-shared';

	import GremoryHud from './GremoryHud.svelte';
	import { createEngineHudAdapter } from './adapters/engine.svelte';
	import type { HudBonus, HudGameInfo, HudResume, HudTheme } from './types';
	import type { HudThemeName } from './themes';

	type Props = {
		info?: HudGameInfo;
		theme?: HudThemeName | HudTheme;
		/** the game calls `adapter.notifyFeature()` (via `onadapter`) when a feature triggers */
		stopOnFeature?: boolean;
		bonusExtras?: Record<string, Pick<HudBonus, 'icon' | 'volatility' | 'group' | 'groupTitle' | 'step' | 'posterLive'>>;
		historyKey?: string;
		/** set false if the game already binds the spacebar to spin */
		keyboardSpin?: boolean;
		/** receives the adapter, e.g. to call notifyFeature() from the game */
		onadapter?: (adapter: ReturnType<typeof createEngineHudAdapter>) => void;
		/** a round left open when the game reloaded: the HUD asks Resume / Skip to result (see PanelResume) */
		resume?: HudResume | null;
	};
	const props: Props = $props();

	const adapter = createEngineHudAdapter({
		stopOnFeature: props.stopOnFeature,
		bonusExtras: props.bonusExtras,
		historyKey: props.historyKey,
	});
	props.onadapter?.(adapter);
</script>

{#if stateUi.config.mode !== 'replay'}
	<GremoryHud {adapter} info={props.info} theme={props.theme} keyboardSpin={props.keyboardSpin ?? true} resume={props.resume} />
{/if}
