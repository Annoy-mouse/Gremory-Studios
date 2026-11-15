// The Santa Paws bonus train (approved animation: art/train/scene.reference.js, packed from the studio's handoff),
// ported to native PixiJS so nothing is re-uploaded to the GPU per frame: the candy-cane track is drawn ONCE to a
// small canvas, then the engine, the two wagons, their wheels, the engine's wheel rod and pins and the steam are
// sprites that only move; just the two couplings (two short lines) are redrawn each frame.
// The waiting wagons hide behind the REAL gifts and snow: a feathered cut-out of the background
// (art/train/build_foreground.py) drawn over them, instead of the reference's alpha mask (no mask pass at all; alpha
// masks interfered with the win signs' light sweep and made the train vanish).
// Geometry, timings, easing, draw order and the art atlas are the approved ones, in the approved 2048 x 1104 design
// space (BonusTrain.svelte fits that space onto the background).
//   idle     the engine sits on the right by the gifts, bobbing very slightly, with a white puff of steam every
//            5.5 s; the wagons wait behind it, hidden behind the gifts and snow (the feathered foreground cut-out)
//   play()   the coupled train pulls left to the centre in 3.6 s, decelerates and stops with a white puff; the wheels
//            turn with the distance travelled and the rod stays pinned to the wheel; resolves on arrival
//   reset()  back to the idle position (a short fade, so it never jumps in view)
//   park()   at the centre without the journey (a bonus resumed after a reload starts with the train already there)
// During free spins the train stays at the centre (src/train/game.ts); a retrigger there just puffs its steam.
//   shatter() the bonus is over: the train frosts over and cracks, shudders, and bursts into pieces of itself and ice
//            shards that fly up and fall away; then the pieces gather at the idle spot and rebuild it, with sparkles
//            and a puff of steam, ready for the next bonus
import { Container, Graphics, Rectangle, Sprite, Texture } from 'pixi.js';
import { gsap } from 'gsap';

import { getFxTextures } from '../frost/fxTextures';
import { scatterAudio } from '../scatter/audio';

export const DESIGN = { width: 2048, height: 1104 };
/** the texture area: only the bottom of the design space is ever drawn into */
const TOP = 704;
/** the train is drawn this much larger than the approved reference (its art has room to spare: the engine's 865 px
 * of atlas is drawn about 200 px wide), with every length along the train scaled with it */
const TRAIN_SCALE = 1.2;
/** car offsets along the track (engine, wagon, wagon): 6 px between the cars' chassis (reference units) */
const OFFSETS = [0, 206, 347].map((o) => o * TRAIN_SCALE);
const WIDTHS = [200, 135, 135];
/** the whole train, engine nose to the last wagon's tail (reference units) */
const TRAIN_LENGTH = 347 + 135;
/** where the engine stops: the train comes to rest centred on the screen */
const STOP_X = Math.round(1024 - (TRAIN_LENGTH * TRAIN_SCALE) / 2);
const IDLE_X = 1556;
const BASELINE = 990;
const DURATION = 3.6;

type Frame = [number, number, number, number];
const ATLAS: Record<string, Frame> = {
	engine: [270, 0, 865, 455],
	wagon: [85, 485, 565, 255],
	giftA: [710, 500, 245, 235],
	giftB: [990, 510, 235, 225],
	wheel: [48, 770, 245, 245],
	rod: [335, 845, 480, 100],
};

/** the approved deceleration: constant speed, then a smooth ease into the stop */
const eased = (u: number) => (u < 0.7 ? u / 0.85 : (0.7 + (u - 0.7) - ((u - 0.7) * (u - 0.7)) / 0.6) / 0.85);
/** a point `d` along the line from the idle spot to the stop (beyond the start it keeps going right) */
const along = (d: number) => {
	const length = IDLE_X - STOP_X;
	if (d <= 0) return { x: IDLE_X - d, y: BASELINE };
	if (d >= length) return { x: STOP_X, y: BASELINE };
	return { x: IDLE_X - d, y: BASELINE };
};

const canvas = (w: number, h: number) => {
	const c = document.createElement('canvas');
	c.width = w;
	c.height = h;
	return c;
};

