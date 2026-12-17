<script lang="ts" module>
	/**
	 * idle   - at rest: breathes, floats a little, rocks her wings, tilts her head; her hair trails behind
	 * land   - a laugh: wings snap up, fists pumped at the elbows, a dip at the knees (~1.1 s)
	 * claim  - holds a hellfire orb out on her left hand, wings raised (River Styx intro)
	 * bigWin - wings beat, a crown of fire appears, a fist up and hellfire in hand, red light behind her
	 * tense  - two Scatters are down: she rises on raised, quivering wings, crouched, hellfire ready
	 * miss   - the third never came: she throws her head back laughing, shoulders shaking (~1.4 s)
	 */
	export type DemonMode = 'idle' | 'land' | 'claim' | 'bigWin' | 'tense' | 'miss';
</script>

<script lang="ts">
	// The Demon (H2) in full body: a jointed rig from Jessica's layers (art/demon/v2/build_demon2.py).
	// Every piece turns about a joint measured from the art: wings at their roots, the head at the neck,
	// arms at the shoulder and elbow, legs at the hip and knee. Her hair and tabard follow on
	// springs, so they trail a moment behind her and swing back (follow-through, Jessica 2026-12-14).
	import { Container, Sprite } from 'pixi-svelte';
	import { stateBet } from 'state-shared';

	import {
		DEMON2_CANVAS as CANVAS,
		DEMON2_FEET as FEET,
		DEMON2_JOINTS as J,
		DEMON2_PIECES,
		type Demon2Piece,
	} from '../game/demonRig2';
	import { createRigSprings, FACE_FADE_MS } from '../game/rigSpring';

	type Props = {
		x?: number;
		y?: number;
		/** height on screen of the whole rig canvas; her feet sit at y */
		height: number;
		mode?: DemonMode;
		alpha?: number;
		/** land only: called when the laugh has played */
		oncomplete?: () => void;
		/** happy when her side wins the moment, sad when it goes to Heaven */
		mood?: 'happy' | 'sad';
		/** 0..1: livelier rest while a spin plays (BaseCharacters.svelte): bigger, quicker sway */
		energy?: number;
	};
	const props: Props = $props();
	const mode = $derived(props.mode ?? 'idle');
	const energy = $derived(props.energy ?? 0);

	// ---- clock -------------------------------------------------------------------------------------
	let now = $state(performance.now());
	let start = $state(performance.now());
	// the rest loops run on their own clock, which runs faster while a spin plays (no jump when energy changes)
	let iclock = $state(0);
	// springs: hair behind her head, the tabard
	let hairA = $state(0);
	let clothA = $state(0);
	let hairV = 0;
	let clothV = 0;
	$effect(() => {
		let frame = requestAnimationFrame(function tick(tm) {
			const dt = Math.min(100, tm - now) / 1000;
			iclock += dt * (1 + 0.9 * energy);
			now = tm;
			// a soft, underdamped spring toward each target: they lag, overshoot a little, settle
			const step = (a: number, v: number, target: number, k: number, c: number) => {
				const nv = v + (k * (target - a) - c * v) * dt;
				return [a + nv * dt, nv] as const;
			};
			[hairA, hairV] = step(hairA, hairV, hairTarget, 38, 5);
			[clothA, clothV] = step(clothA, clothV, clothTarget, 30, 4);
			S = springs.step(
				{ hover, lean, wingL: wingRaise - wingRock, wingR: -wingRaise + wingRock, headTilt, headDrop, knees, shoulderL, elbowL, shoulderR, elbowR },
				dt,
			);
			if (face !== shownFace) {
				prevFace = shownFace;
				shownFace = face;
				faceAt = tm;
			}
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
	// every joint eases toward its pose through a spring (rigSpring.ts): no snaps between modes, and the
	// wings, forearms and head trail the body a little and overshoot as they settle. Her laugh's quick
	// shakes stay outside the springs (they would smooth them away)
	const springs = createRigSprings({
		hover: { w: 14, zeta: 0.8 },
		lean: { w: 12, zeta: 0.8 },
		wingL: { w: 9, zeta: 0.55 },
		wingR: { w: 8.4, zeta: 0.55 },
		headTilt: { w: 11, zeta: 0.6 },
		headDrop: { w: 12, zeta: 0.75 },
		knees: { w: 20, zeta: 0.8 },
		shoulderL: { w: 17, zeta: 0.7 },
		elbowL: { w: 12, zeta: 0.6 },
		shoulderR: { w: 17, zeta: 0.7 },
		elbowR: { w: 12, zeta: 0.6 },
	});
	let S = $state({ hover: 0, lean: 0, wingL: 0, wingR: 0, headTilt: 0, headDrop: 0, knees: 0, shoulderL: 0, elbowL: 0, shoulderR: 0, elbowR: 0 });
	let shownFace = $state<Demon2Piece>('head');
	let prevFace = $state<Demon2Piece | null>(null);
	let faceAt = $state(0);
	const prevAlpha = $derived(prevFace ? Math.max(0, 1 - (now - faceAt) / FACE_FADE_MS) : 0);
	let landed = false;
	$effect(() => {
		void mode;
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
	const bump = (v: number) => Math.sin(Math.min(1, Math.max(0, v)) * Math.PI); // 0 -> 1 -> 0
	const fade = (from: number, len: number) => Math.max(0, 1 - Math.max(0, t - from) / len);
	const P = (k: Demon2Piece) => DEMON2_PIECES[k];
	const amp = $derived(1 + 1.6 * energy);

	// ---- pose ---------------------------------------------------------------------------------------
	// her loops run a little out of step with the Angel's so the two never move together
	const breath = $derived(Math.sin(clock * (mode === 'tense' ? 4 : 1.9) + 1) * (mode === 'idle' ? 0.7 : 1));
	const hover = $derived(
		mode === 'tense'
			? -16 * ease(t / 300) + 3 * Math.sin(clock * 6.5 + 1)
			: mode === 'idle'
					? -6 * amp * (0.5 + 0.5 * Math.sin(iclock * 0.9 + 2))
					: 0,
	);
	// a lean from the feet while a spin plays
	const lean = $derived(mode === 'idle' ? 0.018 * energy * Math.sin(iclock * 0.9 + 2.2) : 0);

	// wings: raise (+ lifts both tips toward the sky) and a rock about the roots
	const flap = $derived(mode === 'bigWin' ? (t / 820) % 1 : 0);
	const wingRaise = $derived(
		props.mood === 'sad'
			? -0.12
			: mode === 'claim' || mode === 'tense'
				? 0.18 * ease(t / 300)
				: mode === 'miss'
					? 0.18 * fade(700, 500)
					: mode === 'land'
						? 0.24 * bump(t / 700)
						: mode === 'bigWin'
							? 0.06 + 0.24 * Math.sin(flap * Math.PI * 2)
							: 0,
	);
	const wingRock = $derived(
		mode === 'tense'
			? 0.03 * Math.sin(clock * 8.5 + 1)
			: mode === 'idle'
					? 0.026 * amp * Math.sin(iclock * 0.8 + 1)
					: 0.02 * Math.sin(clock * 2),
	);

	const headTilt = $derived(
		(props.mood === 'sad' ? 0.05 : 0) +
			(mode === 'land'
				? 0.06 * bump(t / 320)
				: mode === 'claim'
					? 0.03
					: mode === 'tense'
						? -0.03
						: mode === 'miss'
							? -0.07 * bump(t / 600)
							: mode === 'idle'
								? 0.03 * amp * Math.sin(iclock * 0.5 + 2)
								: 0.04 * Math.sin(clock * 0.85 + 2)),
	);
	const headDrop = $derived(props.mood === 'sad' ? 5 : mode === 'miss' ? -6 * bump(t / 600) : 0);

	// the knees: 0 straight, 1 a full dip (thighs out, shins back in, the body lowered onto them)
	const knees = $derived(
		mode === 'land'
			? bump(t / 420)
			: mode === 'tense'
				? 0.55 + 0.05 * Math.sin(clock * 9)
				: mode === 'miss'
					? 0.5 * Math.abs(Math.sin(t / 110)) * fade(0, 1400)
					: mode === 'bigWin'
						? 0.25 * (0.5 - 0.5 * Math.cos(flap * Math.PI * 2))
						: mode === 'idle'
							? 0.06 * amp * (0.5 + 0.5 * Math.sin(iclock * 0.9 + 2))
							: 0,
	);
	const sink = $derived(7 * S.knees);
	// the quick shakes of her laugh and her tense quiver, added on top of the springs
	const hoverShake = $derived(mode === 'miss' ? -10 * Math.abs(Math.sin(t / 110)) * fade(0, 1400) : 0);
	const wingShake = $derived(mode === 'miss' ? 0.06 * Math.sin(t / 90) * fade(0, 1400) : 0);
	const headShake = $derived(
		mode === 'miss' ? 0.035 * Math.sin(t / 70) * fade(0, 1400) : mode === 'tense' ? 0.008 * Math.sin(clock * 21) : 0,
	);

	// arms: the shoulder swings, the elbow bends (+ lifts the hand out to her side)
	const armSway = $derived(mode === 'idle' ? 0.012 * amp * Math.sin(iclock * 0.7 + 0.5) : 0.014 * Math.sin(clock * 1.2 + 0.5));
	const pump = $derived(mode === 'land' ? ease(t / 180) * fade(700, 300) : 0);
	const laughShake = $derived(mode === 'miss' ? Math.sin(t / 80) * fade(0, 1400) : 0);
	const orbIn = $derived(mode === 'claim' || mode === 'bigWin' || mode === 'tense' ? ease(t / 450) : 0);
	// Arms bend like real arms seen from the front: the upper arm lifts out from the shoulder and the
	// forearm folds back in and up at the elbow, so the hand comes up beside her hip rather than flying
	// out sideways. reachL/R: how far each arm is lifted (0 hanging, 1 fully up).
	const reachL = $derived(pump + (mode === 'bigWin' ? 0.9 + 0.08 * Math.sin(clock * 4) : 0) + 0.12 * Math.abs(laughShake));
	const reachR = $derived(pump + 0.12 * Math.abs(laughShake));
	// her right arm (picture left): + turns it out from her side
	const shoulderL = $derived(armSway + 0.55 * reachL);
	const elbowL = $derived(-1.25 * reachL - 0.03 * Math.sin(clock * 0.9));
	// her left arm (picture right): the hellfire hand (mirror signs)
	// holding the hellfire she keeps the arm a little out and the forearm nearly straight, palm up,
	// so the orb sits cupped in her hand (a bent elbow twisted the palm sideways, Jessica 2026-12-14)
	const shoulderR = $derived(-armSway - 0.55 * reachR - 0.2 * orbIn);
	const elbowR = $derived(1.25 * reachR + 0.15 * orbIn + 0.03 * Math.sin(clock * 0.9 + 1));
	const fistL = $derived((mode === 'land' && t < 900) || mode === 'bigWin');
	const fistR = $derived(mode === 'land' && t < 900);
	// her left hand turns palm up while it holds the hellfire
	const palmUp = $derived(!fistR && orbIn > 0);

	// her face: a laugh when she lands or the third Scatter never comes, a battle shout as a big win
	// opens, stern while two Scatters wait, sad when the moment goes to Heaven; otherwise her grin.
	// She blinks every few seconds whenever her eyes are open (half-closed, closed, half-closed).
	const mood = $derived(
		props.mood === 'sad'
			? 'faceSad'
			: (mode === 'land' && t < 1000) || (mode === 'miss' && t < 1300)
				? 'faceLaugh'
				: mode === 'bigWin' && t < 1100
					? 'faceShout'
					: mode === 'tense'
						? 'faceStern'
						: 'head',
	);
	const blinkAt = $derived((clock * 1000 + 1700) % 4300);
	const face = $derived<Demon2Piece>(
		mood === 'head' || mood === 'faceStern'
			? blinkAt < 50 || (blinkAt >= 160 && blinkAt < 220)
				? 'faceHalfblink'
				: blinkAt < 160
					? 'faceBlink'
					: (mood as Demon2Piece)
			: (mood as Demon2Piece),
	);

	// followers: the hair swings after her head, the tabard after her body
	const hairTarget = $derived(headTilt + 1.4 * lean + 0.018 * Math.sin(iclock * 1.3));
	const clothTarget = $derived(-1.6 * lean + 0.012 * Math.sin(iclock * 1.1) + 0.03 * knees + 0.02 * wingRaise);

	// props
	const crownIn = $derived(mode === 'bigWin' ? ease((t - 250) / 500) : 0);
	const burstIn = $derived(mode === 'bigWin' ? ease(t / 600) : 0);
	const punch = $derived(mode === 'land' ? 1 + 0.035 * bump(t / 260) : 1);

	const EMBERS = Array.from({ length: 12 }, (_, i) => i);
	const rnd = (i: number, k: number) => {
		const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
		return v - Math.floor(v);
	};

	const scale = $derived(props.height / CANVAS.height);
	const upperY = $derived(-3 * breath + sink);
</script>

{#snippet piece(k: Demon2Piece)}
	<Sprite key="demon2.{k}" x={P(k).x} y={P(k).y} width={P(k).w} height={P(k).h} />
{/snippet}

<!-- one leg, from the hip: the thigh turns at the hip, the shin at the knee. `part` picks which layer to
     draw, so the shin can sit behind the torso and the thigh armour in front of it -->
{#snippet leg(s: 'L' | 'R', part: 'shin' | 'thigh' | 'kneeCop')}
	{@const sg = s === 'L' ? 1 : -1}
	{@const hip = J[`hip${s}`]}
	{@const knee = J[`knee${s}`]}
	<Container x={hip.x} y={hip.y} pivot={hip} rotation={sg * 0.035 * S.knees}>
		{#if part === 'thigh'}
			{@render piece(`thigh${s}`)}
		{:else}
			<Container x={knee.x} y={knee.y} pivot={knee} rotation={-sg * 0.07 * S.knees}>
				{@render piece(`${part}${s}`)}
			</Container>
		{/if}
	</Container>
{/snippet}

{#snippet hairBack()}
	<Container x={J.hairRoot.x} y={J.hairRoot.y} pivot={J.hairRoot} rotation={hairA - S.headTilt - headShake}>
		{@render piece('hairBack')}
	</Container>
{/snippet}

{#snippet head()}
	{@render piece(shownFace)}
	{#if prevFace && prevAlpha > 0}
		<Sprite
			key="demon2.{prevFace}"
			x={P(prevFace).x}
			y={P(prevFace).y}
			width={P(prevFace).w}
			height={P(prevFace).h}
			alpha={prevAlpha}
		/>
	{/if}
	{#if crownIn > 0}
		<Sprite
			key="demon2.crown"
			anchor={0.5}
			x={J.crown.x}
			y={J.crown.y - 14 * (1 - crownIn) + 4 * Math.sin(clock * 2.2)}
			alpha={crownIn}
		/>
	{/if}
{/snippet}

<Container
	x={props.x ?? 0}
	y={(props.y ?? 0) + (S.hover + hoverShake) * scale}
	alpha={props.alpha ?? 1}
	scale={scale * punch}
	rotation={S.lean}
	pivot={{ x: CANVAS.width / 2, y: CANVAS.height * FEET }}
>
	<!-- red light behind her (big win): a round glow made for her (build_demon2.py), soft to its edges.
	     Always present and hidden when unused, so it never ends up drawn on top of her -->
	<Sprite
		key="demon2.glow"
		anchor={0.5}
		x={J.chest.x}
		y={J.chest.y}
		width={1500 * (0.85 + 0.15 * burstIn + 0.04 * Math.sin(clock * 3.3))}
		height={1500 * (0.85 + 0.15 * burstIn + 0.04 * Math.sin(clock * 3.3))}
		rotation={-clock * 0.12}
		alpha={0.9 * burstIn}
		visible={burstIn > 0}
		blendMode="add"
	/>

	<Container y={upperY}>
		<Container x={J.wingRootL.x} y={J.wingRootL.y} pivot={J.wingRootL} rotation={S.wingL - wingShake}>
			{@render piece('wingL')}
		</Container>
		<Container x={J.wingRootR.x} y={J.wingRootR.y} pivot={J.wingRootR} rotation={S.wingR + wingShake}>
			{@render piece('wingR')}
		</Container>

		<!-- hair behind her: follows her head, then trails it on its spring -->
		<Container y={S.headDrop}>
			<Container x={J.neck.x} y={J.neck.y} pivot={J.neck} rotation={S.headTilt + headShake}>
				{@render hairBack()}
			</Container>
		</Container>

		<!-- head behind the torso: her collar hides the neck when it tilts -->
		<Container y={S.headDrop}>
			<Container x={J.neck.x} y={J.neck.y} pivot={J.neck} rotation={S.headTilt + headShake}>
				{@render head()}
			</Container>
		</Container>
	</Container>

	{@render leg('L', 'shin')}
	{@render leg('R', 'shin')}

	<Container y={upperY}>
		{@render piece('torso')}
	</Container>

	{@render leg('L', 'thigh')}
	{@render leg('R', 'thigh')}
	{@render leg('L', 'kneeCop')}
	{@render leg('R', 'kneeCop')}

	<Container y={upperY}>
		<Container x={J.belt.x} y={J.belt.y} pivot={J.belt} rotation={clothA}>
			{@render piece('tabard')}
		</Container>


		<!-- her right arm (picture left) -->
		<Container x={J.shoulderL.x} y={J.shoulderL.y} pivot={J.shoulderL} rotation={S.shoulderL}>
			{@render piece('upperArmL')}
			<Container x={J.elbowL.x} y={J.elbowL.y} pivot={J.elbowL} rotation={S.elbowL}>
				{@render piece(fistL ? 'fistL' : 'forearmL')}
			</Container>
		</Container>
		<!-- her left arm (picture right): the hellfire hand -->
		<Container x={J.shoulderR.x} y={J.shoulderR.y} pivot={J.shoulderR} rotation={S.shoulderR}>
			{@render piece('upperArmR')}
			<Container x={J.elbowR.x} y={J.elbowR.y} pivot={J.elbowR} rotation={S.elbowR}>
				{@render piece(fistR ? 'fistR' : palmUp ? 'forearmOrbR' : 'forearmR')}
				{#if orbIn > 0}
					<Sprite
						key="demon2.hellfire"
						anchor={0.5}
						x={J.handR.x + 14}
						y={J.handR.y - 6 + 2 * Math.sin(clock * 2.4)}
						scale={0.24 * orbIn * (1 + 0.06 * Math.sin(clock * 6))}
						rotation={clock * 0.4}
						blendMode="add"
					/>
				{/if}
			</Container>
		</Container>

		<!-- the pauldrons sit on the shoulders and move a little with them -->
		<Container x={J.shoulderL.x} y={J.shoulderL.y} pivot={J.shoulderL} rotation={0.35 * S.shoulderL}>
			{@render piece('pauldronL')}
		</Container>
		<Container x={J.shoulderR.x} y={J.shoulderR.y} pivot={J.shoulderR} rotation={0.35 * S.shoulderR}>
			{@render piece('pauldronR')}
		</Container>
	</Container>

	<!-- embers rising off her (big win) -->
	{#if mode === 'bigWin'}
		{#each EMBERS as i, idx (idx)}
			{@const life = ((t / 1000) * (0.3 + 0.15 * rnd(i, 1)) + rnd(i, 2)) % 1}
			{@const side = i % 2 ? 1 : -1}
			<Sprite
				key="demon2.ember"
				anchor={0.5}
				x={J.chest.x + side * (60 + 330 * rnd(i, 3)) + 30 * Math.sin(life * 7 + i)}
				y={1050 - 1000 * life}
				scale={0.4 + 0.5 * rnd(i, 5)}
				alpha={Math.sin(life * Math.PI)}
				blendMode="add"
			/>
		{/each}
	{/if}
</Container>
