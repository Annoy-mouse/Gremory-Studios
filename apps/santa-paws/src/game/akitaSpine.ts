// The Akita as a Spine animation (static/assets/spines/akita: two painted poses, scarf and Santa hat).
// Same actions as the GSAP-parts Akita in akita.ts, so SantaScene can use either (see USE_SPINE_AKITA there).
// Origin = between his front paws, so `position` is where he sits.
import * as PIXI from 'pixi.js';
import { Spine, type SkeletonData } from '@esotericsoftware/spine-pixi-v8';

import { stateApp } from './stateApp';
import { gsap, SANTA_FONT } from './santaFx';

/** Spine units -> board units. The poses are about 740 tall; this makes him roughly the old Akita's height. */
const SCALE = 0.66;
/** Both poses' bottom edge sits on the skeleton's root (Spine bounds start at y = 0). */
const FEET = 0;
/** Roughly where his head is, in this container's units (for the WOOF bubble and the hat landing spot). */
const HEAD_Y = -(742 - 120) * SCALE;

type AnimName = 'idle' | 'ears_perk' | 'tail_wag' | 'bark' | 'bark_twice' | 'hat_on' | 'gift_rip' | 'celebrate' | 'snow_kick' | 'intro_pose';

export class AkitaSpine extends PIXI.Container {
	spine: Spine;
	fx = new PIXI.Container();
	private hat = false;

	constructor() {
		super();
		const data = stateApp.loadedAssets?.akitaSpine as SkeletonData;
		this.spine = new Spine(data);
		this.spine.scale.set(SCALE);
		this.spine.y = -FEET * SCALE;
		this.spine.state.data.defaultMix = 0.18;
		this.spine.state.addListener({
			event: (_entry, event) => {
				if (event.data.name === 'bark') this.woof();
			},
		});
		this.setSkin(false);
		this.addChild(this.spine, this.fx);
		this.startIdle();
	}

	get hasHat() {
		return this.hat;
	}

	private setSkin(hat: boolean) {
		this.hat = hat;
		this.spine.skeleton.setSkinByName(hat ? 'feature_santa_hat' : 'base_scarf');
		this.spine.skeleton.setSlotsToSetupPose();
	}

	/** Plays a one-shot animation, then back to idle. Resolves when it finishes. */
	private play(name: AnimName, loops = 1) {
		return new Promise<void>((resolve) => {
			const track = this.spine.state;
			let entry = track.setAnimation(0, name, false);
			for (let i = 1; i < loops; i++) entry = track.addAnimation(0, name, false, 0);
			entry.listener = { complete: () => resolve() };
			track.addAnimation(0, 'idle', true, 0);
		}).then(() => {
			// the hat animations switch the picture; keep it matching whether he's wearing the hat
			this.spine.skeleton.setSkinByName(this.hat ? 'feature_santa_hat' : 'base_scarf');
		});
	}

	startIdle() {
		const current = this.spine.state.getCurrent(0);
		if (current?.animation?.name !== 'idle') this.spine.state.setAnimation(0, 'idle', true);
	}

	/** The idle is only a gentle breath, so it keeps going under scripted moves. */
	stopIdle() {}

	/** 1 scatter */
	perkEars() {
		return this.play('ears_perk');
	}

	/** 2 scatters */
	wagTail(seconds = 1.8) {
		return this.play('tail_wag', Math.max(1, Math.round(seconds / 0.9)));
	}

	/** The WOOF bubble comes from the animation's "bark" event. */
	bark() {
		return this.play('bark');
	}

	barkTwice() {
		return this.play('bark_twice');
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
		this.setSkin(true);
		if (!instant) void this.play('hat_on');
		return gsap.timeline();
	}

	removeHat() {
		if (!this.hat) return gsap.timeline();
		return gsap
			.timeline()
			.to(this.spine, { alpha: 0, duration: 0.15 })
			.call(() => this.setSkin(false))
			.to(this.spine, { alpha: 1, duration: 0.2 });
	}

	/** Where the hat sits, in the coordinates of `space`. */
	hatTarget(space: PIXI.Container) {
		return space.toLocal(this.toGlobal({ x: 40 * SCALE, y: HEAD_Y }));
	}

	hopTo(x: number, y: number, { duration = 0.6, height = 110 } = {}) {
		return gsap
			.timeline()
			.to(this, { x, duration, ease: 'none' }, 0)
			.to(this, { y: Math.min(this.y, y) - height, duration: duration * 0.45, ease: 'power2.out' }, 0)
			.to(this, { y, duration: duration * 0.55, ease: 'bounce.out' }, duration * 0.45);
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
		bubble.position.set(200 * side, HEAD_Y - 60 + Math.random() * 20);
		bubble.scale.set(0);
		this.fx.addChild(bubble);
		gsap
			.timeline()
			.to(bubble.scale, { x: 1, y: 1, duration: 0.18, ease: 'back.out(3)' })
			.to(bubble, { y: bubble.y - 40, alpha: 0, duration: 0.45, delay: 0.35, onComplete: () => bubble.destroy({ children: true }) });
	}

	destroy(options?: Parameters<PIXI.Container['destroy']>[0]) {
		gsap.killTweensOf([this, this.scale, this.spine]);
		this.spine.state.clearListeners();
		super.destroy(options);
	}
}
