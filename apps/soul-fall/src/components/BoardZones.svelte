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
		// haul: the ladder climb's heavy chains (slower, thicker) on the portal board
		| {
				type: 'boardUnlock';
				positions: MathPosition[];
				kind?: UnlockKind;
				from?: MathPosition;
				haul?: boolean;
		  }
		// columns 7 = the whole grid (Six to Heaven only), 6 = everything but the 7th column
		| { type: 'boardUnlockAll'; columns?: number }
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
	import { BaseSprite, Container, Graphics, Rectangle, Sprite } from 'pixi-svelte';
	import { Tween } from 'svelte/motion';
	import { cubicOut } from 'svelte/easing';
	import { soulSfx } from '../game/soulSfx';
	import { hasArt } from '../game/dropInArt';
	import ZoneFog, { VEIL_END_FADE } from './ZoneFog.svelte';
	import * as PIXI from 'pixi.js';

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
		zoneOf,
		type Zone,
	} from '../game/soulBoard';

	const context = getContext();
	const S = SYMBOL_SIZE;

	const TILE: Record<Zone, { fill: number; edge: number }> = {
		heaven: { fill: 0x5b3fa6, edge: 0xd9b54a },
		earth: { fill: 0x167a6c, edge: 0x6ff2d6 },
		// near-black, so the red symbols (A, the demon, the red book) stand out on it
		hell: { fill: 0x1a0507, edge: 0x9c1f1a },
	};
	// how much an open tile tints the picture under it (raise it if symbols get hard to read on the art)
	const TILE_OVER_PICTURE: Record<Zone, number> = { heaven: 0.32, earth: 0.6, hell: 0.5 };
	const CRACK: Record<Zone, number> = { heaven: 0xffd76a, earth: 0xbfffee, hell: 0xff6a1a };
	const GHOST: Record<Zone, number> = { heaven: 0xeee4ff, earth: 0xc8fff0, hell: 0xffc2b0 };
	const GAP = 2;
	const LINE_PERIOD_MS = 2400;
	const STAGGER_MS = 70; // Heaven pours row by row from the top, Hell burns row by row from the bottom
	const FX_MS: Record<Exclude<UnlockKind, 'all' | 'seventh'>, number> = {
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

	// the lost souls wandering the locked space
	const WANDERERS = 9; // few enough to read as spirits, not dust
	const TEASE = [0x4aa8ff, 0xb07cff, 0xffd54a, 0x4ade80]; // Blue, Hourglass, Golden, Green
	// The tell for each feature, shown from the deal until the feature starts. `count` souls pulse in
	// turn in `color` (3 for Soul Collect 3, 4 for Soul Collect 4 ...); `pull` leans every soul toward
	// Heaven (-1) or Hell (+1).
	const OMEN: Record<string, { color: number; count: number; pull?: number }> = {
		SOUL_COLLECT_3: { color: 0xffd54a, count: 3 },
		SOUL_COLLECT_4: { color: 0xffd54a, count: 4 },
		PEARLY_GATES: { color: 0xffe9a0, count: 5, pull: -1 },
		RIVER_STYX: { color: 0xff6a3a, count: 5, pull: 1 },
		SIX_TO_HEAVEN: { color: 0xffffff, count: 6, pull: -1 },
	};
	let omen = $state<{ feature: string; start: number } | undefined>();

	type Fx = {
		reel: number;
		row: number;
		start: number;
		kind: Exclude<UnlockKind, 'all' | 'seventh'>;
		from?: { reel: number; row: number };
		haul?: boolean; // the ladder climb: heavy chains
	};
	let fx = $state<Fx[]>([]);
	let freed = $state<{ reel: number; row: number; start: number }[]>([]);
	let now = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			// kept until the cell's effect (and on the portal board its chain) has finished
			if (
				fx.length &&
				fx.every(
					(f) =>
						t - f.start >
						Math.max(FX_MS[f.kind], portal ? (f.haul ? HAUL_OUT_MS : CHAIN_OUT_MS) : 0),
				)
			)
				fx = [];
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
		haul = false,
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
			added.push({ ...c, start, kind: k, from, haul });
			if (hasGhost(c.reel, c.row)) ghosts.push({ ...c, start });
		}
		fx = [...fx, ...added];
		freed = [...freed, ...ghosts];
	};
	// how many columns (6, or 7 in Six to Heaven) have every cell of a zone open; 0 = the zone isn't fully open
	const zoneCols = (rowFrom: number, rowTo: number) => {
		const open = (reel: number) => {
			for (let row = rowFrom; row < rowTo; row++)
				if (!context.stateGameDerived.isUnlocked(reel, row) || waiting(reel, row)) return false;
			return true;
		};
		for (let reel = 0; reel < OPEN_COLS; reel++) if (!open(reel)) return 0;
		return open(OPEN_COLS) ? COLS : OPEN_COLS;
	};
	const heavenCols = $derived(zoneCols(0, EARTH_ROW));
	const hellCols = $derived(zoneCols(EARTH_ROW + 1, ROWS));
	// open, as far as the look goes: a cell waiting for its light or fire to reach it is still shut
	const shownOpen = (reel: number, row: number) =>
		context.stateGameDerived.isUnlocked(reel, row) && !waiting(reel, row);
	// The pictures are always there under the veil, six columns wide. The 7th column has no veil (it is
	// the Six to Heaven surprise), so a picture only widens over it once that zone's part of the column
	// has opened.
	const seventhShown = (rowFrom: number, rowTo: number) => {
		for (let row = rowFrom; row < rowTo; row++) if (!shownOpen(COLS - 1, row)) return false;
		return true;
	};
	// the pictures fade out over the board's far ends like the veil over them, so they never end in a
	// hard line either (a thin top-to-bottom strip, stretched across the board)
	const pictureFade = (() => {
		const px = 24;
		const c = document.createElement('canvas');
		c.width = 2;
		c.height = ROWS * px;
		const g2 = c.getContext('2d')!;
		const end = VEIL_END_FADE * px;
		const grad = g2.createLinearGradient(0, 0, 0, c.height);
		const stop = end / c.height;
		grad.addColorStop(0, '#000');
		grad.addColorStop(stop * 0.4, '#555');
		grad.addColorStop(stop, '#fff');
		grad.addColorStop(1 - stop, '#fff');
		grad.addColorStop(1 - stop * 0.4, '#555');
		grad.addColorStop(1, '#000');
		g2.fillStyle = grad;
		g2.fillRect(0, 0, 2, c.height);
		return PIXI.Texture.from(c);
	})();
	// Each zone's picture belongs to its own feature: Heaven's (the Pearly Gates) shows only during
	// Pearly Gates and Hell's (the River Styx) only during River Styx. It fades in when the feature starts
	// (or a late Scatter upgrades into it) and out when the feature ends.
	const PICTURE_FADE_MS = 700;
	const featureIs = (name: string) =>
		context.stateGame.featureActive && context.stateGame.feature === name;
	const heavenShown = new Tween(0, { duration: PICTURE_FADE_MS, easing: cubicOut });
	const hellShown = new Tween(0, { duration: PICTURE_FADE_MS, easing: cubicOut });
	$effect(() => {
		heavenShown.target = featureIs('PEARLY_GATES') ? 1 : 0;
	});
	$effect(() => {
		hellShown.target = featureIs('RIVER_STYX') ? 1 : 0;
	});
	// an open tile over no picture is a little more solid, so it still reads as a tile
	const TILE_NO_PICTURE = 0.6;
	const tileAlpha = (zone: Zone) => {
		const shown = zone === 'heaven' ? heavenShown.current : zone === 'hell' ? hellShown.current : 0;
		const over =
			(zone === 'heaven' && heavenCols) || (zone === 'hell' && hellCols)
				? 0.22
				: TILE_OVER_PICTURE[zone];
		return TILE_NO_PICTURE + (over - TILE_NO_PICTURE) * shown;
	};
	const heavenPictureCols = $derived(seventhShown(0, EARTH_ROW) ? COLS : OPEN_COLS);
	const hellPictureCols = $derived(seventhShown(EARTH_ROW + 1, ROWS) ? COLS : OPEN_COLS);

	const waiting = (reel: number, row: number) =>
		fx.some((f) => f.reel === reel && f.row === row && f.start > now);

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
		boardUnlock: ({ positions, kind, from, haul }) => {
			if (kind === 'heaven' || kind === 'hell') soulSfx('gates_open');
			if (haul && portal) soulSfx('chain_yank');
			open(positions.map(fromMath), kind ?? 'cluster', from ? fromMath(from) : undefined, haul);
		},
		boardOmen: ({ feature }) => {
			omen = feature && OMEN[feature] ? { feature, start: performance.now() } : undefined;
		},
		boardEarthOnly: () => {
			context.stateGame.unlocked = Array.from({ length: COLS }, (_, reel) =>
				Array.from({ length: ROWS }, (_, row) => reel < OPEN_COLS && row === EARTH_ROW),
			);
			fx = [];
			freed = [];
		},
		boardUnlockAll: ({ columns }) => {
			soulSfx('gates_open');
			const cols = columns ?? OPEN_COLS;
			const cells = (lo: number, hi: number) =>
				fullMask()
					.flatMap((reel, r) => reel.map((_, row) => ({ reel: r, row })))
					.filter((c) => c.reel >= lo && c.reel < hi);
			open(cells(0, Math.min(cols, OPEN_COLS)), 'all');
			// Six to Heaven: the 7th column is the surprise. It opens last, in gold, top to bottom.
			if (cols > OPEN_COLS) open(cells(OPEN_COLS, cols), 'seventh');
		},
	});

	const lineX = $derived(((now % LINE_PERIOD_MS) / LINE_PERIOD_MS) * (width + S) - S);
	const rimAlpha = $derived(0.65 + 0.35 * Math.sin(now / 400));
	// a soul wisp: a soft flame, round at the bottom, its tip flickering upward
	// The portal board's chains (wide screens): each cell that opens is pulled open by a chain from its
	// side of the screen. Heaven's chains (gold) come from the left, Hell's (iron, glowing red) from the
	// right: the chain shoots in, hooks the cell, then yanks back as the cell opens. Earth row cells open
	// from the portal itself. PLACEHOLDER LOOK: links drawn in code until the chain art exists.
	const CHAIN_IN_MS = 260; // shoots in, ending as the cell's own effect starts
	const CHAIN_OUT_MS = 520; // yanks back
	// the ladder climb's haul: heavier chains, a strain before the yank
	const HAUL_IN_MS = 420;
	const HAUL_OUT_MS = 1100;
	const LINK = S * 0.2;
	const chain = (
		g: any,
		edgeY: number,
		tipY: number,
		x: number,
		hell: boolean,
		alpha: number,
		heavy = false,
	) => {
		const dir = Math.sign(tipY - edgeY) || 1;
		const n = Math.floor(Math.abs(tipY - edgeY) / LINK);
		const color = hell ? 0x8a2f1c : 0xe8c46a;
		const glow = hell ? 0xff5a2a : 0xfff0b0;
		// drop-in art (dropInArt.ts): one link picture, drawn flat and squeezed edge-on in turn
		const linkArt = context.stateApp.loadedAssets?.[hell ? 'chain.hell' : 'chain.heaven'] as any;
		const hookArt = context.stateApp.loadedAssets?.['chain.hook'] as any;
		for (let i = 0; i <= n; i++) {
			const y = tipY - dir * i * LINK;
			// links alternate: one seen flat, the next edge-on
			const flat = i % 2 === 0;
			const w = (flat ? S * 0.16 : S * 0.05) * (heavy ? 1.6 : 1);
			if (linkArt) {
				g.setFillStyle({ alpha });
				g.texture(linkArt, 0xffffff, x - w / 2, y - LINK * 0.62, w, LINK * 1.24);
				continue;
			}
			g.roundRect(x - w / 2, y - LINK * 0.62, w, LINK * 1.24, w / 2).stroke({
				color: glow,
				width: heavy ? 9 : 5,
				alpha: alpha * 0.18,
			});
			g.roundRect(x - w / 2, y - LINK * 0.62, w, LINK * 1.24, w / 2).stroke({
				color,
				width: heavy ? 4 : 2.5,
				alpha,
			});
		}
		// the hook on the cell
		if (hookArt) {
			const hs = S * 0.2 * (heavy ? 1.4 : 1);
			g.setFillStyle({ alpha });
			g.texture(hookArt, 0xffffff, x - hs / 2, tipY - hs / 2, hs, hs);
		} else g.circle(x, tipY, S * 0.09).stroke({ color: glow, width: 3, alpha });
	};

	// On the portal board (wide screens) the camera turns the board a quarter turn, so "up on screen" is
	// +x in board space: the wisp is drawn turned to match, so its tip still flickers upward on screen.
	const portal = $derived(context.stateGameDerived.portal());
	const wisp = (
		g: any,
		x: number,
		y: number,
		h: number,
		color: number,
		alpha: number,
		phase: number,
	) => {
		const w = h * 0.42;
		// (dx, dy) in the wisp's upright frame -> board space
		const T = (dx: number, dy: number): [number, number] =>
			portal ? [x - dy, y + dx] : [x + dx, y + dy];
		const turn = portal ? Math.PI / 2 : 0;
		const sway = Math.sin(phase) * w * 0.35;
		g.circle(...T(0, h * 0.12), w * 1.5).fill({ color, alpha: alpha * 0.25 });
		g.moveTo(...T(-w, h * 0.15))
			.quadraticCurveTo(...T(-w * 0.9, -h * 0.25), ...T(sway, -h * 0.6))
			.quadraticCurveTo(...T(w * 0.9, -h * 0.25), ...T(w, h * 0.15))
			.arc(...T(0, h * 0.15), w, turn, turn + Math.PI)
			.closePath()
			.fill({ color, alpha });
		g.circle(...T(0, h * 0.12), w * 0.45).fill({ color: 0xffffff, alpha: alpha * 0.8 });
	};
	// The lost souls are Jessica's painted souls (assets.ts `soul.wanderBlue` / `soul.wanderGold`): the
	// blue one wanders, the gold one shows when a soul flares gold (the Golden tease, a gold tell). Other
	// colours tint the blue soul toward that colour until those souls have art of their own. Falls back to
	// the drawn wisp if the pictures haven't loaded.
	const GOLDS = new Set([0xffd54a, 0xffe9a0]);
	const lighten = (color: number, k: number) => {
		const ch = (shift: number) => {
			const c = (color >> shift) & 0xff;
			return Math.round(c + (255 - c) * k) << shift;
		};
		return ch(16) | ch(8) | ch(0);
	};
	const soul = (
		g: any,
		x: number,
		y: number,
		h: number,
		color: number,
		alpha: number,
		phase: number,
		plain = false,
	) => {
		const gold = GOLDS.has(color);
		const tex = context.stateApp.loadedAssets?.[
			gold ? 'soul.wanderGold' : 'soul.wanderBlue'
		] as any;
		if (!tex) return wisp(g, x, y, h, color, alpha, phase);
		// the painted body sits a little below the picture's middle (its tail rises above it)
		const D = h * 1.9;
		const bob = Math.sin(phase * 0.35) * h * 0.04;
		const tint = gold || plain ? 0xffffff : lighten(color, 0.55);
		g.save();
		g.translateTransform(x, y + bob);
		if (portal) g.rotateTransform(Math.PI / 2); // upright on screen on the sideways board
		g.setFillStyle({ alpha });
		g.texture(tex, tint, -D / 2, -D * 0.625, D, D);
		g.restore();
	};
	const locked = (reel: number, row: number) => !context.stateGameDerived.isUnlocked(reel, row);
