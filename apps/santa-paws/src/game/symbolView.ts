// One Santa Paws symbol on the board: its frame, its art, and every animation it plays.
// Driven by Symbol.svelte through the engine's symbol states (static / spin / land / win / postWinStatic / explosion).
//
// Win tiers (the number of reels in the way win, from bookEventHandlerMap's winInfo):
//   3     the symbol's own animation (J Q K A wiggle, Bone flips, Bells jingle, Teddy grows out of the frame,
//         Star shines, Bow tops a gift, Dog Bowl drops in and fills with coins)
//   4     ... and snow covers the top of the frame
//   5-6   ... and it fills with snow and breaks (it is gone before the tumble)
//   Santa Dog (H1) instead: 3 Santa hat, 4 hat + bone, 5-6 hat + food bowl filling with coins
// Clearing (explosion): Wilds smash into the pile below the reels; others are cleared by the paw run (base game)
// or a snow puff (free spins).
import * as PIXI from 'pixi.js';

import { SYMBOL_SIZE, SANTA_SYMBOL_STYLE, BOARD_DIMENSIONS } from './constants';
import type { RawSymbol, SymbolState } from './types';
import { gsap, tex, sprite, rand, sparkles, snowBreak, snowPuff, shatter, pawPrints, cellFx, setCellFx } from './santaFx';

// art sizes, so each symbol sits inside its tile's panel: the gold and sunburst tiles have narrow borders,
// the wooden ones (A K Q J) wide ones; the Scatter's tree fills its ring of lights
const ART = SYMBOL_SIZE * 0.66;
const ART_WOOD = SYMBOL_SIZE * 0.6;
const ART_SCATTER = SYMBOL_SIZE * 0.86;
const WILD = SYMBOL_SIZE * 0.9;
const FRAME = SYMBOL_SIZE * 0.99;

const artKeyOf = (raw: RawSymbol) => {
	if (raw.name === 'M' || (raw.name as string) === 'M_TAKEN') return `M_${raw.multiplier ?? 2}`;
	return raw.name as string;
};

export type ViewOptions = {
	cellKey?: string;
	oncomplete: () => void;
	isFreeSpins: () => boolean;
};

export class SymbolView {
	root: PIXI.Container;
	body = new PIXI.Container();
	overlay = new PIXI.Container();
	art!: PIXI.Sprite;
	frame?: PIXI.Sprite;
	lightsOn?: PIXI.Sprite;
	lightsGlow?: PIXI.Sprite;
	raw!: RawSymbol;
	s0 = 1;
	private tl?: gsap.core.Timeline;
	private state: SymbolState | undefined;

	constructor(
		root: PIXI.Container,
		raw: RawSymbol,
		private o: ViewOptions,
	) {
		this.root = root;
		this.build(raw);
	}

	get id() {
		return this.raw.name as string;
	}
	get isWild() {
		return this.id === 'W' || this.id === 'M' || this.id === 'M_TAKEN';
	}
	get style() {
		return SANTA_SYMBOL_STYLE[this.id as keyof typeof SANTA_SYMBOL_STYLE];
	}

	build(raw: RawSymbol) {
		this.raw = raw;
		this.tl?.kill();
		this.root.removeChildren().forEach((c) => c.destroy({ children: true }));
		this.root.alpha = 1;
		this.root.scale.set(1);
		this.body = new PIXI.Container();
		this.overlay = new PIXI.Container();
		this.frame = this.lightsOn = this.lightsGlow = undefined;
		const style = this.style;
		if (this.id === 'S') {
			sprite('sp_frame_lights_off', FRAME, this.root);
			this.lightsOn = sprite('sp_frame_lights_on', FRAME, this.root);
			this.lightsGlow = sprite('sp_frame_lights_on', FRAME * 1.05, this.root);
			this.lightsGlow.blendMode = 'add';
			this.lightsGlow.alpha = 0;
		} else if (style?.frame) {
			this.frame = sprite(`sp_frame_${style.frame}`, FRAME, this.root);
		}
		this.root.addChild(this.body, this.overlay);
		const size = this.isWild ? WILD : this.id === 'S' ? ART_SCATTER : style?.frame?.startsWith('wood') ? ART_WOOD : ART;
		this.art = sprite(`sp_${artKeyOf(raw)}`, size, this.body);
		this.s0 = this.art.scale.x;
		this.state = undefined;
	}

