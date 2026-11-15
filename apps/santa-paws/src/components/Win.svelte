<script lang="ts" module>
	import type { WinLevelData } from '../game/winLevelMap';

	import type { SignTier } from './BigWinSign.svelte';

	/** which sign a big win level shows: BIG, PAWSOME (super and mega), INSANE (epic) or MAX */
	const SIGN_FOR: Record<string, SignTier> = { big: 'big', superwin: 'pawsome', mega: 'pawsome', epic: 'insane', max: 'max' };
	const SIGN_ORDER: SignTier[] = ['big', 'pawsome', 'insane', 'max'];
	/** the sign the count has reached: PAWSOME from 30x the bet, INSANE from 100x, MAX when a max win is counted in full
	 * (book amounts: 100 = 1x), never past the round's own sign */
	export const reachedSign = (value: number, amount: number, alias: string) => {
		const own = SIGN_ORDER.indexOf(SIGN_FOR[alias] ?? 'big');
		let r = 0;
		if (value >= 3000) r = 1;
		if (value >= 10000) r = 2;
		if (own === 3 && value >= amount) r = 3;
		return Math.min(own, r);
	};

	export type EmitterEventWin =
		| { type: 'winShow' }
		| { type: 'winHide' }
		| { type: 'winUpdate'; amount: number; winLevelData: WinLevelData };
</script>

<script lang="ts">
	import { Container } from 'pixi-svelte';
	import { FadeContainer, ResponsiveBitmapText } from 'components-pixi';
	import SuspenseCountUp from './SuspenseCountUp.svelte';
	import { waitForResolve, waitForTimeout } from 'utils-shared/wait';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';
	import { CanvasSizeRectangle, MainContainer } from 'components-layout';
	import { OnMount } from 'components-shared';
	import { stateBet } from 'state-shared';

	import WinShower from './WinShower.svelte';
	import BigWinSign from './BigWinSign.svelte';
	import PressToContinue from './PressToContinue.svelte';
	import { SYMBOL_SIZE } from '../game/constants';
	import { getContext } from '../game/context';

	const context = getContext();

	let show = $state(false);
	let amount = $state(0);
	let winLevelData = $state<WinLevelData>();
	let oncomplete = $state(() => {});
	let onCountUpComplete = $state(() => {});
	/** the sign falls out of the screen before the win closes */
	let leaving = $state(false);
	/** counts the wins shown, so each one mounts a fresh sign (its own fall-in) */
	let round = $state(0);
	/** the HUD's win before this count: the HUD counts up with the win (the book's setTotalWin comes after it) */
	let hudStart = 0;
	const leave = async () => {
		if (leaving) return;
		leaving = true;
		if (winLevelData?.animation) await waitForTimeout(550); // the fall-out (BigWinSign.svelte)
		oncomplete();
	};

	context.eventEmitter.subscribeOnMount({
		winShow: () => {
			leaving = false;
			show = true;
		},
		winHide: () => (show = false),
		winUpdate: async (emitterEvent) => {
			amount = emitterEvent.amount;
			winLevelData = emitterEvent.winLevelData;
			leaving = false;
			round++;
			hudStart = stateBet.winBookEventAmount;
			await waitForResolve((resolve) => (oncomplete = resolve));
		},
	});
</script>

<FadeContainer {show}>
	{#if winLevelData}
		{@const isBigWin = winLevelData.type === 'big'}
		{@const duration = winLevelData.presentDuration}
		<!-- the count slows into each big multiplier, holds, then bursts on (SuspenseCountUp.svelte) -->
		<SuspenseCountUp
			{amount}
			{duration}
			onupdate={(v) => (stateBet.winBookEventAmount = hudStart + v)}
			oncomplete={() => onCountUpComplete()}
		>
			{#snippet children({ countUpAmount, startCountUp, finishCountUp, countUpCompleted })}
				{#if isBigWin}
					<CanvasSizeRectangle backgroundColor={0x000000} backgroundAlpha={0.5} />
				{/if}

				<OnMount
					onmount={async () => {
						await startCountUp();
						// big wins hold a moment on the landing punch before the sign falls away
						await waitForTimeout(winLevelData?.animation ? 700 : 300);
						leave();
					}}
				/>

				<MainContainer>
					<Container
						x={context.stateGameDerived.boardLayout().x}
						y={context.stateGameDerived.boardLayout().y}
					>
						<!-- festive confetti thrown up from below the board while the win counts up (WinShower.svelte) -->
						<WinShower
							emit={!countUpCompleted}
							levelAlias={winLevelData?.alias}
							reached={reachedSign(countUpAmount, amount, winLevelData.alias)}
							width={context.stateGameDerived.boardLayout().width}
							height={context.stateGameDerived.boardLayout().height}
						/>
						{#if winLevelData?.animation}
							<!-- the Santa Paws big win sign (BigWinSign.svelte): it falls in, climbs the tiers, carries the counting amount and falls out -->
							{#key round}
								<BigWinSign
									tier={SIGN_FOR[winLevelData.alias] ?? 'big'}
									reached={reachedSign(countUpAmount, amount, winLevelData.alias)}
									amountText={bookEventAmountToCurrencyString(countUpAmount)}
									completed={countUpCompleted}
									{leaving}
									maxWidth={context.stateGameDerived.boardLayout().width}
									y={-SYMBOL_SIZE * 0.6}
								/>
							{/key}
						{:else}
							<ResponsiveBitmapText
								anchor={0.5}
								maxWidth={context.stateLayoutDerived.canvasSizes().width /
									context.stateLayoutDerived.mainLayout().scale}
								text={bookEventAmountToCurrencyString(countUpAmount)}
								style={{
									fontFamily: 'ice',
									fontSize: SYMBOL_SIZE,
									align: 'center',
									fontWeight: 'bold',
									letterSpacing: 0,
								}}
							/>
						{/if}
					</Container>
				</MainContainer>


				<PressToContinue onpress={() => (countUpCompleted ? leave() : finishCountUp())} />
			{/snippet}
		</SuspenseCountUp>
	{/if}
</FadeContainer>
