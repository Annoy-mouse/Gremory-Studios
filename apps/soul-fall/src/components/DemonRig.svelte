<script lang="ts" module>
	/**
	 * idle   - at rest: breathes, floats a little, rocks its wings, sways and tilts its head, slowly
	 * land   - a laugh: wings snap up, both fists, eyes blaze; then settles back to idle (~1.1 s)
	 * claim  - holds a hellfire orb up on her open hand with a half grin, wings raised (River Styx intro)
	 * bigWin - wings beat, a crown of fire appears, hellfire in hand, red light behind her, embers rise
	 * tense  - two Scatters are down: she rises on raised, quivering wings, hellfire ready on her palm,
	 *          a half grin, eyes kindling, leaning in (base game, BaseCharacters.svelte)
	 * miss   - the third never came: she throws her head back laughing, wings shaking (~1.4 s)
	 */
	export type DemonMode = 'idle' | 'land' | 'claim' | 'bigWin' | 'tense' | 'miss';
</script>

<script lang="ts">
	// The Demon (H2) in full body, animated in code from her painted layers (art/demon/build_demon.py).
	// Built the same way as AngelRig: still pictures on one rig canvas, pivots at the wing roots, the
	// neck and the shoulders, picture swaps for poses, and face patches that ride on the head.
	import { Container, Sprite } from 'pixi-svelte';
	import { stateBet } from 'state-shared';

	import { DEMON_CANVAS, DEMON_PIECES, type DemonPiece } from '../game/demonRig';
	import { DEMON_FACES, type RigFace } from '../game/rigFaces';

	type Props = {
		x?: number;
		y?: number;
		/** height on screen of the whole rig canvas; her feet sit at y */
		height: number;
		mode?: DemonMode;
		alpha?: number;
		/** land only: called when the laugh has played */
		oncomplete?: () => void;
		/** overrides the face: happy when her side wins the moment, sad when it goes to Heaven */
		mood?: 'happy' | 'sad';
		/** 0..1: livelier rest while a spin plays (BaseCharacters.svelte): bigger, quicker sway */
		energy?: number;
	};
	const props: Props = $props();
	const mode = $derived(props.mode ?? 'idle');
	let iclock = $state(0);
	// rest sway grows while a spin plays (Jessica, 2026-12-14: more movement during spins). Only whole-figure
	// motion grows (the float, the wing rock, a lean from the feet): the head, arms and body breathe as one
	// piece, or the neck shows (the head and arms used to rise twice as far as the body)
	const amp = $derived(1 + 1.6 * (props.energy ?? 0));
	const lean = $derived(mode === 'idle' ? 0.018 * (props.energy ?? 0) * Math.sin(iclock * 0.9 + 2.2) : 0);

	// ---- clock -------------------------------------------------------------------------------------
	let now = $state(performance.now());
	let start = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
			// the rest loops run on their own clock, which runs faster while a spin plays (no jump when energy changes)
			iclock += (Math.min(100, t - now) / 1000) * (1 + 0.9 * (props.energy ?? 0));
			now = t;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
	let landed = false;
	$effect(() => {
		mode;
		start = performance.now();
		landed = false;
	});
	const speed = $derived(stateBet.isTurbo ? 1.8 : 1);
	const t = $derived((now - start) * speed);
	const clock = $derived(now / 1000);
	$effect(() => {
		if (mode === 'land' && t > 1100 && !landed) {
			landed = true;
			props.oncomplete?.();
		}
	});

	// ---- helpers -----------------------------------------------------------------------------------
	const ease = (v: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, v)), 3);
	const P = (k: DemonPiece) => DEMON_PIECES[k];

	// pivots on the rig canvas (876 x 1168)
	const NECK = { x: 438, y: 345 };
	const SHOULDER_FRONT = { x: 330, y: 312 }; // her right arm, on the left of the picture
	const SHOULDER_BACK = { x: 546, y: 312 };
	const ROOT_L = { x: 400, y: 305 };
	const ROOT_R = { x: 476, y: 305 };
	const CHEST = { x: 438, y: 450 };
	const PALM = { x: 653, y: 334 }; // cupped in her claws (art/demon/build_palm_hand.py)
	const FEET = 0.945; // her soles, as a share of the canvas height

	// ---- pose ---------------------------------------------------------------------------------------
	// her loops run a little out of step with the Angel's so the two never move together
	// resting, she only breathes, and barely: movement belongs to hits and near misses, so idle has no
	// wing beat, hover or sway
	const breath = $derived(Math.sin(clock * (mode === 'tense' ? 4 : 1.9) + 1) * (mode === 'idle' ? 0.7 : 1));
	const hover = $derived(
		mode === 'tense'
				? -16 * ease(t / 300) + 3 * Math.sin(clock * 6.5 + 1)
				: mode === 'miss'
					? -10 * Math.abs(Math.sin(t / 110)) * Math.max(0, 1 - t / 1400)
					: mode === 'idle'
						? -6 * amp * (0.5 + 0.5 * Math.sin(iclock * 0.9 + 2))
						: 0,
	);
	const blinking = $derived(mode === 'idle' && (clock + 1.6) % 4.3 < 0.13);

	const flap = $derived(mode === 'bigWin' ? (t / 820) % 1 : 0);
	const wingSet = $derived(
		mode === 'claim' || mode === 'tense' || (mode === 'miss' && t < 1000)
			? 'Raised'
			: mode === 'land'
				? t < 520
					? 'Raised'
					: ''
				: mode === 'bigWin'
					? flap < 0.33
						? 'Lowered'
						: flap < 0.55
							? ''
							: 'Raised'
					: '',
	);
	const wingRock = $derived(
		mode === 'tense'
			? 0.03 * Math.sin(clock * 8.5 + 1)
			: mode === 'miss'
				? 0.06 * Math.sin(t / 90) * Math.max(0, 1 - t / 1400)
				: mode === 'idle'
			? 0.026 * amp * Math.sin(iclock * 0.8 + 1)
			: mode === 'bigWin'
				? 0.05 * Math.sin(flap * Math.PI * 2)
				: mode === 'land'
					? 0.06 * Math.max(0, 1 - t / 520)
					: 0.02 * Math.sin(clock * 2),
	);

	const armBack = $derived<DemonPiece>(
		mode === 'claim' || mode === 'bigWin' || mode === 'tense' ? 'armBackPalm' : mode === 'land' && t < 900 ? 'armBackFist' : 'armBack',
	);
	const armFront = $derived<DemonPiece>(
		mode === 'land' && t < 900 ? 'armFrontFist' : mode === 'bigWin' ? 'armFrontFist' : 'armFront',
	);
	const armSway = $derived(mode === 'idle' ? 0.01 * Math.sin(clock * 0.7 + 0.5) : 0.014 * Math.sin(clock * 1.2 + 0.5));

	const headTilt = $derived(
		mode === 'land'
			? 0.05 * Math.sin(Math.min(1, t / 320) * Math.PI)
			: mode === 'claim'
				? 0.03
				: mode === 'tense'
					? -0.03 + 0.008 * Math.sin(clock * 21)
					: mode === 'miss'
						? -0.06 * Math.sin(Math.min(1, t / 300) * Math.PI * 0.5) + 0.03 * Math.sin(t / 70) * Math.max(0, 1 - t / 1400)
						: mode === 'idle'
							? 0.026 * Math.sin(clock * 0.5 + 2)
							: 0.04 * Math.sin(clock * 0.85 + 2),
	);

	// face patches
	// her face: one of Jessica's four expression heads (rigFaces.ts), by moment.
	//   rest: cool and unsmiling. A shout (land, the first Scatter): snarling. Tense: a wicked grin that
	//   breaks into a snarl of a laugh every couple of seconds. A near miss: she gloats (laughs, then grins).
	//   Presenting hellfire, a big win: grinning and laughing in turns.
	const expr = $derived<RigFace>(
		props.mood === 'happy'
			? 'exprSmile'
			: props.mood === 'sad'
				? 'exprSad'
				: mode === 'land'
					? t < 800
						? 'exprShout'
						: 'exprStern'
					: laugh
						? 'exprShout'
						: halfGrin || mode === 'bigWin' || mode === 'claim'
							? 'exprSmile'
							: 'exprStern',
	);

	// tense: a hungry half grin that breaks into a short laugh every couple of seconds
	const tenseLaugh = $derived(mode === 'tense' && (t / 1900) % 1 > 0.72);
	const laugh = $derived(
		(mode === 'land' && t < 820) ||
			(mode === 'bigWin' && (t / 2400) % 1 < 0.35) ||
			(mode === 'miss' && t < 1100) ||
			tenseLaugh,
	);
	const halfGrin = $derived(
		mode === 'claim' ||
			(mode === 'tense' && !tenseLaugh) ||
			(mode === 'land' && t >= 820 && t < 980) ||
			(mode === 'miss' && t >= 1100),
	);
	const blaze = $derived(
		mode === 'land'
			? Math.max(0, 1 - Math.max(0, t - 700) / 500)
			: mode === 'claim'
				? 0.5 + 0.25 * Math.sin(clock * 3)
				: mode === 'tense'
					? 0.4 + 0.3 * Math.sin(clock * 6 + 1)
				: mode === 'bigWin'
					? 0.75 + 0.25 * Math.sin(clock * 4)
					: 0,
	);

	// props
	const orbIn = $derived(mode === 'claim' || mode === 'bigWin' || mode === 'tense' ? ease(t / 450) : 0);
	const crownIn = $derived(mode === 'bigWin' ? ease((t - 250) / 500) : 0);
	const burstIn = $derived(mode === 'bigWin' ? ease(t / 600) : 0);
	const punch = $derived(mode === 'land' ? 1 + 0.035 * Math.sin(Math.min(1, t / 260) * Math.PI) : 1);

	const EMBERS = Array.from({ length: 12 }, (_, i) => i);
	const rnd = (i: number, k: number) => {
		const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
		return v - Math.floor(v);
	};

	const scale = $derived(props.height / DEMON_CANVAS.height);
