<script lang="ts">
	// The board's frost doghouse frame (art/board/build_frost_board.py). `back` = dark backing, the blue wooden frame
	// (with the silver rail swirls) behind the reels (no grid lines: art/board's grid.webp is not drawn); `front` = the fairy lights round the posts, the ice
	// and icicles and the snowdrift the frame stands in, in front of the reels. The frame's window is fitted to the
	// board exactly (board.json 'opening', in image pixels).
	// Gentle, looping GSAP animation (all on `front`):
	// - each fairy light glows softly and twinkles slowly on its own cycle (board.json 'bulbs');
	// - now and then an icicle tip catches a small glint, and once in a while a drop forms and falls (board.json 'tips');
	// - a faint shine drifts along the ice every so often (a light band masked by the ice);
	// - a soft glint passes over the paw medallions in turn.
	import { onDestroy } from 'svelte';
	import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js';
	import { gsap } from 'gsap';
	import { getContextParent } from 'pixi-svelte';

	import { getContext } from '../game/context';
	import frameUrl from '../assets/board-frost/frame.webp?url';
	import iceUrl from '../assets/board-frost/ice.webp?url';
	import lightsUrl from '../assets/board-frost/lights.webp?url';
	import driftUrl from '../assets/board-frost/drift.webp?url';

	type Meta = {
		size: [number, number];
		opening: [number, number, number, number];
		medallions: [number, number, number][]; // centre x, y and radius
		bulbs: { x: number; y: number; colour: string }[];
		tips: [number, number][]; // icicle tips
	};

	type Props = { part: 'back' | 'front' };
	const props: Props = $props();
	const context = getContext();
	const META = (import.meta.glob('../assets/board-frost/board.json', { eager: true, import: 'default' }) as Record<string, Meta>)['../assets/board-frost/board.json'];

	const root = new Container();
	root.label = `board-art-${props.part}`;
	getContextParent().addToParent(root);

	const [W, H] = META.size;
	const [x0, y0, x1, y1] = META.opening;
	const animations: (gsap.core.Tween | gsap.core.Timeline | gsap.core.Animation)[] = [];
	let alive = true;

	const layout = () => {
		const b = context.stateGameDerived.boardLayout();
		const k = b.width / (x1 - x0);
		// the window's centre sits on the board's centre
		root.position.set(b.x - ((x0 + x1) / 2) * k, b.y - ((y0 + y1) / 2) * k);
		root.scale.set(k);
	};

	/** the art is drawn about a third of its size: with mipmaps it shrinks smoothly (no rough, shimmering edges) */
	const smooth = (src: string) => ({ src, data: { autoGenerateMipmaps: true } });

	const fullSize = (t: Texture) => {
		const s = new Sprite(t);
		s.setSize(W, H);
		return s;
	};

	// ---- small textures, drawn once ----------------------------------------------------------------------------------
	const canvasTexture = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => {
		const c = document.createElement('canvas');
		c.width = w;
		c.height = h;
		draw(c.getContext('2d')!);
		return Texture.from(c);
	};
	const textures: Texture[] = [];
	const made = (t: Texture) => (textures.push(t), t);

	/** a soft vertical band of light, for the sweeping shines */
	const bandTexture = made(
		canvasTexture(128, 4, (g) => {
			const r = g.createLinearGradient(0, 0, 128, 0);
			r.addColorStop(0, 'rgba(255,255,255,0)');
			r.addColorStop(0.5, 'rgba(235,246,255,0.85)');
			r.addColorStop(1, 'rgba(255,255,255,0)');
			g.fillStyle = r;
			g.fillRect(0, 0, 128, 4);
		}),
	);
	/** a round glow (white; tinted per bulb) */
	const glowTexture = made(
		canvasTexture(128, 128, (g) => {
			const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
			r.addColorStop(0, 'rgba(255,255,255,1)');
			r.addColorStop(0.2, 'rgba(255,255,255,0.6)');
			r.addColorStop(0.55, 'rgba(255,255,255,0.15)');
			r.addColorStop(1, 'rgba(255,255,255,0)');
			g.fillStyle = r;
			g.fillRect(0, 0, 128, 128);
		}),
	);
	/** a four-pointed glint */
	const glintTexture = made(
		canvasTexture(128, 128, (g) => {
			g.translate(64, 64);
			const halo = g.createRadialGradient(0, 0, 0, 0, 0, 30);
			halo.addColorStop(0, 'rgba(255,255,255,0.9)');
			halo.addColorStop(1, 'rgba(200,230,255,0)');
			g.fillStyle = halo;
			g.fillRect(-64, -64, 128, 128);
			g.fillStyle = 'rgba(255,255,255,0.95)';
			for (let a = 0; a < 4; a++) {
				g.rotate(Math.PI / 2);
				g.beginPath();
				g.moveTo(-5, 0);
				g.quadraticCurveTo(0, -6, 0, -62);
				g.quadraticCurveTo(0, -6, 5, 0);
				g.fill();
			}
		}),
	);
	/** a meltwater drop */
	const dropTexture = made(
		canvasTexture(32, 48, (g) => {
			g.beginPath();
			g.moveTo(16, 2);
			g.bezierCurveTo(16, 14, 29, 24, 29, 33);
			g.arc(16, 33, 13, 0, Math.PI);
			g.bezierCurveTo(3, 24, 16, 14, 16, 2);
			const r = g.createLinearGradient(4, 10, 28, 46);
			r.addColorStop(0, 'rgba(235,248,255,0.95)');
			r.addColorStop(1, 'rgba(150,200,245,0.85)');
			g.fillStyle = r;
			g.fill();
			g.fillStyle = 'rgba(255,255,255,0.95)';
			g.beginPath();
			g.ellipse(11, 32, 3, 5, -0.4, 0, Math.PI * 2);
			g.fill();
		}),
	);

	/** a slanted light band inside `mask`, placed at `from` (x) */
	const sweeper = (mask: Container, width: number, height: number, from: number, y: number) => {
		const holder = new Container();
		const s = new Sprite(bandTexture);
		s.anchor.set(0.5);
		s.width = width;
		s.height = height;
		s.rotation = 0.38;
		s.blendMode = 'add';
		s.position.set(from, y);
		holder.addChild(s);
		holder.mask = mask;
		root.addChild(mask, holder);
		return s;
	};

	// ---- layers ------------------------------------------------------------------------------------------------------
	if (props.part === 'back') {
		const panel = new Graphics();
		panel.rect(x0, y0, x1 - x0, y1 - y0).fill({ color: 0x0c1428, alpha: 0.9 });
		root.addChild(panel);
		// no grid lines over the cells: just the see-through panel and the frame
		Assets.load<Texture>(smooth(frameUrl)).then((frame) => {
			if (!alive) return;
			root.addChild(fullSize(frame));
		});
	} else {
		Promise.all([lightsUrl, iceUrl, driftUrl].map((u) => Assets.load<Texture>(smooth(u)))).then(([lights, ice, drift]) => {
			if (!alive) return;
			root.addChild(fullSize(lights));
			addBulbGlows();
			root.addChild(fullSize(ice));
			addIceShine(ice);
			root.addChild(fullSize(drift));
			addMedallionGlints();
			addIcicleLife();
		});
	}

	// ---- animation ---------------------------------------------------------------------------------------------------
	const addBulbGlows = () => {
		const GLOW = 74; // image px (the art is at 2x)
		META.bulbs.forEach((b) => {
			const s = new Sprite(glowTexture);
			s.anchor.set(0.5);
			s.position.set(b.x, b.y);
			s.tint = b.colour;
			s.blendMode = 'add';
			s.setSize(GLOW, GLOW);
			s.alpha = 0.45;
			root.addChild(s);
			const base = s.scale.x;
			animations.push(
				gsap.to(s, { alpha: 0.85, duration: gsap.utils.random(1.4, 2.8), ease: 'sine.inOut', repeat: -1, yoyo: true, delay: gsap.utils.random(0, 2.5) }),
				gsap.to(s.scale, { x: base * 1.15, y: base * 1.15, duration: gsap.utils.random(2, 3.4), ease: 'sine.inOut', repeat: -1, yoyo: true, delay: gsap.utils.random(0, 3) }),
			);
		});
	};

	const addIceShine = (ice: Texture) => {
		const s = sweeper(fullSize(ice), 340, H * 1.6, -400, H / 2);
		s.alpha = 0.18;
		animations.push(gsap.to(s, { x: W + 400, duration: 4.5, ease: 'sine.inOut', repeat: -1, repeatDelay: 9, delay: 4 }));
	};

	const addMedallionGlints = () => {
		const tl = gsap.timeline({ repeat: -1, repeatDelay: 10, delay: 6 });
		META.medallions.forEach(([x, y, r], i) => {
			const mask = new Graphics().circle(x, y, r).fill(0xffffff);
			const s = sweeper(mask, r * 0.9, r * 3, x - r * 1.8, y);
			s.alpha = 0.3;
			tl.to(s, { x: x + r * 1.8, duration: 1.4, ease: 'sine.inOut' }, i * 0.9);
		});
		animations.push(tl);
	};

	const addIcicleLife = () => {
		const tips = META.tips;
		if (!tips.length) return;
		const glint = new Sprite(glintTexture);
		glint.anchor.set(0.5);
		glint.blendMode = 'add';
		glint.scale.set(0);
		const drop = new Sprite(dropTexture);
		drop.anchor.set(0.5, 0.1);
		drop.alpha = 0;
		root.addChild(drop, glint);
		const pick = () => tips[Math.floor(Math.random() * tips.length)];

		// a glint on a random icicle tip every few seconds
		const sparkle = () => {
			if (!alive) return;
			const [x, y] = pick();
			glint.position.set(x, y - 4);
			glint.rotation = Math.random() * 0.6;
			const size = gsap.utils.random(0.32, 0.45);
			animations.push(
				gsap
					.timeline({ onComplete: () => animations.push(gsap.delayedCall(gsap.utils.random(2.5, 5.5), sparkle)) })
					.to(glint.scale, { x: size, y: size, duration: 0.35, ease: 'sine.out' })
					.to(glint, { rotation: glint.rotation + 0.5, duration: 0.9, ease: 'none' }, 0)
					.to(glint.scale, { x: 0, y: 0, duration: 0.55, ease: 'sine.in' }, 0.35),
			);
		};

		// once in a while a drop swells on a tip and falls a short way (never into the reels)
		const drip = () => {
			if (!alive) return;
			const [x, y] = pick();
			const overWindow = x > x0 - 20 && x < x1 + 20 && y < y0;
			const fall = overWindow ? Math.min(80, y0 - y - 12) : 80;
			const next = () => animations.push(gsap.delayedCall(gsap.utils.random(7, 13), drip));
			if (fall < 30) return next();
			drop.position.set(x, y - 6);
			drop.scale.set(0);
			drop.alpha = 0.9;
			animations.push(
				gsap
					.timeline({ onComplete: next })
					.to(drop.scale, { x: 0.55, y: 0.55, duration: 0.9, ease: 'sine.out' })
					.to(drop, { y: y - 6 + fall, duration: 0.45, ease: 'power2.in' }, '+=0.2')
					.to(drop, { alpha: 0, duration: 0.2, ease: 'none' }, '-=0.2'),
			);
		};

		animations.push(gsap.delayedCall(2, sparkle), gsap.delayedCall(5, drip));
	};

	$effect(() => {
		context.stateGameDerived.boardLayout();
		layout();
	});

	onDestroy(() => {
		alive = false;
		animations.forEach((a) => a.kill());
		root.destroy({ children: true });
		textures.forEach((t) => t.destroy(true));
	});
</script>
