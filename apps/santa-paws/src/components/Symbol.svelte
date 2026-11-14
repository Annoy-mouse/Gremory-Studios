<script lang="ts">
	import { onMount } from 'svelte';
	import { Circle, Rectangle, Text } from 'pixi-svelte';

	import SymbolSpine from './SymbolSpine.svelte';
	import SymbolSprite from './SymbolSprite.svelte';
	import FrostCell from './FrostCell.svelte';
	import BaubleCell from './BaubleCell.svelte';
	import ScatterCell from './ScatterCell.svelte';
	import { FROST_SYMBOLS } from '../frost/game';
	import { getSymbolBackgroundInfo, getSymbolInfo } from '../game/utils';
	import type { SymbolState, RawSymbol } from '../game/types';
	import { getContext } from '../game/context';
	import { PLACEHOLDER_ART, SYMBOL_SIZE, SYMBOL_TILE } from '../game/constants';

	type Props = {
		x?: number;
		y?: number;
		state: SymbolState;
		rawSymbol: RawSymbol;
		oncomplete?: () => void;
		loop?: boolean;
	};

	const props: Props = $props();
	const context = getContext();
	const symbolInfo = $derived(getSymbolInfo({ rawSymbol: props.rawSymbol, state: props.state }));
	const isSprite = $derived(symbolInfo.type === 'sprite');
	// layered frost art (src/frost) replaces the sample art for these symbols
	const frostId = $derived(FROST_SYMBOLS[props.rawSymbol.name]);
	// Multiplier Wilds are Christmas baubles (src/baubles); M_TAKEN = already collected by the game
	// Wilds (W) are the same bauble showing WILD (they never crack: they fall when the game releases them)
	const isWild = $derived(props.rawSymbol.name === 'W');
	const isBauble = $derived(props.rawSymbol.name === 'M' || (props.rawSymbol.name as string) === 'M_TAKEN' || isWild);

	// Symbols without final Santa Paws art (READMEART.md) are drawn as a coloured disc with their name, so they can
	// never be mistaken for another symbol. Their explosion still uses the normal animation.
	const placeholder = $derived(PLACEHOLDER_ART[props.rawSymbol.name]);
	const drawPlaceholder = $derived(!!placeholder && props.state !== 'explosion');
	// Multiplier Wilds (Wild art for now) show their value
	const multLabel = $derived(
		props.rawSymbol.name === 'M' && props.rawSymbol.multiplier ? `×${props.rawSymbol.multiplier}` : '',
	);

	// placeholders have no animation: report completion straight away, like a static sprite
	onMount(() => {
		if (drawPlaceholder) props.oncomplete?.();
	});
	$effect(() => {
		props.state;
		if (drawPlaceholder) props.oncomplete?.();
	});
</script>

{#if props.rawSymbol.name === 'S'}
	<!-- the Scatter is the Christmas tree (src/scatter) -->
	<ScatterCell state={props.state} x={props.x} y={props.y} oncomplete={props.oncomplete} />
{:else if isBauble}
	<BaubleCell
		wild={isWild}
		multiplier={props.rawSymbol.multiplier}
		taken={(props.rawSymbol.name as string) === 'M_TAKEN'}
		state={props.state}
		x={props.x}
		y={props.y}
		oncomplete={props.oncomplete}
	/>
{:else if frostId}
	<FrostCell id={frostId} state={props.state} x={props.x} y={props.y} oncomplete={props.oncomplete} />
{:else}
{#if props.state !== 'explosion'}
	<!-- square tile behind every symbol -->
	<Rectangle
		x={props.x}
		y={props.y}
		anchor={0.5}
		width={SYMBOL_SIZE * SYMBOL_TILE.size}
		height={SYMBOL_SIZE * SYMBOL_TILE.size}
		borderRadius={SYMBOL_TILE.radius}
		backgroundColor={SYMBOL_TILE.color}
		backgroundAlpha={SYMBOL_TILE.alpha}
		borderColor={props.state === 'win' ? SYMBOL_TILE.borderWin : SYMBOL_TILE.border}
		borderWidth={SYMBOL_TILE.borderWidth}
	/>
{/if}

{#if drawPlaceholder && placeholder}
	<Circle
		x={props.x}
		y={props.y}
		anchor={0.5}
		diameter={SYMBOL_SIZE * (props.state === 'win' ? 0.9 : 0.8)}
		backgroundColor={placeholder?.color}
		borderColor={props.state === 'win' ? 0xffe14d : placeholder?.border}
		borderWidth={SYMBOL_SIZE * 0.06}
	/>
	<Text
		x={props.x}
		y={props.y}
		anchor={0.5}
		text={placeholder?.label ?? ''}
		style={{
			fontFamily: 'Arial',
			fontWeight: '900',
			fontSize: SYMBOL_SIZE * ((placeholder?.label.length ?? 0) > 4 ? 0.2 : 0.24),
			fill: placeholder?.text,
			align: 'center',
			wordWrap: true,
			wordWrapWidth: SYMBOL_SIZE * 0.7,
		}}
	/>
{:else if isSprite}
	<SymbolSprite {symbolInfo} x={props.x} y={props.y} oncomplete={props.oncomplete} />
{:else}
	{@const symbolBackgroundInfo = getSymbolBackgroundInfo({
		rawSymbol: props.rawSymbol,
		state: props.state,
	})}
	<SymbolSpine
		loop={props.loop}
		{symbolInfo}
		{symbolBackgroundInfo}
		x={props.x}
		y={props.y}
		showWinFrame={props.state === 'win' && !['S', 'M'].includes(props.rawSymbol.name)}
		listener={{
			complete: props.oncomplete,
			event: (_, event) => {
				if (event.data?.name === 'wildExplode') {
					context.eventEmitter?.broadcast({ type: 'soundOnce', name: 'sfx_wild_explode' });
				}
			},
		}}
	/>
{/if}

{#if multLabel && props.state !== 'explosion'}
	<Text
		x={props.x}
		y={props.y}
		anchor={0.5}
		text={multLabel}
		style={{
			fontFamily: 'Arial',
			fontWeight: '900',
			fontSize: SYMBOL_SIZE * (multLabel.length > 4 ? 0.3 : 0.38),
			fill: 0xffe14d,
			stroke: { color: 0x7a0010, width: SYMBOL_SIZE * 0.06 },
		}}
	/>
{/if}
{/if}
