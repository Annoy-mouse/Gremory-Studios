<script lang="ts">
	// Santa Paws bottom bar (desktop and landscape). Left to right:
	// [Turbo] [Menu] | BALANCE | WIN | BET (+/-) | [Autoplay] [SPIN] [Buy Feature]
	// Colours and sizes are in HUD_STYLE (constants.ts) so the art pass only changes values / sprites.
	import { stateUi } from 'state-shared';
	import { MainContainer } from 'components-layout';
	import { Container, Rectangle } from 'pixi-svelte';
	import type { LayoutUiProps } from 'components-ui-pixi/src/types';

	import { getContext } from '../game/context';
	import { HUD_STYLE } from '../game/constants';
	import HudAmount from './HudAmount.svelte';

	const props: LayoutUiProps = $props();
	const context = getContext();

	// design width of the bar in UI units; the whole bar is scaled to the screen
	const W = 1800;
	const H = HUD_STYLE.barHeight;
	const MID = H * 0.5;

	const area = () => context.stateLayoutDerived.mainLayoutStandard();
	const scale = () => Math.min(HUD_STYLE.maxScale, (area().width * 0.96) / W);
	const barX = () => (area().width - W * scale()) * 0.5;
	const barY = () => area().height - H * scale() - 16;

	const X = {
		turbo: 95,
		menu: 230,
		balance: 480,
		win: 790,
		betPanel: 1010,
		bet: 1110,
		betArrows: 1235,
		autoSpin: 1395,
		spin: 1545,
		buy: 1700,
	};
</script>

<Container x={20}>
	{@render props.gameName()}
</Container>
<Container x={context.stateLayoutDerived.canvasSizes().width - 20}>
	{@render props.logo()}
</Container>

<MainContainer standard alignVertical="bottom">
	<Container x={barX()} y={barY()} scale={scale()}>
		<!-- bar background -->
		<Rectangle
			width={W}
			height={H}
			borderRadius={H * 0.3}
			backgroundColor={HUD_STYLE.barColor}
			backgroundAlpha={HUD_STYLE.barAlpha}
			borderColor={HUD_STYLE.barBorder}
			borderWidth={HUD_STYLE.barBorderWidth}
		/>
		<!-- bet panel inset -->
		<Rectangle
			x={X.betPanel}
			y={H * 0.12}
			width={300}
			height={H * 0.76}
			borderRadius={H * 0.2}
			backgroundColor={HUD_STYLE.panelColor}
			backgroundAlpha={HUD_STYLE.panelAlpha}
			borderColor={HUD_STYLE.barBorder}
			borderWidth={2}
		/>

		<Container x={X.turbo} y={MID} scale={HUD_STYLE.smallButton}>
			{@render props.buttonTurbo({ anchor: 0.5 })}
		</Container>
		<Container x={X.menu} y={MID} scale={HUD_STYLE.smallButton}>
			{@render props.buttonMenu({ anchor: 0.5 })}
		</Container>

		<Container x={X.balance} y={MID}><HudAmount kind="balance" /></Container>
		<Container x={X.win} y={MID}><HudAmount kind="win" /></Container>
		<Container x={X.bet} y={MID}><HudAmount kind="bet" /></Container>

		<Container x={X.betArrows} y={MID - 40} scale={HUD_STYLE.arrowButton}>
			{@render props.buttonIncrease({ anchor: 0.5 })}
		</Container>
		<Container x={X.betArrows} y={MID + 40} scale={HUD_STYLE.arrowButton}>
			{@render props.buttonDecrease({ anchor: 0.5 })}
		</Container>

		<Container x={X.autoSpin} y={MID} scale={HUD_STYLE.smallButton}>
			{@render props.buttonAutoSpin({ anchor: 0.5 })}
		</Container>
		<Container x={X.spin} y={MID - 6} scale={HUD_STYLE.spinButton}>
			{@render props.buttonBet({ anchor: 0.5 })}
		</Container>
		<Container x={X.buy} y={MID} scale={HUD_STYLE.smallButton}>
			{@render props.buttonBuyBonus({ anchor: 0.5 })}
		</Container>
	</Container>
</MainContainer>

<!-- menu: Info (pay table / rules), Settings, Sound, Close; opens above the Menu button -->
{#if stateUi.menuOpen}
	<Rectangle
		eventMode="static"
		cursor="pointer"
		alpha={0.5}
		anchor={0.5}
		backgroundColor={0x000000}
		width={context.stateLayoutDerived.canvasSizes().width}
		height={context.stateLayoutDerived.canvasSizes().height}
		x={context.stateLayoutDerived.canvasSizes().width * 0.5}
		y={context.stateLayoutDerived.canvasSizes().height * 0.5}
		onpointerup={() => (stateUi.menuOpen = false)}
	/>
	<MainContainer standard alignVertical="bottom">
		<Container x={barX() + X.menu * scale()} y={barY() + MID * scale()} scale={scale()}>
			<Rectangle
				x={-100}
				y={-5 * HUD_STYLE.menuStep - 80}
				width={200}
				height={4 * HUD_STYLE.menuStep + 120}
				borderRadius={30}
				backgroundColor={HUD_STYLE.panelColor}
				backgroundAlpha={0.95}
				borderColor={HUD_STYLE.barBorder}
				borderWidth={3}
			/>
			<Container y={-4 * HUD_STYLE.menuStep} scale={HUD_STYLE.smallButton}>
				{@render props.buttonPayTable({ anchor: 0.5 })}
			</Container>
			<Container y={-3 * HUD_STYLE.menuStep} scale={HUD_STYLE.smallButton}>
				{@render props.buttonGameRules({ anchor: 0.5 })}
			</Container>
			<Container y={-2 * HUD_STYLE.menuStep} scale={HUD_STYLE.smallButton}>
				{@render props.buttonSettings({ anchor: 0.5 })}
			</Container>
			<Container y={-1 * HUD_STYLE.menuStep} scale={HUD_STYLE.smallButton}>
				{@render props.buttonSoundSwitch({ anchor: 0.5 })}
			</Container>
			<Container scale={HUD_STYLE.smallButton}>
				{@render props.buttonMenuClose({ anchor: 0.5 })}
			</Container>
		</Container>
	</MainContainer>
{/if}
