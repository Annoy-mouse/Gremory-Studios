<script lang="ts">
	// The win shower: the studio's festive confetti (art/winsign/build_confetti.py) thrown up from below the board while
	// a big win counts up, in place of the sample game's gold coins. It is kept for the special wins: nothing for smaller
	// wins or a plain BIG WIN; it starts when the count reaches PAWSOME (30x) and GROWS at every sign above it. Each sign
	// opens with a burst, then throws more pieces and adds new kinds:
	//   PAWSOME  stars, snowflakes, baubles, holly, peppermints, gold paws, candy canes, bells, gingerbread men
	//   INSANE   + gifts, stockings and teddies, and confetti starts snowing down from above as well
	//   MAX      + toy trains and robots, the heaviest shower One small pool of
	// sprites (reused, never allocated per frame), moved by a light simulation on GSAP's ticker; pieces still in the air
	// finish their flight when the count ends. Place it at the board's centre (Win.svelte).
	import { onDestroy } from 'svelte';
	import { Assets, Container, Rectangle, Sprite, Texture } from 'pixi.js';
	import { gsap } from 'gsap';
	import { getContextParent } from 'pixi-svelte';

	import { SYMBOL_SIZE } from '../game/constants';
	import type { WinLevelAlias } from '../game/winLevelMap';
	import sheetUrl from '../assets/winsign/confetti.webp?url';

	type Props = {
		emit?: boolean;
		levelAlias?: WinLevelAlias;
		/** the sign the count has reached (0 BIG .. 3 MAX): confetti from PAWSOME (1) up
		reached?: number;
		/** the board's size (game units): pieces fly up from below it and fall away past it */
		width: number;
		height: number;
	};
	const props: Props = $props();

	/** by the sign reached (BIG .. MAX): pieces per second thrown up, snowing down from above, and the burst as it opens */
	const RATE = [0, 46, 80, 120];
	const RAIN = [0, 0, 22, 40];
	const BURST = [0, 36, 52, 70];
	/** the pieces each sign adds to the shower, with how often each is picked */
	const SETS: [string, number][][] = [
		[['gold_star', 4], ['snowflake', 4], ['red_bauble', 2], ['green_bauble', 2], ['blue_bauble', 2], ['holly', 2], ['peppermint', 2]],
		[['gold_paw', 3], ['candy_cane', 2], ['bell', 2], ['gingerbread', 2]],
		[['gift', 2], ['stocking', 2], ['teddy', 2]],
		[['toy_train', 2], ['toy_robot', 2]],
	];
	/** pieces that float down like snow rather than tumbling */
	const FLOATY = new Set(['snowflake', 'holly']);
	/** the toys are drawn a little bigger */
	const BIG_PIECES = new Set(['gift', 'teddy', 'stocking', 'toy_train', 'toy_robot', 'gingerbread']);
	const POOL = 300; // enough for a MAX shower plus its burst
	const FRAMES = (import.meta.glob('../assets/winsign/confetti.json', { eager: true, import: 'default' }) as Record<string, Record<string, number[]>>)['../assets/winsign/confetti.json'];

	type P = { s: Sprite; on: boolean; x: number; y: number; vx: number; vy: number; vr: number; age: number; life: number; flake: boolean; wob: number; size: number };
	/** which sign's mix and rate apply now */
	const BIG_LEVELS = new Set<string>(['big', 'superwin', 'mega', 'epic', 'max']);
	const level = () => (props.levelAlias && BIG_LEVELS.has(props.levelAlias) ? Math.max(0, Math.min(3, props.reached ?? 0)) : -1);
	const root = new Container();
	root.label = 'win-shower';
	getContextParent().addToParent(root);
	const pool: P[] = [];
	let textures: { name: string; tex: Texture }[] = [];
	/** weighted piece choices for each sign: every sign keeps the pieces of the ones before it */
	const bags: number[][] = [[], [], [], []];
	let carry = 0;
	let lastLevel = 0;
	let rainCarry = 0;
	let alive = true;
	let time = 0;

	Assets.load<Texture>(sheetUrl).then((sheet) => {
		if (!alive) return;
		textures = Object.entries(FRAMES).map(([name, [x, y, w, h]]) => ({ name, tex: new Texture({ source: sheet.source, frame: new Rectangle(x, y, w, h) }) }));
		SETS.forEach((set, level) => {
			for (const [name, n] of set) {
				const i = textures.findIndex((t) => t.name === name);
				if (i < 0) continue;
				for (let l = level; l < bags.length; l++) for (let k = 0; k < n; k++) bags[l].push(i);
			}
		});
		for (let i = 0; i < POOL; i++) {
			const s = new Sprite(textures[0].tex);
			s.anchor.set(0.5);
			s.visible = false;
			root.addChild(s);
			pool.push({ s, on: false, x: 0, y: 0, vx: 0, vy: 0, vr: 0, age: 0, life: 1, flake: false, wob: 0, size: 1 });
		}
		gsap.ticker.add(tick);
	});

	const spawn = (rain: boolean) => {
		const p = pool.find((q) => !q.on);
		if (!p) return;
		const bag = bags[Math.max(0, level())];
		if (!bag.length) return;
		const t = textures[bag[(Math.random() * bag.length) | 0]];
		p.s.texture = t.tex;
		p.flake = FLOATY.has(t.name);
		p.size = SYMBOL_SIZE * (BIG_PIECES.has(t.name) ? 0.42 + Math.random() * 0.18 : 0.3 + Math.random() * 0.18);
		p.s.scale.set(p.size / t.tex.width);
		const W = props.width;
		const H = props.height;
		if (rain) {
			p.x = (Math.random() - 0.5) * W * 1.3;
			p.y = -H * 0.75 - Math.random() * H * 0.2;
			p.vx = (Math.random() - 0.5) * SYMBOL_SIZE * 1.5;
			p.vy = SYMBOL_SIZE * (1 + Math.random() * 1.5);
			p.life = 3.2;
		} else {
			// a fountain from below the middle of the board, fanning out
			const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.1;
			const v = SYMBOL_SIZE * (9 + Math.random() * 5);
			p.x = (Math.random() - 0.5) * W * 0.25;
			p.y = H * 0.62;
			p.vx = Math.cos(a) * v;
			p.vy = Math.sin(a) * v;
			p.life = 2.6;
		}
		p.vr = (Math.random() - 0.5) * (p.flake ? 3 : BIG_PIECES.has(t.name) ? 4 : 8);
		p.wob = Math.random() * 6.28;
		p.age = 0;
		p.on = true;
		p.s.visible = true;
		p.s.alpha = 1;
		p.s.rotation = Math.random() * 6.28;
	};

	const tick = () => {
		const dt = Math.min(0.05, gsap.ticker.deltaRatio() / 60);
		time += dt;
		if (props.emit && props.levelAlias) {
			const l = level();
			if (l > lastLevel) {
				// a new sign: open it with a burst
				if (l > 0) for (let i = 0; i < BURST[l]; i++) spawn(false);
				lastLevel = l;
			}
			carry += (l < 1 ? 0 : RATE[l]) * dt;
			rainCarry += (l < 1 ? 0 : RAIN[l]) * dt;
			while (carry >= 1) {
				spawn(false);
				carry -= 1;
			}
			while (rainCarry >= 1) {
				spawn(true);
				rainCarry -= 1;
			}
		}
		const g = SYMBOL_SIZE * 13;
		for (const p of pool) {
			if (!p.on) continue;
			p.age += dt;
			// snowflakes float (air drag, sway); the rest fall harder and spin
			const drag = p.flake ? 1.6 : 0.5;
			p.vx -= p.vx * drag * dt;
			p.vy += (p.flake ? g * 0.45 : g) * dt - p.vy * drag * 0.4 * dt;
			p.x += (p.vx + (p.flake ? Math.sin(time * 3 + p.wob) * SYMBOL_SIZE * 0.8 : 0)) * dt;
			p.y += p.vy * dt;
			p.s.rotation += p.vr * dt;
			p.s.position.set(p.x, p.y);
			const left = p.life - p.age;
			p.s.alpha = left < 0.5 ? Math.max(0, left / 0.5) : 1;
			if (left <= 0 || p.y > props.height * 1.2) {
				p.on = false;
				p.s.visible = false;
			}
		}
	};

	onDestroy(() => {
		alive = false;
		gsap.ticker.remove(tick);
		root.destroy({ children: true }); // the sheet stays in Assets' cache
	});
</script>
