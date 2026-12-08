<script lang="ts" module>
	import type { WinLevelData } from '../game/winLevelMap';

	export type EmitterEventWin =
		| { type: 'winShow' }
		| { type: 'winHide' }
		| { type: 'winUpdate'; amount: number; winLevelData: WinLevelData };
</script>

<script lang="ts">
	import { TEXT_FONT, GOLD_TEXT } from '../game/fonts';
	import { Container, Text } from 'pixi-svelte';
	import { FadeContainer, WinCountUpProvider, ResponsiveBitmapText } from 'components-pixi';
	import { waitForResolve, waitForTimeout } from 'utils-shared/wait';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';
	import { CanvasSizeRectangle, MainContainer } from 'components-layout';
	import { OnMount } from 'components-shared';

	import SoulWin from './SoulWin.svelte';
	import AngelRig from './AngelRig.svelte';
	import DemonRig from './DemonRig.svelte';
	import PressToContinue from './PressToContinue.svelte';
	import { SYMBOL_SIZE } from '../game/constants';
	import { getContext } from '../game/context';
	import { isSkipping } from '../game/skip';

	const context = getContext();
	const main = $derived(context.stateLayoutDerived.mainLayout());
	const portrait = $derived(context.stateLayoutDerived.layoutType() === 'portrait');

	let show = $state(false);
	let amount = $state(0);
	let winLevelData = $state<WinLevelData>();
	let oncomplete = $state(() => {});
	let onCountUpComplete = $state(() => {});

	// a big win: one of them celebrates. A feature's own side, otherwise the side that won more
	const champion = $derived.by(() => {
		const g = context.stateGame;
		if (g.feature === 'RIVER_STYX') return 'demon';
		if (g.feature === 'PEARLY_GATES' || g.feature === 'SIX_TO_HEAVEN') return 'angel';
		return g.hellWin > g.heavenWin ? 'demon' : 'angel';
	});
	$effect(() => {
		context.stateGame.bigWinShowing = show && winLevelData?.type === 'big' && !!winLevelData.animation;
	});

	context.eventEmitter.subscribeOnMount({
		winShow: () => (show = true),
		winHide: () => (show = false),
		winUpdate: async (emitterEvent) => {
			amount = emitterEvent.amount;
			winLevelData = emitterEvent.winLevelData;
			await waitForResolve((resolve) => (oncomplete = resolve));
		},
	});
</script>

<FadeContainer {show}>
	{#if winLevelData}
		{@const isBigWin = winLevelData.type === 'big'}
		<!-- after a tap to finish the round, the count-up is short too -->
		{@const duration = isSkipping()
			? Math.min(900, winLevelData.presentDuration)
			: winLevelData.presentDuration}
		<WinCountUpProvider {amount} {duration} oncomplete={() => onCountUpComplete()}>
			{#snippet children({ countUpAmount, startCountUp, finishCountUp, countUpCompleted })}
				{#if isBigWin}
					<CanvasSizeRectangle backgroundColor={0x07040c} backgroundAlpha={0.72} />
				{/if}

				<OnMount
					onmount={async () => {
						await startCountUp();
						await waitForTimeout(300);
						oncomplete();
					}}
				/>

				{#if isBigWin && winLevelData?.animation}
					<!-- the Angel or the Demon celebrates behind the title, on their own side (above it on a phone) -->
					<MainContainer>
						{#if champion === 'angel'}
							<AngelRig
								mode="bigWin"
								x={portrait ? main.width / 2 : main.width * 0.2}
								y={portrait ? main.height * 0.66 : main.height * 0.86}
								height={portrait ? main.height * 0.6 : main.height * 0.85}
							/>
						{:else}
							<DemonRig
								mode="bigWin"
								x={portrait ? main.width / 2 : main.width * 0.8}
								y={portrait ? main.height * 0.66 : main.height * 0.86}
								height={portrait ? main.height * 0.6 : main.height * 0.85}
							/>
						{/if}
					</MainContainer>
				{/if}

				<MainContainer>
					<Container
						x={context.stateGameDerived.boardLayout().x}
						y={context.stateGameDerived.boardLayout().y}
					>
						{#if winLevelData?.animation}
							<SoulWin title={winLevelData.text ?? 'BIG WIN'}>
								<Text
									anchor={0.5}
									text={bookEventAmountToCurrencyString(countUpAmount)}
									style={{
										fill: 0xffffff,
										fontSize: SYMBOL_SIZE * 1.25,
										fontWeight: '900',
										fontFamily: TEXT_FONT,
										stroke: { color: 0x2a1446, width: 7 },
										dropShadow: { color: 0xc9a6ff, blur: 12, distance: 0, alpha: 0.9 },
									}}
								/>
							</SoulWin>
						{:else}
							<ResponsiveBitmapText
								anchor={0.5}
								maxWidth={context.stateLayoutDerived.canvasSizes().width /
									context.stateLayoutDerived.mainLayout().scale}
								text={bookEventAmountToCurrencyString(countUpAmount)}
								style={{
									...GOLD_TEXT,
									fontSize: SYMBOL_SIZE,
									align: 'center',
									fontWeight: 'bold',
									letterSpacing: 0,
								}}
							/>
						{/if}
					</Container>
				</MainContainer>

				<!-- the sample game's coin shower is gone; SoulWin's rays carry the moment -->

				<PressToContinue onpress={() => (countUpCompleted ? oncomplete() : finishCountUp())} />
			{/snippet}
		</WinCountUpProvider>
	{/if}
</FadeContainer>
