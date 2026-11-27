<script lang="ts">
	// Spins Left as sand in a glass orb (change list item 10). During a feature a large glass orb sits on
	// the left end of the feature plaque, framing the spins left as a number made of sand.
	// - A spin used: the number drains down and crumbles, grains fall, and the new number settles in.
	// - An Hourglass Soul: sand pours in from the top of the orb and the new, bigger number fills up
	//   from the bottom, with "+N" above the orb.
	// - Last spin: the rim turns red and pulses.
	// One or two digits fit: the number shrinks for 10+.
	// PLACEHOLDER LOOK: drawn in code until the orb art exists.
	import { Tween } from 'svelte/motion';
	import { cubicIn, cubicOut, backOut } from 'svelte/easing';
	import { Container, Graphics, Sprite, Text } from 'pixi-svelte';
	import { hasArt } from '../game/dropInArt';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';

	const context = getContext();
	const s = context.stateGame;
	const layout = $derived(context.stateGameDerived.boardLayout());

	// keep in step with FeaturePlaque.svelte
	const PLAQUE_W = SYMBOL_SIZE * 6.6;
	const PLAQUE_H = SYMBOL_SIZE * 1.15;
	const R = SYMBOL_SIZE * 1.1;

	const SAND = 0xe7c07a;
	const SAND_DARK = 0x8a5a22;

	let shown = $state(0); // the number in the orb
	let busy = false; // an animation owns `shown`
	const level = new Tween(1, { duration: 0 }); // how full the number is, 0 to 1 (fills from the bottom)
	const pour = new Tween(0, { duration: 0 }); // the sand stream from the top of the orb
	const pop = new Tween(1, { duration: 0 });
	const plus = new Tween(0, { duration: 0 });
	let added = $state(0);
	let last = $state(false);
	let beat = $state(0); // pulse for the red last-spin rim

	type Grain = { x: number; y: number; vx: number; vy: number; life: number; r: number };
	let grains = $state<Grain[]>([]);
	let raf = 0;
	const tick = () => {
		const period = shown === 1 || last ? 650 : 900;
		beat = (performance.now() % period) / period;
		if (grains.length) {
			grains = grains
				.map((g) => ({ ...g, x: g.x + g.vx, y: g.y + g.vy, vy: g.vy + 0.35, life: g.life - 0.025 }))
				.filter((g) => g.life > 0 && g.y < R * 0.92);
		}
		raf = requestAnimationFrame(tick);
	};
	$effect(() => {
		if (!s.featureActive) return;
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});

	const fontSize = $derived(shown >= 10 ? R * 0.92 : R * 1.25);
	const crumble = (n: number) => {
		const w = fontSize * (shown >= 10 ? 1.1 : 0.6);
		grains = [
			...grains,
			...Array.from({ length: n }, () => ({
				x: (Math.random() - 0.5) * w,
				y: (Math.random() - 0.3) * fontSize * 0.6,
				vx: (Math.random() - 0.5) * 1.2,
				vy: Math.random() * 1.5,
				life: 0.7 + Math.random() * 0.3,
				r: 1.2 + Math.random() * 1.8,
			})),
		];
	};

	context.eventEmitter.subscribeOnMount({
		spinsTick: async ({ last: isLast }) => {
			busy = true;
			const next = s.spinsLeft;
			crumble(14);
			await level.set(0, { duration: 180, easing: cubicIn }); // drains down
			shown = next;
			last = isLast;
			pop.set(1.18, { duration: 0 });
			await Promise.all([
				level.set(1, { duration: 200, easing: cubicOut }),
				pop.set(1, { duration: 300, easing: backOut }),
			]);
			busy = false;
		},
		spinsAdded: async ({ spins }) => {
			busy = true;
			const next = s.spinsLeft;
			added = spins;
			last = false;
			plus.set(1, { duration: 150 });
			await pour.set(1, { duration: 160 });
			await level.set(0, { duration: 120 });
			shown = next;
			await level.set(1, { duration: 650, easing: cubicOut }); // fills from the bottom
			pop.set(1.15, { duration: 0 });
			await Promise.all([
				pour.set(0, { duration: 200 }),
				pop.set(1, { duration: 320, easing: backOut }),
			]);
			await plus.set(0, { duration: 500 });
			added = 0;
			busy = false;
		},
	});

	// feature start, resume, or anything that sets Spins Left without an event
	$effect(() => {
		const n = s.spinsLeft;
		if (!s.featureActive) {
			last = false;
			return;
		}
		if (!busy) {
			shown = n;
			level.set(1, { duration: 0 });
		}
	});

	const red = $derived(last || (s.featureActive && shown === 0));
	const glow = $derived(red ? 0.5 + 0.5 * Math.sin(beat * Math.PI * 2) : 0);
	// the heartbeat (last 2 spins): a double thump in the orb, faster on the last spins
	const low = $derived(s.featureActive && (last || (shown > 0 && shown <= 2)));
	const thump = $derived(
		low
			? Math.max(
					Math.exp(-(((beat - 0.06) / 0.05) ** 2)),
					0.6 * Math.exp(-(((beat - 0.3) / 0.06) ** 2)),
				)
			: 0,
	);
