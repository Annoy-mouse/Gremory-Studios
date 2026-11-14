<script lang="ts">
	// The board's wooden doghouse frame (art/board/build_board.py): `back` = dark backing, frame and grid behind the
	// reels; `front` = the snow on the roof, posts and rail, in front of the reels. The frame's window is fitted to
	// the board exactly (board.json: the window in image pixels), so the grid lines land on the cells.
	// `front` also draws the fairy lights along the roof, each bulb (board.json 'bulbs') with a soft, gently
	// twinkling additive glow.
	import { onDestroy } from 'svelte';
	import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
	import { gsap } from 'gsap';
	import { getContextParent } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import frameUrl from '../assets/board/frame.webp?url';
	import snowUrl from '../assets/board/snow.webp?url';
	import gridUrl from '../assets/board/grid.webp?url';
	import lightsUrl from '../assets/board/lights.webp?url';

	type Props = { part: 'back' | 'front' };
	const props: Props = $props();
	const context = getContext();
	const META = (import.meta.glob('../assets/board/board.json', { eager: true, import: 'default' }) as Record<string, { size: [number, number]; opening: [number, number, number, number]; bulbs: [number, number][] }>)['../assets/board/board.json'];

	const root = new Container();
	root.label = `board-art-${props.part}`;
	getContextParent().addToParent(root);

	const [W, H] = META.size;
	const [x0, y0, x1, y1] = META.opening;
	const panel = new Graphics();
	const GLOW_SIZE = 78; // image pixels (the art is at 2x)
	const sprites: Sprite[] = [];
	let alive = true;

	const layout = () => {
		const b = context.stateGameDerived.boardLayout();
		const k = b.width / (x1 - x0);
		// the window's centre sits on the board's centre
		root.position.set(b.x - ((x0 + x1) / 2) * k, b.y - ((y0 + y1) / 2) * k);
		root.scale.set(k);
	};

	const add = (t: Texture) => {
		const s = new Sprite(t);
		s.setSize(W, H);
		root.addChild(s);
		sprites.push(s);
	};

	if (props.part === 'back') {
		panel.rect(x0, y0, x1 - x0, y1 - y0).fill({ color: 0x0c1428, alpha: 0.9 });
		root.addChild(panel);
		Promise.all([Assets.load<Texture>(frameUrl), Assets.load<Texture>(gridUrl)]).then(([frame, grid]) => {
			if (!alive) return;
			add(frame);
			add(grid);
		});
	} else {
		Promise.all([Assets.load<Texture>(snowUrl), Assets.load<Texture>(lightsUrl)]).then(([snow, lights]) => {
			if (!alive) return;
			add(snow);
			add(lights);
			addGlows();
		});
	}

	// a warm radial glow, drawn once
	let glowTexture: Texture | undefined;
	const glow = () => {
		if (glowTexture) return glowTexture;
		const c = document.createElement('canvas');
		c.width = c.height = 128;
		const g = c.getContext('2d')!;
		const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
		r.addColorStop(0, 'rgba(255,240,200,1)');
		r.addColorStop(0.18, 'rgba(255,200,90,0.75)');
		r.addColorStop(0.5, 'rgba(255,150,40,0.22)');
		r.addColorStop(1, 'rgba(255,120,20,0)');
		g.fillStyle = r;
		g.fillRect(0, 0, 128, 128);
		return (glowTexture = Texture.from(c));
	};

	const tweens: gsap.core.Tween[] = [];
	const addGlows = () => {
		const tex = glow();
		META.bulbs.forEach(([x, y], i) => {
			const s = new Sprite(tex);
			s.anchor.set(0.5);
			s.position.set(x, y);
			s.blendMode = 'add';
			s.setSize(GLOW_SIZE, GLOW_SIZE);
			const base = s.scale.x;
			s.alpha = 0.55;
			root.addChild(s);
			// each bulb breathes on its own slow cycle, offset along the string so it reads as a gentle shimmer
			tweens.push(
				gsap.to(s, { alpha: 0.95, duration: 1.1 + (i % 3) * 0.35, ease: 'sine.inOut', repeat: -1, yoyo: true, delay: (i * 0.23) % 1.4 }),
				gsap.to(s.scale, { x: base * 1.18, y: base * 1.18, duration: 1.6 + (i % 4) * 0.3, ease: 'sine.inOut', repeat: -1, yoyo: true, delay: (i * 0.37) % 1.6 }),
			);
		});
	};

	$effect(() => {
		context.stateGameDerived.boardLayout();
		layout();
	});

	onDestroy(() => {
		alive = false;
		tweens.forEach((t) => t.kill());
		root.destroy({ children: true });
	});
</script>
