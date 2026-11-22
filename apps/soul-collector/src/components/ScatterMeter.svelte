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
	import { onMount } from 'svelte';
	import { Container, Rectangle, Sprite, Text } from 'pixi-svelte';
	import { hasArt } from '../game/dropInArt';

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

	// anticipation (change list item 6): the next slot throbs and a caption says what one more brings
	const NEXT: Record<number, string> = {
		2: 'ONE MORE SOUL!',
		3: 'ONE MORE: SOUL COLLECT 4',
		4: 'ONE MORE: PEARLY GATES / RIVER STYX',
		5: 'ONE MORE: SIX TO HEAVEN',
	};
	const waiting = $derived(
		!context.stateGame.featureActive && context.stateGame.anticipation >= 2 && count < SLOTS,
	);
	let t = $state(0);
	onMount(() => {
		let frame = requestAnimationFrame(function tick(now) {
			t = now / 1000;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
	const beat = $derived(0.5 + 0.5 * Math.sin(t * Math.PI * (2 + count * 0.6)));

	// the honest near miss: when a wait ends on 5 Scatters (the feature starts, or ends, without the
	// 6th), the Six to Heaven slot keeps glowing for a beat and fades instead of vanishing at once.
	// The math already decided; the screen just doesn't hurry past it.
	const NEAR_MISS_MS = 1800;
	let nearMissAt = $state(-1e9);
	let wasWaiting = false;
	let wasFeature = false;
	$effect(() => {
		const w = waiting;
		const f = context.stateGame.featureActive;
		if (count === SLOTS - 1 && ((wasWaiting && !w) || (wasFeature && !f)))
			nearMissAt = performance.now();
		wasWaiting = w;
		wasFeature = f;
	});
	const nearMiss = $derived(waiting ? 0 : Math.max(0, 1 - (t * 1000 - nearMissAt) / NEAR_MISS_MS));

	const S = SYMBOL_SIZE * 0.62;
	const GAP = S * 0.28;
	const layout = $derived(context.stateGameDerived.boardLayout());
	const vertical = $derived(context.stateLayoutDerived.layoutType() !== 'portrait');
	// desktop: left of the board, filling bottom-up; phone: above the board, left to right
	const rows = $derived(context.stateGameDerived.viewRows());
	const viewTopY = $derived(layout.y - layout.height / 2 + rows.top * SYMBOL_SIZE);
	const viewMidY = $derived(
		layout.y - layout.height / 2 + ((rows.top + rows.bottom + 1) / 2) * SYMBOL_SIZE,
	);
	// the portal board (wide screens): the camera turns the board, so "above the top open row" in board
	// space is the screen's left; the slots run along the columns (bottom-up on screen) and turn upright
	const portal = $derived(context.stateGameDerived.portal());
	const upright = $derived(context.stateGameDerived.uprightTurn());
	const slotAt = (i: number) =>
		portal
			? {
					x: layout.x - SYMBOL_SIZE / 2 + (i - (SLOTS - 1) / 2) * (S + GAP),
					y: viewTopY - S * 1.9,
				}
			: vertical
				? {
						x: layout.x - layout.width / 2 - S * 1.6,
						// beside the rows in view (the camera zooms in on them in the base game)
						y: viewMidY + ((SLOTS - 1) / 2 - i) * (S + GAP),
					}
				: {
						// above the top open row, centred on the six columns
						x: layout.x - SYMBOL_SIZE / 2 + (i - (SLOTS - 1) / 2) * (S + GAP),
						y: viewTopY - S * 1.9,
					};
</script>

<!-- hidden in a feature: fully lit there, it says nothing -->
{#each context.stateGame.featureActive ? [] : Array.from({ length: SLOTS }) as _, i}
	{@const p = slotAt(i)}
	{@const n = i + 1}
	{@const filled = n <= count}
	{@const next = waiting && n === count + 1}
	{@const missed = !next && n === SLOTS && nearMiss > 0}
	<Container
		x={p.x}
		y={p.y}
		rotation={upright}
		scale={next ? 1 + 0.18 * beat : missed ? 1 + 0.15 * nearMiss : 1}
	>
		{#if missed}
			<Rectangle
				anchor={0.5}
				width={S * 1.9}
				height={S * 1.9}
				borderRadius={S * 0.95}
				backgroundColor={0xffd54a}
				backgroundAlpha={0.5 * nearMiss * (0.7 + 0.3 * beat)}
			/>
		{/if}
		{#if next}
			<Rectangle
				anchor={0.5}
				width={S * 1.7}
				height={S * 1.7}
				borderRadius={S * 0.85}
				backgroundColor={0xffd54a}
				backgroundAlpha={0.18 + 0.3 * beat}
			/>
		{/if}
		{#if hasArt(filled ? 'meter.lit' : 'meter.empty')}
			<!-- drop-in art (dropInArt.ts) -->
			<Sprite key={filled ? 'meter.lit' : 'meter.empty'} anchor={0.5} width={S} height={S} />
		{:else}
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
		{/if}
		{#if next || missed}
			<Text
				anchor={0.5}
				alpha={next ? 1 : nearMiss}
				text="?"
				style={{ fill: 0xffe39a, fontSize: S * 0.62, fontWeight: '900', fontFamily: 'Arial' }}
			/>
		{/if}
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

{#if waiting}
	{@const top = vertical
		? slotAt(SLOTS - 1)
		: { x: slotAt(0).x + (slotAt(SLOTS - 1).x - slotAt(0).x) / 2, y: slotAt(0).y }}
	<Container x={top.x} y={top.y} rotation={upright}>
		<Text
			anchor={0.5}
			y={vertical ? -S * 1.3 : -S * 1.5}
			scale={1 + 0.06 * beat}
			text={NEXT[count] ?? ''}
			style={{
				fill: 0xffe39a,
				fontSize: S * 0.42,
				fontWeight: '900',
				fontFamily: 'Arial',
				stroke: { color: 0x2a1446, width: 4 },
				align: 'center',
				wordWrap: true,
				wordWrapWidth: vertical ? S * 3.4 : S * 9,
			}}
		/>
	</Container>
{/if}
