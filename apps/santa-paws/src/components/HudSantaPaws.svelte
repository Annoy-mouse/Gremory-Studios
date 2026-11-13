<script lang="ts">
	// Santa Paws HUD. Reuses the engine's working buttons and labels (components-ui-pixi) so all bet / spin /
	// autoplay / turbo / buy logic stays the engine's, but arranges them in Santa Paws' own bottom bar on desktop and
	// landscape. Portrait and tablet use the engine's layouts; replays use the engine's replay UI.
	import type { Snippet } from 'svelte';

	import { stateUi } from 'state-shared';
	import { getContextLayout } from 'utils-layout';
	import { EnableSpaceHold } from 'components-shared';

	import UIReplay from 'components-ui-pixi/src/components/UIReplay.svelte';
	import UiFadeContainer from 'components-ui-pixi/src/components/UiFadeContainer.svelte';
	import LayoutPortrait from 'components-ui-pixi/src/components/LayoutPortrait.svelte';
	import LayoutTablet from 'components-ui-pixi/src/components/LayoutTablet.svelte';
	import LabelBalance from 'components-ui-pixi/src/components/LabelBalance.svelte';
	import LabelWin from 'components-ui-pixi/src/components/LabelWin.svelte';
	import LabelBet from 'components-ui-pixi/src/components/LabelBet.svelte';
	import ButtonPayTable from 'components-ui-pixi/src/components/ButtonPayTable.svelte';
	import ButtonGameRules from 'components-ui-pixi/src/components/ButtonGameRules.svelte';
	import ButtonSettings from 'components-ui-pixi/src/components/ButtonSettings.svelte';
	import ButtonBuyBonus from 'components-ui-pixi/src/components/ButtonBuyBonus.svelte';
	import ButtonBet from 'components-ui-pixi/src/components/ButtonBet.svelte';
	import ButtonTurbo from 'components-ui-pixi/src/components/ButtonTurbo.svelte';
	import ButtonAutoSpin from 'components-ui-pixi/src/components/ButtonAutoSpin.svelte';
	import ButtonIncrease from 'components-ui-pixi/src/components/ButtonIncrease.svelte';
	import ButtonDecrease from 'components-ui-pixi/src/components/ButtonDecrease.svelte';
	import ButtonMenu from 'components-ui-pixi/src/components/ButtonMenu.svelte';
	import ButtonMenuClose from 'components-ui-pixi/src/components/ButtonMenuClose.svelte';
	import ButtonSoundSwitch from 'components-ui-pixi/src/components/ButtonSoundSwitch.svelte';

	import HudBar from './HudBar.svelte';

	type Props = { gameName: Snippet; logo: Snippet };
	const props: Props = $props();
	const { stateLayoutDerived } = getContextLayout();

	const ENGINE_LAYOUTS = { portrait: LayoutPortrait, tablet: LayoutTablet };
	const layoutType = $derived(stateLayoutDerived.layoutType());
	const EngineLayout = $derived(ENGINE_LAYOUTS[layoutType as keyof typeof ENGINE_LAYOUTS]);
</script>

{#snippet amountBalance(labelProps: any)}<LabelBalance {...labelProps} />{/snippet}
{#snippet amountWin(labelProps: any)}<LabelWin {...labelProps} />{/snippet}
{#snippet amountBet(labelProps: any)}<LabelBet {...labelProps} />{/snippet}
{#snippet buttonBuyBonus(buttonProps: any)}<ButtonBuyBonus {...buttonProps} />{/snippet}
{#snippet buttonBet(buttonProps: any)}<ButtonBet {...buttonProps} />{/snippet}
{#snippet buttonTurbo(buttonProps: any)}<ButtonTurbo {...buttonProps} />{/snippet}
{#snippet buttonAutoSpin(buttonProps: any)}<ButtonAutoSpin {...buttonProps} />{/snippet}
{#snippet buttonIncrease(buttonProps: any)}<ButtonIncrease {...buttonProps} />{/snippet}
{#snippet buttonDecrease(buttonProps: any)}<ButtonDecrease {...buttonProps} />{/snippet}
{#snippet buttonMenu(buttonProps: any)}<ButtonMenu {...buttonProps} />{/snippet}
{#snippet buttonMenuClose(buttonProps: any)}<ButtonMenuClose {...buttonProps} />{/snippet}
{#snippet buttonPayTable(buttonProps: any)}<ButtonPayTable {...buttonProps} />{/snippet}
{#snippet buttonGameRules(buttonProps: any)}<ButtonGameRules {...buttonProps} />{/snippet}
{#snippet buttonSettings(buttonProps: any)}<ButtonSettings {...buttonProps} />{/snippet}
{#snippet buttonSoundSwitch(buttonProps: any)}<ButtonSoundSwitch {...buttonProps} />{/snippet}

{#if stateUi.config.mode === 'replay'}
	<UIReplay>
		{#snippet gameName()}{@render props.gameName()}{/snippet}
		{#snippet logo()}{@render props.logo()}{/snippet}
	</UIReplay>
{:else}
	<EnableSpaceHold />
	<UiFadeContainer>
		{#if EngineLayout}
			<EngineLayout
				gameName={props.gameName}
				logo={props.logo}
				{amountBalance}
				{amountWin}
				{amountBet}
				{buttonBuyBonus}
				{buttonBet}
				{buttonTurbo}
				{buttonAutoSpin}
				{buttonIncrease}
				{buttonDecrease}
				{buttonMenu}
				{buttonMenuClose}
				{buttonPayTable}
				{buttonGameRules}
				{buttonSettings}
				{buttonSoundSwitch}
			/>
		{:else}
			<HudBar
				gameName={props.gameName}
				logo={props.logo}
				{amountBalance}
				{amountWin}
				{amountBet}
				{buttonBuyBonus}
				{buttonBet}
				{buttonTurbo}
				{buttonAutoSpin}
				{buttonIncrease}
				{buttonDecrease}
				{buttonMenu}
				{buttonMenuClose}
				{buttonPayTable}
				{buttonGameRules}
				{buttonSettings}
				{buttonSoundSwitch}
			/>
		{/if}
	</UiFadeContainer>
{/if}
