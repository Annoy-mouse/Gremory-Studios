<script lang="ts" module>
	import type { WinLevelData } from '../game/winLevelMap';

	export type EmitterEventFreeSpinOutro =
		| { type: 'freeSpinOutroShow' }
		| { type: 'freeSpinOutroHide' }
		| { type: 'freeSpinOutroCountUp'; amount: number; winLevelData: WinLevelData };
</script>

<script lang="ts">
	// TOTAL WIN / the free spins total, counting up, on the Santa Paws plaque (FreeSpinPanel.svelte),
	// with the confetti (WinShower.svelte) and the count's suspense (SuspenseCountUp.svelte)
	import { Container } from 'pixi-svelte';
	import { FadeContainer } from 'components-pixi';
	import SuspenseCountUp from './SuspenseCountUp.svelte';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';
	import { waitForResolve, waitForTimeout } from 'utils-shared/wait';
	import { CanvasSizeRectangle, MainContainer } from 'components-layout';
	import { stateBet } from 'state-shared';
	import { OnMount } from 'components-shared';

	import { getContext } from '../game/context';
	import FreeSpinPanel from './FreeSpinPanel.svelte';
	import PressToContinue from './PressToContinue.svelte';
	import WinShower from './WinShower.svelte';
	import { reachedSign } from './Win.svelte';

	const context = getContext();

	let show = $state(true);
	let amount = $state(0);
	let winLevelData = $state<WinLevelData>();
	let oncomplete = $state(() => {});
	let onCountUpComplete = $state(() => {});
	/** the plaque falls out of the screen before the screen closes */
	let leaving = $state(false);
	/** the HUD's win counts up with the total (it already holds the bonus total, which this count is) */
	let hudStart = 0;
	const leave = async () => {
		if (leaving) return;
		leaving = true;
		await waitForTimeout(550);
		oncomplete();
	};

	context.eventEmitter.subscribeOnMount({
		freeSpinOutroShow: () => {
			leaving = false;
			show = true;
		},
		freeSpinOutroHide: async () => (show = false),
		freeSpinOutroCountUp: async (emitterEvent) => {
			amount = emitterEvent.amount;
			winLevelData = emitterEvent.winLevelData;
			leaving = false;
			hudStart = Math.max(0, stateBet.winBookEventAmount - emitterEvent.amount);
			await waitForResolve((resolve) => (oncomplete = resolve));
		},
	});
</script>

<FadeContainer {show}>
	{#if winLevelData}
		{@const duration = winLevelData.presentDuration}
		<SuspenseCountUp
			{amount}
			{duration}
			onupdate={(v) => (stateBet.winBookEventAmount = hudStart + v)}
			oncomplete={() => onCountUpComplete()}
		>
			{#snippet children({ countUpAmount, startCountUp, finishCountUp, countUpCompleted })}
				<OnMount onmount={() => startCountUp()} />

				<CanvasSizeRectangle backgroundColor={0x000000} backgroundAlpha={0.5} />

				<!-- the plaque, and festive confetti instead of the sample's coins (WinShower.svelte) -->
				<MainContainer>
					<Container x={context.stateGameDerived.boardLayout().x} y={context.stateGameDerived.boardLayout().y}>
						<FreeSpinPanel
							title="totalwin"
							text={bookEventAmountToCurrencyString(countUpAmount)}
							completed={countUpCompleted}
							{leaving}
						/>
						<WinShower
							emit={!countUpCompleted}
							levelAlias={winLevelData?.alias}
							reached={winLevelData ? reachedSign(countUpAmount, amount, winLevelData.alias) : 0}
							width={context.stateGameDerived.boardLayout().width}
							height={context.stateGameDerived.boardLayout().height}
						/>
					</Container>
				</MainContainer>

				<PressToContinue onpress={() => (countUpCompleted ? leave() : finishCountUp())} />
			{/snippet}
		</SuspenseCountUp>
	{/if}
</FadeContainer>