</script>

<Container>
	<!-- PLACEHOLDER zone pictures: under the board only during their own feature (Pearly Gates: Heaven,
	     River Styx: Hell), veiled by ZoneFog until their cells open. Heaven is dimmed: Blue Souls have to
	     read against the sky. -->
	<Container>
		{#if portal}
			<!-- the portal board turns the board: each picture turns back upright -->
			<Container
				x={(heavenPictureCols * S) / 2}
				y={(EARTH_ROW * S) / 2}
				rotation={context.stateGameDerived.uprightTurn()}
			>
				<Sprite
					key={hasArt('zone.heavenWide') ? 'zone.heavenWide' : 'zone.heaven'}
					anchor={0.5}
					width={EARTH_ROW * S}
					height={heavenPictureCols * S}
					alpha={0.55 * heavenShown.current}
				/>
			</Container>
			<Container
				x={(hellPictureCols * S) / 2}
				y={cellY(EARTH_ROW + 1) + ((ROWS - EARTH_ROW - 1) * S) / 2}
				rotation={context.stateGameDerived.uprightTurn()}
			>
				<Sprite
					key="zone.hell"
					anchor={0.5}
					width={(ROWS - EARTH_ROW - 1) * S}
					height={hellPictureCols * S}
					alpha={0.7 * hellShown.current}
				/>
			</Container>
		{:else}
			<Sprite
				key="zone.heaven"
				x={0}
				y={0}
				width={heavenPictureCols * S}
				height={EARTH_ROW * S}
				alpha={0.55 * heavenShown.current}
			/>
			<Sprite
				key="zone.hell"
				x={0}
				y={cellY(EARTH_ROW + 1)}
				width={hellPictureCols * S}
				height={(ROWS - EARTH_ROW - 1) * S}
				alpha={0.7 * hellShown.current}
			/>
		{/if}
		<BaseSprite
			texture={pictureFade}
			x={-S * 2}
			y={0}
			width={(COLS + 4) * S}
			height={ROWS * S}
			isMask
		/>
	</Container>

	<!-- the veil: clouds over Heaven, smoke over Hell, a soft hole burnt for every open cell -->
	<ZoneFog isOpen={shownOpen} />

	<!-- the locked space: no frames. Lost souls (Jessica's blue soul) wander through it, sinking into the
	     fog and surfacing again; now and then one flares into a soul's colour as it grazes the open board
	     (a tease), turning into the gold soul for a Golden tease. -->
	<Graphics
		draw={(g) => {
			const om = omen ? Math.min(1, (now - omen.start) / 1800) : 0;
			const tell = omen ? OMEN[omen.feature] : undefined;
			for (let i = 0; i < WANDERERS; i++) {
				const a1 = seed(i, 31) * 6.28,
					a2 = seed(i, 32) * 6.28,
					a3 = seed(i, 33) * 6.28;
				const sp = 0.6 + 0.8 * seed(i, 34);
				// a slow, never-repeating drift over the whole board, a little past its edges
				let x =
					width *
					(0.5 + 0.42 * Math.sin((now / 9000) * sp + a1) + 0.14 * Math.sin((now / 3700) * sp + a2));
				let y =
					height *
					(0.5 + 0.44 * Math.sin((now / 11000) * sp + a2) + 0.1 * Math.sin((now / 4300) * sp + a3));
				// the tell for Pearly Gates / River Styx / Six to Heaven: the souls lean toward that zone
				if (tell?.pull) y += tell.pull * S * 1.6 * om;
				const reel = Math.floor(x / S),
					row = Math.max(0, Math.min(ROWS - 1, Math.floor(y / S)));
				const inBoard = reel >= 0 && reel < COLS && y >= 0 && y < height;
				const overOpen = inBoard && !locked(reel, row);
				let color = GHOST[zoneOf(row)];
				let alpha = 0.3 + 0.12 * Math.sin(now / 900 + a1 * 2);
				let size = S * 0.5;
				// depth: over the fog a soul slowly sinks into it (dim, a little smaller) and surfaces again
				if (!overOpen) {
					const depth = 0.5 + 0.5 * Math.sin((now / 6500) * sp + a3 * 2);
					alpha *= 0.2 + 0.8 * depth;
					size *= 0.85 + 0.15 * depth;
				}

				// the tease: every so often a soul flares into a soul colour for a moment
				const period = 9000 + 7000 * seed(i, 35);
				const cycle = Math.floor((now + a3 * 3000) / period);
				const t = ((now + a3 * 3000) % period) / 1900;
				if (t < 1) {
					const k = Math.sin(t * Math.PI);
					color = TEASE[(cycle + i) % TEASE.length];
					alpha += 0.4 * k;
					size *= 1 + 0.25 * k;
				} else if (overOpen) {
					alpha *= 0.45; // under an open tile it fades back
				}

				// the tell for a coming feature
				if (tell) {
					if (i < tell.count) {
						// that many souls pulse in turn, one after another
						const beat = ((now - omen!.start) / 520 - i) % (tell.count + 2);
						if (beat >= 0 && beat < 1) {
							const k = Math.sin(beat * Math.PI);
							color = tell.color;
							alpha += 0.45 * k;
							size *= 1 + 0.3 * k;
						}
					}
				}
				soul(
					g,
					x,
					y,
					size,
					color,
					Math.min(0.95, alpha),
					now / 260 + a1,
					color === GHOST[zoneOf(row)],
				);
			}
		}}
	/>

	<!-- the portal board's chains: one per opening Heaven or Hell cell -->
	{#if portal}
		<Graphics
			draw={(g) => {
				// the screen's edges in board space: past the board's top (left) and bottom (right)
				const heavenEdge = -S * 3;
				const hellEdge = ROWS * S + S * 3;
				let drawn = 0;
				for (let i = fx.length - 1; i >= 0 && drawn < 40; i--) {
					const f = fx[i];
					if (f.row === EARTH_ROW) continue;
					const dt = now - f.start;
					const inMs = f.haul ? HAUL_IN_MS : CHAIN_IN_MS;
					const outMs = f.haul ? HAUL_OUT_MS : CHAIN_OUT_MS;
					if (dt < -inMs || dt > outMs) continue;
					const hell = f.row > EARTH_ROW;
					const edge = hell ? hellEdge : heavenEdge;
					// the cell's near edge: its side facing the chain's screen edge
					const hook = hell ? cellY(f.row) + S * 0.85 : cellY(f.row) + S * 0.15;
					const k = dt < 0 ? 1 + dt / inMs : 1 - dt / outMs; // 0..1 of the way in
					// a haul strains for a moment (a small shudder, taut) before it yanks back
					const straining = f.haul && dt >= 0 && dt < outMs * 0.3;
					const strain = straining ? Math.sin(dt / 22) * S * 0.04 : 0;
					const eased =
						dt < 0
							? 1 - (1 - k) ** 3
							: f.haul
								? straining
									? 1
									: ((1 - dt / outMs) / 0.7) ** 2
								: k * k;
					chain(
						g,
						edge,
						edge + (hook - edge) * eased + strain,
						cellX(f.reel) + S / 2,
						hell,
						dt < 0 ? 0.95 : 0.95 * k + 0.05,
						f.haul,
					);
					drawn++;
				}
			}}
		/>
	{/if}

	<!-- the Earth portal (drop-in art, dropInArt.ts): a strip along the Earth row, long side up on the
	     sideways board (where the row runs down the screen), turned on the upright board -->
	{#if hasArt('earth.portal')}
		{@const cols = context.stateGameDerived.isUnlocked(COLS - 1, EARTH_ROW) ? COLS : OPEN_COLS}
		<Container x={cellX(0) + (cols * S) / 2} y={cellY(EARTH_ROW) + S / 2} rotation={Math.PI / 2}>
			<Sprite key="earth.portal" anchor={0.5} width={S} height={cols * S} alpha={0.9} />
		</Container>
	{/if}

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
					backgroundAlpha={zone === 'earth' ? 0.6 : tileAlpha(zone)}
					borderColor={TILE[zone].edge}
					borderWidth={1.5}
					borderAlpha={0.8}
				/>
			{/if}
		{/each}
	{/each}

	<!-- unlock FX, one look per cause -->
	{#if fx.length || freed.length}
		<Graphics
			draw={(g) => {
				for (const f of fx) {
					if (now < f.start) continue;
					const t = Math.min(1, (now - f.start) / FX_MS[f.kind]);
					const fade = 1 - t;
					const x0 = cellX(f.reel),
						y0 = cellY(f.row),
						mx = cx(f.reel),
						my = cy(f.row);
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
									.lineTo(
										mx + Math.cos(a + kink) * reach * 0.5,
										my + Math.sin(a + kink) * reach * 0.5,
									)
									.lineTo(mx + Math.cos(a) * reach, my + Math.sin(a) * reach)
									.stroke({ color: 0xffffff, alpha: fade, width: 2 });
							}
							break;
						}
						case 'blue': {
							// soft blue light reaching from the Blue Soul to the cell
							const sx = f.from ? cx(f.from.reel) : mx,
								sy = f.from ? cy(f.from.row) : my;
							const reachT = Math.min(1, t / 0.45);
							const ex = sx + (mx - sx) * reachT,
								ey = sy + (my - sy) * reachT;
							g.moveTo(sx, sy)
								.lineTo(ex, ey)
								.stroke({ color: 0x8fd0ff, alpha: 0.35 * fade, width: 10 });
							g.moveTo(sx, sy)
								.lineTo(ex, ey)
								.stroke({ color: 0xd8f0ff, alpha: 0.9 * fade, width: 2.5 });
							if (t > 0.4)
								g.roundRect(x0, y0, S, S, S * 0.12).fill({
									color: 0x5fb0ff,
									alpha: 0.6 * (1 - (t - 0.4) / 0.6),
								});
							break;
						}
						case 'golden': {
							// a gold burst from the Golden Soul: a ring and rays, the cells flash gold
							const sx = f.from ? cx(f.from.reel) : mx,
								sy = f.from ? cy(f.from.row) : my;
							const r = S * (0.3 + 2.4 * t);
							g.circle(sx, sy, r).stroke({
								color: 0xffd54a,
								alpha: 0.8 * fade,
								width: 4 * fade + 1,
							});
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
							g.rect(mx - S * 0.32, top, S * 0.64, y0 + S - top).fill({
								color: 0xfff3c0,
								alpha: 0.28 * fade,
							});
							g.rect(mx - S * 0.1, top, S * 0.2, y0 + S - top).fill({
								color: 0xffffff,
								alpha: 0.4 * fade,
							});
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
								g.circle(ex, y0 + S - S * 1.4 * t - i * S * 0.12, 1.8).fill({
									color: 0xffc070,
									alpha: fade,
								});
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
					soul(g, x, y, S * (0.5 + 0.15 * t), c, a, now / 120, true);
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