</script>

<Container
	x={props.x ?? 0}
	y={(props.y ?? 0) + hover * scale}
	alpha={props.alpha ?? 1}
	scale={scale * punch}
	rotation={lean}
	pivot={{ x: DEMON_CANVAS.width / 2, y: DEMON_CANVAS.height * FEET }}
>
	<!-- red light behind her (big win): the Angel's burst, tinted. Always present and hidden when
	     unused, so it never ends up drawn on top of her -->
	<Sprite
		key="angel.burst"
		anchor={0.5}
		x={CHEST.x}
		y={CHEST.y}
		width={1500 * (0.85 + 0.15 * burstIn + 0.04 * Math.sin(clock * 3.3))}
		height={1500 * (0.85 + 0.15 * burstIn + 0.04 * Math.sin(clock * 3.3))}
		rotation={-clock * 0.12}
		tint={0xff3b1a}
		alpha={0.9 * burstIn}
		visible={burstIn > 0}
		blendMode="add"
	/>

	<Container x={ROOT_L.x} y={ROOT_L.y} pivot={ROOT_L} rotation={-wingRock}>
		{@const k = `wing${wingSet}L` as DemonPiece}
		<Sprite key="demon.{k}" x={P(k).x} y={P(k).y} />
	</Container>
	<Container x={ROOT_R.x} y={ROOT_R.y} pivot={ROOT_R} rotation={wingRock}>
		{@const k = `wing${wingSet}R` as DemonPiece}
		<Sprite key="demon.{k}" x={P(k).x} y={P(k).y} />
	</Container>

	<Container y={-3 * breath}>
		<!-- head behind the body: her collar covers the neck when it tilts -->
		<Container x={NECK.x} y={NECK.y} pivot={NECK} rotation={headTilt}>
			<Sprite key="demon.{expr}" x={DEMON_FACES[expr].x} y={DEMON_FACES[expr].y} />
			{#if crownIn > 0}
				<Sprite
					key="demon.crown"
					x={P('crown').x}
					y={P('crown').y - 14 * (1 - crownIn) + 4 * Math.sin(clock * 2.2)}
					alpha={crownIn}
				/>
			{/if}
		</Container>
	</Container>

	<Container y={-3 * breath}>
		<Sprite key="demon.body" x={P('body').x} y={P('body').y} />
	</Container>

	<Container y={-3 * breath}>
		<!-- her left arm (right of the picture): fist on a laugh, open hand for the hellfire -->
		<Container x={SHOULDER_BACK.x} y={SHOULDER_BACK.y} pivot={SHOULDER_BACK} rotation={-armSway}>
			<Sprite key="demon.{armBack}" x={P(armBack).x} y={P(armBack).y} />
			{#if orbIn > 0}
				{@const bob = 5 * Math.sin(clock * 2.4)}
				<Sprite
					key="demon.hellfire"
					anchor={0.5}
					x={PALM.x}
					y={PALM.y + bob}
					scale={0.42 * orbIn * (1 + 0.06 * Math.sin(clock * 6))}
					rotation={clock * 0.4}
					blendMode="add"
				/>
			{/if}
		</Container>
		<Container x={SHOULDER_FRONT.x} y={SHOULDER_FRONT.y} pivot={SHOULDER_FRONT} rotation={armSway}>
			<Sprite key="demon.{armFront}" x={P(armFront).x} y={P(armFront).y} />
		</Container>
	</Container>

	<!-- embers rising off her (big win) -->
	{#if mode === 'bigWin'}
		{#each EMBERS as i}
			{@const life = ((t / 1000) * (0.3 + 0.15 * rnd(i, 1)) + rnd(i, 2)) % 1}
			{@const side = i % 2 ? 1 : -1}
			<Sprite
				key="demon.ember"
				anchor={0.5}
				x={438 + side * (60 + 330 * rnd(i, 3)) + 30 * Math.sin(life * 7 + i)}
				y={1050 - 1000 * life}
				scale={0.4 + 0.5 * rnd(i, 5)}
				alpha={Math.sin(life * Math.PI)}
				blendMode="add"
			/>
		{/each}
	{/if}
</Container>