	destroy() {
		this.tl?.kill();
		gsap.killTweensOf([this.root, this.root.scale, this.art, this.art.scale]);
	}

	private done(after = 0) {
		gsap.delayedCall(Math.max(after, 0.01), () => this.o.oncomplete());
	}

	setState(state: SymbolState) {
		if (state === this.state) return;
		const prev = this.state;
		this.state = state;
		const fx = this.o.cellKey ? cellFx.get(this.o.cellKey) : undefined;
		switch (state) {
			case 'land':
				return this.land();
			case 'win':
				return this.win(fx?.tier ?? 3);
			case 'explosion':
				if (!prev && fx?.tier) this.endPose(fx.tier, !!fx.broken);
				return this.explode(fx);
			case 'postWinStatic':
			case 'static':
			case 'spin':
				// a symbol that just mounted after its win (moved to the masked board, or the tumble board): end pose
				if (!prev && fx?.tier) this.endPose(fx.tier, !!fx.broken);
				return;
		}
	}

	// ------------------------------------------------------------------------------------------ land
	private land() {
		const s = this.art;
		if (this.id === 'S') {
			this.lightsGlow!.alpha = 1;
			gsap.to(this.lightsGlow!, { alpha: 0.35, duration: 0.7 });
			gsap.fromTo(s.scale, { x: this.s0 * 1.3, y: this.s0 * 1.3 }, { x: this.s0, y: this.s0, duration: 0.45, ease: 'back.out(3)' });
		} else if (this.isWild) {
			gsap.fromTo(s, { rotation: -0.5 }, { rotation: 0, duration: 0.4, ease: 'back.out(2)' });
		} else {
			gsap.fromTo(s.scale, { x: this.s0 * 1.08, y: this.s0 * 0.9 }, { x: this.s0, y: this.s0, duration: 0.25, ease: 'back.out(2)' });
		}
		this.done(0.2);
	}

	// ------------------------------------------------------------------------------------------ scatter lights
	/** Near miss: the string of lights flickers and goes dark. */
	lightsOff(off: boolean) {
		if (this.id !== 'S' || !this.lightsOn || !this.lightsGlow) return;
		gsap.killTweensOf([this.lightsOn, this.lightsGlow]);
		if (!off) {
			this.lightsOn.alpha = 1;
			this.art.alpha = 1;
			return;
		}
		const tl = gsap.timeline();
		for (const a of [0.1, 1, 0.05, 0.8, 0, 0.6, 0]) tl.set([this.lightsOn, this.lightsGlow], { alpha: a }).to({}, { duration: rand(0.05, 0.12) });
		tl.set(this.lightsGlow, { alpha: 0 });
		gsap.to(this.art, { alpha: 0.75, duration: 0.4 });
	}

	// ------------------------------------------------------------------------------------------ win
	private win(tier: number) {
		if (this.id === 'S') {
			this.lightsOn!.alpha = 1;
			this.tl = gsap
				.timeline({ onComplete: () => this.done() })
				.to(this.lightsGlow!, { alpha: 1, duration: 0.15 })
				.to(this.art.scale, { x: this.s0 * 1.2, y: this.s0 * 1.2, duration: 0.25, yoyo: true, repeat: 3, ease: 'sine.inOut' }, 0)
				.to(this.lightsGlow!, { alpha: 0.4, duration: 0.3, yoyo: true, repeat: 3 }, 0.15);
			sparkles(this.root, 8);
			return;
		}
		if (this.isWild) {
			this.tl = gsap.timeline({ onComplete: () => this.done() }).to(this.art.scale, { x: this.s0 * 1.12, y: this.s0 * 1.12, duration: 0.2, yoyo: true, repeat: 1 });
			return;
		}
		this.toFront();
		const tl = gsap.timeline({ onComplete: () => this.done() });
		tl.add(this.symbolAnim(tier));
		if (this.id !== 'H1') {
			if (tier === 4) tl.add(this.snowCap());
			else if (tier >= 5) tl.add(this.snowFillBreak());
		}
		this.tl = tl;
	}

