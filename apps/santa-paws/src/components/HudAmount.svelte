<script lang="ts">
	// Compact HUD amount (caption over value) for the Santa Paws bar. Same data as the engine's
	// LabelBalance / LabelWin / LabelBet; tapping BET opens the bet menu like the engine's label.
	import { Tween } from 'svelte/motion';
	import { Container, Text } from 'pixi-svelte';
	import { stateBet, stateBetDerived, stateModal } from 'state-shared';
	import { numberToCurrencyString, bookEventAmountToCurrencyString } from 'utils-shared/amount';
	import { i18nDerived } from 'components-ui-pixi';

	import { getContext } from '../game/context';
	import { HUD_STYLE } from '../game/constants';

	type Props = { kind: 'balance' | 'win' | 'bet' };
	const props: Props = $props();
	const context = getContext();

	const balance = new Tween(stateBet.balanceAmount);
	const win = new Tween(stateBet.winBookEventAmount);
	$effect(() => {
		balance.set(stateBet.balanceAmount);
	});
	$effect(() => {
		win.set(stateBet.winBookEventAmount);
	});

	const caption = $derived(
		props.kind === 'balance'
			? i18nDerived.balance()
			: props.kind === 'win'
				? i18nDerived.win()
				: stateBetDerived.activeBetMode()?.text.betAmountLabel || i18nDerived.bet(),
	);
	const value = $derived(
		props.kind === 'balance'
			? numberToCurrencyString(balance.current)
			: props.kind === 'win'
				? bookEventAmountToCurrencyString(win.current)
				: numberToCurrencyString(stateBetDerived.betCost()),
	);
	const betDisabled = $derived(!context.stateXstateDerived.isIdle());
	const onpress = () => {
		if (props.kind !== 'bet' || betDisabled) return;
		context.eventEmitter.broadcast({ type: 'soundPressGeneral' });
		stateModal.modal = { name: 'betAmountMenu' };
	};
</script>

<Container
	eventMode={props.kind === 'bet' ? 'static' : 'auto'}
	cursor={props.kind === 'bet' ? (betDisabled ? 'not-allowed' : 'pointer') : 'default'}
	onpointerup={onpress}
>
	<Text
		anchor={{ x: 0.5, y: 1 }}
		y={-4}
		text={caption.toUpperCase()}
		style={{ fontFamily: 'proxima-nova', fontWeight: '700', fontSize: HUD_STYLE.captionSize, fill: HUD_STYLE.captionColor }}
	/>
	<Text
		anchor={{ x: 0.5, y: 0 }}
		y={4}
		text={value}
		style={{ fontFamily: 'proxima-nova', fontWeight: '800', fontSize: HUD_STYLE.valueSize, fill: 0xffffff }}
	/>
</Container>
