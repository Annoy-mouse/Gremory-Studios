// The Akita: separate parts (tail, body, head, ears, Santa hat) animated with GSAP.
// Origin = between his front paws, so `position` is where he sits.
import * as PIXI from 'pixi.js';

import { gsap, tex, wait, SANTA_FONT } from './santaFx';

// part sizes in source pixels (art/source/svg); the textures are drawn smaller, so sizes are set explicitly
const BS = 0.55; // body scale
const HS = 0.62; // head scale
const HEAD_Y = -290;

export class Akita extends PIXI.Container {
	tail: PIXI.Sprite;
	body: PIXI.Sprite;
	headC = new PIXI.Container();
	earL: PIXI.Sprite;
	earR: PIXI.Sprite;
	head: PIXI.Sprite;
	hat: PIXI.Sprite;
	fx = new PIXI.Container();
	hatRestY: number;
	private idle: gsap.core.Animation[] = [];

	constructor() {
		super();
		this.tail = this.part('sp_akita_tail', 300, 300, 44 / 300, 268 / 300, BS, 86, -138);
		this.body = this.part('sp_akita_body', 600, 640, 0.5, 596 / 640, BS, 0, 0);
		this.headC.position.set(0, HEAD_Y);
		this.addChild(this.headC);
		this.earL = this.part('sp_akita_ear_left', 500, 500, 0.32, 0.33, HS, (160 - 250) * HS, (165 - 400) * HS, this.headC);
		this.earR = this.part('sp_akita_ear_right', 500, 500, 0.68, 0.33, HS, (250 - 160) * HS, (165 - 400) * HS, this.headC);
		this.head = this.part('sp_akita_head', 500, 500, 0.5, 0.8, HS, 0, 0, this.headC);
		this.hat = this.part('sp_akita_hat', 500, 500, 0.5, 0.8, HS, 0, 18 * HS, this.headC);
		this.hatRestY = this.hat.y;
		this.hat.visible = false;
		this.addChild(this.fx);
		this.startIdle();
	}

	private part(key: string, w: number, h: number, ax: number, ay: number, scale: number, x: number, y: number, parent: PIXI.Container = this) {
		const s = new PIXI.Sprite(tex(key));
		s.anchor.set(ax, ay);
		s.width = w * scale;
		s.height = h * scale;
		s.position.set(x, y);
		parent.addChild(s);
		return s;
	}

	get hasHat() {
		return this.hat.visible;
	}

	startIdle() {
		this.stopIdle();
		const bodyY = this.body.scale.y;
		this.idle = [
			gsap.to(this.body.scale, { y: bodyY * 1.015, duration: 1.4, yoyo: true, repeat: -1, ease: 'sine.inOut' }),
			gsap.fromTo(this.headC, { rotation: -0.02 }, { rotation: 0.035, duration: 2.2, yoyo: true, repeat: -1, ease: 'sine.inOut' }),
			gsap.fromTo(this.tail, { rotation: -0.05 }, { rotation: 0.06, duration: 1.1, yoyo: true, repeat: -1, ease: 'sine.inOut' }),
			gsap.to({}, { duration: 5, repeat: -1, onRepeat: () => this.earTwitch() }),
		];
	}

	stopIdle() {
		this.idle.forEach((t) => t.kill());
		this.idle = [];
	}

	private earTwitch() {
		const left = Math.random() < 0.5;
		gsap.to(left ? this.earL : this.earR, { rotation: left ? -0.12 : 0.12, duration: 0.07, yoyo: true, repeat: 1 });
	}

	/** 1 scatter: ears perk up */
	perkEars() {
		const ears = [this.earL, this.earR];
		const sy = this.earL.scale.y;
		return gsap
			.timeline()
			.to(this.earL, { rotation: -0.16, duration: 0.12, ease: 'back.out(3)' }, 0)
			.to(this.earR, { rotation: 0.16, duration: 0.12, ease: 'back.out(3)' }, 0)
			.to(ears.map((e) => e.scale), { y: sy * 1.2, duration: 0.12, ease: 'back.out(3)' }, 0)
			.to(this.headC, { y: HEAD_Y - 10, duration: 0.12 }, 0)
			.to(ears, { rotation: 0, duration: 0.6, ease: 'elastic.out(1, 0.4)' }, 0.8)
			.to(ears.map((e) => e.scale), { y: sy, duration: 0.6, ease: 'elastic.out(1, 0.4)' }, 0.8)
			.to(this.headC, { y: HEAD_Y, duration: 0.3 }, 0.8);
	}

	/** 2 scatters: tail wags */
	wagTail(seconds = 1.8) {
		this.idle[2]?.pause();
		const reps = Math.round(seconds / 0.18);
		gsap.to(this.body, { rotation: 0.02, duration: 0.09, yoyo: true, repeat: reps });
		return gsap
			.timeline({ onComplete: () => void this.idle[2]?.resume() })
			.to(this.tail, { rotation: -0.4, duration: 0.09 })
			.to(this.tail, { rotation: 0.32, duration: 0.09, yoyo: true, repeat: reps, ease: 'sine.inOut' })
			.to(this.tail, { rotation: 0, duration: 0.2 });
	}

