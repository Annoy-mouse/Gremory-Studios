<script lang="ts" module>
	export type EmitterEventSpinsVial =
		// a feature spin used up: the number drains (last = this is the final spin)
		| { type: 'spinsTick'; last: boolean }
		// an Hourglass Soul bought time: the vial fills back up
		| { type: 'spinsAdded'; spins: number };
</script>

<script lang="ts">
	// Spins Left as sand in a glass vial, the only thing shown during a feature (no plaque, no name).
	// - A spin used: the number drains down and crumbles, grains fall, and the new number settles in.
	// - An Hourglass Soul: sand pours in through the neck and the new, bigger number fills up from the
	//   bottom, with "+N" above the vial.
	// - Last spin: the glass turns red and pulses.
	// One or two digits fit: the number shrinks for 10+.
	// PLACEHOLDER LOOK: drawn in code until Jessica's vial art exists (drop-in `spins_vial`, dropInArt.ts).
	import { TEXT_FONT } from '../game/fonts';
	import { Tween } from 'svelte/motion';
	import { cubicIn, cubicOut, backOut } from 'svelte/easing';
	import { Container, Graphics, Sprite, Text } from 'pixi-svelte';
	import { hasArt } from '../game/dropInArt';

	import { stateBet } from 'state-shared';
	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import { featureRunningTotal } from '../game/soulFeature';

	const context = getContext();
	const s = context.stateGame;

	// keep in step with VIAL_W / VIAL_H in stateGame.svelte.ts
	// the whole vial is drawn this much bigger (Jessica, 2026-12-09: it was much too small)
	// (a phone has less room above the board)
	const VIAL_SCALE = $derived(context.stateLayoutDerived.layoutType() === 'portrait' ? 1.3 : 1.8);
	const VW = SYMBOL_SIZE * 0.85;
	const VH = SYMBOL_SIZE * 1.45;
	// the vial's parts, centred on (0, 0): a narrow neck on top of a round-bottomed body
	const NECK_W = VW * 0.38;
	const NECK_TOP = -VH / 2;
	const BODY_TOP = -VH / 2 + VH * 0.24;
	const BODY_BOTTOM = VH / 2;
	const BODY_MID = (BODY_TOP + BODY_BOTTOM) / 2 + VH * 0.04; // where the number sits
	const R = VW / 2; // half the body's width (grains, glow)

	const SAND = 0xe7c07a;
	const SAND_DARK = 0x8a5a22;

	let shown = $state(0); // the number in the orb
	// the vial's liquid (drop-in `spins_liquid`): full at the feature's most spins, draining with each
	// spin and topping up when an Hourglass Soul adds some; its surface sloshes when it moves
	let most = $state(1);
	const liquid = new Tween(1, { duration: 0 });
	const slosh = new Tween(0, { duration: 0 });
	// the glass body's inside on the 384 x 656 vial art, as fractions of its height
	const LIQ_TOP = 0.3537;
	const LIQ_BOTTOM = 0.8308;
	$effect(() => {
		if (!s.featureActive) return void (most = 1);
		most = Math.max(most, shown, 1);
		const to = Math.min(1, shown / most);
		slosh.set(1, { duration: 0 });
		void slosh.set(0, { duration: 1400 });
		void liquid.set(to, { duration: 600, easing: cubicOut });
	});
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
				.filter((g) => g.life > 0 && g.y < BODY_BOTTOM - 4);
		}
		raf = requestAnimationFrame(tick);
	};
	$effect(() => {
		if (!s.featureActive) return;
		raf = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(raf);
	});

	const fontSize = $derived(shown >= 10 ? VW * 0.3 : VW * 0.4); // (the vial is drawn big: VIAL_SCALE)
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

	// The HUD's Win shows the round's running total during a feature (the vial shows only spins): the base
	// game's win so far plus the feature's (banked Black totals + Blue Souls on the board), before Prisms.
	// The feature end (Prisms) and the round's setTotalWin then set the final amount as usual.
	$effect(() => {
		if (!s.featureActive) return;
		stateBet.winBookEventAmount = s.roundPayout + featureRunningTotal(s.souls, s.banked);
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
	<!-- upright on any board: the portal board turns it back -->
	<Container
		x={context.stateGameDerived.plaqueLayout().x}
		y={context.stateGameDerived.plaqueLayout().y}
		rotation={context.stateGameDerived.uprightTurn()}
	>
		<Container scale={VIAL_SCALE * (1 + 0.06 * thump)}>
			<!-- the glass (Jessica's drop-in art if its file exists) -->
			{#if hasArt('spins.vial')}
				{#if hasArt('spins.liquid')}
					<!-- the liquid behind the glass, cut at its level; the surface rocks after it moves -->
					<Container>
						<Sprite key="spins.liquid" anchor={0.5} width={VW} height={VH} />
						<Graphics
							isMask
							draw={(g) => {
								const top = -VH / 2 + VH * LIQ_TOP;
								const bottom = -VH / 2 + VH * LIQ_BOTTOM;
								const y = bottom - (bottom - top) * liquid.current;
								const wave = VH * 0.02 * slosh.current * Math.sin(beat * Math.PI * 4);
								g.moveTo(-VW, y - wave)
									.lineTo(VW, y + wave)
									.lineTo(VW, VH)
									.lineTo(-VW, VH)
									.closePath()
									.fill(0xffffff);
							}}
						/>
					</Container>
				{/if}
				<Sprite
					key="spins.vial"
					anchor={0.5}
					width={VW}
					height={VH}
					tint={red ? 0xff9a9a : 0xffffff}
				/>
			{:else}
				<Graphics
					draw={(g) => {
						const bw = VW / 2;
						// body: straight sides, round bottom; neck: a short tube with a cork
						const body = () =>
							g
								.moveTo(-bw, BODY_TOP)
								.lineTo(-bw, BODY_BOTTOM - bw)
								.arc(0, BODY_BOTTOM - bw, bw, Math.PI, 0, true)
								.lineTo(bw, BODY_TOP)
								.quadraticCurveTo(bw, BODY_TOP - VH * 0.06, NECK_W / 2, BODY_TOP - VH * 0.08)
								.lineTo(NECK_W / 2, NECK_TOP + VH * 0.06)
								.lineTo(-NECK_W / 2, NECK_TOP + VH * 0.06)
								.lineTo(-NECK_W / 2, BODY_TOP - VH * 0.08)
								.quadraticCurveTo(-bw, BODY_TOP - VH * 0.06, -bw, BODY_TOP)
								.closePath();
						body().fill({ color: 0x120c1e, alpha: 0.85 });
						// settled sand in the bottom
						g.moveTo(-bw, BODY_BOTTOM - bw * 0.7)
							.quadraticCurveTo(0, BODY_BOTTOM - bw * 0.95, bw, BODY_BOTTOM - bw * 0.7)
							.arc(0, BODY_BOTTOM - bw, bw, 0.3, Math.PI - 0.3)
							.closePath()
							.fill({ color: SAND, alpha: 0.3 });
						body().stroke({ color: red ? 0xff4a4a : 0xd9b54a, width: 2.5 });
						// cork
						g.roundRect(-NECK_W * 0.6, NECK_TOP, NECK_W * 1.2, VH * 0.08, 3).fill(0x6b4423);
						// glass highlight
						g.roundRect(-bw * 0.7, BODY_TOP + VH * 0.05, bw * 0.18, VH * 0.4, bw * 0.09).fill({
							color: 0xffffff,
							alpha: 0.14,
						});
					}}
				/>
			{/if}

			<!-- the sand number, masked so it fills and drains -->
			<Container y={BODY_MID} scale={pop.current}>
				<Text
					anchor={0.5}
					text={String(shown)}
					style={{
						fill: red ? 0xf09a6a : SAND,
						fontSize,
						fontWeight: '900',
						fontFamily: TEXT_FONT,
						stroke: { color: SAND_DARK, width: VW * 0.04 },
						dropShadow: { color: 0x000000, alpha: 0.6, blur: 3, distance: 2, angle: Math.PI / 2 },
					}}
				/>
				<Graphics
					isMask
					draw={(g) => {
						const h = fontSize * 1.2;
						const top = h / 2 - h * level.current;
						g.rect(-VW, top, VW * 2, h * level.current).fill(0xffffff);
					}}
				/>
			</Container>

			<!-- the pour: a thin stream down through the neck -->
			{#if pour.current > 0.02}
				<Graphics
					draw={(g) => {
						g.rect(
							-VW * 0.025,
							NECK_TOP + VH * 0.06,
							VW * 0.05,
							(BODY_BOTTOM - NECK_TOP) * 0.8 * pour.current,
						).fill({
							color: SAND,
							alpha: 0.85 * pour.current,
						});
					}}
				/>
			{/if}

			<!-- falling grains -->
			{#if grains.length}
				<Container y={BODY_MID}>
					<Graphics
						draw={(g) => {
							for (const gr of grains)
								g.circle(gr.x, gr.y, gr.r * 0.7).fill({ color: SAND, alpha: gr.life });
						}}
					/>
				</Container>
			{/if}

			<!-- last spins: a red glow around the glass -->
			{#if glow > 0 || thump > 0.02}
				<Graphics
					draw={(g) => {
						g.roundRect(
							-VW / 2 - 4,
							BODY_TOP - 4,
							VW + 8,
							BODY_BOTTOM - BODY_TOP + 8,
							VW / 2,
						).stroke({
							color: red ? 0xff4a4a : 0xffa531,
							alpha: 0.35 * glow + 0.6 * thump,
							width: 6 + 6 * thump,
						});
					}}
				/>
			{/if}

			{#if added && plus.current > 0.02}
				<Text
					anchor={0.5}
					y={NECK_TOP - VH * 0.12 - plus.current * VH * 0.06}
					alpha={plus.current}
					text={`+${added}`}
					style={{
						fill: 0xffe39a,
						fontSize: VW * 0.42,
						fontWeight: '900',
						fontFamily: TEXT_FONT,
						stroke: { color: 0x2a1446, width: 3 },
					}}
				/>
			{/if}
		</Container>
	</Container>
{/if}
