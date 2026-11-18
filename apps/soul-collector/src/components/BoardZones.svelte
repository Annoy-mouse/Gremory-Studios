<script lang="ts" module>
	import type { MathPosition } from '../game/soulBoard';

	/**
	 * Why a cell opened. Each cause has its own look, so the player can tell what opened the board:
	 * cluster = the board's crack-open; blue = soft blue light reaching out from a Blue Soul;
	 * golden = a gold burst from the Golden Soul; heaven = light pouring down from above;
	 * hell = fire rising from below; all = the full grid (Heaven pours, Hell burns, together).
	 */
	export type UnlockKind = 'cluster' | 'blue' | 'golden' | 'heaven' | 'hell' | 'all';

	// Sent by the book handlers (unlock, soul GOLDEN, feature upgrades, freegame_trigger, ...).
	// Positions are [row, col], exactly as the math writes them. `from` is the soul that opened them.
	export type EmitterEventBoardZones =
		| { type: 'boardUnlockReset' }
		| { type: 'boardUnlock'; positions: MathPosition[]; kind?: UnlockKind; from?: MathPosition }
		| { type: 'boardUnlockAll' }
		// Earth Bound (math rev 5): only the Earth row is open
		| { type: 'boardEarthOnly' };
</script>

<script lang="ts">
	// The board's three zones and its locked / open positions (front-end brief, "The board"):
	//   Heaven rows 0-6: violet-gold glass tiles. Earth row 7: emerald-teal stone with a looping
	//   energy line. Hell rows 8-13: dark red obsidian. All 98 open: a gold rim glow around the grid.
	// Locked cells: a faint fog, with ghost souls drifting behind it in about a third of them. When a
	// cell opens its ghost is freed and rises away, so opening the board feels like freeing souls.
	// PLACEHOLDER LOOK: tiles, fog, ghosts and the unlock FX are drawn in code until the art exists.
	import { Container, Graphics, Rectangle } from 'pixi-svelte';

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
	const S = SYMBOL_SIZE;

	const TILE: Record<Zone, { fill: number; edge: number }> = {
		heaven: { fill: 0x5b3fa6, edge: 0xd9b54a },
		earth: { fill: 0x167a6c, edge: 0x6ff2d6 },
		hell: { fill: 0x3d0a0c, edge: 0x9c1f1a },
	};
	const CRACK: Record<Zone, number> = { heaven: 0xffd76a, earth: 0xbfffee, hell: 0xff6a1a };
	const GHOST: Record<Zone, number> = { heaven: 0xeee4ff, earth: 0xc8fff0, hell: 0xffc2b0 };
	const GAP = 2;
	const LINE_PERIOD_MS = 2400;
	const STAGGER_MS = 70; // Heaven pours row by row from the top, Hell burns row by row from the bottom
	const FX_MS: Record<Exclude<UnlockKind, 'all'>, number> = {
		cluster: 600,
		blue: 900,
		golden: 900,
		heaven: 900,
		hell: 900,
	};
	const FREED_MS = 1100;

	const cellX = (reel: number) => getSymbolX(reel) - S / 2;
	const cellY = (row: number) => row * S;
	const cx = (reel: number) => cellX(reel) + S / 2;
	const cy = (row: number) => cellY(row) + S / 2;
	const width = $derived(context.stateGameDerived.boardLayout().width);
	const height = $derived(context.stateGameDerived.boardLayout().height);

	// a fixed pseudo-random number per cell (0..1), so ghosts and cracks don't jump around
	const seed = (reel: number, row: number, k = 0) => {
		const x = Math.sin(reel * 127.1 + row * 311.7 + k * 74.7) * 43758.5453;
		return x - Math.floor(x);
	};
	const hasGhost = (reel: number, row: number) => seed(reel, row) < 0.36;

	type Fx = {
		reel: number;
		row: number;
		start: number;
		kind: Exclude<UnlockKind, 'all'>;
		from?: { reel: number; row: number };
	};
	let fx = $state<Fx[]>([]);
	let freed = $state<{ reel: number; row: number; start: number }[]>([]);
	let now = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			if (fx.length && fx.every((f) => t - f.start > FX_MS[f.kind])) fx = [];
			if (freed.length && freed.every((f) => t - f.start > FREED_MS)) freed = [];
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	const delayOf = (kind: Fx['kind'], row: number) =>
		kind === 'heaven' ? row * STAGGER_MS : kind === 'hell' ? (ROWS - 1 - row) * STAGGER_MS : 0;

	// The cells open at once (the handlers that follow rely on it); only their look is staggered: a
	// cell's tile shows when its light or fire reaches it.
	const open = (
		cells: { reel: number; row: number }[],
		kind: UnlockKind,
		from?: { reel: number; row: number },
	) => {
		const t0 = performance.now();
		const fresh = cells.filter(({ reel, row }) => !context.stateGameDerived.isUnlocked(reel, row));
		const added: Fx[] = [];
		const ghosts: { reel: number; row: number; start: number }[] = [];
		for (const c of fresh) {
			context.stateGame.unlocked[c.reel][c.row] = true;
			const k: Fx['kind'] = kind === 'all' ? (c.row <= EARTH_ROW ? 'heaven' : 'hell') : kind;
			const start = t0 + delayOf(k, c.row);
			added.push({ ...c, start, kind: k, from });
			if (hasGhost(c.reel, c.row)) ghosts.push({ ...c, start });
		}
		fx = [...fx, ...added];
		freed = [...freed, ...ghosts];
	};
	const waiting = (reel: number, row: number) =>
		fx.some((f) => f.reel === reel && f.row === row && f.start > now);

	context.eventEmitter.subscribeOnMount({
		boardUnlockReset: () => {
			context.stateGame.unlocked = openingMask();
			fx = [];
			freed = [];
		},
		boardUnlock: ({ positions, kind, from }) =>
			open(positions.map(fromMath), kind ?? 'cluster', from ? fromMath(from) : undefined),
		boardEarthOnly: () => {
			context.stateGame.unlocked = Array.from({ length: COLS }, () =>
				Array.from({ length: ROWS }, (_, row) => row === EARTH_ROW),
			);
			fx = [];
			freed = [];
		},
		boardUnlockAll: () => {
			const all = fullMask().flatMap((reel, r) => reel.map((_, row) => ({ reel: r, row })));
			open(all, 'all');
		},
	});

	const lineX = $derived(((now % LINE_PERIOD_MS) / LINE_PERIOD_MS) * (width + S) - S);
	const rimAlpha = $derived(0.65 + 0.35 * Math.sin(now / 400));
	// a soul wisp: a soft flame, round at the bottom, its tip flickering upward
	const wisp = (g: any, x: number, y: number, h: number, color: number, alpha: number, phase: number) => {
		const w = h * 0.42;
		const tipX = x + Math.sin(phase) * w * 0.35;
		g.circle(x, y + h * 0.12, w * 1.5).fill({ color, alpha: alpha * 0.25 });
		g.moveTo(x - w, y + h * 0.15)
			.quadraticCurveTo(x - w * 0.9, y - h * 0.25, tipX, y - h * 0.6)
			.quadraticCurveTo(x + w * 0.9, y - h * 0.25, x + w, y + h * 0.15)
			.arc(x, y + h * 0.15, w, 0, Math.PI)
			.closePath()
			.fill({ color, alpha });
		g.circle(x, y + h * 0.12, w * 0.45).fill({ color: 0xffffff, alpha: alpha * 0.8 });
	};
	const locked = (reel: number, row: number) => !context.stateGameDerived.isUnlocked(reel, row);
