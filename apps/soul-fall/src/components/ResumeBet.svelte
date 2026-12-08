<script lang="ts">
	// Reload with a round still open on the RGS: before anything plays, the game is paused and the HUD asks the player
	// to Resume (continue where it stopped) or Collect (go straight to the result; the payout is the same). Then the
	// engine's resumeBet flow plays it and closes the round through the RGS as usual.
	import { onMount } from 'svelte';
	import { stateBet, stateMeta } from 'state-shared';

	import { getContext } from '../game/context';
	import { resumeState, skipToResult } from '../game/resume.svelte';
	import type { Bet } from '../game/typesBookEvent';
	import { toEngineBoard } from '../game/soulBoard';

	const context = getContext();
	const { stateGameDerived } = context;

	const title = (mode: string, bonus: boolean) => {
		const all = stateMeta.betModeMeta as Record<string, { text?: { title?: string } }> | undefined;
		const meta = all?.[mode] ?? all?.[mode.toUpperCase()] ?? all?.[mode.toLowerCase()];
		if (meta?.text?.title && mode.toUpperCase() !== 'BASE') return meta.text.title;
		return bonus ? 'Bonus (free spins)' : 'Base game spin';
	};

	onMount(() => {
		const bet = stateBet.betToResume as unknown as Bet | null;
		const go = () => {
			resumeState.prompt = null;
			if (stateBet.betToResume?.active && stateBet.betToResume.mode) {
				stateBet.activeBetModeKey = stateBet.betToResume.mode;
			}
			context.eventEmitter.broadcast({ type: 'resumeBet' });
		};
		if (!bet?.active || !bet.state?.length) return go();
		// Soul Fall: a feature round is the one with a freegame_trigger (it has a single reveal)
		const bonus = bet.state.some((e) => e?.type === 'freegame_trigger');
		resumeState.prompt = {
			title: title(bet.mode ?? 'BASE', bonus),
			bet: stateBet.betAmount,
			onresume: go,
			// every interrupted round offers both: Resume plays it from where it stopped, Collect goes
			// straight to its result (the same payout either way)
			skipLabel: 'Collect',
			onskip: () => {
				const skipped = skipToResult(bet);
				// show the round's final grid under its result
				if (skipped.lastBoard)
					stateGameDerived.enhancedBoard.settle(toEngineBoard(skipped.lastBoard));
				stateBet.betToResume = skipped.bet as unknown as typeof stateBet.betToResume;
				go();
			},
		};
	});
</script>