</script>

{#if s.featureActive}
	<!-- placed in the plaque's own (upright) frame, so it sits on the plaque's left end on any board -->
	<Container
		x={context.stateGameDerived.plaqueLayout().x}
		y={context.stateGameDerived.plaqueLayout().y}
		rotation={context.stateGameDerived.uprightTurn()}
	>
		<Container x={-PLAQUE_W / 2 + R * 0.45}>
			<!-- the glass (drop-in art if its file exists: dropInArt.ts) -->
			{#if hasArt('spins.orb')}
				<Sprite key="spins.orb" anchor={0.5} width={R * 2} height={R * 2} />
			{:else}
				<Graphics
					draw={(g) => {
						g.circle(0, 0, R).fill({ color: 0x120c1e, alpha: 0.88 });
						g.circle(0, 0, R * 0.86).stroke({ color: SAND, alpha: 0.1, width: R * 0.18 });
						// a little settled sand in the bottom of the orb
						g.moveTo(-R * 0.7, R * 0.7)
							.quadraticCurveTo(0, R * 0.55, R * 0.7, R * 0.7)
							.arc(0, 0, R * 0.99, Math.PI * 0.25, Math.PI * 0.75)
							.closePath()
							.fill({ color: SAND, alpha: 0.35 });
					}}
				/>
			{/if}

			<!-- the sand number, masked so it fills and drains -->
			<Container scale={pop.current * (1 + 0.09 * thump)}>
				<Text
					anchor={0.5}
					y={R * 0.04}
					text={String(shown)}
					style={{
						fill: red ? 0xf09a6a : SAND,
						fontSize,
						fontWeight: '900',
						fontFamily: 'Georgia, serif',
						stroke: { color: SAND_DARK, width: R * 0.07 },
						dropShadow: { color: 0x000000, alpha: 0.6, blur: 4, distance: 2, angle: Math.PI / 2 },
					}}
				/>
				<Graphics
					isMask
					draw={(g) => {
						const top = R - 2 * R * level.current;
						g.rect(-R, top, R * 2, R * 2 * level.current).fill(0xffffff);
					}}
				/>
			</Container>

			<!-- the pour: a thin stream from the top of the orb -->
			{#if pour.current > 0.02}
				<Graphics
					draw={(g) => {
						g.rect(-R * 0.035, -R * 0.98, R * 0.07, R * 1.6 * pour.current).fill({
							color: SAND,
							alpha: 0.85 * pour.current,
						});
					}}
				/>
			{/if}

			<!-- falling grains -->
			{#if grains.length}
				<Graphics
					draw={(g) => {
						for (const gr of grains)
							g.circle(gr.x, gr.y, gr.r).fill({ color: SAND, alpha: gr.life });
					}}
				/>
			{/if}

			<!-- rim and highlight -->
			<Graphics
				draw={(g) => {
					if (thump > 0.02)
						g.circle(0, 0, R + 3).stroke({
							color: red ? 0xff4a4a : 0xffa531,
							alpha: 0.7 * thump,
							width: 6 + 8 * thump,
						});
					if (glow > 0)
						g.circle(0, 0, R + 4).stroke({ color: 0xff4a4a, alpha: 0.35 * glow, width: 10 });
					g.circle(0, 0, R).stroke({ color: red ? 0xff4a4a : 0xd9b54a, width: 3.5 });
					g.ellipse(-R * 0.35, -R * 0.5, R * 0.32, R * 0.16).fill({ color: 0xffffff, alpha: 0.16 });
				}}
			/>

			{#if added && plus.current > 0.02}
				<Text
					anchor={0.5}
					y={-R * 1.25 - plus.current * R * 0.15}
					alpha={plus.current}
					text={`+${added}`}
					style={{
						fill: 0xffe39a,
						fontSize: R * 0.55,
						fontWeight: '900',
						fontFamily: 'Georgia, serif',
						stroke: { color: 0x2a1446, width: 4 },
					}}
				/>
			{/if}
		</Container>
	</Container>
{/if}
