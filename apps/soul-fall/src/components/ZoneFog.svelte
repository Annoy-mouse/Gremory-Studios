<script lang="ts" module>
	/** how far (in cells) the veil and the pictures under it fade out at the board's far ends (the top of
	 * Heaven, the bottom of Hell), so neither ends in a hard line against the background */
	export const VEIL_END_FADE = 3;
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
	// How it is built: Jessica's fog sprites (assets/fogtiles), a little past the board's sides: a bank of cloud
	// puffs over Heaven and smoke plumes over Hell (cloudsOf / smokeOf below), overlapping, over a flat
	// backing in the tiles' colour. At rest it moves slowly (Jessica, 2026-12-10): Heaven's clouds drift and
	// billow, Hell's smoke swirls (`drift` below). One small black-and-white
	// picture of the board, drawn here in code, masks it: white = fog, black = open. Each cell's hole is a
	// soft round blot a bit bigger than the cell, so neighbouring holes merge into one opening and the
	// edges stay feathered instead of following the grid.
	import * as PIXI from 'pixi.js';
	import { BaseSprite, Container, Rectangle, Sprite, getContextApp, getContextParent } from 'pixi-svelte';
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
	const HOLE_SOLID = 0.5; // fully clear out to this far from the cell's middle (in cells)
	const HOLE_SOFT = 1.3; // ...fading back to fog by here: open neighbours merge, corners stay round
	// The veil is built SIDE cells past the board's sides. On a wide screen it shows only SIDE_WIDE of them,
	// fading out, so the background painting shows beside the board, behind the Angel and the Demon. On a
	// phone or a near-square screen there are no characters, and the clouds and smoke cover the background
	// out to the screen's edges (Jessica, 2026-12-15: "on mobile view remove the characters and cover the
	// rest of the background with the clouds and smoke").
	const SIDE = 8;
	const SIDE_WIDE = 2.4;
	const coversAll = () => ['portrait', 'tablet'].includes(context.stateLayoutDerived.layoutType());
	const PX = 24; // mask pixels per cell: the mask is stretched smooth, so it needs few
	const BLAST_MS = 520; // a hole punches out past its size, then settles back to its edge
	const BLAST_GUST_MS = 800;
	const BLAST = 0.28; // how far past its size a hole punches (a share of its radius)
	const BLAST_GUST = 0.5;
	const FOG_ALPHA = 0.8; // how solid the veil is: the background painting shows through the rest
	// The veil runs on past the board's far ends (Heaven's first row, Hell's last), EXT cells each way, so
	// it covers the whole background, not just the board (Jessica, 2026-12-14: "the smoke and clouds are
	// missing on most of the background... it removes the reveal of the whole image"). Past the board no
	// cell opens, so that part clears as its side opens instead (FAR_CLEAR): the whole picture shows only
	// once the board is fully open. 7 cells reaches the screen's edge at the camera's closest zoom.
	const EXT = 7;
	const FAR_CLEAR = 1.6; // how late the far veil clears: 1 = in step with its side's open share, higher = later

	// --- the area the veil covers, in board space (cells left to right = reels, top to bottom = rows) ---
	const x0 = getSymbolX(0) - S / 2 - SIDE * S;
	const areaW = (OPEN_COLS + SIDE * 2) * S;
	const areaY = -EXT * S;
	const areaH = (ROWS + EXT * 2) * S;
	// the two veils overlap across the Earth row and Hell's smoke fades in over Heaven's clouds there
	// (BLEND rows either side of the Earth row's middle), so beside the board, where no hole covers the
	// join, they melt into each other instead of meeting in a straight line
	const BLEND = 1.6;
	const mid = (EARTH_ROW + 0.5) * S;
	const heavenBox = { y: areaY, h: mid + BLEND * S - areaY };
	const hellBox = { y: mid - BLEND * S, h: (ROWS + EXT) * S - (mid - BLEND * S) };
	const hellFade = (() => {
		const c = document.createElement('canvas');
		c.width = 2;
		c.height = 64;
		const g = c.getContext('2d')!;
		// covers all of Hell's veil: the ramp is its top part, the rest stays solid
		const ramp = (BLEND * 2 * S) / hellBox.h;
		const grad = g.createLinearGradient(0, 0, 0, 64);
		// fades in over the band's upper half and is solid from its middle, while Heaven's clouds are still
		// solid there: the two overlap, so the background never shows through between them (it did, at
		// 60%, beside the board on a phone: Jessica, 2026-12-15)
		grad.addColorStop(0, '#000');
		grad.addColorStop(ramp * 0.5, '#fff');
		grad.addColorStop(1, '#fff');
		g.fillStyle = grad;
		g.fillRect(0, 0, 2, 64);
		return PIXI.Texture.from(c);
	})();

	// ...and Heaven's clouds fade out across the same rows, so with the veil see-through the two never
	// meet in a line (Heaven's box would otherwise end abruptly inside Hell's smoke)
	const heavenFade = (() => {
		const c = document.createElement('canvas');
		c.width = 2;
		c.height = 64;
		const g = c.getContext('2d')!;
		const start = 1 - (BLEND * 2 * S) / heavenBox.h;
		const grad = g.createLinearGradient(0, 0, 0, 64);
		grad.addColorStop(0, '#fff');
		grad.addColorStop(start + (1 - start) * 0.5, '#fff'); // solid to the band's middle...
		grad.addColorStop(1, '#000'); // ...then fades out under Hell's (now solid) smoke
		g.fillStyle = grad;
		g.fillRect(0, 0, 2, 64);
		return PIXI.Texture.from(c);
	})();

	// --- the mask ------------------------------------------------------------------------------------
	const maskW = Math.round((OPEN_COLS + SIDE * 2) * PX);
	const maskH = (ROWS + EXT * 2) * PX;
	const maskCanvas = document.createElement('canvas');
	maskCanvas.width = maskW;
	maskCanvas.height = maskH;
	const mctx = maskCanvas.getContext('2d')!;
	const maskTexture = PIXI.Texture.from(maskCanvas);

	// ---- the blur behind the open board (Jessica, 2026-12-10) ------------------------------------------
	// The base background is the sharp key art (Background.svelte). Behind the open cells it shows the
	// blurred copy instead (the loading screen's cover.backdrop, the same picture), so the busy portal
	// never competes with the symbols while the Angel's and Demon's sides stay sharp. It is masked by
	// the open cells' own soft holes (white on black, drawn with the fog's mask), so it follows the
	// opening; and it is kept lined up with the screen-space background, whatever the board's turn,
	// scale or camera push-in, by undoing the board's transform every frame.
	const blurCanvas = document.createElement('canvas');
	blurCanvas.width = maskW;
	blurCanvas.height = maskH;
	const bctx = blurCanvas.getContext('2d')!;
	const blurMaskTexture = PIXI.Texture.from(blurCanvas);
	const BG_RATIO = 2048 / 1152; // the key art's width / height (Background.svelte)
	const app = getContextApp();
	const parentContext = getContextParent();
	const blurLayer = new PIXI.Container();
	const blurHolder = new PIXI.Container(); // in screen space
	const blurSprite = new PIXI.Sprite();
	blurSprite.anchor.set(0.5);
	blurSprite.alpha = 0.9; // as the sharp one (Background.svelte)
	const blurMask = new PIXI.Sprite(blurMaskTexture);
	blurHolder.addChild(blurSprite);
	blurLayer.addChild(blurHolder, blurMask);
	blurLayer.mask = blurMask;
	parentContext.addToParent(blurLayer); // first, so it sits under the fog
	$effect(() => () => blurLayer.destroy({ children: true }));
	const placeBlur = () => {
		const tex = app.stateApp.loadedAssets?.['cover.backdrop'] as PIXI.Texture | undefined;
		if (!tex || !blurLayer.parent) return;
		if (blurSprite.texture !== tex) blurSprite.texture = tex;
		// cover the screen, centred, exactly as the background does
		const canvas = context.stateLayoutDerived.canvasSizes();
		const h = Math.max(canvas.height, canvas.width / BG_RATIO);
		blurSprite.width = h * BG_RATIO;
		blurSprite.height = h;
		blurSprite.position.set(canvas.width / 2, canvas.height / 2);
		// the holder undoes the board's transform, so its children are in screen space
		const inv = blurLayer.parent.getGlobalTransform(new PIXI.Matrix(), false).invert();
		blurHolder.setFromMatrix(inv);
		blurMask.position.set(x0, areaY);
		blurMask.width = areaW;
		blurMask.height = areaH;
		// only in the base game: a feature shows its own picture
		blurLayer.visible = context.stateGame.gameType !== 'freegame';
	};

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
			// a smoothstep: no visible start or end to the fade
			for (let i = 0; i <= 8; i++) {
				const t = i / 8;
				g.addColorStop(t, `rgba(0,0,0,${1 - t * t * (3 - 2 * t)})`);
			}
			mctx.fillStyle = g;
			mctx.fillRect(
				Math.min(x0, x1),
				Math.min(y0, y1),
				Math.abs(x1 - x0) || maskW,
				Math.abs(y1 - y0) || maskH,
			);
		};
		const end = VEIL_END_FADE * PX;
		if (coversAll()) {
			// to the screen's edges: only the veil's own far edge (well off screen) thins out
			fade(0, 0, PX, 0);
			fade(maskW, 0, maskW - PX, 0);
		} else {
			const clear = (SIDE - SIDE_WIDE) * PX; // none past SIDE_WIDE...
			mctx.fillStyle = '#000';
			mctx.fillRect(0, 0, clear, maskH);
			mctx.fillRect(maskW - clear, 0, clear, maskH);
			fade(clear, 0, clear + SIDE_WIDE * PX, 0); // ...and a fade over SIDE_WIDE
			fade(maskW - clear, 0, maskW - clear - SIDE_WIDE * PX, 0);
		}
		fade(0, 0, 0, end);
		fade(0, maskH, 0, maskH - end);
		// past the board's far ends: each side's far veil clears as that side opens (its open share,
		// eased late), and blends into the board's own veil over two rows
		const share = (r0: number, r1: number) => {
			let sum = 0;
			let n = 0;
			for (let reel = 0; reel < OPEN_COLS; reel++)
				for (let row = r0; row <= r1; row++) {
					sum += openness[reel][row];
					n++;
				}
			return n ? sum / n : 0;
		};
		const far = (yFar: number, yBoard: number, clear: number) => {
			if (clear <= 0.001) return;
			const g = mctx.createLinearGradient(0, yFar, 0, yBoard);
			const edge = EXT / (EXT + 2);
			g.addColorStop(0, `rgba(0,0,0,${clear})`);
			g.addColorStop(edge, `rgba(0,0,0,${clear})`);
			g.addColorStop(1, 'rgba(0,0,0,0)');
			mctx.fillStyle = g;
			mctx.fillRect(0, Math.min(yFar, yBoard), maskW, Math.abs(yBoard - yFar));
		};
		far(0, (EXT + 2) * PX, share(0, EARTH_ROW - 1) ** FAR_CLEAR);
		far(maskH, maskH - (EXT + 2) * PX, share(EARTH_ROW + 1, ROWS - 1) ** FAR_CLEAR);
		// a soft hole per open cell (and the same holes, white on black, for the blur's mask)
		bctx.globalCompositeOperation = 'source-over';
		bctx.fillStyle = '#000';
		bctx.fillRect(0, 0, maskW, maskH);
		for (let reel = 0; reel < COLS; reel++) {
			for (let row = 0; row < ROWS; row++) {
				const o = openness[reel][row];
				if (o <= 0.001) continue;
				const e = ease(o);
				const cx = (SIDE + reel + 0.5) * PX;
				const cy = (row + EXT + 0.5) * PX;
				// a little uneven per cell, so the openings don't look stamped
				const jitter = 0.92 + 0.16 * seed(reel, row);
				const b = blastOf(reel, row);
				const r1 = HOLE_SOFT * PX * jitter * (0.35 + 0.65 * e) * (1 + b);
				const r0 = Math.min(r1 * 0.99, HOLE_SOLID * PX * jitter * e * (1 + b * 0.8));
				// a smooth falloff from the clear middle to the fog, so the opening has no edge
				const peak = Math.min(1, e * 1.4);
				for (const [ctx, rgb] of [
					[mctx, '0,0,0'],
					[bctx, '255,255,255'],
				] as const) {
					const g = ctx.createRadialGradient(cx, cy, Math.max(0, r0), cx, cy, r1);
					for (let i = 0; i <= 6; i++) {
						const t = i / 6;
						g.addColorStop(t, `rgba(${rgb},${peak * (1 - t * t * (3 - 2 * t))})`);
					}
					ctx.fillStyle = g;
					ctx.beginPath();
					ctx.arc(cx, cy, r1, 0, Math.PI * 2);
					ctx.fill();
				}
			}
		}
		maskTexture.source.update();
		blurMaskTexture.source.update();
	};

	// --- the tiles ----------------------------------------------------------------------------------
	const TILE = 1.4; // a tile's size, in cells: overlapping its neighbours on every side
	const ZONES = {
		heaven: { rows: [0, EARTH_ROW] as const, back: 0xc9bfdc, tint: 0xffffff },
		// Hell: the same swirls, burnt to ember-red smoke, so the two veils read as one set
		hell: { rows: [EARTH_ROW, ROWS - 1] as const, back: 0x5a2014, tint: 0xffffff },
	};
	type Tile = {
		x: number;
		y: number;
		key: string;
		rotation: number;
		flip: number;
		tint: number;
		phase: number;
		dir: number;
		size?: number; // in cells (default TILE)
	};
	// Heaven is a bank of Jessica's cloud puffs (fogtile.puff.*, heaven_puff_1..5), not the swirl tiles
	// (Jessica, 2026-12-10): two layers, two puffs per cell each, upright (only mirrored), the back layer
	// bigger and cooler so the bank has depth. Lower puffs are drawn in front of higher ones. On a wide
	// screen the board is turned a quarter, so each puff is turned back to stay upright on screen.
	const cloudsOf = (): Tile[] => {
		const z = ZONES.heaven;
		const out: (Tile & { layer: number })[] = [];
		for (let layer = 0; layer < 2; layer++)
			for (let row = z.rows[0] - EXT; row <= z.rows[1]; row++) {
				// past the board: every other row, bigger puffs further apart (fewer sprites, same cover)
				const farOut = row < 0;
				if (farOut && row % 2) continue;
				for (let c = -Math.ceil(SIDE) - 1; c < OPEN_COLS + Math.ceil(SIDE) + 1; c += farOut ? 2.4 : 1.5) {
					const r = (i: number) => seed(Math.round(c * 2) * 7 + i + layer * 101, row * 5 + i * 13 + 57);
					out.push({
						layer,
						x: x0 + (SIDE + c + 0.5 + (layer ? 0.75 : 0) + (r(1) - 0.5) * 0.5) * S,
						y: (row + 0.5 + (r(2) - 0.5) * 0.4) * S,
						key: `fogtile.puff.${Math.floor(r(3) * 5) % 5}`,
						tint: layer === 0 ? 0xd9d2f2 : 0xfff8f0,
						rotation: (r(4) - 0.5) * 0.08,
						flip: r(5) < 0.5 ? -1 : 1,
						phase: r(6) * Math.PI * 2,
						dir: 1,
						size: (layer === 0 ? 3.6 + r(7) * 0.8 : 3.0 + r(7) * 0.8) * (farOut ? 1.5 : 1),
					});
				}
			}
		return out.sort((a, b) => a.layer - b.layer || a.y - b.y);
	};
	// Hell is Jessica's smoke plumes (fogtile.hell.*, hell_smoke_1..5) the same way (Jessica, 2026-12-10):
	// two layers of upright plumes, closer together than the clouds (they are narrower), the back layer
	// darker. The flat dark backing shows between them like the depths of the smoke.
	const smokeOf = (): Tile[] => {
		const z = ZONES.hell;
		const out: (Tile & { layer: number })[] = [];
		for (let layer = 0; layer < 2; layer++)
			for (let row = z.rows[0]; row <= z.rows[1] + EXT; row++) {
				const farOut = row >= ROWS;
				if (farOut && (row - ROWS) % 2) continue;
				for (let c = -Math.ceil(SIDE) - 1; c < OPEN_COLS + Math.ceil(SIDE) + 1; c += farOut ? 1.8 : 1.1) {
					const r = (i: number) => seed(Math.round(c * 10) * 7 + i + layer * 211, row * 5 + i * 17 + 91);
					out.push({
						layer,
						x: x0 + (SIDE + c + 0.5 + (layer ? 0.55 : 0) + (r(1) - 0.5) * 0.4) * S,
						y: (row + 0.5 + (r(2) - 0.5) * 0.4) * S,
						key: `fogtile.hell.${Math.floor(r(3) * 5) % 5}`,
						tint: layer === 0 ? 0xc8a8a0 : 0xffffff,
						rotation: (r(4) - 0.5) * 0.12,
						flip: r(5) < 0.5 ? -1 : 1,
						phase: r(6) * Math.PI * 2,
						dir: (row + Math.round(c)) % 2 ? 1 : -1,
						size: (layer === 0 ? 2.8 + r(7) * 0.6 : 2.3 + r(7) * 0.6) * (farOut ? 1.5 : 1),
					});
				}
			}
		return out.sort((a, b) => a.layer - b.layer || a.y - b.y);
	};
	const TILES = { heaven: cloudsOf(), hell: smokeOf() };

	// --- the slow movement at rest ------------------------------------------------------------------
	// Heaven: clouds drift sideways and back, rise and sink a little and swell, each on its own timing.
	// Hell: smoke plumes lean slowly back and forth (neighbours the other way) and wander in small circles.
	// Tiles overlap by 40%, so these small moves never open a gap (the backing fills behind anyway).
	let now = $state(performance.now());
	// Livelier since Jessica, 2026-12-15 ("the background clouds and smoke need some movement"): wider and
	// quicker, and the two layers move against each other, so the depth reads.
	const drift = (t: Tile, which: keyof typeof ZONES) => {
		const s = now / 1000;
		const layer = (t as Tile & { layer?: number }).layer ?? 0;
		const way = layer ? 1 : -1;
		if (which === 'heaven') {
			const a = s * 0.23 + t.phase;
			return {
				x: t.x + way * Math.sin(a) * S * 0.28,
				y: t.y + Math.sin(a * 0.7 + 1.3) * S * 0.08,
				rotation: t.rotation + Math.sin(a * 0.5) * 0.07,
				scale: 1 + Math.sin(s * 0.3 + t.phase * 1.7) * 0.08,
			};
		}
		const a = s * 0.32 + t.phase;
		return {
			x: t.x + way * Math.cos(a) * S * 0.14,
			y: t.y + Math.sin(a) * S * 0.14 - Math.abs(Math.sin(s * 0.18 + t.phase)) * S * 0.12,
			rotation: t.rotation + t.dir * Math.sin(s * 0.2 + t.phase) * 0.14,
			scale: 1 + Math.sin(s * 0.4 + t.phase) * 0.07,
		};
	};

	// --- the loop: ease each hole toward its cell's state, redraw the mask only when something moved ---
	$effect(() => {
		let first = true;
		let last = performance.now();
		let covered = coversAll();
		let frame = requestAnimationFrame(function tick(t) {
			const dt = Math.min(100, t - last);
			last = t;
			clock = t;
			now = t;
			const snap = first || isSkipping();
			const openMs = stateBet.isTurbo ? OPEN_TURBO_MS : OPEN_MS;
			let moved = first;
			// the screen turned between wide and tall: the sides cover or clear
			if (coversAll() !== covered) {
				covered = coversAll();
				moved = true;
			}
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
			placeBlur();
			first = false;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

</script>

{#snippet zone(box: { y: number; h: number }, which: keyof typeof ZONES)}
	<!-- a flat backing in the tiles' colour, so no gap between tiles ever shows through, then the tiles -->
	<Rectangle x={x0} y={box.y} width={areaW} height={box.h} backgroundColor={ZONES[which].back} />
	<!-- no mirroring by a negative width: Pixi keeps the old sign when width is set, so a mirrored
	     sprite whose size changes every frame (the drift) flipped back and forth every frame and the
	     clouds and smoke flashed (Jessica, 2026-12-10). The five sprites give the variety instead. -->
	{#each TILES[which] as t, idx (idx)}
		{@const d = drift(t, which)}
		<Sprite
			key={t.key}
			anchor={0.5}
			x={d.x}
			y={d.y}
			width={S * (t.size ?? TILE) * d.scale}
			height={S * (t.size ?? TILE) * d.scale}
			rotation={d.rotation + context.stateGameDerived.uprightTurn()}
			tint={t.tint}
		/>
	{/each}
{/snippet}

<!-- no dark shade behind the open cells: it washed out the symbols (Jessica, 2026-12-10); the blur
     behind them is drawn in code above (blurLayer) -->
<!-- see-through, so the background painting shows behind the board and the characters stand in it -->
<Container alpha={FOG_ALPHA}>
	<Container>
		{@render zone(heavenBox, 'heaven')}
		<BaseSprite texture={heavenFade} x={x0} y={heavenBox.y} width={areaW} height={heavenBox.h} isMask />
	</Container>
	<Container>
		{@render zone(hellBox, 'hell')}
		<!-- Hell's smoke fades in across the Earth row; below that it is solid -->
		<BaseSprite texture={hellFade} x={x0} y={hellBox.y} width={areaW} height={hellBox.h} isMask />
	</Container>
	<!-- white = fog, black = open (the mask is stretched over the whole veil) -->
	<BaseSprite texture={maskTexture} x={x0} y={areaY} width={areaW} height={areaH} isMask />
</Container>
