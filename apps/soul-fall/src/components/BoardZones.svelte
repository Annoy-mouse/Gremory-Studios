<script lang="ts" module>
	import type { MathPosition } from '../game/soulBoard';

	/**
	 * Why a cell opened. Each cause has its own look, so the player can tell what opened the board:
	 * cluster = the board's crack-open; blue = soft blue light reaching out from a Blue Soul;
	 * golden = a gold burst from the Golden Soul; heaven = light pouring down from above;
	 * hell = fire rising from below; all = the full grid (Heaven pours, Hell burns, together).
	 */
	export type UnlockKind = 'cluster' | 'blue' | 'golden' | 'heaven' | 'hell' | 'all' | 'seventh';

	// Sent by the book handlers (unlock, soul GOLDEN, feature upgrades, freegame_trigger, ...).
	// Positions are [row, col], exactly as the math writes them. `from` is the soul that opened them.
	export type EmitterEventBoardZones =
		| { type: 'boardUnlockReset' }
		// a gold burst on cells that are already open (a Scatter landing)
		| { type: 'scatterBurst'; positions: MathPosition[] }
		// gust: the ladder climb, so the fog is blown away harder (ZoneFog)
		| {
				type: 'boardUnlock';
				positions: MathPosition[];
				kind?: UnlockKind;
				from?: MathPosition;
				gust?: boolean;
		  }
		// columns 7 = the whole grid (Six to Heaven only), 6 = everything but the 7th column
		| { type: 'boardUnlockAll'; columns?: number; gust?: boolean }
		// Earth Bound: only the Earth row is open
		| { type: 'boardEarthOnly' }
		// A subtle tell that this round will trigger a feature (undefined clears it). Each feature has
		// its own: see OMEN in the component.
		| { type: 'boardOmen'; feature?: string };
</script>

<script lang="ts">
	// The board's three zones and its locked / open positions (front-end brief, "The board"):
	//   Heaven rows 0-6: violet-gold glass tiles. Earth row 7: emerald-teal stone with a looping
	//   energy line. Hell rows 8-13: dark red obsidian. All 98 open: a gold rim glow around the grid.
	// Locked cells have no frame. Heaven's and Hell's pictures are always under the board, veiled by
	// clouds (Heaven) and smoke (Hell) over the locked space (ZoneFog); each cell that opens burns a soft
	// hole in the veil, so the pictures show bit by bit and in full only once the whole board is open.
	// Lost souls wander the locked space, sinking into the fog and surfacing again, sometimes flaring into
	// a soul's colour as they graze the open board. When a cell opens a soul is freed and rises away.
	// Before a feature the souls give a subtle tell (OMEN).
	// PLACEHOLDER LOOK: tiles, fog, ghosts and the unlock FX are drawn in code until the art exists.
	import { Container, Graphics, Sprite } from 'pixi-svelte';
	import { soulSfx } from '../game/soulSfx';
	import { hasArt } from '../game/dropInArt';
	import ZoneFog from './ZoneFog.svelte';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import { getSymbolX } from '../game/utils';
	import {
		COLS,
		ROWS,
		EARTH_ROW,
		fromMath,
		fullMask,
		OPEN_COLS,
		openingMask,
	} from '../game/soulBoard';

	const context = getContext();
	const S = SYMBOL_SIZE;

	const STAGGER_MS = 70; // Heaven pours row by row from the top, Hell burns row by row from the bottom
	const FX_MS: Record<Exclude<UnlockKind, 'all' | 'seventh'>, number> = {
		cluster: 600,
		blue: 900,
		golden: 900,
		heaven: 900,
		hell: 900,
	};
	const FREED_MS = 1100;
	// A cell's frame arrives a little big and snaps into place: it is the frame that blows the fog away
	// (ZoneFog). On the ladder climb (gust) the snap is bigger.
	const POP_MS = 320;

	const cellX = (reel: number) => getSymbolX(reel) - S / 2;
	const cellY = (row: number) => row * S;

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
		kind: Exclude<UnlockKind, 'all' | 'seventh'>;
		from?: { reel: number; row: number };
		gust?: boolean; // the ladder climb: the fog is blown away harder
	};
	let fx = $state<Fx[]>([]);
	let freed = $state<{ reel: number; row: number; start: number }[]>([]);
	let now = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			// kept until the cell's effect has finished
			if (fx.length && fx.every((f) => t - f.start > Math.max(FX_MS[f.kind], POP_MS))) fx = [];
			if (freed.length && freed.every((f) => t - f.start > FREED_MS)) freed = [];
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	const SEVENTH_WAIT_MS = 1100;
	const delayOf = (kind: Fx['kind'], row: number) =>
		kind === 'heaven' ? row * STAGGER_MS : kind === 'hell' ? (ROWS - 1 - row) * STAGGER_MS : 0;

	// The cells open at once (the handlers that follow rely on it); only their look is staggered: a
	// cell's tile shows when its light or fire reaches it.
	const open = (
		cells: { reel: number; row: number }[],
		kind: UnlockKind,
		from?: { reel: number; row: number },
		gust = false,
	) => {
		const t0 = performance.now();
		const fresh = cells.filter(({ reel, row }) => !context.stateGameDerived.isUnlocked(reel, row));
		const added: Fx[] = [];
		const ghosts: { reel: number; row: number; start: number }[] = [];
		for (const c of fresh) {
			context.stateGame.unlocked[c.reel][c.row] = true;
			const k: Fx['kind'] =
				kind === 'seventh'
					? 'golden'
					: kind === 'all'
						? c.row <= EARTH_ROW
							? 'heaven'
							: 'hell'
						: kind;
			// the 7th column waits for the rest of the grid, then runs down the column cell by cell
			const start =
				t0 + (kind === 'seventh' ? SEVENTH_WAIT_MS + c.row * STAGGER_MS : delayOf(k, c.row));
			added.push({ ...c, start, kind: k, from, gust });
			if (hasGhost(c.reel, c.row)) ghosts.push({ ...c, start });
		}
		fx = [...fx, ...added];
		freed = [...freed, ...ghosts];
	};
	// open, as far as the look goes: a cell waiting for its light or fire to reach it is still shut
	const shownOpen = (reel: number, row: number) =>
		context.stateGameDerived.isUnlocked(reel, row) && !waiting(reel, row);

	const waiting = (reel: number, row: number) =>
		fx.some((f) => f.reel === reel && f.row === row && f.start > now);
	const fxAt = (reel: number, row: number) => fx.find((f) => f.reel === reel && f.row === row);
	const gustAt = (reel: number, row: number) => !!fxAt(reel, row)?.gust;

	context.eventEmitter.subscribeOnMount({
		scatterBurst: ({ positions }) => {
			const start = performance.now();
			fx = [
				...fx,
				...positions.map(fromMath).map((c) => ({ ...c, start, kind: 'golden' as const })),
			];
		},
		boardUnlockReset: () => {
			context.stateGame.unlocked = openingMask();
			fx = [];
			freed = [];
		},
		boardUnlock: ({ positions, kind, from, gust }) => {
			if (kind === 'heaven' || kind === 'hell') soulSfx('gates_open');
			open(positions.map(fromMath), kind ?? 'cluster', from ? fromMath(from) : undefined, gust);
		},
		boardOmen: () => {
			// the feature tell (OMEN) is not drawn any more; the event is still sent by the book handlers
		},
		boardEarthOnly: () => {
			context.stateGame.unlocked = Array.from({ length: COLS }, (_, reel) =>
				Array.from({ length: ROWS }, (_, row) => reel < OPEN_COLS && row === EARTH_ROW),
			);
			fx = [];
			freed = [];
		},
		boardUnlockAll: ({ columns, gust }) => {
			soulSfx('gates_open');
			const cols = columns ?? OPEN_COLS;
			const cells = (lo: number, hi: number) =>
				fullMask()
					.flatMap((reel, r) => reel.map((_, row) => ({ reel: r, row })))
					.filter((c) => c.reel >= lo && c.reel < hi);
			open(cells(0, Math.min(cols, OPEN_COLS)), 'all', undefined, gust);
			// Six to Heaven: the 7th column is the surprise. It opens last, in gold, top to bottom.
			if (cols > OPEN_COLS) open(cells(OPEN_COLS, cols), 'seventh', undefined, gust);
		},
	});
