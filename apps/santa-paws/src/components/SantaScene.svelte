<script lang="ts">
	// The Akita and the gift in front of the reels (the dog house and tree are part of the backyard, Background.svelte).
	// The Akita reacts to the game:
	//   1 Scatter lands: ears perk up · 2: tail wags · 3+: barks
	//   a bonus starts: barks twice and turns a circle (Hidden bonus: rips open the gift and gets his Santa hat)
	//   free spins: wears the Santa hat · retrigger: barks · big win: barks
	//   a feature ends: he kicks snow over the smashed ornaments on the frame's bottom ledge until they're gone
	// Lives in BoardStage (Game.svelte), so positions here are in unscaled board units.
	import * as PIXI from 'pixi.js';

	import PixiNode from './PixiNode.svelte';
	import { getContext } from '../game/context';
	import { Akita } from '../game/akita';
	import { AkitaSpine } from '../game/akitaSpine';
	import { REEL_FRAME } from '../game/santaArt';
	import { gsap, sprite, tex, rand, wait, confetti, treeLights, pileHasPieces, pileBounds, startPileBurial } from '../game/santaFx';

	const context = getContext();

	// true: the painted Spine Akita (static/assets/spines/akita). false: the original Akita built from parts (akita.ts).
	const USE_SPINE_AKITA = true;

	type Spot = { x: number; y: number; s: number };
	const spots = $derived.by(() => {
		const L = context.stateGameDerived.boardLayout();
		const F = REEL_FRAME.bounds;
		const k = L.scale;
		const portrait = ['portrait', 'tablet'].includes(context.stateLayoutDerived.layoutType());
		// Worked out in main-layout units (what's on screen), as bottom-centre points, then turned into BoardStage units,
		// so the Akita and the gift keep their on-screen size whatever the stage's scale.
		const spot = (x: number, y: number, size: number): Spot => ({
			x: L.x + (x - L.x) / k,
			y: L.y + (y - L.y) / k,
			s: size / k,
		});
		// on the snow on top of the frame, either side of the bell: the Akita leans on the frame, the gift sits opposite
		const snow = L.y + (F.top + 69) * k;
		if (portrait) return { dog: spot(L.x - 230 * k, snow, 0.42), gift: spot(L.x + 230 * k, snow, 0.3) };
		return { dog: spot(L.x - 250 * k, snow + 6 * k, 0.4), gift: spot(L.x + 255 * k, snow, 0.3) };
	});

	let dog: Akita | AkitaSpine | undefined;
	let giftLid: PIXI.Container | undefined;
	let giftNode: PIXI.Container | undefined;
	let dogNode: PIXI.Container | undefined;

	const place = (node: PIXI.Container, spot: Spot) => {
		node.position.set(spot.x, spot.y);
		node.scale.set(spot.s);
	};

	// the gift is the Wild's gift, cut along the bottom of its lid (art/build_art.py): box and lid share one frame
	const LID_REST = 0;
	const setupGift = (node: PIXI.Container) => {
		giftNode = node;
		const box = new PIXI.Sprite(tex('sp_gift_w_box'));
		box.anchor.set(0.5, 1);
		const lid = new PIXI.Container();
		const lidSprite = new PIXI.Sprite(tex('sp_gift_w_lid'));
		lidSprite.anchor.set(0.5, 1);
		lid.addChild(lidSprite);
		lid.y = LID_REST;
		node.addChild(box, lid);
		giftLid = lid;
		giftHeight = box.height;
	};
	let giftHeight = 300;

	const setupDog = (node: PIXI.Container) => {
		dogNode = node;
		place(node, spots.dog);
		dog = USE_SPINE_AKITA ? new AkitaSpine() : new Akita();
		node.addChild(dog);
		return () => dog?.destroy({ children: true });
	};

	/** Hidden bonus: he hops to the gift, rips it open, the Santa hat flies out onto his head, and he hops back. */
	const ripGift = async () => {
		if (!dog || !dogNode || !giftNode || !giftLid) return;
		const home = { x: dogNode.x, y: dogNode.y };
		const gift = { x: giftNode.x, y: giftNode.y };
		dog.stopIdle();
		await gsap
			.timeline()
			.to(dogNode, { x: gift.x - 200 * spots.gift.s - 170 * spots.dog.s, duration: 0.6, ease: 'none' }, 0) // right beside the gift
			.to(dogNode, { y: home.y - 90, duration: 0.27, ease: 'power2.out' }, 0)
			.to(dogNode, { y: gift.y, duration: 0.33, ease: 'bounce.out' }, 0.27);
		for (let i = 0; i < 2; i++) {
			await gsap
				.timeline()
				.to(dogNode, { x: '-=24', duration: 0.12 })
				.to(giftNode, { rotation: -0.08, duration: 0.06, yoyo: true, repeat: 3 }, 0)
				.to(dogNode, { x: '+=24', duration: 0.15 });
		}
		const top = { x: gift.x, y: gift.y - giftHeight * 0.62 * spots.gift.s };
		confetti(top.x, top.y);
		gsap.to(giftLid, { y: giftLid.y - 320, x: 220, rotation: 1.4, duration: 0.6, ease: 'power2.out' }); // away from the dog
		gsap.to(giftLid, { alpha: 0, duration: 0.3, delay: 0.45 });
		// the hat pops out and lands on his head
		const parent = dogNode.parent!;
		const hat = sprite('sp_akita_hat', 160 * spots.dog.s * 1.6, parent);
		hat.position.set(top.x, top.y);
		const target = dog.hatTarget(parent);
		await gsap
			.timeline()
			.to(hat, { y: top.y - 200, duration: 0.45, ease: 'power2.out' })
			.to(hat, { rotation: Math.PI * 2, duration: 0.9 }, 0)
			.to(hat, { x: target.x, duration: 0.45, ease: 'none' }, 0.45)
			.to(hat, { y: target.y, duration: 0.45, ease: 'power2.in' }, 0.45);
		hat.destroy();
		dog.putOnHat({ instant: true });
		await dog.barkTwice();
		await gsap
			.timeline()
			.to(dogNode, { x: home.x, duration: 0.6, ease: 'none' }, 0)
			.to(dogNode, { y: home.y - 90, duration: 0.27, ease: 'power2.out' }, 0)
			.to(dogNode, { y: home.y, duration: 0.33, ease: 'bounce.out' }, 0.27);
		dog.startIdle();
	};

	/**
	 * After a feature: he hops over to the ornament pile under the reels and kicks snow onto it, stretch by stretch,
	 * until it's buried; the pieces are removed under the snow, the drift melts, and he hops home.
	 */
	const buryPile = async () => {
		const area = pileBounds();
		if (!dog || !dogNode || !area || !pileHasPieces()) return;
		const burial = startPileBurial();
		if (!burial) return;
		const home = { x: dogNode.x, y: dogNode.y };
		const s = spots.dog.s;
		const hop = (x: number, y: number) =>
			gsap
				.timeline()
				.to(dogNode!, { x, duration: 0.5, ease: 'none' }, 0)
				.to(dogNode!, { y: Math.min(dogNode!.y, y) - 70, duration: 0.22, ease: 'power2.out' }, 0)
				.to(dogNode!, { y, duration: 0.28, ease: 'bounce.out' }, 0.22);
		dog.stopIdle();
		const width = area.right - area.left;
		const stops = 3;
		for (let i = 0; i < stops; i++) {
			// stand just past the stretch he's burying, back to the pile, and kick
			const from = area.left + (i * width) / stops;
			const to = area.left + ((i + 1) * width) / stops;
			const standX = i === 0 ? area.left - 70 * s : from - 30 * s;
			await hop(standX, area.floor + 26);
			dog.scale.x = -1;
			for (let k = 0; k < 3; k++) {
				await gsap
					.timeline()
					.to(dog, { rotation: -0.16, duration: 0.07, ease: 'power2.out' })
					.add(() => burial.kick(dogNode!.x + 30 * s, dogNode!.y - 30 * s, from, to, 1 / (stops * 3)))
					.to(dog.scale, { y: 0.9, duration: 0.07, yoyo: true, repeat: 1 }, 0)
					.to(dog, { rotation: 0, duration: 0.16, ease: 'power1.inOut' });
				await wait(0.08);
			}
			dog.scale.x = 1;
		}
		dog.wagTail(1.2);
		await Promise.all([burial.finish(), hop(home.x, home.y).then(() => dog?.bark())]);
		dog.startIdle();
	};

	const resetGift = () => {
		if (!giftLid || !giftNode) return;
		gsap.killTweensOf(giftLid);
		giftLid.position.set(0, LID_REST - 60);
		giftLid.rotation = 0;
		giftLid.alpha = 0;
		gsap.timeline().to(giftLid, { alpha: 1, duration: 0.2 }).to(giftLid, { y: LID_REST, duration: 0.4, ease: 'bounce.out' }, 0);
	};

	context.eventEmitter.subscribeOnMount({
		santaScatterLand: ({ count }) => {
			if (!dog) return;
			if (count === 1) dog.perkEars();
			else if (count === 2) dog.wagTail();
			else if (count === 3) {
				dog.barkTwice();
				treeLights();
			}
		},
		santaFeatureIntro: async ({ tier }) => {
			if (!dog) return;
			treeLights(3);
			if (tier === 'hidden') {
				await ripGift();
			} else {
				await wait(0.2);
				await dog.barkTwice();
				await dog.spinCircle();
			}
		},
		santaRetrigger: () => {
			dog?.barkTwice();
			treeLights();
		},
		freeSpinIntroHide: () => {
			if (dog && !dog.hasHat) dog.putOnHat();
		},
		freeSpinOutroHide: () => {
			dog?.removeHat();
			resetGift();
		},
		santaPileCleanup: async () => {
			await buryPile();
		},
		winShow: () => {
			if (rand(0, 1) < 0.6) dog?.bark();
			treeLights(1.8);
		},
	});

	$effect(() => {
		const s = spots;
		if (dogNode && dog && !gsap.isTweening(dogNode)) place(dogNode, s.dog);
	});
</script>

<PixiNode setup={setupDog} />
<PixiNode setup={setupGift} x={spots.gift.x} y={spots.gift.y} scale={spots.gift.s} />
