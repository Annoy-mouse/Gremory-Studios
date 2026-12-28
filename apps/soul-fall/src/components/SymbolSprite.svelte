<script lang="ts">
	// A painted symbol (a still picture). A picture has no animation of its own, so its moments are
	// played here. Landing: a small squash. Winning, by symbol (symbolFx.ts):
	//   J Q K A   flip like a coin and come down as their Heaven or Hell letter, by the zone they won in
	//   books     hop and fall open (closed, half open, flat open): sparkles rise from the heaven book,
	//             embers from the hell book; they stay open until they burst
	//   sword     winds up and slashes, a bright arc trailing the blade and a glint at the tip
	//   whip      pulls back and snaps: a crack of hellfire at the tip and a ring that shoots out
	//   Angel, Demon     their light bursts behind them, their wings beat and they grin
	//   Scatter   its soul swells and swirls inside the ring, and the ring rings
	// Bursting (every symbol, after its win): a flash, then the picture breaks into shards that fly out,
	// spin and fade (cut from the symbol's own picture, so it shatters as itself).
	// Turbo and a tap to finish play everything short.
	import { Tween } from 'svelte/motion';
	import { cubicOut, cubicIn, backOut, quadInOut } from 'svelte/easing';
	import * as PIXI from 'pixi.js';
	import { Container, Graphics, Sprite, Text, getContextApp } from 'pixi-svelte';
	import { TITLE_FONT } from '../game/fonts';
	import { onFidget } from '../game/idleFidget';
	import { stateBet } from 'state-shared';

	import { getSymbolInfo } from '../game/utils';
	import { SYMBOL_SIZE } from '../game/constants';
	import ShardMesh from './ShardMesh.svelte';
	import { isSkipping } from '../game/skip';
	import { winPace } from '../game/winPace';
	import { fxKindOf, fxLight, symbolScale, symbolShiftY, royalSide, zoneAt, WING_ROOTS, bookFrameKey, whipFrameKey } from '../game/symbolFx';
	import { WHIP_FRAMES, WHIP_CRACK_FRAME, WHIP_TIP } from '../game/whipFrames';
	import { BOOK_FRAMES, BOOK_COVER_FRAMES } from '../game/bookFrames';
	import { SPARKS, FEATHERS, emberAt } from '../game/particles';
	import { soulSfx } from '../game/soulSfx';
	import type { SymbolState } from '../game/types';

	type Props = {
		x?: number;
		y?: number;
		symbolInfo: ReturnType<typeof getSymbolInfo>;
		state?: SymbolState;
		reel?: number;
		boardY?: number;
		oncomplete?: () => void;
	};

	const props: Props = $props();

	const symbol = $derived(String(props.symbolInfo.assetKey).replace(/^symbol\./, ''));
	const kind = $derived(fxKindOf(symbol));
	const W = $derived(SYMBOL_SIZE * props.symbolInfo.sizeRatios.width);
	const H = $derived(SYMBOL_SIZE * props.symbolInfo.sizeRatios.height);

	const quick = () => stateBet.isTurbo || isSkipping();
	// a small win plays its symbols quicker (winPace.ts); turbo and a skip are quicker still
	const ms = (n: number) => Math.round(n * (quick() ? 0.35 : props.state === 'win' ? winPace() : 1));
	const wait = (n: number) => new Promise((r) => setTimeout(r, ms(n)));

	// shared motion: overall size, a horizontal squash (coin flip, book opening), a lift, a tilt
	const scale = new Tween(1, { duration: 0 });
	const squashX = new Tween(1, { duration: 0 });
	// a landing's squash: height (its width grows to keep the volume); lift keeps its feet on the cell
	const squashY = new Tween(1, { duration: 0 });
	const lift = new Tween(0, { duration: 0 }); // in cells, up is negative

	// stretched along its fall while it moves fast, from how fast its board height changes (animation
	// audit, Dec 16 2026: falls had no sense of speed)
	const stretch = new Tween(0, { duration: 0 });
	let lastY: number | undefined;
	let lastT = 0;
	let calm: ReturnType<typeof setTimeout> | undefined;
	$effect(() => {
		const y = props.boardY;
		const t = performance.now();
		if (y !== undefined && lastY !== undefined && t > lastT) {
			const cellsPerMs = Math.abs(y - lastY) / SYMBOL_SIZE / (t - lastT);
			void stretch.set(Math.min(0.14, cellsPerMs * 1.1), { duration: 40 });
			clearTimeout(calm);
			calm = setTimeout(() => void stretch.set(0, { duration: 120, easing: cubicOut }), 50);
		}
		lastY = y;
		lastT = t;
	});
	const tilt = new Tween(0, { duration: 0 });

	// the light behind the Angel and the Demon (and the books and royals): angel2.burst (its edges faded, build_angel_jointed.py), tinted
	const glow = new Tween(0, { duration: 0 });
	const spin = new Tween(0, { duration: 0 });
	const isDemon = $derived(symbol === 'H2');
	const glowTint = $derived(isDemon ? 0xff3b1a : (fxLight[symbol] ?? 0xffffff));

	// what the symbol has turned into (a royal's Heaven/Hell letter) and the smile on top
	let face = $state<string | undefined>(undefined);
	// Frame-by-frame moments (the book opening, the whip) keep stepping on timers after they are awaited.
	// reset() starts a new generation: a step from an older one is dropped, so a book that opened, burst
	// and was replaced by a falling symbol can never paint its open frame over the new one (seen on a
	// slow device: a leftover open book over a Q after a Mercy win).
	let faceGen = 0;
	const faceSetter = () => {
		const gen = faceGen;
		return (key: string | undefined) => {
			if (gen === faceGen) face = key;
			return gen === faceGen;
		};
	};
	const smile = new Tween(0, { duration: 0 });
	// the Angel's and the Demon's wings: how far they are raised (radians, + = up, mirrored per side)
	const flap = new Tween(0, { duration: 0 });
	// the Scatter: its soul's swell and turn
	const soulSwell = new Tween(0, { duration: 0 });
	// the Scatter's soul dropping into its ring as it lands: how far above, in cells (0 = home)
	const soulDrop = new Tween(0, { duration: 0 });
	const soulTurn = new Tween(0, { duration: 0 });
	// the sword's slash arc and the whip's crack: 0 -> 1 as each sweeps out and fades
	const swing = new Tween(0, { duration: 0 });
	const crack = new Tween(0, { duration: 0 });

	// the burst: the picture broken into irregular shards (a jittered fan of wedges from an off-centre
	// break point, each wedge split into an inner and an outer piece), cut as meshes from the symbol's
	// own picture, so it shatters as itself (animation audit, Dec 16 2026: the 3 x 3 grid read as tiles)
	const app = getContextApp();
	const shatter = new Tween(0, { duration: 0 });
	type Shard = {
		tex: PIXI.Texture;
		points: [number, number][];
		x: number;
		y: number;
		dx: number;
		dy: number;
		spin: number;
		outer: boolean;
	};
	let shards = $state<Shard[]>([]);
	let shardSize = $state<[number, number]>([1, 1]);
	// where a ray from (cx, cy) at angle a leaves the 0..1 square
	const edgeHit = (cx: number, cy: number, a: number): [number, number] => {
		const dx = Math.cos(a);
		const dy = Math.sin(a);
		const tx = dx > 0 ? (1 - cx) / dx : dx < 0 ? -cx / dx : Infinity;
		const ty = dy > 0 ? (1 - cy) / dy : dy < 0 ? -cy / dy : Infinity;
		const t = Math.min(tx, ty);
		return [cx + dx * t, cy + dy * t];
	};
	const makeShards = (): Shard[] => {
		const key = face ?? props.symbolInfo.assetKey;
		const base = app.stateApp.loadedAssets?.[key] as PIXI.Texture | undefined;
		if (!base || base === PIXI.Texture.EMPTY || !base.source) return [];
		const SW = W * faceSize * symbolScale(symbol);
		const SH = H * faceSize * symbolScale(symbol);
		shardSize = [SW, SH];
		const cx = 0.5 + (Math.random() - 0.5) * 0.2;
		const cy = 0.5 + (Math.random() - 0.5) * 0.2;
		const WEDGES = 9;
		const a0 = Math.random() * Math.PI * 2;
		// corners of the square are always rays too, so no wedge skips past a corner
		const angles = Array.from({ length: WEDGES }, (_, i) => a0 + ((i + 0.25 + Math.random() * 0.5) / WEDGES) * Math.PI * 2);
		for (const [qx, qy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) angles.push(Math.atan2(qy - cy, qx - cx));
		const around = (a: number) => (((a - a0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
		angles.sort((p, q) => around(p) - around(q));
		const edge = angles.map((a) => edgeHit(cx, cy, a));
		const mid = (p: [number, number], k: number): [number, number] => [cx + (p[0] - cx) * k, cy + (p[1] - cy) * k];
		const out: Shard[] = [];
		const add = (points: [number, number][], outer: boolean) => {
			const ux = points.reduce((a, p) => a + p[0], 0) / points.length;
			const uy = points.reduce((a, p) => a + p[1], 0) / points.length;
			const x = (ux - 0.5) * SW;
			const y = (uy - 0.5) * SH;
			const len = Math.hypot(ux - cx, uy - cy) || 0.01;
			const push = (outer ? 0.75 : 0.45) + Math.random() * 0.45;
			out.push({
				tex: base,
				points,
				x,
				y,
				dx: ((ux - cx) / len) * push + (Math.random() - 0.5) * 0.25,
				dy: ((uy - cy) / len) * push + (Math.random() - 0.5) * 0.25 - 0.2,
				spin: (Math.random() - 0.5) * (outer ? 5 : 3),
				outer,
			});
		};
		for (let i = 0; i < edge.length; i++) {
			const p = edge[i];
			const q = edge[(i + 1) % edge.length];
			const k1 = 0.38 + Math.random() * 0.2;
			const k2 = 0.38 + Math.random() * 0.2;
			const m1 = mid(p, k1);
			const m2 = mid(q, k2);
			add([[cx, cy], m1, m2], false);
			add([m1, p, q, m2], true);
		}
		return out;
	};
	const burstApart = async () => {
		shards = makeShards();
		glow.set(0.85, { duration: 0 });
		void glow.set(0, { duration: ms(320), easing: cubicOut });
		shatter.set(0, { duration: 0 });
		await shatter.set(1, { duration: ms(360), easing: cubicOut });
		shards = [];
	};

	// the flash at the sword's tip and the whip's crack, and the particles of a win (Jessica's particle sheet, particles.ts):
	// gold sparkles rise from the heaven book, embers rise and cool to ash from the hell book and the
	// Demon, feathers fall from the Angel's wings
	const flash = new Tween(0, { duration: 0 });
	const motes = new Tween(0, { duration: 0 });
	// each mote moves like a thing in air (animation audit, Dec 16 2026: they slid in straight, even
	// lines): a quick start that drag slows, a sway of its own, its own lifetime, and a size that
	// swells then shrinks. `moteT` gives one mote's 0..1 point in its own life.
	const MOTE_COUNT = 18;
	const MOTES = Array.from({ length: MOTE_COUNT }, (_, i) => ({
		x: (Math.random() - 0.5) * 1.1, // across the open pages, in cells
		rise: 0.7 + Math.random() * 0.9,
		drift: (Math.random() - 0.5) * 0.45,
		size: 0.08 + Math.random() * 0.13,
		twinkle: 6 + Math.random() * 10,
		delay: (i / MOTE_COUNT) * 0.45 + Math.random() * 0.05,
		life: 0.6 + Math.random() * 0.4, // of the time left after its delay
		drag: 2 + Math.random() * 2.5,
		sway: 0.04 + Math.random() * 0.1,
		swayRate: 5 + Math.random() * 6,
		phase: Math.random() * Math.PI * 2,
		spin: (Math.random() - 0.5) * 6,
		i,
		rock: 0.4 + Math.random() * 0.5, // a feather's swing
	}));
	type Mote = (typeof MOTES)[number];
	const moteT = (p: Mote, m: number) => Math.max(0, Math.min(1, (m - p.delay) / ((1 - p.delay) * p.life)));
	// how far along its path: fast at first, slowed by drag (0..1)
	const dragged = (p: Mote, t: number) => (1 - Math.exp(-p.drag * t)) / (1 - Math.exp(-p.drag));
	// its size over its life: swells in quickly, then shrinks away
	const lifeSize = (t: number) => Math.min(1, t / 0.12) * (1 - 0.6 * t * t);
	const swayOf = (p: Mote, t: number) => Math.sin(t * p.swayRate + p.phase) * p.sway * Math.min(1, t * 3);
	// a book's open frames are drawn on a canvas 1.5 times the closed book's (symbolFx.ts)
	// the open books and the whip's poses are painted on bigger canvases than the symbol
	const faceSize = $derived(face?.startsWith('fx.book.') ? 1.5 : face?.startsWith('fx.whip.') ? 1.6 : 1);

	const burst = async (hold: number, to = 0.9) => {
		spin.set(0, { duration: 0 });
		spin.set(1.2, { duration: ms(hold + 600), easing: cubicOut });
		await glow.set(to, { duration: ms(140), easing: cubicOut });
		await wait(hold);
		await glow.set(0, { duration: ms(380), easing: cubicOut });
	};

	// a win's pulse: a small dip first (anticipation), a springy swell past its size, then it settles
	const pulse = async (times = 2) => {
		for (let i = 0; i < (quick() ? 1 : times); i++) {
			await scale.set(0.94, { duration: ms(70), easing: cubicOut });
			await scale.set(1.15, { duration: ms(170), easing: backOut });
			await scale.set(1, { duration: ms(230), easing: backOut });
		}
	};

	const royal = async () => {
		const setFace = faceSetter();
		const side = royalSide(zoneAt(props.boardY), props.reel);
		await scale.set(1.12, { duration: ms(140), easing: cubicOut });
		await squashX.set(0, { duration: ms(150), easing: cubicIn }); // edge on
		if (!setFace(`fx.royal.${symbol}.${side}`)) return;
		glow.set(0.7, { duration: 0 });
		void glow.set(0, { duration: ms(500), easing: cubicOut });
		await squashX.set(1, { duration: ms(190), easing: backOut });
		await scale.set(1, { duration: ms(160), easing: cubicOut });
		await pulse(1);
	};

	const book = async () => {
		// a hop; the cover swings open frame by frame (Jessica's frames); it lands flat open with a flash,
		// the pages fan, and the motes rise
		const setFace = faceSetter();
		const sym = symbol as keyof typeof BOOK_FRAMES;
		const frames = BOOK_FRAMES[sym] ?? 0;
		const firstOpen = BOOK_COVER_FRAMES[sym] + 1;
		await lift.set(-0.12, { duration: ms(150), easing: cubicOut });
		for (let n = 1; n < firstOpen && n <= frames; n++) {
			if (!setFace(bookFrameKey(sym, n))) return;
			await wait(70);
		}
		if (!setFace(bookFrameKey(sym, firstOpen))) return;
		void lift.set(0, { duration: ms(220), easing: backOut });
		void (async () => {
			for (let n = firstOpen + 1; n <= frames; n++) {
				await wait(90);
				if (!setFace(bookFrameKey(sym, n))) return;
			}
		})();
		scale.set(0.92, { duration: 0 });
		void scale.set(1, { duration: ms(260), easing: backOut });
		void burst(380, 0.75);
		motes.set(0, { duration: 0 });
		await motes.set(1, { duration: ms(1000) });
	};

	const slash = async () => {
		// the sword: wind up to the left, swing hard to the right with the arc trailing it, glint, settle
		await Promise.all([
			tilt.set(-0.42, { duration: ms(190), easing: quadInOut }),
			lift.set(0.06, { duration: ms(190), easing: quadInOut }),
			scale.set(0.95, { duration: ms(190), easing: quadInOut }),
		]);
		swing.set(0, { duration: 0 });
		void swing.set(1, { duration: ms(340), easing: cubicOut });
		await Promise.all([
			tilt.set(0.46, { duration: ms(110), easing: cubicIn }),
			lift.set(-0.06, { duration: ms(110), easing: cubicIn }),
			scale.set(1.12, { duration: ms(110), easing: cubicIn }),
		]);
		flash.set(1, { duration: 0 });
		void flash.set(0, { duration: ms(380), easing: cubicOut });
		for (const t of [0.4, 0.47, 0.43]) await tilt.set(t, { duration: ms(40) });
		await wait(110);
		await Promise.all([
			tilt.set(0, { duration: ms(280), easing: backOut }),
			lift.set(0, { duration: ms(280), easing: backOut }),
			scale.set(1, { duration: ms(280), easing: backOut }),
		]);
	};

	const lash = async () => {
		// the whip (Jessica's frames): the tail lifts, winds back over the shoulder, snaps straight with the
		// crack at the tip and its ring, coils back and settles to rest, the handle held still throughout
		const setFace = faceSetter();
		const wind = Promise.all([
			tilt.set(-0.12, { duration: ms(240), easing: quadInOut }),
			lift.set(0.04, { duration: ms(240), easing: quadInOut }),
		]);
		for (let n = 1; n < WHIP_CRACK_FRAME; n++) {
			if (!setFace(whipFrameKey(n))) return;
			await wait(65);
		}
		await wind;
		if (!setFace(whipFrameKey(WHIP_CRACK_FRAME))) return;
		void tilt.set(0.08, { duration: ms(60), easing: cubicIn });
		void lift.set(-0.03, { duration: ms(60), easing: cubicIn });
		crack.set(0, { duration: 0 });
		void crack.set(1, { duration: ms(420), easing: cubicOut });
		flash.set(1, { duration: 0 });
		void flash.set(0, { duration: ms(300), easing: cubicOut });
		await wait(110);
		for (const [n, t] of [
			[WHIP_CRACK_FRAME + 1, -0.05],
			[WHIP_CRACK_FRAME + 2, 0.03],
			[WHIP_CRACK_FRAME + 3, -0.015],
		] as const) {
			if (n <= WHIP_FRAMES && !setFace(whipFrameKey(n))) return;
			void tilt.set(t, { duration: ms(70) });
			await wait(75);
		}
		void tilt.set(0, { duration: ms(200), easing: backOut });
		void lift.set(0, { duration: ms(200), easing: backOut });
		for (let n = WHIP_CRACK_FRAME + 4; n <= WHIP_FRAMES; n++) {
			if (!setFace(whipFrameKey(n))) return;
			await wait(80);
		}
		setFace(undefined);
	};

	const beat = async () => {
		// two strong beats and a settle: up fast, down a little past rest, up again, home
		for (const [to, d] of [
			[0.42, 150],
			[-0.12, 130],
			[0.34, 140],
			[-0.08, 120],
			[0, 220],
		] as const)
			await flap.set(to, { duration: ms(d), easing: to > 0 ? cubicOut : quadInOut });
	};
	const grin = async () => {
		void burst(450);
		void beat();
		motes.set(0, { duration: 0 });
		void motes.set(1, { duration: ms(1500) });
		await scale.set(1.1, { duration: ms(160), easing: cubicOut });
		await smile.set(1, { duration: ms(220), easing: cubicOut });
		await scale.set(1, { duration: ms(200), easing: cubicOut });
		await pulse(1);
	};

	const scatter = async () => {
		// the soul swells and spins in its ring, the light bursts behind
		void burst(420, 0.8);
		soulTurn.set(0, { duration: 0 });
		void soulTurn.set(Math.PI * 2, { duration: ms(900), easing: cubicOut });
		await soulSwell.set(1, { duration: ms(200), easing: backOut });
		await tilt.set(0.05, { duration: ms(60) });
		for (const t of [-0.04, 0.025, 0]) await tilt.set(t, { duration: ms(60) });
		await soulSwell.set(0, { duration: ms(360), easing: cubicOut });
		await pulse(1);
	};

	const wildWin = async () => {
		// the wild: its gold light bursts behind it and it swells twice
		void burst(420, 0.9);
		await scale.set(1.14, { duration: ms(150), easing: cubicOut });
		await scale.set(1, { duration: ms(200), easing: backOut });
		await pulse(1);
	};

	// it lands: squashed flat at the moment it hits (wider, its feet kept on the cell), then springs
	// back past round and settles. depth: how hard it hits (royals light, the Angel and the Demon heaviest)
	const settle = async (depth = 0.12) => {
		const sy = 1 - depth;
		squashY.set(sy, { duration: 0 });
		squashX.set(1 + depth * 0.75, { duration: 0 });
		lift.set(depth * 0.42, { duration: 0 });
		await Promise.all([
			squashY.set(1, { duration: ms(300), easing: backOut }),
			squashX.set(1, { duration: ms(300), easing: backOut }),
			lift.set(0, { duration: ms(300), easing: backOut }),
		]);
	};

	// a bought feature's Scatter dropping in: it falls toward the board from above the camera (big and
	// see-through), slams onto its cell, squashes and settles. Toward the camera, not down the column,
	// so it reads as a drop on the sideways board too.
	const appear = new Tween(1, { duration: 0 });
	const drop = async () => {
		appear.set(0, { duration: 0 });
		scale.set(2.6, { duration: 0 });
		void appear.set(1, { duration: ms(200) });
		await scale.set(1, { duration: ms(300), easing: cubicIn });
		squashX.set(1.12, { duration: 0 });
		scale.set(0.88, { duration: 0 });
		await Promise.all([
			squashX.set(1, { duration: ms(260), easing: backOut }),
			scale.set(1, { duration: ms(260), easing: backOut }),
		]);
	};

	const reset = () => {
		faceGen++; // any frame-by-frame moment still stepping stops here
		// A burst still flying when the cell is refilled: its tween is cut short below and never finishes,
		// so burstApart never clears its shards, and the shards would hide the new symbol for good (the
		// cascade refills ~20 ms after a burst's 360 ms, so on a slow frame the refill comes first).
		shards = [];
		appear.set(1, { duration: 0 });
		for (const t of [squashX, squashY, scale]) t.set(1, { duration: 0 });
		for (const t of [lift, tilt, glow, smile, flash, motes, flap, soulSwell, soulTurn, soulDrop, swing, crack, shatter])
			t.set(0, { duration: 0 });
		face = undefined;
	};

	// between spins, now and then (BaseMoments.svelte picks the cell): a small move of its own, per kind.
	// Only while it rests, so it never fights a landing or a win.
	const resting = () => props.state === 'static' || props.state === 'postWinStatic';
	const fidget = async () => {
		if (kind === 'book') {
			// the cover lifts and drops back
			lift.set(-0.04, { duration: 160, easing: cubicOut });
			await squashX.set(0.88, { duration: 160, easing: cubicOut });
			lift.set(0, { duration: 320, easing: backOut });
			await squashX.set(1, { duration: 320, easing: backOut });
		} else if (kind === 'lash') {
			// the whip twitches
			await tilt.set(0.09, { duration: 90, easing: cubicOut });
			await tilt.set(-0.05, { duration: 120 });
			await tilt.set(0, { duration: 260, easing: backOut });
		} else if (kind === 'slash') {
			// a glint runs off the blade
			flash.set(0.9, { duration: 0 });
			await flash.set(0, { duration: 650, easing: cubicOut });
		} else if (kind === 'smile') {
			// a wing beat and a flicker of the grin
			smile.set(1, { duration: 80 });
			await flap.set(0.22, { duration: 140, easing: cubicOut });
			await flap.set(0, { duration: 260, easing: backOut });
			await wait(260);
			await smile.set(0, { duration: 200 });
		} else if (kind === 'scatter') {
			// the soul swells and turns a little in its ring
			soulSwell.set(0.35, { duration: 200, easing: cubicOut }).then(() => soulSwell.set(0, { duration: 420 }));
			await soulTurn.set(soulTurn.current + 0.7, { duration: 620, easing: quadInOut });
		} else {
			// royals and the rest: a faint light behind and a breath
			glow.set(0.3, { duration: 160, easing: cubicOut }).then(() => glow.set(0, { duration: 500 }));
			await scale.set(1.05, { duration: 160, easing: cubicOut });
			await scale.set(1, { duration: 360, easing: backOut });
		}
	};
	$effect(() =>
		onFidget((reel, row) => {
			if (props.boardY === undefined || reel !== props.reel || !resting()) return;
			if (Math.floor(props.boardY / SYMBOL_SIZE) === row) void fidget();
		}),
	);

	// each new state plays its moment, then says it is done
	$effect(() => {
		void props.symbolInfo;
		const state = props.state;
		const done = props.oncomplete;
		if (state === 'win') {
			const play =
				kind === 'royal'
					? royal
					: kind === 'book'
						? book
						: kind === 'slash'
							? slash
							: kind === 'lash'
								? lash
								: kind === 'smile'
								? grin
								: kind === 'scatter'
									? scatter
									: kind === 'wild'
										? wildWin
									: () => pulse(2);
			void play().then(() => done?.());
		} else if (state === 'land') {
			reset();
			// each kind of symbol lands with its own weight: the royals light and quick, the books and
			// weapons with a thud, the Angel and the Demon deepest (one landing sound, pitched per kind)
			const heavy = kind === 'smile' ? 2 : kind === 'royal' ? 0 : 1;
			soulSfx('symbol_land', [0.4, 0.55, 0.7][heavy], [1.18, 0.96, 0.8][heavy]);
			if (kind === 'smile') {
				// the Angel / the Demon land with a move of their own: a hop, two wing beats and a quick
				// grin (no light behind them: that is only for a win, Jessica 2026-12-10)
				void beat();
				wait(160)
					.then(() => lift.set(-0.1, { duration: ms(130), easing: cubicOut }))
					.then(() => lift.set(0, { duration: ms(260), easing: backOut }));
				smile.set(1, { duration: ms(120), easing: cubicOut })
					.then(() => wait(380))
					.then(() => smile.set(0, { duration: ms(260) }));
			}
			if (kind === 'scatter') {
				// the ring lands empty and its soul falls in from above, then swells as it settles
				// (Jessica, 2026-12-15: so players see what a Scatter is)
				soulDrop.set(-1.1, { duration: 0 });
				soulDrop
					.set(0, { duration: ms(380), easing: backOut })
					.then(() => soulSwell.set(0.6, { duration: ms(120), easing: cubicOut }))
					.then(() => soulSwell.set(0, { duration: ms(300) }));
			}
			void settle([0.1, 0.14, 0.18][heavy]).then(() => done?.());
		} else if (state === 'drop') {
			reset();
			void drop().then(() => done?.());
		} else if (state === 'explosion') {
			// it bursts: a flash, then the shards fly
			soulSfx('symbol_burst', 0.75);
			void burstApart().then(() => done?.());
		} else if (state === 'postWinStatic') {
			// keep what it turned into until it bursts
			done?.();
		} else {
			reset();
			done?.();
		}
	});

	const tipY = $derived(-H * 0.46); // the sword's tip
	// where the whip cracks: the lash's tip in its straight frame (whipFrames.ts), scaled as the symbol is
	const crackX = $derived(W * WHIP_TIP.x * symbolScale(symbol));
	const crackY = $derived(H * WHIP_TIP.y * symbolScale(symbol));
</script>

<!-- always present (hidden when unused) so it stays behind the picture -->
<Sprite
	key="angel2.burst"
	anchor={0.5}
	x={props.x}
	y={props.y}
	width={SYMBOL_SIZE * 1.9}
	height={SYMBOL_SIZE * 1.9}
	rotation={isDemon ? -spin.current : spin.current}
	tint={glowTint}
	alpha={glow.current}
	visible={(shards.length > 0 || (kind !== 'slash' && kind !== 'lash' && kind !== 'plain')) && glow.current > 0.01}
	blendMode="add"
/>
<Container
	x={props.x}
	y={(props.y ?? 0) + lift.current * SYMBOL_SIZE}
	rotation={tilt.current}
	visible={shards.length === 0}
	alpha={appear.current}
>
	<Container
		y={symbolShiftY(symbol) * H}
		scale={{
			x: (symbolScale(symbol) * scale.current * squashX.current) / Math.sqrt(1 + stretch.current),
			y: symbolScale(symbol) * scale.current * squashY.current * (1 + stretch.current),
		}}
	>
		{#if kind === 'smile'}
			<!-- the Angel / the Demon in parts: wings behind (they beat from the shoulder), the bust, the grin -->
			{@const roots = WING_ROOTS[symbol as 'H1' | 'H2']}
			{#each [['L', 1], ['R', -1]] as const as [side, dir], idx (idx)}
				{@const r = roots[side]}
				<!-- each wing is on a 768 canvas with the 512 cell in its middle, so its beat can pass the cell's edge -->
				<Sprite
					key={`rig.${symbol}.wing${side}`}
					anchor={{ x: (r.x + 128) / 768, y: (r.y + 128) / 768 }}
					x={(r.x / 512 - 0.5) * W}
					y={(r.y / 512 - 0.5) * H}
					rotation={dir * flap.current}
					width={W * 1.5}
					height={H * 1.5}
				/>
			{/each}
			<Sprite anchor={0.5} key={`rig.${symbol}.bust`} width={W} height={H} />
			{#if smile.current > 0.01}
				<Sprite anchor={0.5} key={`rig.${symbol}.grin`} width={W} height={H} alpha={smile.current} />
			{/if}
		{:else if kind === 'scatter'}
			<!-- the Scatter in two layers: the ring, and its soul swelling and turning inside it -->
			<Sprite anchor={0.5} key="fx.scatter.ring" width={W} height={H} />
			<Container y={soulDrop.current * H} alpha={Math.min(1, 1 + soulDrop.current * 0.6)}>
				<Sprite
					anchor={0.5}
					key="fx.scatter.soul"
					rotation={soulTurn.current}
					width={W * (1 + 0.22 * soulSwell.current)}
					height={H * (1 + 0.22 * soulSwell.current)}
				/>
				<!-- the S: says what this is; it stays upright while the soul turns -->
				<Text
					anchor={0.5}
					y={H * 0.02}
					scale={1 + 0.22 * soulSwell.current}
					text="S"
					style={{
						fontFamily: TITLE_FONT,
						fontWeight: '900',
						fontSize: H * 0.34,
						fill: 0xfff4d0,
						stroke: { color: 0x7a3e08, width: H * 0.035 },
						dropShadow: { color: 0xffb640, blur: H * 0.05, distance: 0, alpha: 0.9 },
					}}
				/>
			</Container>
		{:else}
			<Sprite
				anchor={0.5}
				key={face ?? props.symbolInfo.assetKey}
				width={W * faceSize}
				height={H * faceSize}
			/>
		{/if}
	</Container>
	{#if kind === 'slash' && flash.current > 0.01}
		<!-- the glint at the sword's tip -->
		<Sprite
			key="angel2.burst"
			anchor={0.5}
			y={tipY}
			width={SYMBOL_SIZE * (0.35 + 0.6 * (1 - flash.current))}
			height={SYMBOL_SIZE * (0.35 + 0.6 * (1 - flash.current))}
			rotation={flash.current * 1.5}
			tint={fxLight[symbol] ?? 0xffffff}
			alpha={flash.current}
			blendMode="add"
		/>
	{/if}
</Container>
<!-- no slash arc: the gold crescent and the whip's red line flashed by like stray yellow and red arrows
     (Jessica, 2026-12-14). The glint at the sword's tip and the crack's ring and flash stay. -->
{#if kind === 'lash' && crack.current > 0.001 && crack.current < 0.999}
	<!-- the crack: a flash and a ring burst at the lash's tip -->
	{@const k = crack.current}
	<Graphics
		x={props.x}
		y={props.y}
		blendMode="add"
		draw={(g) => {
			g.circle(crackX, crackY, SYMBOL_SIZE * (0.08 + 0.5 * k)).stroke({
				color: 0xffd0a0,
				alpha: 0.8 * (1 - k),
				width: SYMBOL_SIZE * 0.04 * (1 - k) + 1,
			});
		}}
	/>
	<Sprite
		key="angel2.burst"
		anchor={0.5}
		x={(props.x ?? 0) + crackX}
		y={(props.y ?? 0) + crackY}
		width={SYMBOL_SIZE * (0.3 + 0.7 * k)}
		height={SYMBOL_SIZE * (0.3 + 0.7 * k)}
		rotation={k * 2}
		tint={fxLight.M1}
		alpha={flash.current}
		blendMode="add"
	/>
{/if}
{#if (kind === 'book' || kind === 'smile') && motes.current > 0.001 && motes.current < 0.999}
	<Container x={props.x} y={props.y}>
		{#each MOTES as p, idx (idx)}
			{@const t = moteT(p, motes.current)}
			{@const d = dragged(p, t)}
			{@const fade = t < 0.1 ? t / 0.1 : t > 0.6 ? 1 - (t - 0.6) / 0.4 : 1}
			{#if t > 0 && t < 1}
				{#if symbol === 'H1'}
					<!-- feathers shaken from the wings: thrown out sideways, then falling and rocking -->
					<Sprite
						key={FEATHERS[p.i % FEATHERS.length]}
						anchor={0.5}
						x={(p.x * 0.5 + Math.sign(p.x || 1) * (0.25 + 0.4 * d) + swayOf(p, t) * 1.6) * SYMBOL_SIZE}
						y={(-0.15 - 0.3 * Math.sin(Math.min(1, t * 2.2) * Math.PI * 0.5) * (1 - t) + 0.6 * Math.max(0, t - 0.25)) * SYMBOL_SIZE}
						width={SYMBOL_SIZE * (p.size + 0.08) * (0.85 + 0.15 * Math.cos(t * p.swayRate + p.phase))}
						height={SYMBOL_SIZE * (p.size + 0.08)}
						rotation={Math.sin(t * p.swayRate + p.phase) * p.rock}
						alpha={fade}
					/>
				{:else if symbol === 'L1'}
					<!-- gold sparkles rising from the pages, twinkling -->
					<Sprite
						key={SPARKS[p.i % SPARKS.length]}
						anchor={0.5}
						x={(p.x + p.drift * d + swayOf(p, t)) * SYMBOL_SIZE}
						y={(-0.05 - p.rise * d) * SYMBOL_SIZE}
						width={SYMBOL_SIZE * p.size * 1.6 * lifeSize(t) * (0.7 + 0.3 * Math.sin(t * p.twinkle * 3 + p.phase))}
						height={SYMBOL_SIZE * p.size * 1.6 * lifeSize(t) * (0.7 + 0.3 * Math.sin(t * p.twinkle * 3 + p.phase))}
						alpha={fade}
						blendMode="add"
					/>
				{:else}
					<!-- embers (the hell book, the Demon): rise, turn, cool to ash -->
					{@const e = emberAt(t)}
					<Sprite
						key={e.key}
						anchor={0.5}
						x={(p.x + p.drift * d + swayOf(p, t) * 1.3) * SYMBOL_SIZE}
						y={((kind === 'smile' ? -0.2 : -0.05) - p.rise * (0.6 * d + 0.4 * t)) * SYMBOL_SIZE}
						width={SYMBOL_SIZE * p.size * 1.25 * lifeSize(t)}
						height={SYMBOL_SIZE * p.size * 1.25 * lifeSize(t)}
						rotation={t * p.spin}
						alpha={fade * (e.glowing ? 1 : 0.7)}
						blendMode={e.glowing ? 'add' : 'normal'}
					/>
				{/if}
			{/if}
		{/each}
	</Container>
{/if}
{#if shards.length}
	<!-- the burst: the shards fly out from the centre, spinning, shrinking and fading -->
	<Container x={props.x} y={props.y}>
		{#each shards as s, idx (idx)}
			{@const t = shatter.current}
			<ShardMesh
				texture={s.tex}
				points={s.points}
				size={shardSize}
				x={s.x + s.dx * SYMBOL_SIZE * 0.9 * t}
				y={s.y + s.dy * SYMBOL_SIZE * 0.9 * t + SYMBOL_SIZE * 0.45 * t * t}
				rotation={s.spin * t}
				scale={1 - 0.3 * t}
				alpha={t < 0.5 ? 1 : 1 - (t - 0.5) / 0.5}
			/>
		{/each}
	</Container>
{/if}
