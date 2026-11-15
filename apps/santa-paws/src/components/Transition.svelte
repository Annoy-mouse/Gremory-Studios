<script lang="ts" module>
	export type EmitterEventTransition = { type: 'transition' };
</script>

<script lang="ts">
	// The bonus start / end transition: a blizzard. Snow thickens from a flurry into a very heavy, wind-driven
	// snowfall that whites out the whole screen (held for a moment) (soft flakes and crystals in three depths, with a snowy haze building
	// behind them); at the white-out the awaited event resolves and the game switches into (or out of) free spins
	// underneath; then the snowfall eases off, the haze clears and the last flakes blow away. It replaces the sample
	// game's falling rocks. One pool of sprites, reused (nothing is created per frame), on GSAP's ticker; nothing is
	// drawn when no transition is running.
	import { onDestroy } from 'svelte';
	import { Container, Sprite, Texture } from 'pixi.js';
	import { gsap } from 'gsap';
	import { getContextParent } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { getSnowTextures } from './snowTextures';

	const context = getContext();
	const tex = getSnowTextures();

	/** seconds: the storm builds to the white-out, then clears */
	const BUILD = 1.1;
	/** the white-out holds this long before it starts to clear */
	const HOLD = 0.3;
	const CLEAR = 1.5;
	/** flakes thrown per second at the height of the storm, and the most alive at once */
	const PEAK_RATE = 1100;
	const POOL = 800;
	/** the haze at the white-out (it covers the switch underneath) */
	const HAZE = 0.98;
	/** three depths: far small soft flakes, middle flakes, big close flakes and crystals (sizes for a 1000 px tall canvas) */
	const DEPTHS = [
		{ share: 0.42, size: [8, 16], speed: [700, 1000], alpha: [0.6, 0.9], crystal: 0 },
		{ share: 0.38, size: [18, 34], speed: [1000, 1400], alpha: [0.8, 1], crystal: 0.25 },
		{ share: 0.2, size: [40, 80], speed: [1400, 1900], alpha: [0.9, 1], crystal: 0.6 },
	];

	type Flake = { s: Sprite; on: boolean; vx: number; vy: number; spin: number; sway: number; phase: number };
	const rnd = (a: number, b: number) => a + Math.random() * (b - a);

	const root = new Container();
	root.label = 'bonus-transition-blizzard';
	root.eventMode = 'none';
	root.visible = false;
	getContextParent().addToParent(root);
	const haze = new Sprite(Texture.WHITE);
	haze.tint = 0xeef5ff;
	haze.alpha = 0;
	root.addChild(haze);
	const flakes: Flake[] = Array.from({ length: POOL }, () => {
		const s = new Sprite(tex.bokeh);
		s.anchor.set(0.5);
		s.visible = false;
		root.addChild(s);
		return { s, on: false, vx: 0, vy: 0, spin: 0, sway: 0, phase: 0 };
	});

	const state = { rate: 0, wind: 0 };
	let carry = 0;
	let active = false;
	let tl: gsap.core.Timeline | undefined;
	let resolvePeak: (() => void) | undefined;

	const spawn = (w: number, h: number) => {
		const f = flakes.find((p) => !p.on);
		if (!f) return;
		const r = Math.random();
		const d = r < DEPTHS[0].share ? DEPTHS[0] : r < DEPTHS[0].share + DEPTHS[1].share ? DEPTHS[1] : DEPTHS[2];
		const k = h / 1000;
		const crystal = Math.random() < d.crystal;
		f.s.texture = crystal ? tex.crystals[Math.floor(Math.random() * tex.crystals.length)] : tex.bokeh;
		const size = rnd(d.size[0], d.size[1]) * k * (crystal ? 1.3 : 1);
		f.s.width = size;
		f.s.height = size;
		f.s.alpha = rnd(d.alpha[0], d.alpha[1]);
		f.s.rotation = rnd(0, Math.PI * 2);
		f.vy = rnd(d.speed[0], d.speed[1]) * k;
		f.vx = f.vy * rnd(0.35, 0.6); // driven sideways by the wind
		f.spin = crystal ? rnd(-3, 3) : 0;
		f.sway = rnd(10, 40) * k;
		f.phase = rnd(0, Math.PI * 2);
		// from above the screen, and from off its left edge (the wind blows left to right)
		if (Math.random() < 0.7) f.s.position.set(rnd(-0.4, 1) * w, rnd(-0.15, -0.02) * h);
		else f.s.position.set(rnd(-0.12, -0.02) * w, rnd(-0.1, 0.9) * h);
		f.s.visible = true;
		f.on = true;
	};

	let time = 0;
	const tick = () => {
		const dt = Math.min(0.05, gsap.ticker.deltaRatio() / 60);
		time += dt;
		const { width: w, height: h } = context.stateLayoutDerived.canvasSizes();
		haze.width = w;
		haze.height = h;
		carry += state.rate * dt;
		while (carry >= 1) {
			spawn(w, h);
			carry -= 1;
		}
		let alive = 0;
		for (const f of flakes) {
			if (!f.on) continue;
			f.s.x += (f.vx * (0.7 + state.wind * 0.6) + Math.sin(time * 3 + f.phase) * f.sway) * dt;
			f.s.y += f.vy * dt;
			f.s.rotation += f.spin * dt;
			if (f.s.y > h * 1.1 || f.s.x > w * 1.15) {
				f.on = false;
				f.s.visible = false;
			} else alive++;
		}
		if (!active && alive === 0 && haze.alpha <= 0.001) stop();
	};

	const stop = () => {
		gsap.ticker.remove(tick);
		root.visible = false;
	};

	const run = () =>
		new Promise<void>((resolve) => {
			tl?.kill();
			resolvePeak?.();
			resolvePeak = resolve;
			active = true;
			root.visible = true;
			gsap.ticker.remove(tick);
			gsap.ticker.add(tick);
			tl = gsap
				.timeline()
				// a flurry thickening into a very heavy, wind-driven snowfall
				.fromTo(state, { rate: 60, wind: 0.3 }, { rate: PEAK_RATE, wind: 1, duration: BUILD, ease: 'power2.in' }, 0)
				// the snowy haze builds behind the flakes to a white-out
				.fromTo(haze, { alpha: 0 }, { alpha: HAZE, duration: BUILD * 0.7, ease: 'power2.in' }, BUILD * 0.3)
				.call(() => {
					// white-out: the game switches underneath
					resolvePeak?.();
					resolvePeak = undefined;
				}, [], BUILD + 0.05)
				// the storm eases off and the haze clears; the last flakes blow away
				.to(haze, { alpha: 0, duration: CLEAR * 0.75, ease: 'sine.inOut' }, BUILD + HOLD)
				.to(state, { rate: 0, wind: 0.6, duration: CLEAR, ease: 'power1.out' }, BUILD + HOLD - 0.1)
				.call(() => (active = false), [], BUILD + HOLD + CLEAR);
		});

	context.eventEmitter.subscribeOnMount({
		transition: () => run(),
	});

	onDestroy(() => {
		tl?.kill();
		resolvePeak?.();
		gsap.ticker.remove(tick);
		root.destroy({ children: true }); // the snow textures are shared and stay
	});
</script>
