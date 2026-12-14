<script lang="ts" module>
	/**
	 * idle   - at rest: breathes, floats a little, rocks its wings, sways and tilts its head, slowly
	 * land   - a battle shout: wings snap up, both fists, eyes blaze; then settles back to idle (~1.1 s)
	 * claim  - presents the Golden Soul on his open hand, wings raised, eyes glowing (Pearly Gates intro)
	 * bigWin - wings beat, halo appears, soul in hand, light bursts behind him, feathers drift off
	 * tense  - two Scatters are down: he rises on raised, quivering wings, a soul ready on his open hand,
	 *          eyes kindling, breathing fast, leaning in (base game, BaseCharacters.svelte)
	 * miss   - the third never came: wings drop, he sags and sighs, then settles back to idle (~1.4 s)
	 */
	export type AngelMode = 'idle' | 'land' | 'claim' | 'bigWin' | 'tense' | 'miss';
</script>

<script lang="ts">
	// The Angel (H1) in full body, animated in code from his painted layers (art/angel/build_angel.py).
	// Every piece is a still picture placed on the rig canvas; the motion is all here: pivots at the wing
	// roots, the neck and the shoulders, picture swaps for poses (fists, open hand, wings up/down) and the
	// face patches (blink, blaze, shout) that ride on the head.
	import { Container, Sprite } from 'pixi-svelte';
	import { stateBet } from 'state-shared';

	import { ANGEL_CANVAS, ANGEL_PIECES, type AngelPiece } from '../game/angelRig';
	import { ANGEL_FACES, type RigFace } from '../game/rigFaces';

	type Props = {
		x?: number;
		y?: number;
		/** height on screen of the whole rig canvas (wing tips to feet); his feet sit at y */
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
	let iclock = $state(0);
	// rest sway grows while a spin plays (Jessica, 2026-12-14: more movement during spins). Only whole-figure
	// motion grows (the float, the wing rock, a lean from the feet): the head, arms and body breathe as one
	// piece, or the neck shows (the head and arms used to rise twice as far as the body)
	const amp = $derived(1 + 1.6 * (props.energy ?? 0));
	const lean = $derived(mode === 'idle' ? 0.018 * (props.energy ?? 0) * Math.sin(iclock * 0.9 + 0) : 0);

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
	// each new mode starts its own timeline
	let landed = false;
	$effect(() => {
		mode;
		start = performance.now();
		landed = false;
	});
	const speed = $derived(stateBet.isTurbo ? 1.8 : 1);
	const t = $derived((now - start) * speed); // ms into the current mode
	const clock = $derived(now / 1000); // seconds, for loops that never restart
	$effect(() => {
		if (mode === 'land' && t > 1100 && !landed) {
			landed = true;
			props.oncomplete?.();
		}
	});

	// ---- helpers -----------------------------------------------------------------------------------
	const ease = (v: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, v)), 3);
	const between = (a: number, b: number) => t >= a && t < b;
	const P = (k: AngelPiece) => ANGEL_PIECES[k];

	// pivots on the rig canvas (832 x 1248): neck, shoulders, wing roots
	const NECK = { x: 416, y: 345 };
	const SHOULDER_FRONT = { x: 312, y: 322 }; // his right arm, on the left of the picture
	const SHOULDER_BACK = { x: 520, y: 322 };
	const ROOT_L = { x: 352, y: 300 };
	const ROOT_R = { x: 480, y: 300 };
	const CHEST = { x: 416, y: 470 };

	// ---- pose ---------------------------------------------------------------------------------------
	// -1..1, about every 3 s. Resting (Jessica, 2026-12-10: a little more life): a fuller breath, a slow
	// float on his wings, a gentle wing rock, arm sway and head tilt, each on its own slow timing.
	// Still no wing beat at rest: that belongs to hits.
	const breath = $derived(Math.sin(clock * (mode === 'tense' ? 4.2 : 2.1)) * (mode === 'idle' ? 0.7 : 1));
	const hover = $derived(
		mode === 'tense'
				? -16 * ease(t / 300) + 3 * Math.sin(clock * 7)
				: mode === 'miss'
					? 18 * Math.sin(Math.min(1, t / 1400) * Math.PI)
					: mode === 'idle'
						? -7 * amp * (0.5 + 0.5 * Math.sin(iclock * 1.05))
						: 0,
	);
	const blinking = $derived(mode === 'idle' && clock % 3.7 < 0.13);

	// wings: which picture, and how far they rock about the roots
	const flap = $derived(mode === 'bigWin' ? (t / 900) % 1 : 0);
	const wingSet = $derived(
		mode === 'claim' || mode === 'tense'
			? 'Raised'
			: mode === 'miss'
				? t < 1000
					? 'Lowered'
					: ''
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
			? 0.03 * Math.sin(clock * 9)
			: mode === 'miss'
				? -0.05 * Math.max(0, 1 - t / 1000)
				: mode === 'idle'
			? 0.022 * amp * Math.sin(iclock * 1.05 + 0.6)
			: mode === 'bigWin'
				? 0.05 * Math.sin(flap * Math.PI * 2)
				: mode === 'land'
					? 0.06 * Math.max(0, 1 - t / 520)
					: 0.02 * Math.sin(clock * 2),
	);

	const armBack = $derived<AngelPiece>(
		mode === 'claim' || mode === 'bigWin' || mode === 'tense' ? 'armBackPalm' : mode === 'land' && t < 900 ? 'armBackFist' : 'armBack',
	);
	const armFront = $derived<AngelPiece>(mode === 'land' && t < 900 ? 'armFrontFist' : 'armFront');
	const armSway = $derived(mode === 'idle' ? 0.008 * Math.sin(clock * 0.8 + 1.2) : 0.012 * Math.sin(clock * 1.3));

	const headTilt = $derived(
		mode === 'land'
			? -0.04 * Math.sin(Math.min(1, t / 300) * Math.PI)
			: mode === 'tense'
				? 0.03 + 0.008 * Math.sin(clock * 23)
				: mode === 'miss'
					? -0.035 * Math.sin(Math.min(1, t / 1400) * Math.PI)
					: mode === 'idle'
						? 0.022 * Math.sin(clock * 0.55)
						: 0.035 * Math.sin(clock * 0.9),
	);

	// his face: one of Jessica's four expression heads (rigFaces.ts), by moment.
	//   rest: stern. A shout (land, the first Scatter): shouting. Tense (2 Scatters): a shout as they land,
	//   then a confident half smile while he waits. A near miss: sad. Presenting a soul, a big win: smiling.
	const expr = $derived<RigFace>(
		props.mood === 'happy'
			? 'exprSmile'
			: props.mood === 'sad'
				? 'exprSad'
				: mode === 'land'
					? t < 800
						? 'exprShout'
						: 'exprStern'
					: mode === 'tense'
						? t < 700
							? 'exprShout'
							: 'exprSmile'
						: mode === 'miss'
							? 'exprSad'
							: mode === 'claim' || mode === 'bigWin'
								? 'exprSmile'
								: 'exprStern',
	);

	// face patches (painted for the old head; unused with the expression heads)
	// tense: lips parted in awe, held, as the third Scatter is awaited
	const mouthHalf = $derived(
		(mode === 'land' && (between(0, 90) || between(750, 860))) ||
			(mode === 'miss' && between(150, 700)) ||
			(mode === 'tense' && t > 250),
	);
	const shout = $derived(mode === 'land' && between(90, 750));
	const blaze = $derived(
		mode === 'land'
			? Math.max(0, 1 - Math.max(0, t - 700) / 500)
			: mode === 'claim'
				? 0.55 + 0.25 * Math.sin(clock * 3)
				: mode === 'tense'
					? 0.4 + 0.3 * Math.sin(clock * 6)
				: mode === 'bigWin'
					? 0.75 + 0.25 * Math.sin(clock * 4)
					: 0,
	);

	// props
	const soulIn = $derived(mode === 'claim' || mode === 'bigWin' || mode === 'tense' ? ease(t / 450) : 0);
	const haloIn = $derived(mode === 'bigWin' ? ease((t - 250) / 500) : 0);
	const burstIn = $derived(mode === 'bigWin' ? ease(t / 600) : 0);
	const punch = $derived(mode === 'land' ? 1 + 0.035 * Math.sin(Math.min(1, t / 260) * Math.PI) : 1);

	const FEATHERS = Array.from({ length: 9 }, (_, i) => i);
	const rnd = (i: number, k: number) => {
		const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
		return v - Math.floor(v);
	};

	const scale = $derived(props.height / ANGEL_CANVAS.height);