/** the cached candy-cane track: drawn once, exactly as approved (rails buried in snow past the stop and by the gifts) */
const drawTrack = () => {
	const c = canvas(DESIGN.width, DESIGN.height - TOP);
	const rail = c.getContext('2d')!;
	rail.translate(0, -TOP);
	for (let x = 278; x < 2048; x += 36) {
		rail.fillStyle = 'rgba(36,65,109,.18)';
		rail.beginPath();
		rail.roundRect(x - 3, 983, 17, 34, 5);
		rail.fill();
		rail.fillStyle = '#855333';
		rail.beginPath();
		rail.roundRect(x, 983, 10, 31, 3);
		rail.fill();
		rail.fillStyle = '#d3a16a';
		rail.fillRect(x + 2, 984, 3, 28);
		rail.fillStyle = '#eaf7ff';
		rail.beginPath();
		rail.roundRect(x - 2, 983, 14, 5, 2);
		rail.fill();
	}
	for (const y of [987, 1005]) {
		rail.save();
		rail.beginPath();
		rail.roundRect(270, y - 4, 1780, 9, 4);
		rail.clip();
		const glaze = rail.createLinearGradient(0, y - 4, 0, y + 5);
		glaze.addColorStop(0, '#ffffff');
		glaze.addColorStop(0.45, '#fff9ed');
		glaze.addColorStop(1, '#b9c9df');
		rail.fillStyle = glaze;
		rail.fillRect(270, y - 4, 1780, 9);
		for (let x = 260; x < 2050; x += 24) {
			rail.fillStyle = '#d92c43';
			rail.beginPath();
			rail.moveTo(x, y - 4);
			rail.lineTo(x + 9, y - 4);
			rail.lineTo(x + 17, y + 5);
			rail.lineTo(x + 8, y + 5);
			rail.closePath();
			rail.fill();
		}
		rail.fillStyle = 'rgba(255,255,255,.65)';
		rail.fillRect(270, y - 3, 1780, 2);
		rail.restore();
		rail.strokeStyle = 'rgba(92,53,71,.35)';
		rail.lineWidth = 1;
		rail.beginPath();
		rail.moveTo(270, y + 5);
		rail.lineTo(2048, y + 5);
		rail.stroke();
	}
	// the line disappears under a snowdrift just beyond the centre stop
	rail.save();
	rail.globalCompositeOperation = 'destination-in';
	const buried = rail.createLinearGradient(STOP_X - 100, 0, STOP_X - 12, 0);
	buried.addColorStop(0, 'rgba(255,255,255,0)');
	buried.addColorStop(0.35, 'rgba(255,255,255,.08)');
	buried.addColorStop(0.7, 'rgba(255,255,255,.5)');
	buried.addColorStop(1, 'rgba(255,255,255,1)');
	rail.fillStyle = buried;
	rail.fillRect(0, 0, 2048, 1104);
	rail.restore();
	rail.save();
	rail.globalCompositeOperation = 'destination-out';
	for (const [x, y, rx, ry] of [
		[STOP_X - 64, 987, 30, 6],
		[STOP_X - 49, 1005, 28, 6],
		[STOP_X - 27, 1013, 23, 4],
	]) {
		rail.beginPath();
		rail.ellipse(x, y, rx, ry, -0.12, 0, Math.PI * 2);
		rail.fill();
	}
	rail.restore();
	// ... and under the snow banked against the right-hand gift, with uneven snow lips (no hard cut-off)
	rail.save();
	rail.globalCompositeOperation = 'destination-in';
	const giftSnow = rail.createLinearGradient(1680, 0, 1772, 0);
	giftSnow.addColorStop(0, 'rgba(255,255,255,1)');
	giftSnow.addColorStop(0.35, 'rgba(255,255,255,.85)');
	giftSnow.addColorStop(0.7, 'rgba(255,255,255,.2)');
	giftSnow.addColorStop(1, 'rgba(255,255,255,0)');
	rail.fillStyle = giftSnow;
	rail.fillRect(0, 0, 2048, 1104);
	rail.restore();
	rail.save();
	rail.globalCompositeOperation = 'destination-out';
	for (const [x, y, rx, ry] of [
		[1738, 987, 25, 5],
		[1727, 1005, 23, 5],
		[1718, 1013, 26, 4],
	]) {
		rail.beginPath();
		rail.ellipse(x, y, rx, ry, 0.15, 0, Math.PI * 2);
		rail.fill();
	}
	rail.restore();
	return c;
};

