<script lang="ts">
	// Santa Paws backyard at night: the painted yard (santa_bg.jpg) with the dog house and the Christmas tree as their
	// own layers on top, in exactly their painted spots, and the tree's lights as a layer the game switches on.
	// Snow slowly falls in front. During free spins the scene dims to a deeper night.
	import * as PIXI from 'pixi.js';
	import { Rectangle, Sprite } from 'pixi-svelte';
	import { FadeContainer } from 'components-pixi';
	import { SECOND } from 'constants-shared/time';

	import PixiNode from './PixiNode.svelte';
	import { getContext } from '../game/context';
	import { tex, rand, sprite, gsap, registerTreeLights } from '../game/santaFx';
	import { BACKYARD, TREE_LIGHTS } from '../game/santaArt';

	const context = getContext();
	// the painting covers the whole canvas, centred, without stretching; its layers share the same transform
	const yard = $derived.by(() => {
		const { width, height } = context.stateLayoutDerived.canvasSizes();
		const scale = Math.max(width / BACKYARD.width, height / BACKYARD.height);
		return { scale, x: width / 2 - (BACKYARD.width * scale) / 2, y: height / 2 - (BACKYARD.height * scale) / 2 };
	});
	const backgroundProps = $derived({ x: yard.x, y: yard.y, width: BACKYARD.width * yard.scale, height: BACKYARD.height * yard.scale });

	/** The Santa spritesheets load after the background: run `build` once all of `keys` have their textures. */
	const whenLoaded = (keys: string[], build: (node: PIXI.Container) => (() => void) | void) => (node: PIXI.Container) => {
		let cleanup: (() => void) | void;
		let retry: gsap.core.Tween | undefined;
		const attempt = () => {
			if (keys.every((k) => tex(k) !== PIXI.Texture.EMPTY)) cleanup = build(node);
			else retry = gsap.delayedCall(0.2, attempt);
		};
		attempt();
		return () => {
			retry?.kill();
			cleanup?.();
		};
	};
	const layers = whenLoaded(['sp_doghouse', 'sp_tree', 'sp_glow', 'sp_bulb'], (node) => build(node));

	/** Dog house and tree (painting pixels), the tree's unlit bulbs, and the glow of each light. */
	const build = (node: PIXI.Container) => {
		const house = new PIXI.Sprite(tex('sp_doghouse'));
		house.position.set(BACKYARD.doghouse.x, BACKYARD.doghouse.y);
		const tree = new PIXI.Container();
		tree.position.set(BACKYARD.tree.x, BACKYARD.tree.y);
		tree.addChild(new PIXI.Sprite(tex('sp_tree')));
		node.addChild(house, tree);
		const lights = TREE_LIGHTS.map((l) => {
			// painted lights are already on the tree: only the glow is added
			if (!l.star && !BACKYARD.paintedLights) sprite('sp_bulb', 9, tree).position.set(l.x, l.y);
			const glow = sprite('sp_glow', (l.star ? 150 : 34) * (BACKYARD.paintedLights ? 1.8 : 1), tree);
			glow.position.set(l.x, l.y);
			glow.tint = new PIXI.Color(l.color).toNumber();
			glow.blendMode = 'add';
			glow.alpha = 0;
			return glow;
		});
		let show: gsap.core.Timeline | undefined;
		const light = (duration: number) => {
			show?.kill();
			const tl = gsap.timeline();
			lights.forEach((g, i) => {
				const at = i * 0.04;
				tl.to(g, { alpha: 1, duration: 0.12 }, at)
					.to(g, { alpha: 0.35, duration: 0.25, yoyo: true, repeat: 3 }, at + 0.15)
					.to(g, { alpha: 0, duration: 0.4 }, Math.max(duration, at + 1.4));
			});
			show = tl;
		};
		// now and then the lights come on by themselves
		const idle = gsap.to({}, { duration: 7, repeat: -1, onRepeat: () => void (Math.random() < 0.7 && light(2.4)) });
		const unregister = registerTreeLights(light);
		return () => {
			unregister();
			idle.kill();
			show?.kill();
		};
	};
	const canvas = $derived(context.stateLayoutDerived.canvasSizes());
	const isFeature = $derived(context.stateGame.gameType === 'freeSpins');

	const snow = whenLoaded(['sp_snowflake'], (node: PIXI.Container) => {
		const flakes = Array.from({ length: 90 }, () => {
			const s = new PIXI.Sprite(tex('sp_snowflake'));
			s.anchor.set(0.5);
			node.addChild(s);
			return { s, speed: rand(30, 90), sway: rand(10, 40), phase: rand(0, 6.28), spin: rand(-1, 1), size: rand(0.08, 0.3) };
		});
		const place = (f: (typeof flakes)[number], top = false) => {
			const { width, height } = context.stateLayoutDerived.canvasSizes();
			f.s.position.set(rand(0, width), top ? rand(-40, -10) : rand(0, height));
			f.s.scale.set(f.size);
			f.s.alpha = 0.5 + f.size;
		};
		flakes.forEach((f) => place(f));
		let t = 0;
		const ticker = context.stateApp.pixiApplication?.ticker;
		const update = (tk: PIXI.Ticker) => {
			const dt = Math.min(tk.deltaMS, 50) / 1000;
			t += dt;
			const h = context.stateLayoutDerived.canvasSizes().height;
			for (const f of flakes) {
				f.s.y += f.speed * dt;
				f.s.x += Math.sin(t + f.phase) * f.sway * dt;
				f.s.rotation += f.spin * dt;
				if (f.s.y > h + 20) place(f, true);
			}
		};
		ticker?.add(update);
		return () => ticker?.remove(update);
	});
</script>

<Rectangle {...canvas} backgroundColor={0x0a1033} zIndex={-3} />

<Sprite key="santaBg" {...backgroundProps} zIndex={-2} />

<PixiNode setup={layers} x={yard.x} y={yard.y} scale={yard.scale} zIndex={-1.6} />

<FadeContainer show={isFeature} duration={SECOND} zIndex={-1.3}>
	<Rectangle {...canvas} backgroundColor={0x0a0f3a} backgroundAlpha={0.35} />
</FadeContainer>

<PixiNode setup={snow} zIndex={-1} />
