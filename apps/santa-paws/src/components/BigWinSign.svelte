<script lang="ts" module>
	export type SignTier = 'big' | 'pawsome' | 'insane' | 'max';
</script>

<script lang="ts">
	// The big win sign: BIG WIN, PAWSOME WIN, INSANE WIN or MAX WIN (art: art/winsign/build_signs.py) with the amount
	// counting up on its plaque, drawn over the board while a big win counts up (Win.svelte). PixiJS + GSAP, all with
	// smooth eases (no shakes or snaps):
	//   fall-in    the sign glides down from above and settles with a soft overshoot as it fades in; the light rays
	//              open up behind it, a ring of light eases outwards with a gentle flash and sparkles; the amount follows
	//   idle       it bobs and breathes, the rays turn (two layers, against each other), a band of light sweeps across
	//              the lettering, sparkles twinkle, and the amount pulses gently
	//   tier up    as the count passes 30x (PAWSOME) and 100x (INSANE), and a max win at the end (MAX): the sign swells,
	//              the next sign fades in through a soft flash with a ring of light, sparkles and new ray colours, and it
	//              eases back; the amount swells with it
	//   landing    when the count finishes, the amount swells and settles with a golden glow and sparkles
	//   fall-out   (leaving) the sign and the amount ease down out of view as they fade
	// Only the win's presentation: the amount, its tier and the timing come from the game as before.
	import { onDestroy } from 'svelte';
	import { Assets, BitmapText, Container, Sprite, Texture } from 'pixi.js';
	import { gsap } from 'gsap';
	import { getContextParent } from 'pixi-svelte';

	import { getFxTextures } from '../frost/fxTextures';
	import { SYMBOL_SIZE } from '../game/constants';
	import bigUrl from '../assets/winsign/big.webp?url';
	import pawsomeUrl from '../assets/winsign/pawsome.webp?url';
	import insaneUrl from '../assets/winsign/insane.webp?url';
	import maxUrl from '../assets/winsign/max.webp?url';
	import raysUrl from '../assets/winsign/rays.webp?url';

	type Props = {
		/** the round's own tier: the count climbs through the ones before it */
		tier: SignTier;
		/** the sign the count has reached so far (0 BIG .. 3 MAX; Win.svelte works it out from the multiplier) */
		reached: number;
		/** the amount as shown (the count-up's current value, formatted) */
		amountText: string;
		/** true once the count has finished: the landing punch */
		completed: boolean;
		/** true when the win is closing: the sign and amount hop and fall out of the screen (~0.5 s) */
		leaving?: boolean;
		/** the widest the sign may be (board width) */
		maxWidth: number;
		/** the sign's centre */
		y?: number;
	};
	const props: Props = $props();

	const ORDER: SignTier[] = ['big', 'pawsome', 'insane', 'max'];
	const URLS: Record<SignTier, string> = { big: bigUrl, pawsome: pawsomeUrl, insane: insaneUrl, max: maxUrl };
	const RAYS: Record<SignTier, number> = { big: 0x9fdcff, pawsome: 0xffd36b, insane: 0xff7a8a, max: 0xfff1b0 };
	/** the sign's height (game units): the word and WIN together */
	const HEIGHT = SYMBOL_SIZE * 2.7;
	/** the amount's height, and where it sits below the sign's centre */
	const AMOUNT_SIZE = SYMBOL_SIZE * 1.35;
	const AMOUNT_Y = SYMBOL_SIZE * 1.95;

	const fx = getFxTextures();
	const root = new Container();
	root.label = 'big-win-sign';
	getContextParent().addToParent(root);
	const stage = new Container();
	const rays = new Sprite();
	const rays2 = new Sprite();
	const ring = new Sprite(fx.ring);
	const body = new Container(); // slam-in and tier-up punches
	const breath = new Container(); // the idle bob and breathing
	const sign = new Sprite();
	const flash = new Sprite();
	const shine = new Container();
	const shineBand = new Sprite(fx.sweep);
	const shineMask = new Sprite();
	const amountBox = new Container();
	const amount = new BitmapText({ text: '', style: { fontFamily: 'ice', fontSize: AMOUNT_SIZE } });
	const sparkles: Sprite[] = [];
	for (const r of [rays, rays2]) {
		r.anchor.set(0.5);
		r.blendMode = 'add';
		r.alpha = 0;
	}
	ring.anchor.set(0.5);
	ring.blendMode = 'add';
	ring.alpha = 0;
	sign.anchor.set(0.5);
	flash.anchor.set(0.5);
	flash.blendMode = 'add';
	flash.alpha = 0;
	shineMask.anchor.set(0.5);
	shineBand.anchor.set(0.5);
	shineBand.blendMode = 'add';
	shineBand.alpha = 0.6;
	shine.addChild(shineBand, shineMask);
	shine.mask = shineMask;
	shine.visible = false;
	amount.anchor.set(0.5);
	amountBox.addChild(amount);
	amountBox.alpha = 0;
	breath.addChild(sign, flash, shine);
	body.addChild(breath);
	stage.addChild(rays, rays2, ring, body, amountBox);
	root.addChild(stage);
	for (let i = 0; i < 18; i++) {
		const s = new Sprite(fx.sparkle);
		s.anchor.set(0.5);
		s.blendMode = 'add';
		s.visible = false;
		stage.addChild(s);
		sparkles.push(s);
	}

	let textures: Partial<Record<SignTier, Texture>> = {};
	let step = -1;
	let ready = false;
	let landed = false;
	let alive = true;
	const tweens: gsap.core.Animation[] = [];
	const Y = () => props.y ?? 0;
	const tierFor = (reached: number) => Math.max(0, Math.min(ORDER.indexOf(props.tier), reached));

	const setTier = (i: number) => {
		const tier = ORDER[i];
		const tex = textures[tier]!;
		const k = Math.min(HEIGHT / tex.height, (props.maxWidth * 0.94) / tex.width);
		for (const sp of [sign, flash, shineMask]) {
			sp.texture = tex;
			sp.scale.set(k);
		}
		shineBand.height = sign.height * 1.6;
		shineBand.width = sign.height * 0.5;
		shineBand.rotation = 0.35;
		for (const r of [rays, rays2]) r.tint = RAYS[tier];
		ring.tint = RAYS[tier];
	};

	/** fit the amount to the board's width */
	const fitAmount = () => {
		amount.scale.set(1);
		const w = amount.width;
		const max = props.maxWidth * 0.92;
		if (w > max) amount.scale.set(max / w);
	};

	/** a burst of sparkles round the sign (the pool is reused; none are created) */
	const burst = (count: number, spread: number) => {
		const w = sign.width * 0.5;
		const h = sign.height * 0.5;
		let n = 0;
		for (const s of sparkles) {
			if (s.visible || n >= count) continue;
			n++;
			s.visible = true;
			const a = Math.random() * Math.PI * 2;
			s.position.set(Math.cos(a) * w * 0.6, Y() + Math.sin(a) * h * 0.6);
			const d = SYMBOL_SIZE * (0.6 + Math.random() * spread);
			const sc = (SYMBOL_SIZE * (0.35 + Math.random() * 0.45)) / 96;
			gsap.timeline({ onComplete: () => (s.visible = false) })
				.fromTo(s.scale, { x: 0, y: 0 }, { x: sc, y: sc, duration: 0.18, ease: 'back.out(3)' }, 0)
				.to(s, { x: s.x + Math.cos(a) * d, y: s.y + Math.sin(a) * d, rotation: (Math.random() - 0.5) * 3, duration: 0.8, ease: 'power2.out' }, 0)
				.to(s.scale, { x: 0, y: 0, duration: 0.35, ease: 'power2.in' }, 0.45);
		}
	};

	/** a soft glow: a ring of light easing outwards and a gentle flash over the lettering (no shake) */
	const glow = (strength: number, tint = 0xffffff) => {
		const tl = gsap.timeline();
		const R = Math.max(sign.width, sign.height) / 128;
		ring.y = Y();
		ring.tint = tint === 0xffffff ? ring.tint : tint;
		tl.fromTo(ring, { alpha: 0.55 }, { alpha: 0, duration: 0.9, ease: 'sine.out' }, 0)
			.fromTo(ring.scale, { x: R * 0.5, y: R * 0.5 }, { x: R * 1.5 * (0.85 + strength * 0.2), y: R * 1.5 * (0.85 + strength * 0.2), duration: 0.9, ease: 'sine.out' }, 0)
			.fromTo(flash, { alpha: 0.45 }, { alpha: 0, duration: 0.7, ease: 'sine.out' }, 0);
		tweens.push(tl);
	};

	const sweep = () => {
		shine.visible = true;
		const w = sign.width;
		tweens.push(gsap.fromTo(shineBand, { x: -w * 0.7 }, { x: w * 0.7, duration: 0.85, ease: 'power1.inOut', onComplete: () => (shine.visible = false) }));
	};

	const raysTo = (scale: number) => {
		const R = (Math.max(sign.width, sign.height) * 1.6) / 1024;
		tweens.push(gsap.to([rays.scale, rays2.scale], { x: R * scale, y: R * scale, duration: 0.9, ease: 'sine.out' }));
	};

	/** the next sign: it swells gently, the new lettering fades in through a soft flash, and it eases back */
	const tierUp = (i: number) => {
		const tl = gsap.timeline();
		tl.to(body.scale, { x: 1.1, y: 1.1, duration: 0.25, ease: 'sine.out' })
			.call(() => {
				setTier(i);
				glow(1 + i * 0.2);
				raysTo(1 + i * 0.08);
				burst(14, 2.4);
			})
			.to(body.scale, { x: 1, y: 1, duration: 0.6, ease: 'sine.inOut' })
			.to(amountBox.scale, { x: 1.08, y: 1.08, duration: 0.25, ease: 'sine.out' }, 0)
			.to(amountBox.scale, { x: 1, y: 1, duration: 0.6, ease: 'sine.inOut' }, 0.25)
			.call(sweep, [], 0.35);
		tweens.push(tl);
	};

	/** the count lands: the amount swells and settles with a golden glow */
	const land = () => {
		landed = true;
		const tl = gsap.timeline();
		tl.to(amountBox.scale, { x: 1.12, y: 1.12, duration: 0.3, ease: 'sine.out' }, 0)
			.to(amountBox.scale, { x: 1, y: 1, duration: 0.7, ease: 'sine.inOut' }, 0.3)
			.call(() => {
				glow(0.8, 0xffd36b);
				burst(16, 2.8);
			}, [], 0.05)
			.call(sweep, [], 0.2);
		tweens.push(tl);
	};

	const start = () => {
		ready = true;
		step = tierFor(props.reached);
		setTier(step);
		const y = Y();
		for (const r of [rays, rays2]) r.y = y;
		body.y = y;
		amountBox.y = y + AMOUNT_Y;
		amount.text = props.amountText;
		fitAmount();
		// fall-in: the sign glides down from above and settles into place with a soft overshoot, the amount follows
		const S = SYMBOL_SIZE;
		const ay = y + AMOUNT_Y;
		const R = (Math.max(sign.width, sign.height) * 1.6) / 1024;
		const tl = gsap.timeline();
		tl.fromTo(body, { y: y - S * 5, alpha: 0 }, { y, alpha: 1, duration: 0.8, ease: 'back.out(1.2)' }, 0)
			.fromTo(body.scale, { x: 0.85, y: 0.85 }, { x: 1, y: 1, duration: 0.8, ease: 'sine.out' }, 0)
			.call(() => {
				glow(1);
				burst(14, 2.6);
			}, [], 0.45)
			.fromTo([rays, rays2], { alpha: 0 }, { alpha: 0.6, duration: 0.8, ease: 'sine.out' }, 0.2)
			.fromTo([rays.scale, rays2.scale], { x: R * 0.4, y: R * 0.4 }, { x: R, y: R, duration: 1, ease: 'sine.out' }, 0.2)
			.fromTo(amountBox, { alpha: 0, y: ay - S * 1.2 }, { alpha: 1, y: ay, duration: 0.7, ease: 'back.out(1.3)' }, 0.3)
			.call(sweep, [], 0.9);
		tweens.push(tl);
		// idle
		tweens.push(gsap.to(rays, { rotation: Math.PI * 2, duration: 22, ease: 'none', repeat: -1 }));
		tweens.push(gsap.fromTo(rays2, { rotation: 0.17 }, { rotation: 0.17 - Math.PI * 2, duration: 30, ease: 'none', repeat: -1 }));
		tweens.push(gsap.to(rays2, { alpha: 0.3, duration: 1.3, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.2 }));
		tweens.push(gsap.to(breath, { y: -SYMBOL_SIZE * 0.06, duration: 1.4, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1 }));
		tweens.push(gsap.to(breath.scale, { x: 1.025, y: 1.025, duration: 1.1, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1 }));
		tweens.push(gsap.to(amount.scale, { x: '*=1.03', y: '*=1.03', duration: 0.55, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: 1.1 }));
		tweens.push(gsap.to({}, { duration: 1.8, repeat: -1, delay: 1.8, onRepeat: sweep }));
		tweens.push(gsap.to({}, { duration: 0.3, repeat: -1, delay: 1, onRepeat: () => burst(1, 0.6) }));
		if (props.completed) land();
	};

	Promise.all([...ORDER.map((t) => Assets.load<Texture>(URLS[t])), Assets.load<Texture>(raysUrl)]).then((list) => {
		if (!alive) return;
		textures = Object.fromEntries(ORDER.map((t, i) => [t, list[i]]));
		rays.texture = list[ORDER.length];
		rays2.texture = list[ORDER.length];
		start();
	});

	// climb a tier when the count passes the next sign
	$effect(() => {
		const r = props.reached;
		if (!ready) return;
		const next = tierFor(r);
		if (next > step) {
			step = next;
			tierUp(next);
		}
	});

	// the amount follows the count
	$effect(() => {
		const text = props.amountText;
		if (!ready) return;
		amount.text = text;
		const sx = amount.scale.x;
		fitAmount();
		if (amount.scale.x === 1 && sx > 1) amount.scale.set(sx); // keep the idle pulse while it fits
	});

	// the landing punch when the count finishes
	$effect(() => {
		if (props.completed && ready && !landed) land();
	});

	// fall-out: the sign and the amount ease down out of view as they fade
	let left = false;
	$effect(() => {
		if (!props.leaving || left) return;
		left = true;
		const S = SYMBOL_SIZE;
		const tl = gsap.timeline();
		tl.to(body, { y: body.y + S * 4, alpha: 0, duration: 0.5, ease: 'sine.in' }, 0)
			.to(amountBox, { y: amountBox.y + S * 4, alpha: 0, duration: 0.5, ease: 'sine.in' }, 0.04)
			.to([rays, rays2], { alpha: 0, duration: 0.4, ease: 'sine.in' }, 0);
		tweens.push(tl);
	});

	onDestroy(() => {
		alive = false;
		for (const t of tweens) t.kill();
		gsap.killTweensOf([stage, ring, ring.scale, body, body.scale, breath, breath.scale, flash, shineBand, rays, rays2, rays.scale, rays2.scale, amountBox, amountBox.scale, amount.scale, ...sparkles, ...sparkles.map((s) => s.scale)]);
		root.destroy({ children: true }); // textures stay in Assets' cache
	});
</script>
