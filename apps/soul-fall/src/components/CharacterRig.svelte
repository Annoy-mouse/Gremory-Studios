<script lang="ts" module>
	import { ANGEL_CANVAS, ANGEL_PIECES } from '../game/angelRig';
	import { DEMON_CANVAS, DEMON_PIECES } from '../game/demonRig';

	/**
	 * idle   - breathes, wings sway, blinks; plays cues (see below) on top
	 * land   - the verdict is theirs: wings up, fists, a shout (him) or a laugh (her); ~1.1 s, then oncomplete
	 * claim  - holds up the prize on an open hand: the Golden Soul (him), hellfire (her)
	 * bigWin - wings beat slowly, the prize in hand, light behind them, feathers / embers drift
	 */
	export type RigMode = 'idle' | 'land' | 'claim' | 'bigWin';
	/**
	 * Small reactions during play, layered over idle. Each is short and moves only a few things:
	 * notice - a Scatter landed on their side: looks toward the board, eyes glow
	 * nod    - a win on their side: a small nod and a glow (her: a half grin)
	 * wince  - a near miss: eyes close, wings droop, a small slump (her: a smirk)
	 * cheer  - a feature of theirs starts: wings rise, fists, eyes blaze
	 */
	export type RigCue = 'notice' | 'nod' | 'wince' | 'cheer';
	export type Who = 'angel' | 'demon';

	type Point = { x: number; y: number };
	type Piece = { x: number; y: number; w: number; h: number };
	type Config = {
		canvas: { width: number; height: number };
		pieces: Record<string, Piece>;
		neck: Point;
		shoulderFront: Point; // the arm on the left of the picture
		shoulderBack: Point;
		rootL: Point;
		rootR: Point;
		chest: Point;
		feet: number; // their soles, as a share of the canvas height
		look: 1 | -1; // which way the board is from where they stand (+1: to the right)
		faceSmall: string; // the quiet expression
		faceBig: string; // the loud one
		crown: string; // halo / crown, worn always
		crownGlowTint: number;
		armBackExtras: string[];
		armFrontExtras: string[];
		prize: { key: string; at: Point; scale: number; glow: boolean; add: boolean };
		burstTint: number;
		particle: { key: string; rises: boolean; add: boolean; count: number };
		phase: number; // offsets their loops so the two never move together
	};

	const CONFIG: Record<Who, Config> = {
		angel: {
			canvas: ANGEL_CANVAS,
			pieces: ANGEL_PIECES,
			neck: { x: 416, y: 345 },
			shoulderFront: { x: 312, y: 322 },
			shoulderBack: { x: 520, y: 322 },
			rootL: { x: 352, y: 300 },
			rootR: { x: 480, y: 300 },
			chest: { x: 416, y: 470 },
			feet: 0.935,
			look: 1,
			faceSmall: 'faceMouthHalf',
			faceBig: 'faceShout',
			crown: 'halo',
			crownGlowTint: 0xfff1b8,
			armBackExtras: ['medalBoss'],
			armFrontExtras: ['medalGem'],
			prize: {
				key: 'soul',
				at: {
					x: ANGEL_PIECES.soul.x + ANGEL_PIECES.soul.w / 2,
					y: ANGEL_PIECES.soul.y + ANGEL_PIECES.soul.h / 2,
				},
				scale: 1,
				glow: true,
				add: false,
			},
			burstTint: 0xffffff,
			particle: { key: 'feather', rises: false, add: false, count: 6 },
			phase: 0,
		},
		demon: {
			canvas: DEMON_CANVAS,
			pieces: DEMON_PIECES,
			neck: { x: 438, y: 345 },
			shoulderFront: { x: 330, y: 312 },
			shoulderBack: { x: 546, y: 312 },
			rootL: { x: 400, y: 305 },
			rootR: { x: 476, y: 305 },
			chest: { x: 438, y: 450 },
			feet: 0.945,
			look: -1,
			faceSmall: 'faceHalfGrin',
			faceBig: 'faceLaugh',
			crown: 'crown',
			crownGlowTint: 0xff7a2a,
			armBackExtras: [],
			armFrontExtras: [],
			prize: { key: 'hellfire', at: { x: 646, y: 352 }, scale: 0.42, glow: false, add: true },
			burstTint: 0xff3b1a,
			particle: { key: 'ember', rises: true, add: true, count: 9 },
			phase: 1.7,
		},
	};

	const CUE_MS: Record<RigCue, number> = { notice: 1500, nod: 1100, wince: 1800, cheer: 1900 };
