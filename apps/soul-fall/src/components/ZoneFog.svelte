<script lang="ts" module>
	/** how far (in cells) the veil and the pictures under it fade out at the board's far ends (the top of
	 * Heaven, the bottom of Hell), so neither ends in a hard line against the background */
	export const VEIL_END_FADE = 1.6;
</script>

<script lang="ts">
	// The veil over the board's locked space: clouds over Heaven, smoke over Hell. Heaven's and Hell's
	// pictures are always there underneath (BoardZones); every open cell burns a soft hole in the veil, so
	// the pictures show bit by bit as the board opens and in full only once the whole board is open. When
	// a round ends and the board closes again, the veil rolls back in.
	//
	// Opening is a blast, not a fade: the cell's frame snaps in (BoardZones) and blows the fog away. Its
	// hole punches out past its size and settles back, and puffs of cloud (Heaven) or smoke (Hell) are
	// flung off (fogGust.svelte.ts, drawn above the symbols by FogGust.svelte). On the ladder climb
	// (`gustAt`) the blast is harder and the puffs go further.
	//
	// How it is built: each zone has a fog picture (an opaque back layer and an optional see-through
	// "wisps" layer that drifts on its own, for depth), both masked by one small black-and-white picture
	// of the board drawn here in code: white = fog, black = open. Each cell's hole is a soft round blot a
	// bit bigger than the cell, so neighbouring holes merge into one opening and the edges stay feathered
	// instead of following the grid.
	//
	// ART: drop-in files (dropInArt.ts) fog_heaven, fog_heaven_wisps, fog_hell, fog_hell_wisps replace the
	// code-drawn placeholder fog. READMEART.md gives the sizes.
	import * as PIXI from 'pixi.js';
	import { BaseSprite, Container } from 'pixi-svelte';
	import { stateBet } from 'state-shared';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import { getSymbolX } from '../game/utils';
	import { isSkipping } from '../game/skip';
	import { COLS, ROWS, EARTH_ROW, OPEN_COLS } from '../game/soulBoard';
	import { fling } from '../game/fogGust.svelte';

	type Props = {
		/** is this cell open, as far as the look goes (opening effects can hold a cell back for a moment) */
		isOpen: (reel: number, row: number) => boolean;
		/** is this cell opening on the ladder climb (a feature upgrade): its fog is blown away harder */
		gustAt?: (reel: number, row: number) => boolean;
	};
	const props: Props = $props();

	const context = getContext();
	const S = SYMBOL_SIZE;

	// --- tuning ------------------------------------------------------------------------------------
	const OPEN_MS = 480; // a hole burns open
	const OPEN_TURBO_MS = 200;
	const CLOSE_MS = 1400; // the veil rolls back in (slower: it should feel like weather, not a reset)
	const HOLE_SOLID = 0.6; // fully clear out to this far from the cell's middle (in cells)
	const HOLE_SOFT = 0.9; // ...fading back to fog by here: open neighbours merge, corners stay round
	const SIDE = 1.2; // the veil reaches this far past the board's sides (in cells), fading out
	const PX = 24; // mask pixels per cell: the mask is stretched smooth, so it needs few
	const OVERSCAN = 0.12; // fog pictures are this much bigger than their zone, so the drift never shows an edge
	const BLAST_MS = 520; // a hole punches out past its size, then the fog drifts back to its edge
	const BLAST_GUST_MS = 800;
	const BLAST = 0.28; // how far past its size a hole punches (a share of its radius)
	const BLAST_GUST = 0.5;

	// --- the area the veil covers, in board space (cells left to right = reels, top to bottom = rows) ---
	const x0 = getSymbolX(0) - S / 2 - SIDE * S;
	const areaW = (OPEN_COLS + SIDE * 2) * S;
	const areaH = ROWS * S;
	// the two veils overlap across the Earth row and Hell's smoke fades in over Heaven's clouds there
	// (BLEND rows either side of the Earth row's middle), so beside the board, where no hole covers the
	// join, they melt into each other instead of meeting in a straight line
	const BLEND = 1.6;
	const mid = (EARTH_ROW + 0.5) * S;
	const heavenBox = { y: 0, h: mid + BLEND * S };
	const hellBox = { y: mid - BLEND * S, h: ROWS * S - (mid - BLEND * S) };
	const hellFade = (() => {
		const c = document.createElement('canvas');
		c.width = 2;
		c.height = 64;
		const g = c.getContext('2d')!;
		// covers all of Hell's veil: the ramp is its top part, the rest stays solid
		const ramp = (BLEND * 2 * S) / hellBox.h;
		const grad = g.createLinearGradient(0, 0, 0, 64);
		grad.addColorStop(0, '#000');
		grad.addColorStop(ramp * 0.5, '#808080');
		grad.addColorStop(ramp, '#fff');
		grad.addColorStop(1, '#fff');
		g.fillStyle = grad;
		g.fillRect(0, 0, 2, 64);
		return PIXI.Texture.from(c);
	})();

	// --- the mask ------------------------------------------------------------------------------------
	const maskW = Math.round((OPEN_COLS + SIDE * 2) * PX);
	const maskH = ROWS * PX;
	const maskCanvas = document.createElement('canvas');
	maskCanvas.width = maskW;
	maskCanvas.height = maskH;
	const mctx = maskCanvas.getContext('2d')!;
	const maskTexture = PIXI.Texture.from(maskCanvas);

	// how open each cell's hole is, 0..1, eased toward the cell's state
	const openness = Array.from({ length: COLS }, () => new Float32Array(ROWS));
	// when each cell's blast started (0 = none) and whether it is a gust
	const blastAt = Array.from({ length: COLS }, () => new Float64Array(ROWS));
	const blastGust = Array.from({ length: COLS }, () => new Uint8Array(ROWS));
	let clock = performance.now();
	// 0.. how far past its size a hole is punched right now (rises fast, settles slowly)
	const blastOf = (reel: number, row: number) => {
		const at = blastAt[reel][row];
		if (!at) return 0;
		const gust = blastGust[reel][row] === 1;
		const t = (clock - at) / (gust ? BLAST_GUST_MS : BLAST_MS);
		if (t >= 1) return 0;
		const k = t < 0.25 ? 1 - (1 - t / 0.25) ** 2 : (1 - (t - 0.25) / 0.75) ** 2;
		return k * (gust ? BLAST_GUST : BLAST);
	};
	const seed = (reel: number, row: number) => {
		const x = Math.sin(reel * 91.3 + row * 47.9) * 43758.5453;
		return x - Math.floor(x);
	};
	const ease = (t: number) => 1 - (1 - t) ** 3;

	const drawMask = () => {
		mctx.globalCompositeOperation = 'source-over';
		mctx.fillStyle = '#fff';
		mctx.fillRect(0, 0, maskW, maskH);
		// past the board's sides, and over the last rows at its far ends, the fog thins out to nothing
		// (an eased fade: a straight one still reads as an edge)
		const fade = (x0: number, y0: number, x1: number, y1: number) => {
			const g = mctx.createLinearGradient(x0, y0, x1, y1);
			g.addColorStop(0, 'rgba(0,0,0,1)');
			g.addColorStop(0.4, 'rgba(0,0,0,0.55)');
			g.addColorStop(0.75, 'rgba(0,0,0,0.15)');
			g.addColorStop(1, 'rgba(0,0,0,0)');
			mctx.fillStyle = g;
			mctx.fillRect(
				Math.min(x0, x1),
				Math.min(y0, y1),
				Math.abs(x1 - x0) || maskW,
				Math.abs(y1 - y0) || maskH,
			);
		};
		const side = SIDE * PX;
		const end = VEIL_END_FADE * PX;
		fade(0, 0, side, 0);
		fade(maskW, 0, maskW - side, 0);
		fade(0, 0, 0, end);
		fade(0, maskH, 0, maskH - end);
		// a soft hole per open cell
		for (let reel = 0; reel < COLS; reel++) {
			for (let row = 0; row < ROWS; row++) {
				const o = openness[reel][row];
				if (o <= 0.001) continue;
				const e = ease(o);
				const cx = (SIDE + reel + 0.5) * PX;
				const cy = (row + 0.5) * PX;
				// a little uneven per cell, so the openings don't look stamped
				const jitter = 0.92 + 0.16 * seed(reel, row);
				const b = blastOf(reel, row);
				const r1 = HOLE_SOFT * PX * jitter * (0.35 + 0.65 * e) * (1 + b);
				const r0 = Math.min(r1 * 0.99, HOLE_SOLID * PX * jitter * e * (1 + b * 0.8));
				const g = mctx.createRadialGradient(cx, cy, Math.max(0, r0), cx, cy, r1);
				g.addColorStop(0, `rgba(0,0,0,${Math.min(1, e * 1.4)})`);
				g.addColorStop(1, 'rgba(0,0,0,0)');
				mctx.fillStyle = g;
				mctx.beginPath();
				mctx.arc(cx, cy, r1, 0, Math.PI * 2);
				mctx.fill();
			}
		}
		maskTexture.source.update();
	};

	// --- placeholder fog, drawn once in code (replaced by the drop-in files) ------------------------
	type Puff = {
		color: string;
		alpha: number;
		count: number;
		r: [number, number];
		y: [number, number];
		flat?: number;
	};
	const fogPicture = (base: [string, string] | undefined, puffs: Puff[], k: number) => {
		const c = document.createElement('canvas');
		c.width = 512;
		c.height = 512;
		const ctx = c.getContext('2d')!;
		if (base) {
			const g = ctx.createLinearGradient(0, 0, 0, 512);
			g.addColorStop(0, base[0]);
			g.addColorStop(1, base[1]);
			ctx.fillStyle = g;
			ctx.fillRect(0, 0, 512, 512);
		}
		let n = 1 + k * 1000;
		const rnd = () => {
			n = (n * 16807) % 2147483647;
			return n / 2147483647;
		};
		for (const p of puffs) {
			for (let i = 0; i < p.count; i++) {
				const x = rnd() * 512;
				const y = (p.y[0] + rnd() * (p.y[1] - p.y[0])) * 512;
				const rad = p.r[0] + rnd() * (p.r[1] - p.r[0]);
				ctx.save();
				ctx.translate(x, y);
				ctx.scale(1, p.flat ?? 1);
				const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rad);
				g.addColorStop(0, p.color.replace('A', String(p.alpha)));
				g.addColorStop(0.55, p.color.replace('A', String(p.alpha * 0.6)));
				g.addColorStop(1, p.color.replace('A', '0'));
				ctx.fillStyle = g;
				ctx.beginPath();
				ctx.arc(0, 0, rad, 0, Math.PI * 2);
				ctx.fill();
				ctx.restore();
			}
		}
		return PIXI.Texture.from(c);
	};
	const placeholder = {
		// Heaven: deep violet sky packed with soft lilac clouds, brighter toward the top (the light)
		heaven: fogPicture(
			['#2b2766', '#463d8c'],
			[
				{ color: 'rgba(120,110,200,A)', alpha: 0.5, count: 60, r: [60, 120], y: [0, 1] },
				{
					color: 'rgba(225,215,255,A)',
					alpha: 0.35,
					count: 50,
					r: [40, 90],
					y: [0, 0.7],
					flat: 0.7,
				},
				{ color: 'rgba(255,240,200,A)', alpha: 0.25, count: 14, r: [30, 70], y: [0, 0.35] },
			],
			1,
		),
		heavenWisps: fogPicture(
			undefined,
			[
				{
					color: 'rgba(240,235,255,A)',
					alpha: 0.3,
					count: 26,
					r: [50, 110],
					y: [0.05, 0.95],
					flat: 0.45,
				},
			],
			2,
		),
		// Hell: near-black smoke, a red glow from below
		hell: fogPicture(
			['#140607', '#2c0b08'],
			[
				{ color: 'rgba(55,40,40,A)', alpha: 0.55, count: 60, r: [60, 120], y: [0, 1] },
				{ color: 'rgba(255,70,20,A)', alpha: 0.22, count: 22, r: [50, 110], y: [0.55, 1.05] },
				{ color: 'rgba(95,75,70,A)', alpha: 0.3, count: 30, r: [30, 80], y: [0, 0.8], flat: 0.7 },
			],
			3,
		),
		hellWisps: fogPicture(
			undefined,
			[
				{ color: 'rgba(110,85,80,A)', alpha: 0.32, count: 24, r: [50, 110], y: [0, 1], flat: 0.5 },
				{ color: 'rgba(255,110,40,A)', alpha: 0.12, count: 10, r: [30, 70], y: [0.6, 1] },
			],
			4,
		),
	};
	const art = (key: string, fallback: PIXI.Texture) =>
		(context.stateApp.loadedAssets?.[key] as PIXI.Texture | undefined) ?? fallback;
	const tex = $derived({
		heaven: art('fog.heaven', placeholder.heaven),
		heavenWisps: art('fog.heavenWisps', placeholder.heavenWisps),
		hell: art('fog.hell', placeholder.hell),
		hellWisps: art('fog.hellWisps', placeholder.hellWisps),
	});

	// --- the loop: ease each hole toward its cell's state, redraw the mask only when something moved ---
	let now = $state(performance.now());
	$effect(() => {
		let first = true;
		let last = performance.now();
		let frame = requestAnimationFrame(function tick(t) {
			const dt = Math.min(100, t - last);
			last = t;
			now = t;
			clock = t;
			const snap = first || isSkipping();
			const openMs = stateBet.isTurbo ? OPEN_TURBO_MS : OPEN_MS;
			let moved = first;
			for (let reel = 0; reel < COLS; reel++) {
				for (let row = 0; row < ROWS; row++) {
					const target = props.isOpen(reel, row) ? 1 : 0;
					const o = openness[reel][row];
					if (blastAt[reel][row]) {
						// a blast still settling keeps the mask moving
						if (blastOf(reel, row) > 0) moved = true;
						else blastAt[reel][row] = 0;
					}
					if (o === target) continue;
					// a hole starting to open: the frame's blast blows the fog away
					if (o === 0 && target === 1 && !snap) {
						const gust = props.gustAt?.(reel, row) ?? false;
						blastAt[reel][row] = t;
						blastGust[reel][row] = gust ? 1 : 0;
						if (!stateBet.isTurbo || gust) fling(reel, row, gust);
					}
					if (target === 0) blastAt[reel][row] = 0;
					const next = snap
						? target
						: o < target
							? Math.min(target, o + dt / openMs)
							: Math.max(target, o - dt / CLOSE_MS);
					openness[reel][row] = next;
					moved = true;
				}
			}
			if (moved) drawMask();
			first = false;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	// --- drawing -------------------------------------------------------------------------------------
	const portal = $derived(context.stateGameDerived.portal());
	const turn = $derived(context.stateGameDerived.uprightTurn());
	// slow, opposite drifts for the two layers: the wisps move past the back layer, which reads as depth
	const drift = (period: number, phase: number, amount: number) =>
		Math.sin(now / period + phase) * amount;
</script>

{#snippet zone(
	box: { y: number; h: number },
	back: PIXI.Texture,
	wisps: PIXI.Texture,
	phase: number,
)}
	<!-- turned upright on the portal board, so clouds drift across the screen, not up it -->
	{@const w = portal ? box.h : areaW}
	{@const h = portal ? areaW : box.h}
	<Container x={x0 + areaW / 2} y={box.y + box.h / 2} rotation={turn}>
		<BaseSprite
			texture={back}
			anchor={0.5}
			x={drift(9000, phase, w * OVERSCAN * 0.35)}
			y={drift(13000, phase + 1, h * OVERSCAN * 0.2)}
			width={w * (1 + OVERSCAN)}
			height={h * (1 + OVERSCAN)}
		/>
		<BaseSprite
			texture={wisps}
			anchor={0.5}
			x={drift(6000, phase + 2, -w * OVERSCAN * 0.45)}
			y={drift(8000, phase + 3, h * OVERSCAN * 0.25)}
			width={w * (1 + OVERSCAN)}
			height={h * (1 + OVERSCAN)}
			alpha={0.65 + 0.35 * Math.sin(now / 5000 + phase)}
		/>
	</Container>
{/snippet}

<Container>
	{@render zone(heavenBox, tex.heaven, tex.heavenWisps, 0)}
	<Container>
		{@render zone(hellBox, tex.hell, tex.hellWisps, 2.4)}
		<!-- Hell's smoke fades in across the Earth row; below that it is solid -->
		<BaseSprite texture={hellFade} x={x0} y={hellBox.y} width={areaW} height={hellBox.h} isMask />
	</Container>
	<!-- white = fog, black = open (the mask is stretched over the whole veil) -->
	<BaseSprite texture={maskTexture} x={x0} y={0} width={areaW} height={areaH} isMask />
</Container>