	private toFront() {
		const wrap = this.root.parent; // SymbolWrap's container
		const layer = wrap?.parent;
		if (wrap && layer) layer.setChildIndex(wrap, layer.children.length - 1);
	}

	private symbolAnim(tier: number): gsap.core.Timeline {
		const s = this.art;
		const s0 = this.s0;
		const tl = gsap.timeline();
		switch (this.style?.anim) {
			case 'wiggle':
				tl.to(s.scale, { x: s0 * 1.1, y: s0 * 1.1, duration: 0.12 })
					.to(s, { rotation: 0.17, duration: 0.07 }, 0)
					.to(s, { rotation: -0.17, duration: 0.12 })
					.to(s, { rotation: 0.13, duration: 0.1 })
					.to(s, { rotation: -0.09, duration: 0.09 })
					.to(s, { rotation: 0, duration: 0.08 })
					.to(s.scale, { x: s0, y: s0, duration: 0.15 });
				break;
			case 'flip':
				tl.to(s, { y: -12, duration: 0.18, ease: 'power2.out' })
					.to(s.scale, { x: -s0, duration: 0.18 }, 0)
					.to(s.scale, { x: s0, duration: 0.18 })
					.to(s.scale, { x: -s0, duration: 0.18 })
					.to(s.scale, { x: s0, duration: 0.18 })
					.to(s, { y: 0, duration: 0.25, ease: 'bounce.out' }, 0.45);
				break;
			case 'jingle':
				s.anchor.set(0.5, 0.12);
				s.y = -ART * 0.38;
				for (const [r, d] of [[0.34, 0.08], [-0.32, 0.12], [0.26, 0.1], [-0.22, 0.1], [0.14, 0.09], [-0.08, 0.08], [0, 0.07]]) tl.to(s, { rotation: r, duration: d });
				tl.call(() => {
					s.anchor.set(0.5);
					s.y = 0;
				});
				sparkles(this.root, 6);
				break;
			case 'grow':
				tl.to(s.scale, { x: s0 * 1.55, y: s0 * 1.55, duration: 0.35, ease: 'back.out(2.5)' })
					.to(s, { rotation: 0.08, duration: 0.15, yoyo: true, repeat: 1 })
					.to(s.scale, { x: s0, y: s0, duration: 0.3, ease: 'power2.inOut' });
				break;
			case 'shine': {
				const glow = sprite('sp_H4_glow', ART * 1.25);
				this.body.addChildAt(glow, 0);
				glow.blendMode = 'add';
				glow.alpha = 0;
				const halo = sprite('sp_glow', SYMBOL_SIZE * 1.4, this.body);
				halo.blendMode = 'add';
				halo.alpha = 0;
				const ring = sprite('sp_ring', SYMBOL_SIZE * 0.3, this.overlay);
				ring.blendMode = 'add';
				tl.to([glow, halo], { alpha: 1, duration: 0.2 })
					.to(s.scale, { x: s0 * 1.18, y: s0 * 1.18, duration: 0.2 }, 0)
					.to(ring.scale, { x: ring.scale.x * 5, y: ring.scale.y * 5, duration: 0.5 }, 0)
					.to(ring, { alpha: 0, duration: 0.5 }, 0)
					.to(s, { rotation: 0.1, duration: 0.12, yoyo: true, repeat: 3 }, 0.1)
					.to(s.scale, { x: s0, y: s0, duration: 0.25 })
					.to([glow, halo], { alpha: 0.3, duration: 0.4 });
				sparkles(this.root, 10);
				break;
			}
			case 'giftTop': {
				const gift = this.giftUnderBow();
				const gs = gift.scale.x;
				gift.scale.set(0);
				tl.to(gift.scale, { x: gs, y: gs, duration: 0.3, ease: 'back.out(2)' })
					.to(s, { y: -SYMBOL_SIZE * 0.45, duration: 0.2, ease: 'power2.out' }, 0)
					.to(s.scale, { x: s0 * 0.6, y: s0 * 0.6, duration: 0.2 }, 0)
					.to(s, { y: this.bowOnGiftY(gift, gs), duration: 0.3, ease: 'bounce.out' });
				break;
			}
			case 'coins':
				tl.fromTo(s, { y: -SYMBOL_SIZE * 0.4 }, { y: 0, duration: 0.45, ease: 'bounce.out' });
				tl.add(this.fillCoins(0, -ART * 0.08, ART * 0.5, 9), 0.35);
				break;
			case 'dog':
				tl.add(this.dogTier(tier));
				break;
			default:
				tl.to(s.scale, { x: s0 * 1.15, y: s0 * 1.15, duration: 0.15, yoyo: true, repeat: 1 });
		}
		return tl;
	}

