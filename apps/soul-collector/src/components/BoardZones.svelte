<script lang="ts" module>
	import type { MathPosition } from '../game/soulBoard';

	// Sent by the book handlers (unlock, soul GOLDEN, freegame_trigger with fullGrid, ...).
	// Positions are [row, col], exactly as the math writes them.
	export type EmitterEventBoardZones =
		| { type: 'boardUnlockReset' }
		| { type: 'boardUnlock'; positions: MathPosition[] }
		| { type: 'boardUnlockAll' };
</script>

<script lang="ts">
	// The board's three zones and its locked / open positions (front-end brief, "The board"):
	//   Heaven rows 0-6: violet-gold glass tiles. Earth row 7: emerald-teal stone with a looping
	//   energy line. Hell rows 8-13: dark red obsidian. Locked positions are fully transparent, so the
	//   background shows through. All 98 open: a gold rim glow around the whole grid.
	// PLACEHOLDER LOOK: tiles, line, rim and the unlock flash (FX_UNLOCK: gold feathers in Heaven,
	// ember sparks in Hell) are drawn in code until the tile art and FX exist.
	import { Container, Rectangle } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import { getSymbolX } from '../game/utils';
	import {
		COLS,
		ROWS,
		EARTH_ROW,
		fromMath,
		fullMask,
		openingMask,
		zoneOf,
		type Zone,
	} from '../game/soulBoard';

	const context = getContext();

	const TILE: Record<Zone, { fill: number; edge: number }> = {
		heaven: { fill: 0x5b3fa6, edge: 0xd9b54a },
		earth: { fill: 0x167a6c, edge: 0x6ff2d6 },
		hell: { fill: 0x3d0a0c, edge: 0x9c1f1a },
	};
	const FLASH: Record<Zone, number> = { heaven: 0xffd76a, earth: 0xffd76a, hell: 0xff6a1a };
	const GAP = 2;
	const FLASH_MS = 600;
	const LINE_PERIOD_MS = 2400;

	const cellX = (reel: number) => getSymbolX(reel) - SYMBOL_SIZE / 2;
	const cellY = (row: number) => row * SYMBOL_SIZE;
	const width = $derived(context.stateGameDerived.boardLayout().width);
	const height = $derived(context.stateGameDerived.boardLayout().height);

	// newly opened cells flash and fade; time drives the flash and the Earth energy line
	let flashes = $state<{ reel: number; row: number; start: number }[]>([]);
	let now = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			if (flashes.length && flashes.every((f) => t - f.start > FLASH_MS)) flashes = [];
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	const open = (cells: { reel: number; row: number }[]) => {
		const start = performance.now();
		const fresh = cells.filter(({ reel, row }) => !context.stateGameDerived.isUnlocked(reel, row));
		for (const { reel, row } of fresh) context.stateGame.unlocked[reel][row] = true;
		flashes = [...flashes, ...fresh.map((c) => ({ ...c, start }))];
	};

	context.eventEmitter.subscribeOnMount({
		boardUnlockReset: () => {
			context.stateGame.unlocked = openingMask();
			flashes = [];
		},
		boardUnlock: ({ positions }) => open(positions.map(fromMath)),
		boardUnlockAll: () => {
			const all = fullMask().flatMap((reel, r) => reel.map((_, row) => ({ reel: r, row })));
			open(all);
		},
	});

	const lineX = $derived(
		((now % LINE_PERIOD_MS) / LINE_PERIOD_MS) * (width + SYMBOL_SIZE) - SYMBOL_SIZE,
	);
	const rimAlpha = $derived(0.65 + 0.35 * Math.sin(now / 400));
</script>

<Container>
	{#each Array.from({ length: COLS }) as _, reel}
		{#each Array.from({ length: ROWS }) as __, row}
			{#if context.stateGameDerived.isUnlocked(reel, row)}
				{@const zone = zoneOf(row)}
				<Rectangle
					x={cellX(reel) + GAP / 2}
					y={cellY(row) + GAP / 2}
					width={SYMBOL_SIZE - GAP}
					height={SYMBOL_SIZE - GAP}
					borderRadius={SYMBOL_SIZE * 0.12}
					backgroundColor={TILE[zone].fill}
					backgroundAlpha={zone === 'hell' ? 0.85 : 0.6}
					borderColor={TILE[zone].edge}
					borderWidth={1.5}
					borderAlpha={0.8}
				/>
			{/if}
		{/each}
	{/each}

	<!-- Earth's looping energy line: only over open Earth tiles (locked cells stay see-through) -->
	{#if context.stateGameDerived.isUnlocked(Math.floor((lineX + SYMBOL_SIZE / 2) / SYMBOL_SIZE), EARTH_ROW)}
		<Rectangle
			x={Math.max(0, lineX)}
			y={cellY(EARTH_ROW) + SYMBOL_SIZE / 2 - 1.5}
			width={SYMBOL_SIZE}
			height={3}
			backgroundColor={0x9ffff0}
			backgroundAlpha={0.9}
			borderRadius={1.5}
		/>
	{/if}

	{#each flashes as f (`${f.reel}-${f.row}-${f.start}`)}
		{@const t = Math.min(1, (now - f.start) / FLASH_MS)}
		<Rectangle
			x={cellX(f.reel)}
			y={cellY(f.row)}
			width={SYMBOL_SIZE}
			height={SYMBOL_SIZE}
			borderRadius={SYMBOL_SIZE * 0.12}
			backgroundColor={FLASH[zoneOf(f.row)]}
			backgroundAlpha={0.8 * (1 - t)}
		/>
	{/each}

	{#if context.stateGameDerived.isFullGrid()}
		<Rectangle
			x={-4}
			y={-4}
			width={width + 8}
			height={height + 8}
			borderRadius={10}
			backgroundAlpha={0}
			borderColor={0xffd54a}
			borderWidth={4}
			borderAlpha={rimAlpha}
		/>
	{/if}
</Container>
