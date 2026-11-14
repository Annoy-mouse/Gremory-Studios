<script lang="ts">
	// Scatter anticipation on one reel: the reel turns into a frozen window in a snowstorm (replaces the light-beam
	// Spine). Frost creeps in from both edges, icicles grow from the top, a snowdrift builds at the bottom, and real
	// crystal snowflakes fall in three depths, tumbling and gusting in the wind, glinting as they pass. When the reel
	// lands: a burst of snow, then everything melts away. Timing comes only from the game's reel; reports complete after
	// the reel has stopped and the effect has faded (the game then clears the reel's anticipation flag).
	import { onDestroy } from 'svelte';
	import { gsap } from 'gsap';
	import { Container, Graphics, Sprite } from 'pixi.js';
	import { getContextParent } from 'pixi-svelte';

	import { getFxTextures } from '../frost/fxTextures';
	import { scatterAudio } from '../scatter';
	import { getSnowTextures } from './snowTextures';
	import { getContext } from '../game/context';
	import type { Reel } from '../game/stateGame.svelte';
	import { REEL_PADDING, SYMBOL_SIZE } from '../game/constants';

	type Props = { reel: Reel; oncomplete: () => void };
	const props: Props = $props();
	const context = getContext();
	const parent = getContextParent();
	const fxt = getFxTextures();
	const snow = getSnowTextures();

	const S = SYMBOL_SIZE;
	const W = S;
	const layout = () => context.stateGameDerived.boardLayout();
	const colX = () => layout().x - layout().width * 0.5 + (props.reel.reelIndex + REEL_PADDING) * S;
	const H = () => layout().height;
	const rnd = (a: number, b: number) => a + Math.random() * (b - a);

	const root = new Container();
	root.label = 'snow-anticipation';
	parent.addToParent(root);

	// cold light from the top (unmasked, soft)
	const light = new Sprite(snow.glow);
	light.anchor.set(0.5);
	light.blendMode = 'add';
	light.tint = 0xb8dcff;
	light.alpha = 0;
	root.addChild(light);

	// everything else stays inside the reel
	const box = new Container();
	const mask = new Graphics();
	box.mask = mask;
	root.addChild(box, mask);

	const frostL = new Sprite(snow.frost);
	const frostR = new Sprite(snow.frost);
	for (const f of [frostL, frostR]) f.alpha = 0;
	const far = new Container();
	const midL = new Container();
	const near = new Container();
	const driftS = new Sprite(snow.drift);
	driftS.anchor.set(0.5, 1);
	const icicles: Sprite[] = [];
	for (let i = 0; i < 6; i++) {
		const ic = new Sprite(snow.icicle);
		ic.anchor.set(0.5, 0);
		icicles.push(ic);
	}
	box.addChild(frostL, frostR, far, midL, driftS, near, ...icicles);

	// ------------------------------------------------------------ snowflakes in three depths
	type Flake = { s: Sprite; depth: number; vy: number; phase: number; sway: number; spin: number; flip: number; base: number; glint: boolean };
	const flakes: Flake[] = [];
	const DEPTHS = [
		{ layer: far, count: 22, size: [0.035, 0.06], speed: [0.32, 0.55], alpha: [0.35, 0.6], wind: 0.45 },
		{ layer: midL, count: 18, size: [0.07, 0.11], speed: [0.6, 0.95], alpha: [0.75, 0.95], wind: 0.8 },
		{ layer: near, count: 7, size: [0.14, 0.2], speed: [1.05, 1.5], alpha: [0.9, 1], wind: 1.2 },
	] as const;
	const reset = (f: Flake, anywhere: boolean) => {
		const d = DEPTHS[f.depth];
		const h = H();
		const crystal = f.depth > 0 || Math.random() < 0.4;
		f.s.texture = crystal ? snow.crystals[Math.floor(Math.random() * 3)] : snow.bokeh;
		f.base = rnd(d.size[0], d.size[1]) * S;
		f.s.setSize(f.base, f.base);
		f.s.alpha = rnd(d.alpha[0], d.alpha[1]);
		f.s.tint = f.depth === 0 ? 0xd6ebff : 0xffffff;
		f.vy = rnd(d.speed[0], d.speed[1]) * S;
		f.phase = rnd(0, Math.PI * 2);
		f.sway = rnd(0.03, 0.09) * S;
		f.spin = rnd(-1.5, 1.5);
		f.flip = rnd(1.5, 3.5);
		f.glint = f.depth > 0 && Math.random() < 0.3;
		f.s.position.set(rnd(-W * 0.55, W * 0.55), anywhere ? rnd(-h / 2, h / 2) : -h / 2 - rnd(0.05, 0.5) * S);
		f.s.visible = true;
	};
	DEPTHS.forEach((d, depth) => {
		for (let i = 0; i < d.count; i++) {
			const s = new Sprite(snow.bokeh);
			s.anchor.set(0.5);
			const f: Flake = { s, depth, vy: 0, phase: 0, sway: 0, spin: 0, flip: 2, base: 10, glint: false };
			reset(f, true);
			d.layer.addChild(s);
			flakes.push(f);
		}
	});

	// ------------------------------------------------------------ frame update: layout, wind, flakes
	let t = 0;
	let falling = true;
	let windBoost = 0;
	const tick = () => {
		const dt = Math.min(gsap.ticker.deltaRatio() / 60, 0.05);
		t += dt;
		const h = H();
		root.position.set(colX(), layout().y);
		light.setSize(W * 1.35, h * 1.1);
		mask.clear().rect(-W / 2, -h / 2, W, h).fill(0xffffff);
		frostL.scale.set((W * 0.42) / snow.frost.width, h / snow.frost.height);
		frostL.position.set(-W / 2, -h / 2);
		frostR.scale.set((-W * 0.42) / snow.frost.width, h / snow.frost.height);
		frostR.position.set(W / 2, -h / 2);
		driftS.position.set(0, h / 2 + 2);
		icicles.forEach((ic, i) => ic.position.set(-W * 0.42 + (i / (icicles.length - 1)) * W * 0.84, -h / 2 - 1));
		// gusting wind: two slow waves plus a burst now and then
		const wind = (Math.sin(t * 1.1) * 0.18 + Math.sin(t * 2.7 + 1) * 0.08 + windBoost) * S;
		for (const f of flakes) {
			const d = DEPTHS[f.depth];
			f.s.y += f.vy * dt;
			f.s.x += (wind * d.wind + Math.cos(t * 1.8 + f.phase) * f.sway) * dt;
			f.s.rotation += f.spin * dt;
			// tumbling in 3D: the flake turns edge-on and back
			f.s.scale.x = (f.base / f.s.texture.width) * (0.35 + 0.65 * Math.abs(Math.cos(t * f.flip + f.phase)));
			if (f.glint) f.s.alpha = 0.75 + 0.25 * Math.max(0, Math.sin(t * 6 + f.phase * 3));
			const out = f.s.y > h / 2 + 0.25 * S || f.s.x > W * 0.75 || f.s.x < -W * 0.75;
			if (out) {
				if (falling) reset(f, false);
				else f.s.visible = false;
			}
		}
		windBoost *= 0.96;
	};
	gsap.ticker.add(tick);
	tick();

	// ------------------------------------------------------------ build-up while the reel holds
	scatterAudio.sleighSwell();
	root.alpha = 0;
	driftS.scale.set((W * 1.05) / snow.drift.width, 0);
	for (const ic of icicles) ic.scale.y = 0;
	const intro = gsap.timeline();
	intro
		.to(root, { alpha: 1, duration: 0.25, ease: 'sine.out' })
		.to(light, { alpha: 0.2, duration: 0.4 }, 0)
		.to([frostL, frostR], { alpha: 0.6, duration: 1.4, ease: 'sine.out' }, 0.05)
		.to(driftS.scale, { y: (0.16 * S) / snow.drift.height, duration: 1.6, ease: 'sine.out' }, 0.2);
	icicles.forEach((ic, i) => {
		const len = rnd(0.12, 0.26) * S;
		ic.width = rnd(0.05, 0.08) * S;
		intro.to(ic.scale, { y: len / snow.icicle.height, duration: rnd(0.8, 1.4), ease: 'power2.out' }, 0.15 + i * 0.07);
	});
	// gusts: every so often the wind kicks and the frost brightens
	const gusts = gsap.timeline({ repeat: -1, delay: 0.6 });
	gusts.call(() => (windBoost = (Math.random() < 0.5 ? -1 : 1) * rnd(0.4, 0.7))).to(light, { alpha: 0.3, duration: 0.3, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0).to({}, { duration: 1.1 });
	const quiver = gsap.to(icicles, { rotation: 0.05, duration: 0.18, yoyo: true, repeat: -1, ease: 'sine.inOut', stagger: 0.05 });

	// ------------------------------------------------------------ the reel lands: burst of snow, then melt away
	let ended = false;
	$effect(() => {
		if (props.reel.reelState.motion !== 'stopped' || ended) return;
		ended = true;
		falling = false;
		gusts.kill();
		quiver.kill();
		for (let i = 0; i < 16; i++) {
			const p = new Sprite(i % 4 === 0 ? fxt.sparkle : snow.crystals[i % 3]);
			p.anchor.set(0.5);
			const sz = rnd(0.07, 0.15) * S;
			p.setSize(sz, sz);
			p.position.set(rnd(-W * 0.3, W * 0.3), rnd(-H() * 0.35, H() * 0.4));
			if (i % 4 === 0) p.blendMode = 'add';
			root.addChild(p);
			gsap.to(p, { x: p.x + rnd(-0.7, 0.7) * S, y: p.y + rnd(-0.5, 0.15) * S, alpha: 0, rotation: rnd(-3, 3), duration: rnd(0.45, 0.8), ease: 'power2.out' });
		}
		gsap.timeline({ onComplete: () => props.oncomplete() })
			.to(light, { alpha: 0.6, duration: 0.08 })
			.to(driftS.scale, { y: 0, duration: 0.35, ease: 'power2.in' }, 0.05)
			.to(icicles.map((i) => i.scale), { y: 0, duration: 0.3, ease: 'power2.in', stagger: 0.03 }, 0.05)
			.to(root, { alpha: 0, duration: 0.45, ease: 'sine.in' }, 0.1);
	});

	onDestroy(() => {
		gsap.ticker.remove(tick);
		intro.kill();
		gusts.kill();
		quiver.kill();
		gsap.killTweensOf([root, light, frostL, frostR, driftS.scale, ...icicles, ...icicles.map((i) => i.scale)]);
		root.destroy({ children: true });
	});
</script>