</script>

<script lang="ts">
	// The Angel (H1) and the Demon (H2) in full body, animated in code from their painted layers
	// (art/angel/build_angel.py, art/demon/build_demon.py). Every piece is a still picture on the rig
	// canvas. The motion: pivots at the wing roots, the neck and the shoulders; pictures that change
	// (wings up, fists, open hand) cross-fade; faces fade in and out over the head.
	// Everything eases toward where it should be rather than jumping, and each moment moves only a few
	// parts at once, so they read as alive but calm.
	import { Container, Sprite } from 'pixi-svelte';
	import { stateBet } from 'state-shared';

	import RigSwap from './RigSwap.svelte';

	type Props = {
		who: Who;
		x?: number;
		y?: number;
		/** height on screen of the whole rig canvas; their feet sit at y */
		height: number;
		mode?: RigMode;
		/** a reaction to play (idle only); a new object plays it again */
		cue?: { cue: RigCue; at: number };
		/** 2+ Scatters on the board: they lean in, breathe faster */
		tense?: boolean;
		alpha?: number;
		oncomplete?: () => void;
	};
	const props: Props = $props();
	const C = $derived(CONFIG[props.who]);
	const mode = $derived(props.mode ?? 'idle');
	const rig = $derived(props.who);

	// ---- helpers -----------------------------------------------------------------------------------
	const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
	const smooth = (v: number) => {
		const c = clamp01(v);
		return c * c * (3 - 2 * c);
	};
	/** rises over `a`, holds, falls over `r` (shares of 0..1) */
	const envelope = (x: number, a = 0.25, r = 0.45) =>
		x <= 0 || x >= 1 ? 0 : x < a ? smooth(x / a) : x > 1 - r ? smooth((1 - x) / r) : 1;
	const within = (x: number, from: number, to: number) => x >= from && x < to;
	const rnd = (i: number, k: number) => {
		const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
		return v - Math.floor(v);
	};

	// ---- clock -------------------------------------------------------------------------------------
	let now = $state(performance.now());
	let modeStart = performance.now();
	let landed = false;
	$effect(() => {
		mode;
		modeStart = performance.now();
		landed = false;
	});

	// where each moving part is now; every frame it eases toward its target
	const pose = $state({
		head: 0,
		headY: 0,
		wing: 0,
		armF: 0,
		armB: 0,
		rise: 0,
		punch: 1,
		blaze: 0,
		blink: 0,
		small: 0,
		big: 0,
		glow: 0.3,
		prize: 0,
		burst: 0,
	});
	let modeT = $state(0); // ms into the current mode (turbo runs it faster)
	let cueX = $state(-1); // 0..1 through the current cue, -1 when none

	$effect(() => {
		let last = performance.now();
		let frame = requestAnimationFrame(function tick(t) {
			const dt = Math.min(0.05, (t - last) / 1000);
			last = t;
			now = t;
			const speed = stateBet.isTurbo ? 1.8 : 1;
			modeT = (t - modeStart) * speed;
			const cue = props.cue;
			cueX = cue ? Math.min(1.0001, (t - cue.at) / CUE_MS[cue.cue]) : -1;
			if (cueX > 1) cueX = -1;
			step(dt);
			if (mode === 'land' && modeT > 1100 && !landed) {
				landed = true;
				props.oncomplete?.();
			}
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});

	const follow = (key: keyof typeof pose, target: number, rate: number, dt: number) => {
		pose[key] += (target - pose[key]) * (1 - Math.exp(-rate * dt));
	};

	const clock = $derived(now / 1000 + C.phase);
	const breathRate = $derived(props.tense ? 3.2 : 1.9);
	const breath = $derived(Math.sin(clock * breathRate));
	const cueName = $derived(cueX >= 0 && mode === 'idle' ? props.cue?.cue : undefined);
	const landX = $derived(mode === 'land' ? modeT / 1100 : -1);

	/** the targets for this frame, then ease toward them */
	function step(dt: number) {
		const look = C.look;
		const e = cueName ? envelope(cueX) : 0;
		let head = 0.015 * Math.sin(clock * 0.9);
		let headY = 0;
		let wing = 0.035 * Math.sin(clock * 1.35);
		let rise = 0;
		let punch = 1;
		let blaze = props.tense ? 0.25 : 0;
		let small = 0;
		let big = 0;
		let glow = 0.3 + 0.1 * Math.sin(clock * 1.3);
		let prize = 0;
		let burst = 0;
		const blinkNow = (clock + 0.4) % (props.who === 'angel' ? 3.9 : 4.6) < 0.14;
		let blink = blinkNow ? 1 : 0;
		if (props.tense) head += look * 0.02;

		if (mode === 'idle' && cueName === 'notice') {
			head += look * 0.035 * e;
			blaze = Math.max(blaze, 0.55 * e);
			glow += 0.3 * e;
			rise -= 2 * e;
		} else if (mode === 'idle' && cueName === 'nod') {
			headY += 4 * Math.sin(clamp01(cueX / 0.45) * Math.PI);
			head += look * 0.015 * e;
			glow += 0.4 * e;
			if (props.who === 'demon') small = e;
			else blaze = Math.max(blaze, 0.3 * e);
		} else if (mode === 'idle' && cueName === 'wince') {
			head -= look * 0.03 * e;
			headY += 3 * e;
			rise += 3 * e;
			if (within(cueX, 0.15, 0.6)) blink = 1;
			if (props.who === 'demon') small = envelope((cueX - 0.45) / 0.55);
			glow -= 0.1 * e;
		} else if (mode === 'idle' && cueName === 'cheer') {
			blaze = Math.max(blaze, e);
			glow += 0.6 * e;
			punch = 1 + 0.015 * e;
			if (props.who === 'demon') big = envelope((cueX - 0.12) / 0.6);
			else small = envelope((cueX - 0.12) / 0.6);
		} else if (mode === 'land') {
			const x = landX;
			punch = 1 + 0.03 * Math.sin(clamp01(x / 0.25) * Math.PI);
			head += look * 0.04 * Math.sin(clamp01(x / 0.3) * Math.PI);
			big = within(x, 0.08, 0.72) ? 1 : 0;
			small = within(x, 0.72, 0.9) ? 1 : 0;
			blaze = 1 - smooth((x - 0.65) / 0.4);
			glow = 0.9;
			blink = 0;
		} else if (mode === 'claim') {
			head += look * 0.025;
			blaze = 0.55 + 0.2 * Math.sin(clock * 2.6);
			small = props.who === 'demon' ? 1 : 0;
			glow = 0.75;
			prize = 1;
		} else if (mode === 'bigWin') {
			const beat = (modeT / 2200) % 1;
			wing = 0.035 * Math.sin(beat * Math.PI * 2);
			blaze = 0.7 + 0.15 * Math.sin(clock * 1.8);
			// one shout / laugh as it starts, then a calm smile (hers) while the win counts up
			big = within(modeT, 250, 1050) ? 1 : 0;
			small = props.who === 'demon' && modeT >= 1050 ? 1 : 0;
			glow = 1;
			prize = 1;
			burst = 1;
			blink = 0;
		}

		follow('head', head, 5, dt);
		follow('headY', headY, 9, dt);
		follow('wing', wing, 4, dt);
		follow('armF', 0.012 * Math.sin(clock * 1.2), 4, dt);
		follow('armB', -0.012 * Math.sin(clock * 1.2 + 0.6), 4, dt);
		follow('rise', rise, 5, dt);
		follow('punch', punch, 10, dt);
		follow('blaze', blaze, 6, dt);
		follow('blink', blink, 40, dt);
		follow('small', small, 14, dt);
		follow('big', big, 16, dt);
		follow('glow', glow, 3, dt);
		follow('prize', prize, 5, dt);
		follow('burst', burst, 2.5, dt);
	}

	// ---- pictures that change (cross-faded by RigSwap) ----------------------------------------------
	const wingSet = $derived.by(() => {
		if (mode === 'claim') return 'Raised';
		if (mode === 'land') return landX < 0.55 ? 'Raised' : '';
		if (mode === 'bigWin') return (modeT / 2200) % 1 > 0.5 ? 'Raised' : '';
		if (cueName === 'cheer') return within(cueX, 0.05, 0.7) ? 'Raised' : '';
		if (cueName === 'wince') return within(cueX, 0.12, 0.75) ? 'Lowered' : '';
		return '';
	});
	const fists = $derived(
		(mode === 'land' && landX < 0.8) || (cueName === 'cheer' && within(cueX, 0.1, 0.65)),
	);
	const armBack = $derived(
		mode === 'claim' || mode === 'bigWin' ? 'armBackPalm' : fists ? 'armBackFist' : 'armBack',
	);
	const armFront = $derived(
		fists || (mode === 'bigWin' && props.who === 'demon') ? 'armFrontFist' : 'armFront',
	);

	const P = (k: string) => C.pieces[k];
	const scale = $derived(props.height / C.canvas.height);
	const PARTICLES = $derived(Array.from({ length: C.particle.count }, (_, i) => i));
</script>

<Container
	x={props.x ?? 0}
	y={props.y ?? 0}
	alpha={props.alpha ?? 1}
	scale={scale * pose.punch}
	pivot={{ x: C.canvas.width / 2, y: C.canvas.height * C.feet }}
>
	<!-- light behind them (big win). Always present and hidden when unused, so it stays behind -->
	<Sprite
		key="angel.burst"
		anchor={0.5}
		x={C.chest.x}
		y={C.chest.y}
		width={1500 * (0.85 + 0.15 * pose.burst + 0.03 * Math.sin(clock * 1.6))}
		height={1500 * (0.85 + 0.15 * pose.burst + 0.03 * Math.sin(clock * 1.6))}
		rotation={clock * 0.08 * C.look}
		tint={C.burstTint}
		alpha={0.8 * pose.burst}
		visible={pose.burst > 0.01}
		blendMode="add"
	/>

	<!-- wings, one per side, rocking about their roots -->
	<Container x={C.rootL.x} y={C.rootL.y} pivot={C.rootL} rotation={-pose.wing}>
		<RigSwap {rig} piece="wing{wingSet}L" pieces={C.pieces} fade={260} />
	</Container>
	<Container x={C.rootR.x} y={C.rootR.y} pivot={C.rootR} rotation={pose.wing}>
		<RigSwap {rig} piece="wing{wingSet}R" pieces={C.pieces} fade={260} />
	</Container>

	<!-- head (behind the body: the collar covers the neck when it tilts), with the halo / crown -->
	<Container y={-3 * breath + pose.rise + pose.headY}>
		<Container x={C.neck.x} y={C.neck.y} pivot={C.neck} rotation={pose.head}>
			<Sprite key="{rig}.head" x={P('head').x} y={P('head').y} />
			<Sprite
				key="{rig}.faceBlink"
				x={P('faceBlink').x}
				y={P('faceBlink').y}
				alpha={pose.blink}
				visible={pose.blink > 0.02}
			/>
			<Sprite
				key="{rig}.{C.faceSmall}"
				x={P(C.faceSmall).x}
				y={P(C.faceSmall).y}
				alpha={pose.small * (1 - pose.big)}
				visible={pose.small * (1 - pose.big) > 0.02}
			/>
			<Sprite
				key="{rig}.{C.faceBig}"
				x={P(C.faceBig).x}
				y={P(C.faceBig).y}
				alpha={pose.big}
				visible={pose.big > 0.02}
			/>
			<Sprite
				key="{rig}.faceBlaze"
				x={P('faceBlaze').x}
				y={P('faceBlaze').y}
				alpha={pose.blaze * (1 - pose.blink)}
				visible={pose.blaze * (1 - pose.blink) > 0.02}
			/>
			{@const crown = P(C.crown)}
			{@const bob = 3 * Math.sin(clock * 1.7)}
			<Sprite key="{rig}.{C.crown}" x={crown.x} y={crown.y + bob} />
			<!-- its glow, added as light: brighter as the moment grows -->
			<Sprite
				key="{rig}.{C.crown}"
				anchor={0.5}
				x={crown.x + crown.w / 2}
				y={crown.y + crown.h / 2 + bob}
				scale={1.12}
				tint={C.crownGlowTint}
				alpha={0.55 * pose.glow}
				blendMode="add"
			/>
		</Container>
	</Container>

	<!-- body and legs -->
	<Container y={-1.5 * breath + pose.rise * 0.5}>
		<Sprite key="{rig}.body" x={P('body').x} y={P('body').y} />
	</Container>

	<Container y={-3 * breath + pose.rise}>
		<!-- the arm on the right of the picture: holds the prize -->
		<Container x={C.shoulderBack.x} y={C.shoulderBack.y} pivot={C.shoulderBack} rotation={pose.armB}>
			<RigSwap {rig} piece={armBack} pieces={C.pieces} fade={200} />
			{#each C.armBackExtras as k}
				<Sprite key="{rig}.{k}" x={P(k).x} y={P(k).y} />
			{/each}
			{@const bob = 5 * Math.sin(clock * 2.3)}
			{#if C.prize.glow}
				<Sprite
					key="{rig}.{C.prize.key}"
					anchor={0.5}
					x={C.prize.at.x}
					y={C.prize.at.y + bob}
					scale={C.prize.scale * 1.45 * pose.prize}
					alpha={(0.35 + 0.12 * Math.sin(clock * 4)) * pose.prize}
					visible={pose.prize > 0.02}
					blendMode="add"
				/>
			{/if}
			<Sprite
				key="{rig}.{C.prize.key}"
				anchor={0.5}
				x={C.prize.at.x}
				y={C.prize.at.y + bob}
				scale={C.prize.scale * pose.prize * (1 + 0.04 * Math.sin(clock * 5))}
				rotation={C.prize.add ? clock * 0.4 : 0}
				alpha={Math.min(1, pose.prize * 1.5)}
				visible={pose.prize > 0.02}
				blendMode={C.prize.add ? 'add' : 'normal'}
			/>
		</Container>
		<!-- the arm on the left of the picture -->
		<Container
			x={C.shoulderFront.x}
			y={C.shoulderFront.y}
			pivot={C.shoulderFront}
			rotation={pose.armF}
		>
			<RigSwap {rig} piece={armFront} pieces={C.pieces} fade={200} />
			{#each C.armFrontExtras as k}
				<Sprite key="{rig}.{k}" x={P(k).x} y={P(k).y} />
			{/each}
		</Container>
	</Container>

	<!-- feathers drifting down / embers rising (big win) -->
	{#if mode === 'bigWin'}
		{#each PARTICLES as i}
			{@const life = ((modeT / 1000) * (0.18 + 0.08 * rnd(i, 1)) + rnd(i, 2)) % 1}
			{@const side = i % 2 ? 1 : -1}
			{@const cx = C.canvas.width / 2}
			<Sprite
				key="{rig}.{C.particle.key}"
				anchor={0.5}
				x={cx + side * (80 + 300 * rnd(i, 3)) + 30 * Math.sin(life * 5 + i)}
				y={C.particle.rises ? 1050 - 950 * life : 180 + 880 * life}
				rotation={C.particle.rises ? 0 : life * 3 * side + rnd(i, 4) * 3}
				scale={0.45 + 0.35 * rnd(i, 5)}
				alpha={Math.sin(life * Math.PI) * 0.85}
				blendMode={C.particle.add ? 'add' : 'normal'}
			/>
		{/each}
	{/if}
</Container>