	private giftUnderBow() {
		const gift = sprite('sp_gift_small', SYMBOL_SIZE * 0.56);
		this.body.addChildAt(gift, 0);
		gift.y = SYMBOL_SIZE * 0.16;
		return gift;
	}
	private bowOnGiftY(gift: PIXI.Sprite, gs: number) {
		return gift.y - gift.texture.height * gs * 0.5 - 2;
	}

	private dogProps(tier: number) {
		const hat = sprite('sp_H1_hat', ART, this.body);
		const extras: PIXI.Sprite[] = [];
		if (tier === 4) {
			const bone = sprite('sp_H6', SYMBOL_SIZE * 0.46, this.body);
			bone.position.set(SYMBOL_SIZE * 0.02, SYMBOL_SIZE * 0.27);
			bone.rotation = -0.25;
			extras.push(bone);
		}
		if (tier >= 5) {
			const bowl = sprite('sp_H7', SYMBOL_SIZE * 0.5, this.body);
			bowl.position.set(-SYMBOL_SIZE * 0.22, SYMBOL_SIZE * 0.27);
			extras.push(bowl);
		}
		return { hat, extras };
	}

	/** Santa Dog: 3 = Santa hat, 4 = hat + bone, 5-6 = hat + food bowl filling with coins. */
	private dogTier(tier: number) {
		const tl = gsap.timeline();
		const s0 = this.s0;
		const { hat, extras } = this.dogProps(tier);
		hat.y = -SYMBOL_SIZE * 0.7;
		hat.alpha = 0;
		tl.to(this.art.scale, { x: s0 * 1.08, y: s0 * 0.94, duration: 0.12, yoyo: true, repeat: 1 })
			.to(hat, { alpha: 1, duration: 0.1 }, 0)
			.to(hat, { y: 0, duration: 0.45, ease: 'bounce.out' }, 0);
		extras.forEach((e) => {
			const es = e.scale.x;
			e.scale.set(0);
			tl.to(e.scale, { x: es, y: es, duration: 0.35, ease: 'back.out(3)' }, 0.4);
		});
		if (tier === 4) tl.to(extras[0], { rotation: 0.2, duration: 0.12, yoyo: true, repeat: 3 }, 0.75);
		if (tier >= 5) tl.add(this.fillCoins(-SYMBOL_SIZE * 0.22, SYMBOL_SIZE * 0.22, SYMBOL_SIZE * 0.3, 7, 0.22), 0.7);
		return tl;
	}

	private fillCoins(cx: number, rimY: number, width: number, n: number, scale = 0.3, animate = true) {
		const tl = gsap.timeline();
		for (let i = 0; i < n; i++) {
			const c = sprite('sp_coin', 64 * scale * (SYMBOL_SIZE / 150), this.body);
			const tx = cx + rand(-width * 0.35, width * 0.35);
			const ty = rimY - (i / n) * 8 + rand(-2, 2);
			if (!animate) {
				c.position.set(tx, ty);
				continue;
			}
			c.position.set(tx, -SYMBOL_SIZE * 0.6);
			c.alpha = 0;
			tl.to(c, { alpha: 1, duration: 0.05 }, i * 0.06).to(c, { y: ty, duration: 0.3, ease: 'bounce.out' }, i * 0.06);
		}
		return tl;
	}

	// ------------------------------------------------------------------------------------------ snow tiers
	private snowCap() {
		const cap = sprite('sp_snow_cap', SYMBOL_SIZE + 4, this.overlay);
		cap.y = -SYMBOL_SIZE * 0.7;
		cap.alpha = 0;
		sparkles(this.root, 4);
		return gsap.timeline().to(cap, { alpha: 1, duration: 0.1 }).to(cap, { y: 0, duration: 0.45, ease: 'bounce.out' }, 0);
	}

