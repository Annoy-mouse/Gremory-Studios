<script lang="ts">
	// Reload with a round still open on the RGS: before anything plays, the HUD asks the player to Resume (continue
	// where it stopped) or - for bonus rounds - Skip to result (Stake allows both; the payout is the same). Then the
	// engine's resumeBet flow plays it and closes the round through the RGS as usual.
	import { onMount } from 'svelte';
	import { stateBet, stateMeta } from 'state-shared';
	import { checkIsMultipleRevealEvents } from 'utils-book';

	import { getContext } from '../game/context';
	import { resumeState, skipToResult } from '../game/resume.svelte';
	import { adaptBookEvent } from '../game/santaPawsBook';
	import type { Bet } from '../game/typesBookEvent';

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
		const bonus = checkIsMultipleRevealEvents({ bookEvents: bet.state });
		resumeState.prompt = {
			title: title(bet.mode ?? 'BASE', bonus),
			bet: stateBet.betAmount,
			onresume: go,
			onskip: bonus
				? () => {
						const skipped = skipToResult(bet);
						// show the bonus's final grid under the outro
						if (skipped.lastReveal) stateGameDerived.enhancedBoard.settle((adaptBookEvent(skipped.lastReveal) as typeof skipped.lastReveal & { board: never }).board);
						stateBet.betToResume = skipped.bet as unknown as typeof stateBet.betToResume;
						go();
					}
				: undefined,
		};
	});
</script>
