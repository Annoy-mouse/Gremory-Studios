<script lang="ts" module>
	export type EmitterEventScatterMeter =
		| { type: 'scatterMeterReset' }
		| { type: 'scatterMeterUpdate'; count: number };
</script>

<script lang="ts">
	// Scatter meter (front-end brief): the base-game ladder, one slot per Scatter up to the 6 the math
	// allows. Vertical beside the board on desktop, horizontal above it on phone. Slots fill as Scatters
	// land; the rungs at 3, 4, 5 and 6 name the feature they reach.
	// PLACEHOLDER LOOK: plates and text drawn in code until the art exists.
	import { Container, Rectangle, Text } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';

	const SLOTS = 6;
	const RUNGS: Record<number, string> = { 3: 'SC3', 4: 'SC4', 5: 'PG / RS', 6: '6TH' };
	const context = getContext();

	let count = $state(0);
	context.eventEmitter.subscribeOnMount({
		scatterMeterReset: () => (count = 0),
		scatterMeterUpdate: (e) => (count = Math.min(SLOTS, e.count)),
	});

	const S = SYMBOL_SIZE * 0.62;
	const GAP = S * 0.28;
	const layout = $derived(context.stateGameDerived.boardLayout());
	const vertical = $derived(context.stateLayoutDerived.layoutType() !== 'portrait');
	// desktop: left of the board, filling bottom-up; phone: above the board, left to right
	const slotAt = (i: number) =>
		vertical
			? {
					x: layout.x - layout.width / 2 - S * 1.6,
					y: layout.y + ((SLOTS - 1) / 2 - i) * (S + GAP),
				}
			: {
					x: layout.x + (i - (SLOTS - 1) / 2) * (S + GAP),
					y: layout.y - layout.height / 2 - S * 2.6,
				};
</script>

{#each Array.from({ length: SLOTS }) as _, i}
	{@const p = slotAt(i)}
	{@const n = i + 1}
	{@const filled = n <= count}
	<Container x={p.x} y={p.y}>
		<Rectangle
			anchor={0.5}
			width={S}
			height={S}
			borderRadius={S / 2}
			backgroundColor={filled ? 0xf2c14e : 0x1a1426}
			backgroundAlpha={filled ? 1 : 0.7}
			borderColor={RUNGS[n] ? 0xd9b54a : 0x6b5a8e}
			borderWidth={RUNGS[n] ? 2.5 : 1.5}
		/>
		{#if RUNGS[n]}
			<Text
				anchor={vertical ? { x: 1, y: 0.5 } : { x: 0.5, y: 0 }}
				x={vertical ? -S * 0.7 : 0}
				y={vertical ? 0 : S * 0.62}
				text={RUNGS[n]}
				style={{
					fill: filled ? 0xffe39a : 0xb9a8d8,
					fontSize: S * 0.34,
					fontWeight: '700',
					fontFamily: 'Arial',
				}}
			/>
		{/if}
	</Container>
{/each}