	private snowFillBreak() {
		const fill = sprite('sp_snow_fill', SYMBOL_SIZE * 0.94, this.overlay);
		const fs = fill.scale.x;
		fill.scale.set(fs * 0.2);
		fill.alpha = 0;
		const crack = sprite('sp_snow_crack', SYMBOL_SIZE * 0.9, this.overlay);
		crack.alpha = 0;
		const x0 = this.body.x;
		return gsap
			.timeline()
			.to(fill, { alpha: 1, duration: 0.2 })
			.to(fill.scale, { x: fs, y: fs, duration: 0.45, ease: 'back.out(1.6)' }, 0)
			.to(crack, { alpha: 1, duration: 0.08 }, '+=0.15')
			.to([this.overlay, this.body], { x: x0 + 4, duration: 0.04, yoyo: true, repeat: 5 }, '<')
			.call(() => {
				snowBreak(this.root);
				if (this.o.cellKey) setCellFx(this.o.cellKey, { broken: true });
			})
			.to(this.root, { alpha: 0, duration: 0.12 });
	}

	/** The look a symbol keeps after its win, without animating (it moved to another board layer). */
	private endPose(tier: number, broken: boolean) {
		if (broken) {
			this.root.alpha = 0;
			return;
		}
		switch (this.style?.anim) {
			case 'giftTop': {
				const gift = this.giftUnderBow();
				this.art.scale.set(this.s0 * 0.6);
				this.art.y = this.bowOnGiftY(gift, gift.scale.x);
				break;
			}
			case 'coins':
				this.fillCoins(0, -ART * 0.08, ART * 0.5, 9, 0.3, false);
				break;
			case 'dog': {
				this.dogProps(tier);
				if (tier >= 5) this.fillCoins(-SYMBOL_SIZE * 0.22, SYMBOL_SIZE * 0.22, SYMBOL_SIZE * 0.3, 7, 0.22, false);
				break;
			}
			case 'shine': {
				const glow = sprite('sp_glow', SYMBOL_SIZE * 1.2);
				this.body.addChildAt(glow, 0);
				glow.blendMode = 'add';
				glow.alpha = 0.3;
				break;
			}
		}
		if (tier === 4 && this.id !== 'H1') sprite('sp_snow_cap', SYMBOL_SIZE + 4, this.overlay);
	}

	// ------------------------------------------------------------------------------------------ clearing
	private explode(fx: ReturnType<typeof cellFx.get>) {
		const row = this.o.cellKey ? Number(this.o.cellKey.split(':')[1]) : -1;
		const offScreen = row < 1 || row > BOARD_DIMENSIONS.y; // the hidden padding row above or below a reel
		if (offScreen || fx?.broken || this.root.alpha === 0) {
			if (offScreen) this.root.visible = false;
			return this.done();
		}
		if (this.isWild) {
			this.tl = gsap
				.timeline({ onComplete: () => this.done(0.15) })
				.to(this.art.scale, { x: this.s0 * 1.15, y: this.s0 * 1.15, duration: 0.12 })
				.to(this.art, { rotation: 0.15, duration: 0.04, yoyo: true, repeat: 3 })
				.call(() => {
					shatter(this.root, artKeyOf(this.raw), WILD);
					this.root.alpha = 0;
				});
			return;
		}
		if (this.o.isFreeSpins()) {
			snowPuff(this.root);
			this.tl = this.vanish();
			return;
		}
		// base game: the dog runs across the winners, row by row (serpentine), clearing each one it passes
		const index = fx?.exitIndex ?? 0;
		const direction: 1 | -1 = row % 2 === 1 ? 1 : -1;
		this.tl = gsap.timeline({ delay: index * 0.09 }).call(() => pawPrints(this.root, direction)).add(this.vanish(), 0.05);
	}

	private vanish() {
		return gsap
			.timeline({ onComplete: () => this.done() })
			.to(this.root.scale, { x: 1.12, y: 1.12, duration: 0.08 })
			.to(this.root.scale, { x: 0, y: 0, duration: 0.22, ease: 'back.in(2)' })
			.to(this.root, { alpha: 0, duration: 0.22 }, 0.08);
	}
}