</script>

<!-- the rig canvas, scaled so it stands `height` tall with his feet at (x, y) -->
<Container
	x={props.x ?? 0}
	y={(props.y ?? 0) + hover * scale}
	alpha={props.alpha ?? 1}
	scale={scale * punch}
	rotation={lean}
	pivot={{ x: ANGEL_CANVAS.width / 2, y: ANGEL_CANVAS.height * 0.935 }}
>
	<!-- light burst behind him (big win). Always present and hidden when unused: a picture added later
	     would be drawn on top of him -->
	<Sprite
		key="angel.burst"
		anchor={0.5}
		x={CHEST.x}
		y={CHEST.y}
		width={1500 * (0.85 + 0.15 * burstIn + 0.04 * Math.sin(clock * 3))}
		height={1500 * (0.85 + 0.15 * burstIn + 0.04 * Math.sin(clock * 3))}
		rotation={clock * 0.12}
		alpha={0.85 * burstIn}
		visible={burstIn > 0}
		blendMode="add"
	/>

	<!-- wings, one per side, rocking about their roots -->
	<Container x={ROOT_L.x} y={ROOT_L.y} pivot={ROOT_L} rotation={-wingRock}>
		{@const k = `wing${wingSet}L` as AngelPiece}
		<Sprite key="angel.{k}" x={P(k).x} y={P(k).y} />
	</Container>
	<Container x={ROOT_R.x} y={ROOT_R.y} pivot={ROOT_R} rotation={wingRock}>
		{@const k = `wing${wingSet}R` as AngelPiece}
		<Sprite key="angel.{k}" x={P(k).x} y={P(k).y} />
	</Container>

	<!-- breathing: everything above the legs rises a little -->
	<Container y={-3 * breath}>
		<!-- head sits behind the body: the collar covers the neck when it tilts -->
		<Container x={NECK.x} y={NECK.y} pivot={NECK} rotation={headTilt}>
			<Sprite key="angel.{expr}" x={ANGEL_FACES[expr].x} y={ANGEL_FACES[expr].y} />
			{#if haloIn > 0}
				<Sprite
					key="angel.halo"
					x={P('halo').x}
					y={P('halo').y - 14 * (1 - haloIn) + 4 * Math.sin(clock * 2.4)}
					alpha={haloIn}
				/>
			{/if}
		</Container>
	</Container>

	<!-- body and legs (the tabard is painted in) -->
	<Container y={-3 * breath}>
		<Sprite key="angel.body" x={P('body').x} y={P('body').y} />
	</Container>

	<Container y={-3 * breath}>
		<!-- his left arm (right of the picture): fist on a shout, open hand for the soul -->
		<Container x={SHOULDER_BACK.x} y={SHOULDER_BACK.y} pivot={SHOULDER_BACK} rotation={-armSway}>
			<Sprite key="angel.{armBack}" x={P(armBack).x} y={P(armBack).y} />
			<Sprite key="angel.medalBoss" x={P('medalBoss').x} y={P('medalBoss').y} />
			{#if soulIn > 0}
				{@const s = P('soul')}
				{@const bob = 6 * Math.sin(clock * 2.6)}
				<!-- the soul's own glow, added as light, then the soul itself -->
				<Sprite
					key="angel.soul"
					anchor={0.5}
					x={s.x + s.w / 2}
					y={s.y + s.h / 2 + bob}
					scale={1.45 * soulIn}
					alpha={0.35 + 0.15 * Math.sin(clock * 5)}
					blendMode="add"
				/>
				<Sprite
					key="angel.soul"
					anchor={0.5}
					x={s.x + s.w / 2}
					y={s.y + s.h / 2 + bob}
					scale={soulIn}
				/>
			{/if}
		</Container>
		<!-- his right arm (left of the picture) -->
		<Container x={SHOULDER_FRONT.x} y={SHOULDER_FRONT.y} pivot={SHOULDER_FRONT} rotation={armSway}>
			<Sprite key="angel.{armFront}" x={P(armFront).x} y={P(armFront).y} />
			<Sprite key="angel.medalGem" x={P('medalGem').x} y={P('medalGem').y} />
		</Container>
	</Container>

	<!-- feathers drifting off the wings (big win) -->
	{#if mode === 'bigWin'}
		{#each FEATHERS as i}
			{@const life = ((t / 1000) * (0.25 + 0.12 * rnd(i, 1)) + rnd(i, 2)) % 1}
			{@const side = i % 2 ? 1 : -1}
			<Sprite
				key="angel.feather"
				anchor={0.5}
				x={416 + side * (180 + 220 * rnd(i, 3)) + 40 * Math.sin(life * 6 + i)}
				y={180 + 900 * life}
				rotation={life * 4 * side + rnd(i, 4) * 3}
				scale={0.55 + 0.35 * rnd(i, 5)}
				alpha={Math.sin(life * Math.PI) * 0.9}
			/>
		{/each}
	{/if}
</Container>
