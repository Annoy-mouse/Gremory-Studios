<script lang="ts" module>
	/**
	 * idle   - at rest: breathes, floats a little, rocks his wings, tilts his head, blinks
	 * land   - a battle shout: wings snap up, both fists pumped, eyes blaze; then settles back to idle (~1.1 s)
	 * claim  - presents the Golden Soul on his open hand, wings raised, smiling (Pearly Gates intro)
	 * bigWin - wings beat, halo appears, soul in hand, light bursts behind him, feathers drift off
	 * tense  - two Scatters are down: he rises on raised, quivering wings, a soul ready on his open hand,
	 *          eyes kindling, breathing fast (base game, BaseCharacters.svelte)
	 * miss   - the third never came: wings drop, he sags and sighs, then settles back to idle (~1.4 s)
	 */
	export type AngelMode = 'idle' | 'land' | 'claim' | 'bigWin' | 'tense' | 'miss';
</script>

<script lang="ts">
	// The Angel (H1) in full body: a jointed rig from Jessica's layers (art/angel/v2/build_angel2.py), built
	// the same way as the Demon's (DemonRig.svelte). Every piece turns about a joint measured from the art:
	// wings at their roots, the head at the neck, arms at the shoulder and elbow, legs at the hip. His tabard
	// follows on a spring, so it trails a moment behind him and swings back.
	import { Container, Sprite } from 'pixi-svelte';
	import { stateBet } from 'state-shared';

	import {
		ANGEL2_CANVAS as CANVAS,
		ANGEL2_FEET as FEET,
		ANGEL2_JOINTS as J,
		ANGEL2_PIECES,
		type Angel2Piece,
	} from '../game/angelRig2';

	type Props = {
		x?: number;
		y?: number;
		/** height on screen of the whole rig canvas; his feet sit at y */
		height: number;
		mode?: AngelMode;
		alpha?: number;
		/** overrides the face: happy when his side wins the moment, sad when it goes to Hell */
		mood?: 'happy' | 'sad';
		/** 0..1: livelier rest while a spin plays (BaseCharacters.svelte): bigger, quicker sway */
		energy?: number;
		/** land only: called when the shout has played */
		oncomplete?: () => void;
	};
	const props: Props = $props();
	const mode = $derived(props.mode ?? 'idle');
	const energy = $derived(props.energy ?? 0);

	// ---- clock -------------------------------------------------------------------------------------
	let now = $state(performance.now());
	let start = $state(performance.now());
	// the rest loops run on their own clock, which runs faster while a spin plays (no jump when energy changes)
	let iclock = $state(0);
	let clothA = $state(0);
	let clothV = 0;
	$effect(() => {
		let frame = requestAnimationFrame(function tick(tm) {
			const dt = Math.min(100, tm - now) / 1000;
			iclock += dt * (1 + 0.9 * energy);
			now = tm;
			// a soft, underdamped spring toward the target: it lags, overshoots a little, settles
			const nv = clothV + (30 * (clothTarget - clothA) - 4 * clothV) * dt;
			clothA += nv * dt;
			clothV = nv;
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
	const bump = (v: number) => Math.sin(Math.min(1, Math.max(0, v)) * Math.PI); // 0 -> 1 -> 0
	const fade = (from: number, len: number) => Math.max(0, 1 - Math.max(0, t - from) / len);
	const P = (k: Angel2Piece) => ANGEL2_PIECES[k];
	const amp = $derived(1 + 1.6 * energy);

	// ---- pose ---------------------------------------------------------------------------------------
	// his loops run a little out of step with the Demon's so the two never move together
	const breath = $derived(Math.sin(clock * (mode === 'tense' ? 4.2 : 2.1)) * (mode === 'idle' ? 0.7 : 1));
	const hover = $derived(
		mode === 'tense'
			? -16 * ease(t / 300) + 3 * Math.sin(clock * 7)
			: mode === 'miss'
				? 14 * bump(t / 1400)
				: mode === 'idle'
					? -7 * amp * (0.5 + 0.5 * Math.sin(iclock * 1.05))
					: 0,
	);
	const lean = $derived(mode === 'idle' ? 0.018 * energy * Math.sin(iclock * 0.9) : 0);

	// wings: raise (+ lifts both tips toward the sky) and a rock about the roots
	const flap = $derived(mode === 'bigWin' ? (t / 900) % 1 : 0);
	const wingRaise = $derived(
		props.mood === 'sad'
			? -0.12
			: mode === 'claim' || mode === 'tense'
				? 0.16 * ease(t / 300)
				: mode === 'miss'
					? -0.14 * bump(t / 1400)
					: mode === 'land'
						? 0.22 * bump(t / 700)
						: mode === 'bigWin'
							? 0.06 + 0.22 * Math.sin(flap * Math.PI * 2)
							: 0,
	);
	const wingRock = $derived(
		mode === 'tense'
			? 0.03 * Math.sin(clock * 9)
			: mode === 'idle'
				? 0.022 * amp * Math.sin(iclock * 1.05 + 0.6)
				: 0.02 * Math.sin(clock * 2),
	);

	const headTilt = $derived(
		(props.mood === 'sad' ? -0.04 : 0) +
			(mode === 'land'
				? -0.04 * bump(t / 300)
				: mode === 'tense'
					? 0.03 + 0.008 * Math.sin(clock * 23)
					: mode === 'miss'
						? -0.035 * bump(t / 1400)
						: mode === 'idle'
							? 0.022 * amp * Math.sin(iclock * 0.55)
							: 0.035 * Math.sin(clock * 0.9)),
	);
	const headDrop = $derived(props.mood === 'sad' || mode === 'miss' ? 5 * (mode === 'miss' ? bump(t / 1400) : 1) : 0);

	// a sag at the hips on a near miss, a brace on a shout
	const legSpread = $derived(mode === 'land' ? bump(t / 420) : mode === 'tense' ? 0.4 : 0);

	// arms: the shoulder swings, the elbow bends. reachL/R: how far each arm is lifted (0 hanging, 1 up)
	const armSway = $derived(mode === 'idle' ? 0.01 * amp * Math.sin(iclock * 0.8 + 1.2) : 0.012 * Math.sin(clock * 1.3));
	const pump = $derived(mode === 'land' ? ease(t / 180) * fade(700, 300) : 0);
	const sag = $derived(mode === 'miss' ? bump(t / 1400) : 0);
	const soulIn = $derived(mode === 'claim' || mode === 'bigWin' || mode === 'tense' ? ease(t / 450) : 0);
	// his right arm (picture left): the soul hand. Reaching, the painted forearm already holds it out,
	// palm up, so the elbow stays as painted
	const reachL = $derived(soulIn > 0 ? 0 : pump);
	const reachR = $derived(pump + (mode === 'bigWin' ? 0.85 + 0.08 * Math.sin(clock * 4) : 0));
	const shoulderL = $derived(armSway + 0.5 * reachL + 0.06 * soulIn - 0.05 * sag);
	const elbowL = $derived(-1.2 * reachL - 0.03 * Math.sin(clock * 0.9));
	const shoulderR = $derived(-armSway - 0.5 * reachR + 0.05 * sag);
	const elbowR = $derived(1.2 * reachR + 0.03 * Math.sin(clock * 0.9 + 1));
	const fists = $derived(mode === 'land' && t < 900);
	const fistR = $derived(fists || mode === 'bigWin');

	// his face: one of Jessica's seven heads by moment. A shout as he lands, then blazing eyes; tense: a
	// shout as the Scatters land, then kindled eyes while he waits; presenting a soul he smiles; a big
	// win opens with blazing eyes; a near miss is sad. He blinks every few seconds when his eyes are open
	// (narrowed, closed, narrowed).
	const mood = $derived<Angel2Piece>(
		props.mood === 'happy'
			? 'faceSmile'
			: props.mood === 'sad'
				? 'faceSad'
				: mode === 'land'
					? t < 750
						? 'faceShout'
						: t < 1100
							? 'faceGlow'
							: 'head'
					: mode === 'tense'
						? t < 700
							? 'faceShout'
							: 'faceGlow'
						: mode === 'miss'
							? 'faceSad'
							: mode === 'bigWin'
								? t < 900
									? 'faceGlow'
									: 'faceSmile'
								: mode === 'claim'
									? 'faceSmile'
									: 'head',
	);
	const blinkAt = $derived((clock * 1000) % 3700);
	const face = $derived<Angel2Piece>(
		mood === 'head' || mood === 'faceSmile' || mood === 'faceStern'
			? blinkAt < 50 || (blinkAt >= 160 && blinkAt < 220)
				? 'faceNarrow'
				: blinkAt < 160
					? 'faceBlink'
					: mood
			: mood,
	);

	// the tabard swings after his body
	const clothTarget = $derived(-1.6 * lean + 0.012 * Math.sin(iclock * 1.1) + 0.02 * legSpread + 0.02 * wingRaise);

	// props
	const haloIn = $derived(mode === 'bigWin' ? ease((t - 250) / 500) : 0);
	const burstIn = $derived(mode === 'bigWin' ? ease(t / 600) : 0);
	const punch = $derived(mode === 'land' ? 1 + 0.035 * bump(t / 260) : 1);

	const FEATHERS = Array.from({ length: 9 }, (_, i) => i);
	const rnd = (i: number, k: number) => {
		const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
		return v - Math.floor(v);
	};

	const scale = $derived(props.height / CANVAS.height);
	const upperY = $derived(-3 * breath + 4 * sag);
</script>

{#snippet piece(k: Angel2Piece)}
	<Sprite key="angel2.{k}" x={P(k).x} y={P(k).y} />
{/snippet}

<Container
	x={props.x ?? 0}
	y={(props.y ?? 0) + hover * scale}
	alpha={props.alpha ?? 1}
	scale={scale * punch}
	rotation={lean}
	pivot={{ x: CANVAS.width / 2, y: CANVAS.height * FEET }}
>
	<!-- light burst behind him (big win). Always present and hidden when unused, so it never ends up
	     drawn on top of him -->
	<Sprite
		key="angel2.burst"
		anchor={0.5}
		x={J.chest.x}
		y={J.chest.y}
		width={1500 * (0.85 + 0.15 * burstIn + 0.04 * Math.sin(clock * 3))}
		height={1500 * (0.85 + 0.15 * burstIn + 0.04 * Math.sin(clock * 3))}
		rotation={clock * 0.12}
		alpha={0.85 * burstIn}
		visible={burstIn > 0}
		blendMode="add"
	/>

	<Container y={upperY}>
		<Container x={J.wingRootL.x} y={J.wingRootL.y} pivot={J.wingRootL} rotation={wingRaise - wingRock}>
			{@render piece('wingL')}
		</Container>
		<Container x={J.wingRootR.x} y={J.wingRootR.y} pivot={J.wingRootR} rotation={-wingRaise + wingRock}>
			{@render piece('wingR')}
		</Container>

	</Container>

	<!-- legs, each turning a little at the hip -->
	<Container x={J.hipL.x} y={J.hipL.y} pivot={J.hipL} rotation={0.03 * legSpread}>
		{@render piece('legL')}
	</Container>
	<Container x={J.hipR.x} y={J.hipR.y} pivot={J.hipR} rotation={-0.03 * legSpread}>
		{@render piece('legR')}
	</Container>

	<Container y={upperY}>
		<Container x={J.belt.x} y={J.belt.y} pivot={J.belt} rotation={clothA}>
			{@render piece('tabard')}
		</Container>
		{@render piece('torso')}
		<!-- head in front of the torso: his neck fades out at the collar (build_angel2.py) -->
		<Container y={headDrop}>
			<Container x={J.neck.x} y={J.neck.y} pivot={J.neck} rotation={headTilt}>
				{@render piece(face)}
				{#if haloIn > 0}
					<Sprite
						key="angel2.halo"
						anchor={0.5}
						x={J.halo.x}
						y={J.halo.y - 14 * (1 - haloIn) + 4 * Math.sin(clock * 2.4)}
						alpha={haloIn}
					/>
				{/if}
			</Container>
		</Container>

		<!-- his right arm (picture left): the soul hand -->
		<Container x={J.shoulderL.x} y={J.shoulderL.y} pivot={J.shoulderL} rotation={shoulderL}>
			{@render piece('upperArmL')}
			<Container x={J.elbowL.x} y={J.elbowL.y} pivot={J.elbowL} rotation={elbowL}>
				{@render piece(fists ? 'fistL' : soulIn > 0 ? 'reachL' : 'forearmL')}
				{#if soulIn > 0}
					{@const bob = 5 * Math.sin(clock * 2.6)}
					<!-- the soul's own glow, added as light, then the soul itself -->
					<Sprite
						key="angel2.soul"
						anchor={0.5}
						x={J.palm.x}
						y={J.palm.y + bob}
						scale={0.9 * soulIn}
						alpha={0.35 + 0.15 * Math.sin(clock * 5)}
						blendMode="add"
					/>
					<Sprite key="angel2.soul" anchor={0.5} x={J.palm.x} y={J.palm.y + bob} scale={0.6 * soulIn} />
				{/if}
			</Container>
		</Container>
		<!-- his left arm (picture right) -->
		<Container x={J.shoulderR.x} y={J.shoulderR.y} pivot={J.shoulderR} rotation={shoulderR}>
			{@render piece('upperArmR')}
			<Container x={J.elbowR.x} y={J.elbowR.y} pivot={J.elbowR} rotation={elbowR}>
				{@render piece(fistR ? 'fistR' : 'forearmR')}
			</Container>
		</Container>

		<!-- the pauldrons sit on the shoulders and move a little with them -->
		<Container x={J.shoulderL.x} y={J.shoulderL.y} pivot={J.shoulderL} rotation={0.35 * shoulderL}>
			{@render piece('pauldronL')}
		</Container>
		<Container x={J.shoulderR.x} y={J.shoulderR.y} pivot={J.shoulderR} rotation={0.35 * shoulderR}>
			{@render piece('pauldronR')}
		</Container>
	</Container>

	<!-- feathers drifting off the wings (big win) -->
	{#if mode === 'bigWin'}
		{#each FEATHERS as i}
			{@const life = ((t / 1000) * (0.25 + 0.12 * rnd(i, 1)) + rnd(i, 2)) % 1}
			{@const side = i % 2 ? 1 : -1}
			<Sprite
				key="angel2.feather"
				anchor={0.5}
				x={J.chest.x + side * (180 + 220 * rnd(i, 3)) + 40 * Math.sin(life * 6 + i)}
				y={180 + 900 * life}
				rotation={life * 4 * side + rnd(i, 4) * 3}
				scale={0.55 + 0.35 * rnd(i, 5)}
				alpha={Math.sin(life * Math.PI) * 0.9}
			/>
		{/each}
	{/if}
</Container>