	bark() {
		this.woof();
		return gsap
			.timeline()
			.to(this.headC, { y: HEAD_Y - 22, rotation: -0.08, duration: 0.08, ease: 'power2.out' })
			.to(this.headC.scale, { x: 1.08, y: 1.08, duration: 0.08 }, 0)
			.to(this.headC, { y: HEAD_Y, rotation: 0, duration: 0.2, ease: 'power2.in' })
			.to(this.headC.scale, { x: 1, y: 1, duration: 0.2 }, '<');
	}

	private woof() {
		const bubble = new PIXI.Container();
		const g = new PIXI.Graphics()
			.roundRect(-95, -42, 190, 84, 40)
			.fill(0xfff8ec)
			.stroke({ width: 7, color: 0x2a1810 })
			.poly([30, 36, 58, 70, 4, 40])
			.fill(0xfff8ec)
			.stroke({ width: 7, color: 0x2a1810 })
			.rect(2, 30, 34, 10)
			.fill(0xfff8ec);
		const t = new PIXI.Text({ text: 'WOOF!', style: { fontFamily: SANTA_FONT, fontSize: 44, fontWeight: 'bold', fill: 0xc81e30, stroke: { color: 0x2a1810, width: 4 } } });
		t.anchor.set(0.5);
		bubble.addChild(g, t);
		const side = this.scale.x < 0 ? -1 : 1;
		bubble.position.set(170 * side, HEAD_Y - 170 + Math.random() * 20);
		bubble.scale.set(0);
		this.fx.addChild(bubble);
		gsap
			.timeline()
			.to(bubble.scale, { x: 1, y: 1, duration: 0.18, ease: 'back.out(3)' })
			.to(bubble, { y: bubble.y - 40, alpha: 0, duration: 0.45, delay: 0.35, onComplete: () => bubble.destroy({ children: true }) });
	}

	async barkTwice() {
		this.bark();
		await wait(0.42);
		await this.bark();
	}

	/** Turns around in a circle with a little hop. */
	spinCircle() {
		const sx = this.scale.x;
		const y0 = this.y;
		return gsap
			.timeline()
			.to(this, { y: y0 - 60, duration: 0.25, ease: 'power2.out' })
			.to(this.scale, { x: -sx, duration: 0.3, ease: 'sine.inOut' }, 0)
			.to(this.scale, { x: sx, duration: 0.3, ease: 'sine.inOut' })
			.to(this, { y: y0, duration: 0.3, ease: 'bounce.out' }, 0.3);
	}

	putOnHat({ instant = false } = {}) {
		this.hat.visible = true;
		gsap.killTweensOf(this.hat);
		this.hat.rotation = 0;
		if (instant) {
			this.hat.y = this.hatRestY;
			this.hat.alpha = 1;
			return gsap.timeline();
		}
		this.hat.y = this.hatRestY - 200;
		this.hat.alpha = 0;
		return gsap
			.timeline()
			.to(this.hat, { alpha: 1, duration: 0.1 })
			.to(this.hat, { y: this.hatRestY, duration: 0.55, ease: 'bounce.out' }, 0)
			.to(this.headC.scale, { x: 1.06, y: 0.95, duration: 0.1, yoyo: true, repeat: 1 }, 0.4);
	}

	removeHat() {
		if (!this.hat.visible) return gsap.timeline();
		return gsap
			.timeline()
			.to(this.hat, { y: this.hatRestY - 160, alpha: 0, rotation: 0.6, duration: 0.5, ease: 'power2.in' })
			.call(() => {
				this.hat.visible = false;
				this.hat.rotation = 0;
				this.hat.alpha = 1;
				this.hat.y = this.hatRestY;
			});
	}

	/** Where the hat sits, in the coordinates of `space`. */
	hatTarget(space: PIXI.Container) {
		return space.toLocal(this.headC.toGlobal({ x: 0, y: this.hatRestY - 60 }));
	}

	hopTo(x: number, y: number, { duration = 0.6, height = 110 } = {}) {
		return gsap
			.timeline()
			.to(this, { x, duration, ease: 'none' }, 0)
			.to(this, { y: Math.min(this.y, y) - height, duration: duration * 0.45, ease: 'power2.out' }, 0)
			.to(this, { y, duration: duration * 0.55, ease: 'bounce.out' }, duration * 0.45);
	}

	destroy(options?: Parameters<PIXI.Container['destroy']>[0]) {
		this.stopIdle();
		gsap.killTweensOf([this, this.scale, this.hat, this.headC, this.headC.scale, this.tail, this.body, this.earL, this.earR]);
		super.destroy(options);
	}
}
