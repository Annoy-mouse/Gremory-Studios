<script lang="ts" module>
	export type PanelHeading = 'hohoho' | 'freespins' | 'totalwin';
</script>

<script lang="ts">
	// The free spins screens' plaque (art: art/winsign/build_signs.py): a frosted ice panel in a candy-cane frame with a
	// snow drift, icicles and holly, a gold heading over an ice-font number and an ice heading under it.
	//   intro: HO HO HO! / the free spins awarded / FREE SPINS      outro: TOTAL WIN / the total
	// PixiJS + GSAP, all with smooth eases (no shakes or snaps):
	//   fall-in   light rays open up, the plaque glides down from above and settles with a soft overshoot as it fades
	//             in, the heading eases down into place with sparkles, the number and the footer follow
	//   idle      the rays turn, the plaque breathes, a band of light sweeps across the heading, sparkles twinkle
	//   landing   (completed) the number swells and settles with a ring of golden light and sparkles
	//   fall-out  (leaving) the plaque eases down out of view as it fades
	// Drawn in board coordinates, centred on the board.
	import { onDestroy } from 'svelte';
	import { Assets, BitmapText, Container, Sprite, Texture } from 'pixi.js';
	import { gsap } from 'gsap';
	import { getContextParent } from 'pixi-svelte';

	import { getFxTextures } from '../frost/fxTextures';
	import { SYMBOL_SIZE, BOARD_DIMENSIONS } from '../game/constants';
	import panelUrl from '../assets/winsign/panel.webp?url';
	import raysUrl from '../assets/winsign/rays.webp?url';
	import hohohoUrl from '../assets/winsign/fs_hohoho.webp?url';
	import freespinsUrl from '../assets/winsign/fs_freespins.webp?url';
	import totalwinUrl from '../assets/winsign/fs_totalwin.webp?url';

	type Props = {
		title: PanelHeading;
		/** the heading under the number (none: the number sits a little lower, under a bigger title) */
		footer?: PanelHeading;
		/** the number in the middle (free spins awarded, or the counting total) */
		text: string;
		/** true once the number is final: the landing punch (outro) */
		completed?: boolean;
		/** true when the screen is closing: the fall-out (~0.55 s) */
		leaving?: boolean;
	};
	const props: Props = $props();

	const URLS: Record<PanelHeading, string> = { hohoho: hohohoUrl, freespins: freespinsUrl, totalwin: totalwinUrl };
	const WIDTH = SYMBOL_SIZE * BOARD_DIMENSIONS.x * 1.08;
	/** the panel art's size (signs.json) */
	const PANEL = { w: 1700, h: 1360, innerW: 1308 };
	const k = WIDTH / PANEL.w;
	const HEIGHT = PANEL.h * k;
	const INNER_W = PANEL.innerW * k;

	const fx = getFxTextures();
	const root = new Container();
	root.label = 'free-spin-panel';
	getContextParent().addToParent(root);
	const shake = new Container();
	const rays = new Sprite();
	const plaque = new Container();
	const breath = new Container();
	const panel = new Sprite();
	const titleBox = new Container();
	const title = new Sprite();
	const shine = new Container();
	const shineBand = new Sprite(fx.sweep);
	const shineMask = new Sprite();
	const footer = new Sprite();
	const numberBox = new Container();
	const number = new BitmapText({ text: '', style: { fontFamily: 'ice', fontSize: SYMBOL_SIZE * 1.5 } });
	const ring = new Sprite(fx.ring);
	const sparkles: Sprite[] = [];
	for (const s of [rays, panel, title, shineMask, footer, ring, shineBand]) s.anchor.set(0.5);
	number.anchor.set(0.5);
	rays.blendMode = 'add';
	rays.alpha = 0;
	ring.blendMode = 'add';
	ring.alpha = 0;
	ring.tint = 0xffd36b;
	shineBand.blendMode = 'add';
	shineBand.alpha = 0.6;
	shine.addChild(shineBand, shineMask);
	shine.mask = shineMask;
	shine.visible = false;
	titleBox.addChild(title, shine);
	numberBox.addChild(number);
	breath.addChild(panel, titleBox, numberBox, footer, ring);
	plaque.addChild(breath);
	shake.addChild(rays, plaque);
	root.addChild(shake);
	plaque.alpha = 0;
	titleBox.alpha = 0;
	numberBox.alpha = 0;
	footer.alpha = 0;
	for (let i = 0; i < 16; i++) {
		const s = new Sprite(fx.sparkle);
		s.anchor.set(0.5);
		s.blendMode = 'add';
		s.visible = false;
		breath.addChild(s);
		sparkles.push(s);
	}

	const TITLE_Y = -HEIGHT * (props.footer ? 0.235 : 0.2);
	const NUMBER_Y = HEIGHT * (props.footer ? 0.0 : 0.08);
	const FOOTER_Y = HEIGHT * 0.215;
	let alive = true;
	let ready = false;
	let landed = false;
	const tweens: gsap.core.Animation[] = [];

	const fitNumber = () => {
		number.scale.set(1);
		const max = INNER_W * 0.86;
		if (number.width > max) number.scale.set(max / number.width);
	};

	const burst = (count: number, y: number, spreadX: number) => {
		let n = 0;
		for (const s of sparkles) {
			if (s.visible || n >= count) continue;
			n++;
			s.visible = true;
			const a = Math.random() * Math.PI * 2;
			s.position.set((Math.random() - 0.5) * spreadX, y + (Math.random() - 0.5) * SYMBOL_SIZE * 0.4);
			const d = SYMBOL_SIZE * (0.4 + Math.random() * 1.2);
			const sc = (SYMBOL_SIZE * (0.3 + Math.random() * 0.4)) / 96;
			gsap.timeline({ onComplete: () => (s.visible = false) })
				.fromTo(s.scale, { x: 0, y: 0 }, { x: sc, y: sc, duration: 0.16, ease: 'back.out(3)' }, 0)
				.to(s, { x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d, rotation: (Math.random() - 0.5) * 3, duration: 0.75, ease: 'power2.out' }, 0)
				.to(s.scale, { x: 0, y: 0, duration: 0.3, ease: 'power2.in' }, 0.45);
		}
	};

	const sweep = () => {
		shine.visible = true;
		const w = title.width;
		tweens.push(gsap.fromTo(shineBand, { x: -w * 0.7 }, { x: w * 0.7, duration: 0.9, ease: 'power1.inOut', onComplete: () => (shine.visible = false) }));
	};

	const land = () => {
		landed = true;
		const R = (INNER_W * 0.9) / 128;
		ring.y = NUMBER_Y;
		const tl = gsap.timeline();
		tl.to(numberBox.scale, { x: 1.12, y: 1.12, duration: 0.3, ease: 'sine.out' }, 0)
			.to(numberBox.scale, { x: 1, y: 1, duration: 0.7, ease: 'sine.inOut' }, 0.3)
			.fromTo(ring, { alpha: 0.55 }, { alpha: 0, duration: 0.9, ease: 'sine.out' }, 0)
			.fromTo(ring.scale, { x: R * 0.4, y: R * 0.4 }, { x: R, y: R, duration: 0.9, ease: 'sine.out' }, 0)
			.call(() => burst(14, NUMBER_Y, INNER_W * 0.6), [], 0.05)
			.call(sweep, [], 0.2);
		tweens.push(tl);
	};

	const start = () => {
		ready = true;
		panel.scale.set(k);
		const tk = (INNER_W * (props.title === 'totalwin' ? 0.8 : 0.74)) / title.texture.width;
		for (const s of [title, shineMask]) s.scale.set(tk);
		shineBand.height = title.height * 1.6;
		shineBand.width = title.height * 0.6;
		shineBand.rotation = 0.35;
		footer.scale.set((INNER_W * 0.56) / footer.texture.width);
		titleBox.y = TITLE_Y;
		numberBox.y = NUMBER_Y;
		footer.y = FOOTER_Y;
		number.text = props.text;
		fitNumber();
		const RR = (WIDTH * 1.5) / 1024;
		const S = SYMBOL_SIZE;
		const tl = gsap.timeline();
		tl.to(rays, { alpha: 0.45, duration: 0.8, ease: 'sine.out' }, 0.15)
			.fromTo(rays.scale, { x: RR * 0.4, y: RR * 0.4 }, { x: RR, y: RR, duration: 1, ease: 'sine.out' }, 0.15)
			// the plaque glides down from above and settles with a soft overshoot as it fades in
			.fromTo(plaque, { alpha: 0, y: -S * 5 }, { alpha: 1, y: 0, duration: 0.8, ease: 'back.out(1.15)' }, 0)
			.fromTo(plaque.scale, { x: 0.88, y: 0.88 }, { x: 1, y: 1, duration: 0.8, ease: 'sine.out' }, 0)
			// the heading eases down into place, then the number and the footer follow
			.fromTo(titleBox, { alpha: 0, y: TITLE_Y - S * 0.8 }, { alpha: 1, y: TITLE_Y, duration: 0.6, ease: 'back.out(1.4)' }, 0.35)
			.call(() => burst(12, TITLE_Y, title.width), [], 0.6)
			.fromTo(numberBox, { alpha: 0 }, { alpha: 1, duration: 0.4, ease: 'sine.out' }, 0.55)
			.fromTo(numberBox.scale, { x: 0.6, y: 0.6 }, { x: 1, y: 1, duration: 0.6, ease: 'back.out(1.6)' }, 0.55)
			.fromTo(footer, { alpha: 0, y: FOOTER_Y + S * 0.4 }, { alpha: 1, y: FOOTER_Y, duration: 0.5, ease: 'sine.out' }, 0.7)
			.call(sweep, [], 1);
		tweens.push(tl);
		tweens.push(gsap.to(rays, { rotation: Math.PI * 2, duration: 26, ease: 'none', repeat: -1 }));
		tweens.push(gsap.to(breath.scale, { x: 1.015, y: 1.015, duration: 1.3, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.2 }));
		tweens.push(gsap.to(breath, { y: -SYMBOL_SIZE * 0.04, duration: 1.6, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.2 }));
		tweens.push(gsap.to({}, { duration: 2.2, repeat: -1, delay: 2, onRepeat: sweep }));
		tweens.push(gsap.to({}, { duration: 0.35, repeat: -1, delay: 1.2, onRepeat: () => burst(1, (Math.random() - 0.5) * HEIGHT * 0.6, INNER_W) }));
		if (props.completed) land();
	};

	Promise.all([panelUrl, raysUrl, URLS[props.title], URLS[props.footer ?? props.title]].map((u) => Assets.load<Texture>(u))).then(([p, r, t, f]) => {
		if (!alive) return;
		panel.texture = p;
		rays.texture = r;
		title.texture = t;
		shineMask.texture = t;
		footer.texture = f;
		footer.visible = !!props.footer;
		start();
	});

	$effect(() => {
		const text = props.text;
		if (!ready) return;
		number.text = text;
		fitNumber();
	});

	$effect(() => {
		if (props.completed && ready && !landed) land();
	});

	let left = false;
	$effect(() => {
		if (!props.leaving || left || !ready) return;
		left = true;
		const tl = gsap.timeline();
		tl.to(plaque, { y: SYMBOL_SIZE * 4, alpha: 0, duration: 0.5, ease: 'sine.in' }).to(rays, { alpha: 0, duration: 0.4, ease: 'sine.in' }, 0);
		tweens.push(tl);
	});

	onDestroy(() => {
		alive = false;
		for (const t of tweens) t.kill();
		gsap.killTweensOf([shake, rays, rays.scale, plaque, plaque.scale, breath, breath.scale, titleBox, titleBox.scale, numberBox, numberBox.scale, footer, ring, ring.scale, shineBand, ...sparkles, ...sparkles.map((s) => s.scale)]);
		root.destroy({ children: true });
	});
</script>
