<script lang="ts">
	// One held soul on the board (front-end brief, "Soul orbs"): pops in when it lands, pulses when it
	// activates, and draws its number on the lower third. PLACEHOLDER LOOK: coloured discs drawn in code
	// until the orb Spines exist.
	import { TEXT_FONT } from '../game/fonts';
	import { onMount } from 'svelte';
	import { Tween } from 'svelte/motion';
	import { backOut, cubicOut } from 'svelte/easing';
	import { Circle, Container, Graphics, Sprite, Text } from 'pixi-svelte';
	import { bookEventAmountToCurrencyString } from 'utils-shared/amount';

	import { SYMBOL_SIZE } from '../game/constants';
	import { hasArt as hasDropInArt } from '../game/dropInArt';
	import { getContext } from '../game/context';
	import type { HeldSoul } from '../game/soulFeature';

	type Props = { x: number; y: number; soul: HeldSoul; pulse: number };
	const props: Props = $props();

	const LOOK: Record<HeldSoul['orb'], { fill: number; edge: number; ink: number }> = {
		BLUE: { fill: 0x2f7fe0, edge: 0xa9dcff, ink: 0xffffff },
		PURPLE: { fill: 0x7a3fd1, edge: 0xd9b8ff, ink: 0xffffff },
		GOLDEN: { fill: 0xe0a92a, edge: 0xfff0b0, ink: 0x2a1800 },
		GREEN: { fill: 0x2fae6a, edge: 0xb8ffd6, ink: 0xffffff },
		BLACK: { fill: 0x121018, edge: 0xc0283a, ink: 0xffd0d6 },
		PRISM: { fill: 0xf4f0ff, edge: 0xff6ad5, ink: 0x5a2a8a },
		SCATTER: { fill: 0xf2c14e, edge: 0x6b3d08, ink: 0x3a2200 },
	};

	const label = $derived.by(() => {
		const s = props.soul;
		switch (s.orb) {
			case 'BLUE':
				return bookEventAmountToCurrencyString(s.value ?? 0);
			case 'BLACK':
				return bookEventAmountToCurrencyString(s.stored ?? 0);
			case 'PURPLE':
				return `+${s.spins}`;
			case 'GOLDEN':
				return `+${s.opened}`;
			case 'GREEN':
			case 'PRISM':
				return `×${s.mult}`;
			case 'SCATTER':
				return 'S';
		}
	});

	// souls that have a picture (assets.ts `soul.<ORB>` and its glow `soul.<ORB>.glow`); every soul has
	// one now, so the drawn disc and the code-drawn black hole only show if a picture goes missing
	const ART = new Set<HeldSoul['orb']>([
		'BLUE',
		'GREEN',
		'PURPLE',
		'GOLDEN',
		'PRISM',
		'SCATTER',
		'BLACK',
	]);
	void hasDropInArt; // a drop-in soul_black (dropInArt.ts) still replaces the Black Soul's picture
	const hasArt = $derived(ART.has(props.soul.orb));

	const D = SYMBOL_SIZE * 0.84;
	const look = $derived(LOOK[props.soul.orb]);
	// value-weighted drama: small Blue Souls (under 1x the bet) pop in quietly, big ones (20x and up)
	// drop slowly from above and land with a flash, so players learn to watch for them.
	// Amounts are in hundredths of the bet (100 = 1x).
	const BIG = 2000;
	const SMALL = 100;
	const tier = $derived(
		props.soul.orb !== 'BLUE'
			? 'mid'
			: (props.soul.value ?? 0) >= BIG
				? 'big'
				: (props.soul.value ?? 0) < SMALL
					? 'small'
					: 'mid',
	);
	// Souls float in from a random direction (they are spirits, not falling symbols): a curved glide
	// that fades in, then a small settle. Small Blue Souls (under 1x) come from close by and quickly;
	// big ones (20x and up) come from far off, slowly, and land with a flash. Scatters held at the
	// start of a feature are already on the board, so they just appear.
	const scale = new Tween(0, { duration: 260, easing: backOut });
	const glide = new Tween(1, { duration: 0 }); // 1 = at the start of the path, 0 = on its cell
	const flash = new Tween(0, { duration: 0 });
	const angle = Math.random() * Math.PI * 2;
	const bend = (Math.random() < 0.5 ? -1 : 1) * (0.25 + Math.random() * 0.35); // how much the path curves
	const FLIGHT = {
		small: { cells: 2.2, ms: 260 },
		mid: { cells: 3.4, ms: 420 },
		big: { cells: 5.5, ms: 800 },
	} as const;
	let reach = $state(0); // how far away it starts, in board units
	const at = (t: number) => {
		const along = reach * t;
		const side = reach * bend * Math.sin(Math.PI * t); // the arc: zero at both ends
		return {
			x: Math.cos(angle) * along - Math.sin(angle) * side,
			y: Math.sin(angle) * along + Math.cos(angle) * side,
		};
	};
	const offset = $derived(at(glide.current));
	// small effects: a fading trail behind the soul as it glides, and a ripple on its cell as it lands
	const ripple = new Tween(0, { duration: 0 });
	const TRAIL = [0.05, 0.1, 0.16, 0.23];
	// the sparks thrown off as it lands (more and further for bigger souls)
	const SPARKS = Array.from({ length: 10 }, (_, i) => ({
		a: (i / 10) * Math.PI * 2 + Math.random() * 0.5,
		reach: 0.7 + Math.random() * 0.6,
		size: 0.12 + Math.random() * 0.1,
	}));
	onMount(() => {
		if (props.soul.orb === 'SCATTER') return void scale.set(1);
		const flight = FLIGHT[tier];
		reach = SYMBOL_SIZE * flight.cells;
		scale.set(tier === 'big' ? 1.35 : 0.7, { duration: 0 });
		glide.set(0, { duration: flight.ms, easing: cubicOut }).then(() => {
			ripple.set(1, { duration: 0 });
			void ripple.set(0, { duration: tier === 'small' ? 320 : 520, easing: cubicOut });
			if (tier !== 'big') return scale.set(1, { duration: 160, easing: backOut });
			flash.set(1, { duration: 0 });
			void flash.set(0, { duration: 700, easing: cubicOut });
			return scale.set(1, { duration: 300, easing: backOut });
		});
	});
	// The Black Soul is a black hole, drawn in code: a dark core with a bright rim, streaks of light
	// spiralling into it, and its banked amount glowing gently in the centre.
	const isHole = $derived(props.soul.orb === 'BLACK' && !hasArt);
	let now = $state(0);
	onMount(() => {
		let frame = requestAnimationFrame(function tick(t) {
			now = t;
			frame = requestAnimationFrame(tick);
		});
		return () => cancelAnimationFrame(frame);
	});
	const breath = $derived(0.5 + 0.5 * Math.sin(now / 900)); // the number's slow glow, 0 to 1
	const drawHole = (g: any) => {
		const R = D * 0.78; // outer reach of the light
		const core = D * 0.4;
		// the dim halo of bent light
		for (let i = 0; i < 5; i++)
			g.circle(0, 0, R * (1 - i * 0.12)).fill({ color: 0x7a3cff, alpha: 0.09 });
		// streaks spiralling inward: each arc turns, and sits closer in the further round it is
		const STREAKS = 9;
		for (let i = 0; i < STREAKS; i++) {
			const speed = 0.0009 + (i % 3) * 0.0004;
			const a0 = now * speed + (i * Math.PI * 2) / STREAKS;
			const fall = (now * 0.00012 + i / STREAKS) % 1; // 0 = far out, 1 = at the core
			const r = R - (R - core * 1.05) * fall;
			const color = i % 3 === 0 ? 0xffd9a0 : i % 3 === 1 ? 0xb48cff : 0xff7a5a;
			g.arc(0, 0, r, a0, a0 + 0.9 + 0.6 * fall).stroke({
				color,
				alpha: 0.75 * Math.sin(Math.PI * fall),
				width: 1.6 + 2.4 * (1 - fall),
			});
		}
		// the core, and the thin bright ring around it
		g.circle(0, 0, core).fill({ color: 0x000000, alpha: 1 });
		g.circle(0, 0, core).stroke({ color: 0xffe6c0, alpha: 0.8 + 0.2 * breath, width: 2.2 });
		g.circle(0, 0, core * 1.12).stroke({ color: 0xff9a5a, alpha: 0.25, width: 2.5 });
		// the soft light behind the number
		g.circle(0, 0, core * 0.8).fill({ color: 0xc9a6ff, alpha: 0.08 + 0.14 * breath });
	};

	// The two layers move apart, so the soul looks alive: the glow breathes, flickers and turns slowly
	// behind; the soul floats on top. Each soul has its own manner (MOTION). `phase` keeps a board full
	// of souls from moving in step.
	const phase = Math.random() * 10000;
	const MOTION: Record<HeldSoul['orb'], { turn: number; bob: number; sway: number; breathe: number }> = {
		BLUE: { turn: 0.00018, bob: 0.035, sway: 0.04, breathe: 0.05 },
		GREEN: { turn: 0.00028, bob: 0.03, sway: 0.05, breathe: 0.07 }, // the boost: livelier
		PURPLE: { turn: 0.00015, bob: 0.025, sway: 0.13, breathe: 0.05 }, // the hourglass rocks
		GOLDEN: { turn: 0.0004, bob: 0.03, sway: 0.03, breathe: 0.08 }, // the sun: turns and blazes
		PRISM: { turn: 0.00022, bob: 0.04, sway: 0.04, breathe: 0.06 },
		BLACK: { turn: -0.0006, bob: 0.02, sway: 0.03, breathe: 0.04 }, // a swirl drawing inward
		SCATTER: { turn: 0.00025, bob: 0, sway: 0, breathe: 0.09 }, // the ring stays put; its light pulses
	};
	const m = $derived(MOTION[props.soul.orb]);
	const t = $derived(now + phase);
	const glowBreath = $derived(1 + m.breathe * Math.sin(t / 650) + 0.02 * Math.sin(t / 170));
	const glowAlpha = $derived(0.5 + 0.18 * Math.sin(t / 420) + 0.06 * Math.sin(t / 97));
	// PRISM: its glow runs through the colours
	const prismTint = $derived.by(() => {
		if (props.soul.orb !== 'PRISM' && !(props.soul.orb === 'BLUE' && (props.soul.value ?? 0) >= 2000))
			return 0xffffff;
		const h = (t / 2400) % 1;
		const c = (o: number) => Math.round(200 + 55 * Math.sin(2 * Math.PI * (h + o)));
		return (c(0) << 16) | (c(1 / 3) << 8) | c(2 / 3);
	});

	// Blue Souls by value: the higher the value, the hotter the colour of its figure's heart and its
	// flame (white, green, gold, red, purple, then prism). Values are in hundredths of the bet, so
	// 100 = 1x: under 1x white ... 20x and up prism. A value_up moves the soul up live.
	const SOUL_TIERS = [100, 200, 500, 1000, 2000]; // the lower edge of tiers 1 to 5
	const TIER_HEART = [0xffffff, 0x5dff9a, 0xffc23a, 0xff3355, 0xb25cff, 0xffffff];
	const tier6 = $derived(
		SOUL_TIERS.filter((edge) => (props.soul.value ?? 0) >= edge).length,
	);
	// a man or a woman, chosen when the soul appears
	const sex = Math.random() < 0.5 ? 'm' : 'f';
	// souls drawn as a standing figure in front of a flame (the rest are a single picture)
	const figure = $derived(
		props.soul.orb === 'BLUE'
			? { body: `soul.tier.${tier6}.${sex}`, glow: `soul.tier.${tier6}.glow`, heart: TIER_HEART[tier6] }
			: props.soul.orb === 'GREEN' || props.soul.orb === 'GOLDEN'
				? {
						body: `soul.${props.soul.orb}.${sex}`,
						glow: `soul.${props.soul.orb}.glow`,
						heart: props.soul.orb === 'GREEN' ? 0x5dff9a : 0xffc23a,
					}
				: undefined,
	);
	const heartBeat = $derived(0.55 + 0.45 * Math.pow(Math.max(0, Math.sin(t / 380)), 6));

	// activate: a quick swell whenever `pulse` changes (Green boost, Prism, value_up), and the glow flares
	const flare = new Tween(0, { duration: 0 });
	$effect(() => {
		if (!props.pulse) return;
		scale.set(1.25, { duration: 110 }).then(() => scale.set(1, { duration: 180 }));
		flare.set(1, { duration: 90 }).then(() => flare.set(0, { duration: 600, easing: cubicOut }));
	});