</script>

<Container>
	<!-- the feature's picture (Heaven's for Pearly Gates, Hell's for River Styx) is the full-screen
	     background now (Background.svelte), not a box under the board -->

	<!-- the veil: clouds over Heaven, smoke over Hell, a soft hole burnt for every open cell -->
	<ZoneFog isOpen={shownOpen} gustAt={gustAt} />

	<!-- no lost souls wandering the locked space: nothing floats on a resting board (Jessica, 2026-12-09) -->

	<!-- the Earth portal (drop-in art, dropInArt.ts): a strip along the Earth row, long side up on the
	     sideways board (where the row runs down the screen), turned on the upright board -->
	{#if hasArt('earth.portal')}
		{@const cols = context.stateGameDerived.isUnlocked(COLS - 1, EARTH_ROW) ? COLS : OPEN_COLS}
		<Container x={cellX(0) + (cols * S) / 2} y={cellY(EARTH_ROW) + S / 2} rotation={Math.PI / 2}>
			<Sprite key="earth.portal" anchor={0.5} width={S} height={cols * S} alpha={0.9} />
		</Container>
	{/if}

	<!-- open cells have no tile or frame: the symbols sit straight on the art (Jessica, 2026-12-09) -->

	<!-- unlock FX, one look per cause -->
	{#if fx.length || freed.length}
		<Graphics
			draw={() => {
				for (const f of fx) {
					if (now < f.start) continue;
					switch (f.kind) {
						case 'cluster':
							// no yellow square or crack lines per cell (Jessica, 2026-12-10): the fog opening is the effect
							break;
						case 'blue':
							// no blue square on the cell either (Jessica, 2026-12-10)
							break;
						case 'golden':
						case 'heaven':
						case 'hell':
							// no square flash per cell (it drew a grid over the board as a feature opened:
							// Jessica, 2026-12-10); the fog blowing open (ZoneFog) is the whole effect
							break;
					}
				}
			}}
		/>
	{/if}

	<!-- no gold rim round the full grid (Jessica, 2026-12-09) -->
</Container>
