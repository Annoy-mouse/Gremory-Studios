<script lang="ts">
	// Snow falling over the whole scene. `back` sits between the background picture and the board: three depths of
	// flakes (small soft far ones, medium ones, and a few larger crystal flakes close by), drifting and swaying in a
	// light wind. `front` is drawn over the board but kept to a light dusting: a handful of small, faint, slow flakes,
	// so the reels stay clear. Uses the anticipation's hand-drawn flake textures (snowTextures.ts); runs on GSAP's ticker.
	import { onDestroy } from 'svelte';
	import { gsap } from 'gsap';
	import { Container, Sprite } from 'pixi.js';
	import { getContextParent } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import { getSnowTextures } from './snowTextures';

	type Props = { layer: 'back' | 'front' };
	const props: Props = $props();
	const context = getContext();
	const tex = getSnowTextures();

	type Depth = { count: number; size: [number, number]; alpha: [number, number]; speed: [number, number]; crystal?: boolean };
	// sizes and speeds are for a 1000 px tall canvas and scale with it
	const DEPTHS: Depth[] =
		props.layer === 'back'
			? [
					{ count: 110, size: [6, 10], alpha: [0.55, 0.8], speed: [26, 40] },
					{ count: 60, size: [11, 17], alpha: [0.75, 0.95], speed: [45, 65] },
					{ count: 18, size: [26, 38], alpha: [0.85, 1], speed: [75, 100], crystal: true },
				]
			: [{ count: 14, size: [6, 10], alpha: [0.3, 0.45], speed: [24, 38] }];

	const rnd = (a: number, b: number) => a + Math.random() * (b - a);

	const root = new Container();
	root.label = `scene-snow-${props.layer}`;
	root.eventMode = 'none';
	if (props.layer === 'back') root.zIndex = -2; // above the background picture (-3), below the board
	getContextParent().addToParent(root);

	type Flake = { s: Sprite; speed: number; sway: number; freq: number; phase: number; spin: number; x: number };
	const flakes: Flake[] = [];
	let w = 0;
	let h = 0;
	let k = 1;

	const place = (f: Flake, top: boolean) => {
		f.x = rnd(-0.05, 1.05) * w;
		f.s.y = top ? rnd(-0.15, -0.02) * h : rnd(-0.05, 1) * h;
	};

	for (const d of DEPTHS) {
		for (let i = 0; i < d.count; i++) {
			const s = new Sprite(d.crystal ? tex.crystals[i % tex.crystals.length] : tex.bokeh);
			s.anchor.set(0.5);
			s.alpha = rnd(d.alpha[0], d.alpha[1]);
			s.rotation = rnd(0, Math.PI * 2);
			root.addChild(s);
			flakes.push({
				s,
				speed: rnd(d.speed[0], d.speed[1]),
				sway: rnd(8, 22) * (d.crystal ? 1.4 : 1),
				freq: rnd(0.3, 0.8),
				phase: rnd(0, Math.PI * 2),
				spin: d.crystal ? rnd(-0.6, 0.6) : 0,
				x: 0,
			});
			(s as Sprite & { baseSize: number }).baseSize = rnd(d.size[0], d.size[1]);
		}
	}

	const resize = () => {
		const size = context.stateLayoutDerived.canvasSizes();
		const first = w === 0;
		w = size.width;
		h = size.height;
		k = h / 1000;
		for (const f of flakes) {
			const px = (f.s as Sprite & { baseSize: number }).baseSize * k;
			f.s.width = f.s.height = px;
			if (first) place(f, false);
		}
	};

	let time = 0;
	const tick = (_t: number, dtMs: number) => {
		if (!w) return;
		const dt = Math.min(dtMs, 100) / 1000;
		time += dt;
		const wind = (8 + 6 * Math.sin(time * 0.13)) * k; // a light, slowly changing breeze
		for (const f of flakes) {
			f.s.y += f.speed * k * dt;
			f.x += wind * dt * (f.speed / 40);
			f.s.x = f.x + Math.sin(time * f.freq + f.phase) * f.sway * k;
			f.s.rotation += f.spin * dt;
			if (f.s.y > h + 30 * k) place(f, true);
			if (f.x > w * 1.06) f.x -= w * 1.12;
		}
	};
	gsap.ticker.add(tick);

	$effect(() => {
		context.stateLayoutDerived.canvasSizes();
		resize();
	});

	onDestroy(() => {
		gsap.ticker.remove(tick);
		root.destroy({ children: true });
	});
</script>