</script>

{#if flash.current > 0.02}
	<Container x={props.x} y={props.y}>
		<Circle
			anchor={0.5}
			diameter={D * (1 + 1.6 * (1 - flash.current))}
			backgroundColor={0xffffff}
			backgroundAlpha={0.55 * flash.current}
			borderColor={0x9fd8ff}
			borderWidth={3}
		/>
	</Container>
{/if}
{#if glide.current > 0.02 && reach}
	<Graphics
		x={props.x}
		y={props.y}
		draw={(g) => {
			TRAIL.forEach((lag, i) => {
				const t = Math.min(1, glide.current + lag);
				const p = at(t);
				const fade = (1 - t) * (1 - i / TRAIL.length);
				g.circle(p.x, p.y, D * (0.16 - i * 0.03)).fill({ color: look.edge, alpha: 0.5 * fade });
			});
		}}
	/>
{/if}
{#if ripple.current > 0.02}
	{@const k = 1 - ripple.current}
	{@const far = tier === 'big' ? 1.6 : tier === 'small' ? 0.8 : 1.1}
	{#each tier === 'small' ? SPARKS.slice(0, 5) : SPARKS as sp}
		<Sprite
			key="angel.burst"
			anchor={0.5}
			x={props.x + Math.cos(sp.a) * D * (0.4 + sp.reach * far * k)}
			y={props.y + Math.sin(sp.a) * D * (0.4 + sp.reach * far * k)}
			width={D * sp.size * (1 - 0.5 * k)}
			height={D * sp.size * (1 - 0.5 * k)}
			rotation={k * 3}
			tint={figure?.heart ?? look.edge}
			alpha={ripple.current}
			blendMode="add"
		/>
	{/each}
	<Graphics
		x={props.x}
		y={props.y}
		draw={(g) => {
			const k = 1 - ripple.current;
			g.circle(0, 0, D * (0.5 + 0.55 * k)).stroke({
				color: look.edge,
				alpha: 0.75 * ripple.current,
				width: 1 + 2.5 * ripple.current,
			});
		}}
	/>
{/if}
<Container
	x={props.x + offset.x}
	y={props.y + offset.y}
	rotation={getContext().stateGameDerived.uprightTurn()}
	scale={scale.current}
	alpha={Math.min(1, (1 - glide.current) * 2.5)}
>
	{#if tier === 'big'}
		<Circle anchor={0.5} diameter={D * 1.3} backgroundColor={0x7fc8ff} backgroundAlpha={0.25} />
	{/if}
	{#if isHole}
		<Graphics draw={drawHole} />
	{:else if hasArt}
		<Sprite
			anchor={0.5}
			key={figure?.glow ?? `soul.${props.soul.orb}.glow`}
			width={D * 1.45 * glowBreath * (1 + 0.45 * flare.current)}
			height={D * 1.45 * glowBreath * (1 + 0.45 * flare.current)}
			rotation={t * m.turn}
			alpha={Math.min(1, glowAlpha + 0.5 * flare.current)}
			tint={prismTint}
			blendMode="add"
		/>
		{#if figure}
			<!-- the figure floats in its flame; its heart beats in the tier's colour -->
			<Container y={D * m.bob * Math.sin(t / 700)} rotation={m.sway * Math.sin(t / 1100)}>
				<Sprite
					anchor={0.5}
					key={figure.body}
					width={D * 0.62 * (1 + 0.015 * Math.sin(t / 650))}
					height={D * 1.24 * (1 + 0.015 * Math.sin(t / 650))}
				/>
				<Sprite
					key="angel.burst"
					anchor={0.5}
					y={-D * 1.24 * 0.24}
					width={D * 0.42 * heartBeat * (1 + flare.current)}
					height={D * 0.42 * heartBeat * (1 + flare.current)}
					rotation={t * 0.0006}
					tint={tier6 === 5 && props.soul.orb === 'BLUE' ? prismTint : figure.heart}
					alpha={0.85}
					blendMode="add"
				/>
			</Container>
		{:else if props.soul.orb === 'SCATTER'}
			<!-- the Scatter: the ring holds still, its soul turns slowly and breathes inside it -->
			<Sprite anchor={0.5} key="fx.scatter.ring" width={D * 1.18} height={D * 1.18} />
			<Sprite
				anchor={0.5}
				key="fx.scatter.soul"
				rotation={t * 0.0005}
				width={D * 1.18 * (1 + 0.05 * Math.sin(t / 520) + 0.2 * flare.current)}
				height={D * 1.18 * (1 + 0.05 * Math.sin(t / 520) + 0.2 * flare.current)}
			/>
		{:else}
			<Sprite
				anchor={0.5}
				key={`soul.${props.soul.orb}`}
				y={D * m.bob * Math.sin(t / 700)}
				rotation={m.sway * Math.sin(t / 1100)}
				width={D * 1.18 * (1 + 0.015 * Math.sin(t / 650))}
				height={D * 1.18 * (1 + 0.015 * Math.sin(t / 650))}
			/>
		{/if}
	{:else}
		<Circle
			anchor={0.5}
			diameter={D}
			backgroundColor={look.fill}
			borderColor={look.edge}
			borderWidth={2.5}
		/>
	{/if}
	{#if props.soul.orb === 'PURPLE' && !hasArt}
		<!-- the Hourglass Soul: it buys time -->
		<Graphics
			draw={(g) => {
				const w = D * 0.3,
					h = D * 0.26,
					y0 = -D * 0.12;
				g.moveTo(-w, y0 - h)
					.lineTo(w, y0 - h)
					.lineTo(0, y0)
					.closePath()
					.fill({ color: 0xffe39a, alpha: 0.9 });
				g.moveTo(0, y0)
					.lineTo(w, y0 + h)
					.lineTo(-w, y0 + h)
					.closePath()
					.fill({ color: 0xffe39a, alpha: 0.35 });
				g.moveTo(-w, y0 - h)
					.lineTo(w, y0 - h)
					.lineTo(-w, y0 + h)
					.lineTo(w, y0 + h)
					.closePath()
					.stroke({ color: 0xffd54a, width: 1.5 });
				g.moveTo(-w * 1.15, y0 - h)
					.lineTo(w * 1.15, y0 - h)
					.stroke({ color: 0xffd54a, width: 2.5 });
				g.moveTo(-w * 1.15, y0 + h)
					.lineTo(w * 1.15, y0 + h)
					.stroke({ color: 0xffd54a, width: 2.5 });
			}}
		/>
	{/if}
	{#if props.soul.orb === 'PRISM' && !hasArt}
		<Circle
			anchor={0.5}
			diameter={D * 0.62}
			backgroundColor={0xffffff}
			backgroundAlpha={0}
			borderColor={0x59d4ff}
			borderWidth={2}
		/>
	{/if}
	<Text
		anchor={0.5}
		y={props.soul.orb === 'SCATTER' || isHole
			? 0
			: figure
				? D * 0.4
				: props.soul.orb === 'PURPLE'
					? D * 0.31
					: D * 0.2}
		alpha={isHole ? 0.88 + 0.12 * breath : 1}
		text={hasArt && props.soul.orb === 'SCATTER' ? '' : label}
		style={{
			fill: isHole ? 0xffffff : hasArt ? 0xffffff : look.ink,
			stroke: hasArt ? { color: 0x0a0614, width: 4 } : undefined,
			dropShadow: isHole
				? { color: 0xc9a6ff, blur: 4 + 5 * breath, distance: 0, alpha: 1 }
				: undefined,
			fontSize:
				props.soul.orb === 'SCATTER'
					? D * 0.5
					: isHole
						? D * 0.25
						: props.soul.orb === 'PURPLE'
							? D * 0.26
							: D * 0.32,
			fontWeight: '800',
			fontFamily: TEXT_FONT,
		}}
	/>
</Container>
