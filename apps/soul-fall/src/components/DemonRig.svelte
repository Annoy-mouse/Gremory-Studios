<script lang="ts" module>
	/**
	 * idle   - breathes, wings sway, blinks every few seconds (loading screen)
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

	type Props = {
		x?: number;
		y?: number;
		/** height on screen of the whole rig canvas; her feet sit at y */
		height: number;
		mode?: DemonMode;
		alpha?: number;
		/** land only: called when the laugh has played */
		oncomplete?: () => void;
	};
	const props: Props = $props();
	const mode = $derived(props.mode ?? 'idle');

	// ---- clock -------------------------------------------------------------------------------------
	let now = $state(performance.now());
	let start = $state(performance.now());
	$effect(() => {
		let frame = requestAnimationFrame(function tick(t) {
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
	const PALM = { x: 646, y: 352 }; // just above her open hand
	const FEET = 0.945; // her soles, as a share of the canvas height

	// ---- pose ---------------------------------------------------------------------------------------
	// her loops run a little out of step with the Angel's so the two never move together
	const breath = $derived(Math.sin(clock * (mode === 'tense' ? 4 : 1.9) + 1));
	// resting, the wings give one strong beat every few seconds (up fast, settle slowly), and the whole
	// body hovers on them: rises a little on the beat and bobs gently between
	const beatU = $derived((clock + 2.1) % 6.3);
	const idleBeat = $derived(
		mode === 'idle' && beatU < 0.9 ? 0.16 * Math.sin(Math.PI * Math.min(1, beatU / 0.9)) * Math.exp(-beatU * 1.5) : 0,
	);
	const hover = $derived(
		mode === 'idle'
			? 10 * Math.sin(clock * 1.15 + 2.1) - 120 * Math.max(0, idleBeat) * 0.5
			: mode === 'tense'
				? -16 * ease(t / 300) + 3 * Math.sin(clock * 6.5 + 1)
				: mode === 'miss'
					? -10 * Math.abs(Math.sin(t / 110)) * Math.max(0, 1 - t / 1400)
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
			? 0.065 * Math.sin(clock * 1.45 + 0.7) + idleBeat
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
	const armSway = $derived((mode === 'idle' ? 0.032 : 0.014) * Math.sin(clock * 1.2 + 0.5));

	const headTilt = $derived(
		mode === 'land'
			? 0.05 * Math.sin(Math.min(1, t / 320) * Math.PI)
			: mode === 'claim'
				? 0.03
				: mode === 'tense'
					? -0.03 + 0.008 * Math.sin(clock * 21)
					: mode === 'miss'
						? -0.06 * Math.sin(Math.min(1, t / 300) * Math.PI * 0.5) + 0.03 * Math.sin(t / 70) * Math.max(0, 1 - t / 1400)
						: 0.04 * Math.sin(clock * 0.85 + 2),
	);

	// face patches
	const laugh = $derived(
		(mode === 'land' && t < 820) || (mode === 'bigWin' && (t / 2400) % 1 < 0.35) || (mode === 'miss' && t < 1100),
	);
	const halfGrin = $derived(
		mode === 'claim' || mode === 'tense' || (mode === 'land' && t >= 820 && t < 980) || (mode === 'miss' && t >= 1100),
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

	<Container y={-6 * breath}>
		<!-- head behind the body: her collar covers the neck when it tilts -->
		<Container x={NECK.x} y={NECK.y} pivot={NECK} rotation={headTilt}>
			<Sprite key="demon.head" x={P('head').x} y={P('head').y} />
			{#if blinking}
				<Sprite key="demon.faceBlink" x={P('faceBlink').x} y={P('faceBlink').y} />
			{/if}
			{#if laugh}
				<Sprite key="demon.faceLaugh" x={P('faceLaugh').x} y={P('faceLaugh').y} />
			{:else if halfGrin}
				<Sprite key="demon.faceHalfGrin" x={P('faceHalfGrin').x} y={P('faceHalfGrin').y} />
			{/if}
			{#if blaze > 0}
				<Sprite key="demon.faceBlaze" x={P('faceBlaze').x} y={P('faceBlaze').y} alpha={blaze} />
			{/if}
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

	<Container y={-6 * breath}>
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