</script>

<Container>
	<!-- locked cells: ghosts drifting behind a faint fog -->
	<Graphics
		draw={(g) => {
			for (let reel = 0; reel < COLS; reel++)
				for (let row = 0; row < ROWS; row++) {
					if (!locked(reel, row) && !waiting(reel, row)) continue;
					if (hasGhost(reel, row)) {
						const k = seed(reel, row, 1) * Math.PI * 2;
						const x = cx(reel) + Math.sin(now / 1700 + k) * S * 0.14;
						const y = cy(row) + Math.cos(now / 2300 + k) * S * 0.1;
						const a = 0.28 + 0.14 * Math.sin(now / 900 + k * 2);
						const c = GHOST[zoneOf(row)];
						wisp(g, x, y, S * 0.5, c, a, now / 260 + k);
					}
					g.roundRect(cellX(reel) + GAP / 2, cellY(row) + GAP / 2, S - GAP, S - GAP, S * 0.12).fill({
						color: 0x0b0714,
						alpha: 0.28,
					});
				}
		}}
	/>

	{#each Array.from({ length: COLS }) as _, reel}
		{#each Array.from({ length: ROWS }) as __, row}
			{#if context.stateGameDerived.isUnlocked(reel, row) && !waiting(reel, row)}
				{@const zone = zoneOf(row)}
				<Rectangle
					x={cellX(reel) + GAP / 2}
					y={cellY(row) + GAP / 2}
					width={S - GAP}
					height={S - GAP}
					borderRadius={S * 0.12}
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
	{#if context.stateGameDerived.isUnlocked(Math.floor((lineX + S / 2) / S), EARTH_ROW)}
		<Rectangle
			x={Math.max(0, lineX)}
			y={cellY(EARTH_ROW) + S / 2 - 1.5}
			width={S}
			height={3}
			backgroundColor={0x9ffff0}
			backgroundAlpha={0.9}
			borderRadius={1.5}
		/>
	{/if}

	<!-- unlock FX, one look per cause -->
	{#if fx.length || freed.length}
		<Graphics
			draw={(g) => {
				for (const f of fx) {
					if (now < f.start) continue;
					const t = Math.min(1, (now - f.start) / FX_MS[f.kind]);
					const fade = 1 - t;
					const x0 = cellX(f.reel), y0 = cellY(f.row), mx = cx(f.reel), my = cy(f.row);
					const zone = zoneOf(f.row);
					switch (f.kind) {
						case 'cluster': {
							// the board cracks open: jagged lines out from the middle, then a flash
							g.roundRect(x0, y0, S, S, S * 0.12).fill({ color: CRACK[zone], alpha: 0.7 * fade });
							const reach = S * 0.55 * Math.min(1, t * 3);
							for (let i = 0; i < 4; i++) {
								const a = seed(f.reel, f.row, i + 2) * Math.PI * 2;
								const kink = (seed(f.reel, f.row, i + 9) - 0.5) * 0.9;
								g.moveTo(mx, my)
									.lineTo(mx + Math.cos(a + kink) * reach * 0.5, my + Math.sin(a + kink) * reach * 0.5)
									.lineTo(mx + Math.cos(a) * reach, my + Math.sin(a) * reach)
									.stroke({ color: 0xffffff, alpha: fade, width: 2 });
							}
							break;
						}
						case 'blue': {
							// soft blue light reaching from the Blue Soul to the cell
							const sx = f.from ? cx(f.from.reel) : mx, sy = f.from ? cy(f.from.row) : my;
							const reachT = Math.min(1, t / 0.45);
							const ex = sx + (mx - sx) * reachT, ey = sy + (my - sy) * reachT;
							g.moveTo(sx, sy).lineTo(ex, ey).stroke({ color: 0x8fd0ff, alpha: 0.35 * fade, width: 10 });
							g.moveTo(sx, sy).lineTo(ex, ey).stroke({ color: 0xd8f0ff, alpha: 0.9 * fade, width: 2.5 });
							if (t > 0.4)
								g.roundRect(x0, y0, S, S, S * 0.12).fill({ color: 0x5fb0ff, alpha: 0.6 * (1 - (t - 0.4) / 0.6) });
							break;
						}
						case 'golden': {
							// a gold burst from the Golden Soul: a ring and rays, the cells flash gold
							const sx = f.from ? cx(f.from.reel) : mx, sy = f.from ? cy(f.from.row) : my;
							const r = S * (0.3 + 2.4 * t);
							g.circle(sx, sy, r).stroke({ color: 0xffd54a, alpha: 0.8 * fade, width: 4 * fade + 1 });
							for (let i = 0; i < 8; i++) {
								const a = (i / 8) * Math.PI * 2 + t;
								g.moveTo(sx + Math.cos(a) * r * 0.4, sy + Math.sin(a) * r * 0.4)
									.lineTo(sx + Math.cos(a) * r, sy + Math.sin(a) * r)
									.stroke({ color: 0xfff0b0, alpha: 0.6 * fade, width: 2 });
							}
							g.roundRect(x0, y0, S, S, S * 0.12).fill({ color: 0xffd54a, alpha: 0.75 * fade });
							break;
						}
						case 'heaven': {
							// light pouring down from above into the cell
							const top = Math.min(0, y0 - S * 2);
							g.rect(mx - S * 0.32, top, S * 0.64, y0 + S - top).fill({ color: 0xfff3c0, alpha: 0.28 * fade });
							g.rect(mx - S * 0.1, top, S * 0.2, y0 + S - top).fill({ color: 0xffffff, alpha: 0.4 * fade });
							g.roundRect(x0, y0, S, S, S * 0.12).fill({ color: 0xffe9a0, alpha: 0.6 * fade });
							break;
						}
						case 'hell': {
							// fire rising up through the cell from below
							for (let i = 0; i < 3; i++) {
								const fxX = x0 + S * (0.22 + 0.28 * i);
								const flick = 0.75 + 0.25 * Math.sin(now / 60 + i * 2 + f.reel);
								const h = S * (0.7 + 0.6 * t) * flick * fade + S * 0.2;
								g.moveTo(fxX - S * 0.16, y0 + S)
									.quadraticCurveTo(fxX - S * 0.05, y0 + S - h * 0.6, fxX, y0 + S - h)
									.quadraticCurveTo(fxX + S * 0.05, y0 + S - h * 0.6, fxX + S * 0.16, y0 + S)
									.closePath()
									.fill({ color: i === 1 ? 0xffa531 : 0xff4a1a, alpha: 0.75 * fade });
							}
							for (let i = 0; i < 4; i++) {
								const ex = x0 + S * seed(f.reel, f.row, i + 20);
								g.circle(ex, y0 + S - S * 1.4 * t - i * S * 0.12, 1.8).fill({ color: 0xffc070, alpha: fade });
							}
							break;
						}
					}
				}
				// freed ghosts rise up out of their opened cells and fade
				for (const f of freed) {
					if (now < f.start) continue;
					const t = Math.min(1, (now - f.start) / FREED_MS);
					const x = cx(f.reel) + Math.sin(t * 6) * S * 0.08;
					const y = cy(f.row) - S * 0.9 * t;
					const c = GHOST[zoneOf(f.row)];
					const a = 0.75 * (1 - t);
					wisp(g, x, y, S * (0.5 + 0.15 * t), c, a, now / 120);
				}
			}}
		/>
	{/if}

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
