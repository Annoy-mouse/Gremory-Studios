<script lang="ts">
	// Drop-in Gremory HUD for engine games: creates the engine adapter and renders the HUD.
	// Place it next to <Modals /> in the game's root component (outside the Pixi <App>). Hidden in replay mode.
	import { stateUi } from 'state-shared';

	import GremoryHud from './GremoryHud.svelte';
	import { createEngineHudAdapter } from './adapters/engine.svelte';
	import type { HudBonus, HudGameInfo, HudReplay, HudResume, HudRound, HudTheme } from './types';
	import type { HudThemeName } from './themes';

	type Props = {
		info?: HudGameInfo;
		theme?: HudThemeName | HudTheme;
		/** the game calls `adapter.notifyFeature()` (via `onadapter`) when a feature triggers */
		stopOnFeature?: boolean;
		bonusExtras?: Record<string, Partial<HudBonus>>;
		historyKey?: string;
		/** set false if the game already binds the spacebar to spin */
		keyboardSpin?: boolean;
		/** receives the adapter, e.g. to call notifyFeature() from the game */
		onadapter?: (adapter: ReturnType<typeof createEngineHudAdapter>) => void;
		/** a round left open when the game reloaded: the HUD asks Resume / Skip to result (see PanelResume) */
		resume?: HudResume | null;
		/** History replays (see createEngineHudAdapter's `replay`) */
		replay?: { capture: () => unknown; play: (data: unknown, round: HudRound) => void };
		/** a replay on screen: the HUD switches to replay mode (no balance, bets, autoplay or bonus buys) */
		replaying?: HudReplay | null;
	};
	const props: Props = $props();

	const adapter = createEngineHudAdapter({
		stopOnFeature: props.stopOnFeature,
		bonusExtras: props.bonusExtras,
		historyKey: props.historyKey,
		replay: props.replay,
	});
	props.onadapter?.(adapter);
</script>

<!-- replay mode: the game passes `replaying` (Stake replay link / History replay); without it the HUD stays hidden -->
{#if stateUi.config.mode !== 'replay' || props.replaying}
	<GremoryHud
		{adapter}
		info={props.info}
		theme={props.theme}
		keyboardSpin={props.keyboardSpin ?? true}
		resume={props.resume}
		replay={stateUi.config.mode === 'replay' ? (props.replaying ?? null) : null}
	/>
{/if}