/** one soft white steam puff */
const drawPuff = () => {
	const c = canvas(128, 128);
	const g = c.getContext('2d')!;
	const cloud = g.createRadialGradient(64, 64, 0, 64, 64, 64);
	cloud.addColorStop(0, 'white');
	cloud.addColorStop(0.55, 'rgba(255,255,255,.9)');
	cloud.addColorStop(1, 'rgba(255,255,255,0)');
	g.fillStyle = cloud;
	g.fillRect(0, 0, 128, 128);
	return c;
};

type Car = { root: Container; body: Sprite; wheels: Sprite[]; bodyY: number; width: number };
/** a piece of the train for the shatter: its texture, its centre in its car (car units) and its size */
type PieceDef = { tex: Texture; cx: number; cy: number; w: number; h: number; car: number };
type Piece = { s: Sprite; hx: number; hy: number };
/** how the bodies break: columns x rows */
const GRID = { engine: [5, 3], wagon: [4, 2] } as const;

/** the foreground the wagons wait behind: its texture and its rectangle in design units ([x, y, width, height]) */
export type TrainForeground = { texture: Texture; rect: [number, number, number, number] };

export const createTrainScene = (atlas: Texture, foreground: TrainForeground) => {
	const frame = (name: keyof typeof ATLAS) => {
		const [x, y, w, h] = ATLAS[name];
		return new Texture({ source: atlas.source, frame: new Rectangle(x, y, w, h) });
	};
	/** a sprite drawn like the approved crop(): top-left at (x, y), `w` wide, height in proportion */
	const crop = (name: keyof typeof ATLAS, x: number, y: number, w: number) => {
		const s = new Sprite(frame(name));
		s.position.set(x, y);
		s.width = w;
		s.height = (w * ATLAS[name][3]) / ATLAS[name][2];
		return s;
	};

	const root = new Container();
	root.label = 'santa-paws-bonus-train';
	root.eventMode = 'none';
	const own: Texture[] = [];
	const subTextures: Texture[] = [];
	const own2 = (t: Texture) => {
		subTextures.push(t);
		return t;
	};
	const fromCanvas = (c: HTMLCanvasElement) => {
		const t = Texture.from(c);
		own.push(t);
		return t;
	};

	const track = new Sprite(fromCanvas(drawTrack()));
	track.y = TOP;
	const consist = new Container(); // the whole train
	const front = new Sprite(foreground.texture);
	front.position.set(foreground.rect[0], foreground.rect[1]);
	front.width = foreground.rect[2];
	front.height = foreground.rect[3];
	const couplings = new Graphics();
	consist.addChild(couplings);
	const puffTexture = fromCanvas(drawPuff());
	const steam = new Container();
	const puffs = Array.from({ length: 12 }, () => {
		const s = new Sprite(puffTexture);
		s.anchor.set(0.5);
		s.visible = false;
		steam.addChild(s);
		return s;
	});
	root.addChild(track, consist, front, steam);

	// the cars: drawn wagon 2, wagon 1, engine (the engine on top), couplings underneath
	const cars: Car[] = [];
	for (let i = 2; i >= 0; i--) {
		const car = new Container();
		const width = WIDTHS[i];
		const bodyY = i ? -65 : -112;
		const body = crop(i ? 'wagon' : 'engine', 0, bodyY, width);
		car.addChild(body);
		if (i) car.addChild(crop('giftA', 10, -100, 50), crop('giftB', 65, -108, 56));
		const wheels = (i ? [30, 106] : [52, 103, 154]).map((x) => {
			const z = i ? 34 : 42;
			const w = new Sprite(frame('wheel'));
			w.anchor.set(0.5);
			w.width = z;
			w.height = z;
			w.position.set(x, i ? -6 : -10);
			car.addChild(w);
			return w;
		});
		car.scale.set(TRAIN_SCALE);
		cars[i] = { root: car, body, wheels, bodyY, width };
		consist.addChild(car);
	}
	// the engine's wheel rod and its two pins (the atlas rod's eyes are at (52, 54) and (427, 54))
	const ROD_SCALE = 102 / 375;
	const rod = crop('rod', 0, 0, 480 * ROD_SCALE);
	const pin = () => {
		const p = new Graphics().circle(0, 0, 3.4).fill(0xa86b12).circle(0, 0, 2.2).fill(0xffe08a);
		return p;
	};
	const pins = [pin(), pin()];
	cars[0].root.addChild(rod, ...pins);

	// the pieces the train breaks into (and rebuilds from): its bodies cut into a grid, its gifts, wheels and rod
	const fx = getFxTextures();
	const pieceDefs: PieceDef[] = [];
	const sub = (name: keyof typeof ATLAS, fx0: number, fy0: number, fw: number, fh: number) => {
		const [x, y] = ATLAS[name];
		return new Texture({ source: atlas.source, frame: new Rectangle(x + fx0, y + fy0, fw, fh) });
	};
	for (let i = 0; i < 3; i++) {
		const name = i ? 'wagon' : 'engine';
		const [, , fw, fh] = ATLAS[name];
		const [cols, rows] = GRID[name];
		const k = WIDTHS[i] / fw;
		const by = i ? -65 : -112;
		for (let c = 0; c < cols; c++)
			for (let r = 0; r < rows; r++) {
				const x0 = Math.round((c * fw) / cols);
				const x1 = Math.round(((c + 1) * fw) / cols);
				const y0 = Math.round((r * fh) / rows);
				const y1 = Math.round(((r + 1) * fh) / rows);
				const w = (x1 - x0) * k;
				const h = (y1 - y0) * k;
				pieceDefs.push({ tex: own2(sub(name, x0, y0, x1 - x0, y1 - y0)), cx: x0 * k + w / 2, cy: by + y0 * k + h / 2, w, h, car: i });
			}
		if (i) {
			pieceDefs.push({ tex: frame('giftA'), cx: 10 + 25, cy: -100 + (50 * 235) / 245 / 2, w: 50, h: (50 * 235) / 245, car: i });
			pieceDefs.push({ tex: frame('giftB'), cx: 65 + 28, cy: -108 + (56 * 225) / 235 / 2, w: 56, h: (56 * 225) / 235, car: i });
		}
		const z = i ? 34 : 42;
		for (const x of i ? [30, 106] : [52, 103, 154]) pieceDefs.push({ tex: frame('wheel'), cx: x, cy: i ? -6 : -10, w: z, h: z, car: i });
	}
	pieceDefs.push({ tex: frame('rod'), cx: 52 + (480 * ROD_SCALE) / 2 - 52 * ROD_SCALE, cy: -10, w: 480 * ROD_SCALE, h: 100 * ROD_SCALE, car: 0 });
	const pieceLayer = new Container();
	const cracks = new Graphics();
	cracks.alpha = 0;
	consist.addChild(cracks);
	root.addChildAt(pieceLayer, root.getChildIndex(front));

	let start = 0;
	let running = false;
	let disposed = false;
	let finish: (() => void) | undefined;
	let fade: gsap.core.Tween | undefined;
	/** a puff of steam on demand (the rebuilt train), its start time */
	let extraPuff = -1e9;
	let breaking: gsap.core.Timeline | undefined;
	let pieces: Piece[] = [];
	let shards: Sprite[] = [];
	let doneBreaking: (() => void) | undefined;

	const rnd = (a: number, b: number) => a + Math.random() * (b - a);
	const clearPieces = () => {
		for (const p of pieces) p.s.destroy();
		for (const s of shards) s.destroy();
		pieces = [];
		shards = [];
	};
	/** the pieces laid out on the cars as they stand now */
	const layPieces = () =>
		pieceDefs.map((d) => {
			const car = cars[d.car].root;
			const s = new Sprite(d.tex);
			s.anchor.set(0.5);
			s.width = d.w * TRAIN_SCALE;
			s.height = d.h * TRAIN_SCALE;
			const hx = car.x + d.cx * TRAIN_SCALE;
			const hy = car.y + d.cy * TRAIN_SCALE;
			s.position.set(hx, hy);
			pieceLayer.addChild(s);
			return { s, hx, hy };
		});
	/** jagged cracks of light across the bodies */
	const drawCracks = () => {
		cracks.clear();
		for (let i = 0; i < 3; i++) {
			const car = cars[i];
			const w = car.width * TRAIN_SCALE;
			const top = (car.bodyY + 6) * TRAIN_SCALE;
			const bottom = -4 * TRAIN_SCALE;
			for (let n = 0; n < (i ? 3 : 5); n++) {
				let x = car.root.x + rnd(0.1, 0.9) * w;
				let y = car.root.y + rnd(top, bottom);
				cracks.moveTo(x, y);
				for (let k = 0; k < 5; k++) {
					x += rnd(-16, 16);
					y += rnd(-14, 14);
					cracks.lineTo(x, y);
				}
			}
		}
		cracks.stroke({ width: 2.2, color: 0xffffff, alpha: 0.95 }).stroke({ width: 5, color: 0x9fdcff, alpha: 0.35 });
	};

	const point = (x0: number, y0: number, angle: number, x: number, y: number) => ({
		x: x0 + x * Math.cos(angle) - y * Math.sin(angle),
		y: y0 + x * Math.sin(angle) + y * Math.cos(angle),
	});

	const draw = () => {
		if (disposed) return;
		const now = performance.now();
		const elapsed = running ? Math.max(0, (now - start) / 1000) : 0;
		const u = Math.min(1, elapsed / DURATION);
		const travelled = (IDLE_X - STOP_X) * eased(u);
		const poses = OFFSETS.map((offset, i) => {
			const dist = travelled - offset;
			const p = along(dist);
			const back = along(dist - (i ? 135 : 200) * TRAIN_SCALE);
			const angle = Math.atan2(p.y - back.y, p.x - back.x) - Math.PI;
			return { ...p, angle, dist };
		});
		const bob = Math.sin(now * 0.015) * 0.65;
		poses.forEach((p, i) => {
			const car = cars[i];
			car.root.position.set(p.x, p.y);
			car.root.rotation = p.angle;
			car.body.y = car.bodyY + bob;
			const a = -p.dist / (i ? 17 : 21);
			for (const w of car.wheels) w.rotation = a;
			if (!i) {
				const pinX = 52 + Math.cos(a) * 7;
				const pinY = -10 + Math.sin(a) * 7;
				rod.position.set(pinX - 52 * ROD_SCALE, pinY - 54 * ROD_SCALE);
				pins[0].position.set(pinX, pinY);
				pins[1].position.set(pinX + 102, pinY);
			}
		});
		// couplings attach to the cars' chassis ends, not their sprite boxes
		couplings.clear();
		for (let i = 0; i < 2; i++) {
			const a = poses[i];
			const b = poses[i + 1];
			const p = point(a.x, a.y, a.angle, (WIDTHS[i] - 16) * TRAIN_SCALE, -22 * TRAIN_SCALE);
			const q = point(b.x, b.y, b.angle, 16 * TRAIN_SCALE, -22 * TRAIN_SCALE);
			couplings.moveTo(p.x, p.y).lineTo(q.x, q.y).stroke({ width: 10 * TRAIN_SCALE, color: 0x724912, cap: 'round' });
			couplings.moveTo(p.x, p.y).lineTo(q.x, q.y).stroke({ width: 5 * TRAIN_SCALE, color: 0xf6cb63, cap: 'round' });
		}
		// steam: an occasional idle puff, and a burst as the train stops
		const stopAge = elapsed - DURATION;
		const extraAge = (now - extraPuff) / 1000;
		const puffAge =
			running && stopAge >= 0 && stopAge < 2.4 ? stopAge : extraAge >= 0 && extraAge < 2.4 ? extraAge : (now / 1000) % 5.5;
		puffs.forEach((s, i) => {
			const age = puffAge - i * 0.035;
			if (puffAge >= 2.4 || age < 0) {
				s.visible = false;
				return;
			}
			const radius = (8 + age * (12 + i * 0.7)) * TRAIN_SCALE;
			s.visible = true;
			s.position.set(
				poses[0].x + (55 + Math.sin(i * 2.4) * 18 * age) * TRAIN_SCALE,
				BASELINE - (112 + age * (45 + i * 2)) * TRAIN_SCALE,
			);
			s.scale.set((radius * 2) / 128);
			s.alpha = Math.max(0, 1 - age / 2.1) * 0.45 * consist.alpha;
		});
		if (running && elapsed >= DURATION && finish) {
			const done = finish;
			finish = undefined;
			done();
		}
	};
	gsap.ticker.add(draw);
	draw();

	/** a shatter cut short (a new bonus already): the train is whole again at once */
	const cancelBreak = () => {
		if (!breaking) return;
		breaking.kill();
		breaking = undefined;
		clearPieces();
		cracks.alpha = 0;
		consist.visible = true;
		consist.tint = 0xffffff;
		consist.x = 0;
		running = false;
		start = 0;
		doneBreaking?.();
		doneBreaking = undefined;
	};

	const stopFade = () => {
		fade?.kill();
		fade = undefined;
		consist.alpha = 1;
	};

	return {
		root,
		/** pull in to the centre; resolves when the train has stopped. Already there: a celebratory puff of steam */
		play() {
			if (disposed) return Promise.resolve();
			cancelBreak();
			finish?.();
			stopFade();
			const atCentre = running && (performance.now() - start) / 1000 >= DURATION;
			// at the centre, the clock is set to the moment of the stop: the stop's burst of steam plays again
			start = atCentre ? performance.now() - DURATION * 1000 : performance.now();
			running = true;
			return new Promise<void>((resolve) => (finish = resolve));
		},
		/** the bonus is over: crack, shatter, and rebuild at the idle spot; resolves when the train is back together */
		shatter() {
			if (disposed || breaking) return Promise.resolve();
			finish?.();
			finish = undefined;
			stopFade();
			return new Promise<void>((resolve) => {
				doneBreaking = resolve;
				const S = 1;
				drawCracks();
				const tl = gsap.timeline({
					onComplete: () => {
						breaking = undefined;
						clearPieces();
						consist.visible = true;
						consist.tint = 0xffffff;
						extraPuff = performance.now();
						doneBreaking?.();
						doneBreaking = undefined;
					},
				});
				breaking = tl;
				// 1. it frosts over, cracks of light spread across it, and it shudders
				tl.call(() => scatterAudio.play('ice_crack', 0.8), [], 0)
					.to(
						{ k: 0 },
						{
							k: 1,
							duration: 0.3,
							ease: 'sine.out',
							// frost over: white -> icy blue, blended per channel
							onUpdate() {
								const k = (this as gsap.core.Tween).targets()[0].k as number;
								const ch = (to: number) => Math.round(255 + (to - 255) * k);
								consist.tint = (ch(0xcf) << 16) | (ch(0xee) << 8) | 0xff;
							},
						},
						0,
					)
					.to(cracks, { alpha: 1, duration: 0.25, ease: 'power2.out' }, 0.1);
				for (let k = 0; k < 8; k++) tl.to(consist, { x: (k % 2 ? -1 : 1) * rnd(2, 4) * S, duration: 0.04, ease: 'none' }, 0.15 + k * 0.04);
				tl.to(consist, { x: 0, duration: 0.04 }, 0.47);
				// 2. it bursts: pieces of itself and ice shards fly up and fall away
				tl.call(
					() => {
						scatterAudio.play('ice_shatter_group', 0.9);
						cracks.alpha = 0;
						consist.visible = false;
						pieces = layPieces();
						const midX = cars[1].root.x;
						for (const p of pieces) {
							const away = p.hx - midX;
							const dx = away * rnd(0.25, 0.6) + rnd(-90, 90);
							const up = rnd(50, 150);
							const t = rnd(0.9, 1.25);
							gsap.to(p.s, { x: p.hx + dx, duration: t, ease: 'power1.out' });
							gsap.timeline()
								.to(p.s, { y: p.hy - up, duration: t * 0.35, ease: 'power2.out' })
								.to(p.s, { y: p.hy + rnd(140, 260), duration: t * 0.65, ease: 'power2.in' });
							gsap.to(p.s, { rotation: rnd(-6, 6), duration: t, ease: 'none' });
							gsap.to(p.s, { alpha: 0, duration: 0.35, delay: t - 0.35, ease: 'sine.in' });
						}
						for (let n = 0; n < 34; n++) {
							const sh = new Sprite(n % 3 ? fx.shard : fx.sparkle);
							sh.anchor.set(0.5);
							sh.blendMode = 'add';
							const sc = rnd(0.25, 0.6);
							sh.scale.set(sc);
							const x0 = rnd(cars[0].root.x, cars[2].root.x + 135 * TRAIN_SCALE);
							const y0 = BASELINE - rnd(10, 90);
							sh.position.set(x0, y0);
							pieceLayer.addChild(sh);
							shards.push(sh);
							const a = rnd(-Math.PI, 0);
							const d = rnd(60, 200);
							const t = rnd(0.6, 1.0);
							gsap.to(sh, { x: x0 + Math.cos(a) * d, y: y0 + Math.sin(a) * d + 60, rotation: rnd(-4, 4), alpha: 0, duration: t, ease: 'power2.out' });
						}
					},
					[],
					0.52,
				);
				// 3. back at the idle spot: the pieces gather and the train rebuilds itself
				tl.call(
					() => {
						clearPieces();
						running = false;
						start = 0;
						consist.x = 0;
						draw(); // the cars stand at the idle spot now (hidden)
						pieces = layPieces();
						pieces.forEach((p, i) => {
							const a = rnd(-Math.PI * 0.95, -Math.PI * 0.05);
							const r = rnd(70, 170);
							p.s.position.set(p.hx + Math.cos(a) * r, p.hy + Math.sin(a) * r);
							p.s.rotation = rnd(-3, 3);
							p.s.alpha = 0;
							const d = 0.02 * (i % 12);
							gsap.to(p.s, { alpha: 1, duration: 0.25, delay: d, ease: 'sine.out' });
							gsap.to(p.s, { x: p.hx, y: p.hy, rotation: 0, duration: 0.75, delay: d, ease: 'power3.out' });
						});
						for (let n = 0; n < 16; n++) {
							const sp = new Sprite(fx.sparkle);
							sp.anchor.set(0.5);
							sp.blendMode = 'add';
							sp.position.set(rnd(cars[0].root.x, cars[0].root.x + 200 * TRAIN_SCALE), BASELINE - rnd(10, 110) * TRAIN_SCALE);
							sp.scale.set(0);
							pieceLayer.addChild(sp);
							shards.push(sp);
							const sc = rnd(0.2, 0.45);
							gsap.timeline({ delay: rnd(0.3, 0.9) })
								.to(sp.scale, { x: sc, y: sc, duration: 0.15, ease: 'back.out(3)' })
								.to(sp.scale, { x: 0, y: 0, duration: 0.3, ease: 'power2.in' });
						}
					},
					[],
					1.75,
				);
				tl.to({}, { duration: 1.2 }, 1.75);
			});
		},
		/** at the centre without the journey (no puff) */
		park() {
			cancelBreak();
			finish?.();
			finish = undefined;
			stopFade();
			start = performance.now() - (DURATION + 2.5) * 1000;
			running = true;
		},
		/** whether the train is at (or pulling in to) the centre */
		atCentre: () => running,
		/** back to the idle spot (a quick fade if it is not already there) */
		reset() {
			finish?.();
			finish = undefined;
			if (breaking || !running) return; // a shatter ends at the idle spot anyway
			fade?.kill();
			fade = gsap.to(consist, {
				alpha: 0,
				duration: 0.25,
				ease: 'sine.in',
				onComplete: () => {
					running = false;
					start = 0;
					fade = gsap.to(consist, { alpha: 1, duration: 0.35, ease: 'sine.out' });
				},
			});
		},
		/** the foreground matches the background's tint (free spins tint the scene) */
		setTint(tint: number) {
			front.tint = tint;
		},
		/** test hook: the state of the animation */
		state: () => ({ running, x: cars[0].root.x, alpha: consist.alpha, wagonX: [cars[1].root.x, cars[2].root.x] }),
		destroy() {
			disposed = true;
			gsap.ticker.remove(draw);
			fade?.kill();
			breaking?.kill();
			clearPieces();
			for (const t of subTextures) t.destroy(false);
			finish?.();
			finish = undefined;
			root.destroy({ children: true });
			for (const t of own) t.destroy(true);
		},
	};
};

export type TrainScene = ReturnType<typeof createTrainScene>;
