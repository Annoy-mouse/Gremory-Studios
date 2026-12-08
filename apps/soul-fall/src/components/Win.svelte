<script lang="ts" module>
	import type { WinLevelData } from '../game/winLevelMap';

	export type EmitterEventWin =
		| { type: 'winShow' }
		| { type: 'winHide' }
		| { type: 'winUpdate'; amount: number; winLevelData: WinLevelData };
</script>

<script lang="ts">
	import { TEXT_FONT, GOLD_TEXT } from '../game/fonts';
	import { Container, Sprite, Text } from 'pixi-svelte';
	import { Tween } from 'svelte/motion';
	import { backOut } from 'svelte/easing';
	import { soulSfx } from '../game/soulSfx';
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

	// the WIN plaque over a medium win (Jessica's plaque, assets/wins): pops in with each new win
	const winPop = new Tween(0, { duration: 0 });
	const showWinPlaque = $derived(winLevelData?.type === 'medium');

	context.eventEmitter.subscribeOnMount({
		winShow: () => (show = true),
		winHide: () => (show = false),
		winUpdate: async (emitterEvent) => {
			amount = emitterEvent.amount;
			const fresh = winLevelData?.level !== emitterEvent.winLevelData.level;
			winLevelData = emitterEvent.winLevelData;
			if (fresh && emitterEvent.winLevelData.type !== 'big') soulSfx('win_small', 0.8);
			if (fresh && emitterEvent.winLevelData.type === 'medium') {
				winPop.set(0, { duration: 0 });
				void winPop.set(1, { duration: 420, easing: backOut });
			}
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
					<!-- the Angel celebrates behind the title: beside the board on a wide screen, above it on a phone -->
					<MainContainer>
						<!-- the Angel and the Demon on either side of the title, both celebrating -->
						<AngelRig
							mode="bigWin"
							x={portrait ? main.width * 0.27 : main.width * 0.2}
							y={portrait ? main.height * 0.66 : main.height * 0.86}
							height={portrait ? main.height * 0.5 : main.height * 0.85}
						/>
						<DemonRig
							mode="bigWin"
							x={portrait ? main.width * 0.73 : main.width * 0.8}
							y={portrait ? main.height * 0.66 : main.height * 0.86}
							height={portrait ? main.height * 0.5 : main.height * 0.85}
						/>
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
							{#if showWinPlaque}
								<Sprite
									key="win.plaque.win"
									anchor={0.5}
									y={-SYMBOL_SIZE * 1.3}
									width={SYMBOL_SIZE * 3.6 * winPop.current}
									height={((SYMBOL_SIZE * 3.6) / 2.087) * winPop.current}
								/>
							{/if}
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
