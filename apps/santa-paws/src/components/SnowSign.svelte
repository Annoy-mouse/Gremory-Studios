<script lang="ts">
	// The snow sign beside the board (art: art/sign/build_sign.py), desktop / landscape only, standing in the snow behind
	// the frame's left post and turned into the scene in real perspective: everything on the sign (art, lettering,
	// switch, lights) is drawn into a texture each frame and shown on a PerspectiveMesh whose far (right) end is smaller
	// and higher, so it reads as going back behind the frame.
	// - During free spins it shows the spins played (replaces the old FreeSpinCounter pop-out; same emitter events).
	// - Otherwise it is the Bonus Enhancer switch, styled like the HUD's own switches (HudSwitch.svelte: a pill track and a
	//   white thumb with the HUD's springy slide; gold when on, like the HUD's bonus tag). It switches the mode through the
	//   HUD adapter (buyBonus('ENHANCER') / deactivateBonus()), exactly as the HUD's bonus menu does, and only while the
	//   game is idle. Bet modes, prices and the Stake integration are untouched.
	// Lettering follows the HUD's tag style: Arial Black with a dark outline and drop shadow; numbers in a gold gradient.
	// The fairy lights round the sign twinkle; they chase when the enhancer is on, and in free spins.
	import { onDestroy } from 'svelte';
	import {
		Assets,
		Container,
		FillGradient,
		Graphics,
		PerspectiveMesh,
		Polygon,
		RenderTexture,
		Sprite,
		Text,
		Texture,
		type TextStyleOptions,
	} from 'pixi.js';
	import { gsap } from 'gsap';
	import { getContextApp, getContextParent } from 'pixi-svelte';
	import { stateBet } from 'state-shared';

	import { getContext } from '../game/context';
	import { stateXstateDerived } from '../game/stateXstate';
	import signUrl from '../assets/sign/sign.webp?url';

	type Hud = { buyBonus: (id: string) => void; deactivateBonus: () => void; soundPress?: () => void } | undefined;
	type Props = { hud: Hud };
	const props: Props = $props();
	const context = getContext();
	const app = getContextApp();
	type Meta = { size: [number, number]; panel: [number, number, number, number]; ground: number; bulbs: { x: number; y: number; colour: string }[] };
	const META = (import.meta.glob('../assets/sign/sign.json', { eager: true, import: 'default' }) as Record<string, Meta>)['../assets/sign/sign.json'];

	const ENHANCER = 'ENHANCER';
	const GOLD = 0xffc83d;
	const SIGN_WIDTH = 0.44; // of the board's width (the near end; the far end is smaller)
	// the sign's view: its far (right) end at `far` of the width, shrunk to `shrink` of the height and raised by `rise`
	// of the height (it sits further back, nearer the horizon); `tuck` = how far the far end goes behind the frame's
	// left post (in board widths from the reels' left edge); `ground` = its snow line below the reels (board widths)
	const VIEW = { far: 0.88, shrink: 0.86, rise: 0.03, tuck: 0.12, ground: 0.1 };
	const [SW, SH] = META.size;
	const [px0, py0, px1, py1] = META.panel;
	const pw = px1 - px0;
	const ph = py1 - py0;
	const pcx = (px0 + px1) / 2;

	const root = new Container();
	root.label = 'snow-sign';
	getContextParent().addToParent(root);
	const content = new Container(); // drawn into `rt`, never on the stage itself
	const textures: Texture[] = [];
	let alive = true;

	// ---- the perspective view ----------------------------------------------------------------------------------------
	const corners = (): [number, number][] => {
		const fx = SW * VIEW.far;
		const ft = (SH * (1 - VIEW.shrink)) / 2 - SH * VIEW.rise; // far end: top
		const fb = ft + SH * VIEW.shrink; // and bottom
		return [
			[0, 0],
			[fx, ft],
			[fx, fb],
			[0, SH],
		];
	};
	// unit square -> the quad (a projective map), to place the panel's hit area on the mesh
	const project = (q: [number, number][]) => {
		const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = q;
		const dx1 = x1 - x2, dx2 = x3 - x2, dx3 = x0 - x1 + x2 - x3;
		const dy1 = y1 - y2, dy2 = y3 - y2, dy3 = y0 - y1 + y2 - y3;
		const den = dx1 * dy2 - dx2 * dy1;
		const g = (dx3 * dy2 - dx2 * dy3) / den;
		const h = (dx1 * dy3 - dx3 * dy1) / den;
		const a = x1 - x0 + g * x1, b = x3 - x0 + h * x3, c = x0;
		const d = y1 - y0 + g * y1, e = y3 - y0 + h * y3, f = y0;
		return (u: number, v: number) => {
			const w = g * u + h * v + 1;
			return [(a * u + b * v + c) / w, (d * u + e * v + f) / w] as [number, number];
		};
	};

	const rt = RenderTexture.create({ width: SW, height: SH, resolution: 2 });
	textures.push(rt);
	const q = corners();
	const mesh = new PerspectiveMesh({
		texture: rt,
		verticesX: 14,
		verticesY: 14,
		x0: q[0][0], y0: q[0][1], x1: q[1][0], y1: q[1][1], x2: q[2][0], y2: q[2][1], x3: q[3][0], y3: q[3][1],
	});
	root.addChild(mesh);
	const map = project(q);
	root.hitArea = new Polygon(
		[
			[px0, py0],
			[px1, py0],
			[px1, py1],
			[px0, py1],
		].flatMap(([x, y]) => map(x / SW, y / SH)),
	);
	const groundAt = (u: number) => map(u, META.ground / SH)[1]; // the snow line under the near post

	// ---- lettering (HUD tag style) -------------------------------------------------------------------------------------
	const gradient = (stops: [number, string][]) =>
		new FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: stops.map(([offset, color]) => ({ offset, color })), textureSpace: 'local' });
	const ICE = gradient([[0, '#ffffff'], [0.55, '#eef6ff'], [1, '#b9d7f5']]);
	const GOLDFILL = gradient([[0, '#fff6c8'], [0.45, '#ffd24a'], [1, '#d98a12']]);
	const base: TextStyleOptions = {
		fontFamily: "'Arial Black', 'Arial Rounded MT Bold', Impact, 'Segoe UI Black', sans-serif",
		fontWeight: '900',
		align: 'center',
		stroke: { color: 0x0c0a10, width: 7, join: 'round' },
		dropShadow: { color: 0x050407, alpha: 0.9, blur: 3, distance: 4, angle: Math.PI / 2 },
	};
	const text = (s: string, style: TextStyleOptions) => {
		const t = new Text({ text: s, style: { ...base, ...style }, resolution: 2 });
		t.anchor.set(0.5);
		return t;
	};

	// ---- the sign ----------------------------------------------------------------------------------------------------
	const glowCanvas = document.createElement('canvas');
	glowCanvas.width = glowCanvas.height = 128;
	{
		const g = glowCanvas.getContext('2d')!;
		const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
		r.addColorStop(0, 'rgba(255,255,255,1)');
		r.addColorStop(0.2, 'rgba(255,255,255,0.6)');
		r.addColorStop(0.55, 'rgba(255,255,255,0.15)');
		r.addColorStop(1, 'rgba(255,255,255,0)');
		g.fillStyle = r;
		g.fillRect(0, 0, 128, 128);
	}
	const glowTexture = Texture.from(glowCanvas);
	textures.push(glowTexture);

	const bulbs: Sprite[] = [];
	const panelGlow = new Graphics(); // gold glow round the panel when the enhancer is on
	const hover = new Graphics(); // HUD-style hover lift
	const fsGroup = new Container(); // free spins content
	const enGroup = new Container(); // enhancer content
	content.addChild(panelGlow);

	Assets.load<Texture>(signUrl).then((tex) => {
		if (!alive) return;
		const sign = new Sprite(tex);
		sign.setSize(SW, SH);
		content.addChildAt(sign, 0);
		for (const b of META.bulbs) {
			const s = new Sprite(glowTexture);
			s.anchor.set(0.5);
			s.position.set(b.x, b.y);
			s.tint = b.colour;
			s.blendMode = 'add';
			s.setSize(84, 84);
			s.alpha = 0.6;
			content.addChild(s);
			bulbs.push(s);
		}
		content.addChild(hover, fsGroup, enGroup);
		setLights();
	});

	// free spins: "FREE SPINS" and "7 / 10"
	const fsTitle = text('FREE SPINS', { fontSize: 38, fill: ICE, letterSpacing: 1 });
	fsTitle.position.set(pcx, py0 + 44);
	const fsCount = text('0 / 0', { fontSize: 78, fill: GOLDFILL, stroke: { color: 0x2a1600, width: 8, join: 'round' } });
	fsCount.position.set(pcx, py0 + 122);
	fsGroup.addChild(fsTitle, fsCount);
	fsGroup.alpha = 0;
	fsGroup.visible = false;

	// enhancer: title, HUD-style description, and the switch row
	const enTitle = text('BONUS ENHANCER', { fontSize: 33, fill: ICE, letterSpacing: 0.5 });
	enTitle.position.set(pcx, py0 + 40);
	const enDesc = new Text({
		text: '5× BONUS CHANCE  ·  3× BET',
		style: { fontFamily: "'Segoe UI', system-ui, sans-serif", fontWeight: '800', fontSize: 17, fill: 0xffffff, letterSpacing: 1.2 },
		resolution: 2,
	});
	enDesc.anchor.set(0.5);
	enDesc.alpha = 0.62;
	enDesc.position.set(pcx, py0 + 78);
	const TRACK = { w: 96, h: 52 };
	const row = new Container();
	row.position.set(pcx, py0 + 136);
	const stateText = text('OFF', { fontSize: 30, fill: 0xffffff, stroke: { color: 0x0c0a10, width: 6, join: 'round' } });
	stateText.anchor.set(1, 0.5);
	stateText.x = -18;
	const track = new Graphics();
	track.x = 4;
	const thumb = new Graphics().circle(0, 0, 20).fill(0xffffff);
	const thumbShadow = new Graphics().circle(0, 3, 21).fill({ color: 0x000000, alpha: 0.4 });
	const knob = new Container();
	knob.addChild(thumbShadow, thumb);
	knob.position.set(track.x + 26, 0);
	row.addChild(stateText, track, knob);
	enGroup.addChild(enTitle, enDesc, row);

	const drawTrack = (on: boolean) => {
		track.clear();
		if (on) track.roundRect(-2, -TRACK.h / 2 - 2, TRACK.w + 4, TRACK.h + 4, (TRACK.h + 4) / 2).fill({ color: GOLD, alpha: 0.35 });
		track.roundRect(0, -TRACK.h / 2, TRACK.w, TRACK.h, TRACK.h / 2).fill(on ? { color: GOLD } : { color: 0xffffff, alpha: 0.16 });
		track.roundRect(0, -TRACK.h / 2, TRACK.w, TRACK.h, TRACK.h / 2).stroke({ color: 0xffffff, alpha: on ? 0.5 : 0.12, width: 2 });
	};
	const drawPanelGlow = (on: boolean) => {
		panelGlow.clear();
		if (!on) return;
		for (let i = 0; i < 5; i++) panelGlow.roundRect(px0 - 2 - i * 4, py0 - 2 - i * 4, pw + 4 + i * 8, ph + 4 + i * 8, 12 + i * 4).stroke({ color: GOLD, alpha: 0.7 - i * 0.13, width: 4 });
	};
	const drawHover = (on: boolean) => {
		hover.clear();
		if (on) hover.roundRect(px0 + 3, py0 + 3, pw - 6, ph - 6, 9).fill({ color: 0xffffff, alpha: 0.06 }).stroke({ color: 0xffffff, alpha: 0.25, width: 2 });
	};

	// ---- state -------------------------------------------------------------------------------------------------------
	let freeSpins = $state(false);
	let current = $state(0);
	let total = $state(0);
	const enhancerOn = $derived(stateBet.activeBetModeKey.toUpperCase() === ENHANCER);
	const idle = $derived(stateXstateDerived.isIdle());

	context.eventEmitter.subscribeOnMount({
		freeSpinCounterShow: () => (freeSpins = true),
		freeSpinCounterHide: () => (freeSpins = false),
		freeSpinCounterUpdate: (e) => {
			if (e.current !== undefined) current = e.current;
			if (e.total !== undefined) total = e.total;
		},
	});

	// crossfade between the two faces
	$effect(() => {
		const fs = freeSpins;
		const [show, hide] = fs ? [fsGroup, enGroup] : [enGroup, fsGroup];
		show.visible = true;
		gsap.to(show, { alpha: 1, duration: 0.35, ease: 'sine.out' });
		gsap.to(hide, { alpha: 0, duration: 0.25, ease: 'sine.in', onComplete: () => void (hide.visible = false) });
		root.eventMode = fs ? 'none' : 'static';
		setLights();
	});

	// the count, with a little pop when it changes
	$effect(() => {
		fsCount.text = `${current} / ${total}`;
		if (!freeSpins) return;
		gsap.fromTo(fsCount.scale, { x: 1.18, y: 1.18 }, { x: 1, y: 1, duration: 0.45, ease: 'back.out(2.2)' });
	});

	// the switch
	$effect(() => {
		const on = enhancerOn;
		drawTrack(on);
		drawPanelGlow(on && !freeSpins);
		stateText.text = on ? 'ON' : 'OFF';
		stateText.style.fill = on ? GOLDFILL : 0xffffff;
		stateText.alpha = on ? 1 : 0.62;
		gsap.to(knob, { x: track.x + (on ? TRACK.w - 26 : 26), duration: 0.22, ease: 'back.out(1.6)' });
		setLights();
	});
	$effect(() => {
		if (!freeSpins) enGroup.alpha = idle ? 1 : 0.45;
		root.cursor = idle && !freeSpins ? 'pointer' : 'default';
	});

	// clicks: the panel is the button
	root.on('pointerover', () => idle && !freeSpins && drawHover(true));
	root.on('pointerout', () => drawHover(false));
	root.on('pointertap', () => {
		if (freeSpins || !idle || !props.hud) return;
		props.hud.soundPress?.();
		if (enhancerOn) props.hud.deactivateBonus();
		else props.hud.buyBonus(ENHANCER);
		gsap.fromTo(content.scale, { x: 0.985, y: 0.985 }, { x: 1, y: 1, duration: 0.3, ease: 'back.out(3)' });
	});

	// ---- lights: slow twinkle; a chase when the enhancer is on or in free spins -----------------------------------------
	let lightAnims: gsap.core.Tween[] = [];
	function setLights() {
		if (!bulbs.length) return;
		lightAnims.forEach((a) => a.kill());
		lightAnims = [];
		const chase = freeSpins || enhancerOn;
		bulbs.forEach((s, i) => {
			if (chase) {
				s.alpha = 0.35;
				lightAnims.push(gsap.to(s, { alpha: 1, duration: 0.28, ease: 'sine.out', repeat: -1, yoyo: true, repeatDelay: bulbs.length * 0.09 - 0.28, delay: i * 0.09 }));
			} else {
				s.alpha = 0.55;
				lightAnims.push(gsap.to(s, { alpha: 1, duration: gsap.utils.random(1.4, 2.8), ease: 'sine.inOut', repeat: -1, yoyo: true, delay: gsap.utils.random(0, 2.5) }));
			}
		});
	}

	// ---- draw the sign into its texture every frame (it animates) ------------------------------------------------------
	const draw = () => {
		const renderer = app.stateApp.pixiApplication?.renderer;
		if (!alive || !renderer) return;
		renderer.render({ container: content, target: rt, clearColor: [0, 0, 0, 0] });
	};
	gsap.ticker.add(draw);

	// ---- layout: the far end behind the frame's left post, the near post on the snow -----------------------------------
	$effect(() => {
		const b = context.stateGameDerived.boardLayout();
		const k = (b.width * SIGN_WIDTH) / SW;
		root.scale.set(k);
		const farX = b.x - b.width * 0.5 - b.width * VIEW.tuck; // where the far end disappears behind the post
		const ground = b.y + b.height * 0.5 + b.width * VIEW.ground;
		root.position.set(farX - SW * VIEW.far * k, ground - groundAt(0.21) * k);
	});

	onDestroy(() => {
		alive = false;
		gsap.ticker.remove(draw);
		lightAnims.forEach((a) => a.kill());
		gsap.killTweensOf([fsGroup, enGroup, fsCount.scale, knob, content.scale]);
		root.destroy({ children: true });
		content.destroy({ children: true });
		// textures stay alive (destroying textures that were batched can crash PixiJS 8.8, see frost/snapshots.ts)
	});
</script>
