<script lang="ts">
	// A painted symbol (a still picture). A picture has no animation of its own, so its moments are
	// played here. Landing: a small squash. Winning, by symbol (symbolFx.ts):
	//   J Q K A   flip like a coin and come down as their Heaven or Hell letter, by the zone they won in
	//   books     hop and fall open (closed, half open, flat open): sparkles rise from the heaven book,
	//             embers from the hell book; they stay open until they burst
	//   spear, trident   pull back and stab, with a flash at the point
	//   Angel, Demon     their light bursts behind them, their wings beat and they grin
	//   Scatter   its soul swells and swirls inside the ring, and the ring rings
	// Bursting (every symbol, after its win): a flash, then the picture breaks into shards that fly out,
	// spin and fade (cut from the symbol's own picture, so it shatters as itself).
	// Turbo and a tap to finish play everything short.
	import { Tween } from 'svelte/motion';
	import { cubicOut, cubicIn, backOut, quadInOut } from 'svelte/easing';
	import * as PIXI from 'pixi.js';
	import { BaseSprite, Container, Sprite, getContextApp } from 'pixi-svelte';
	import { stateBet } from 'state-shared';

	import { getSymbolInfo } from '../game/utils';
	import { SYMBOL_SIZE } from '../game/constants';
	import { isSkipping } from '../game/skip';
	import { fxKindOf, fxLight, royalSide, zoneAt, WING_ROOTS } from '../game/symbolFx';
	import { SPARKS, FEATHERS, emberAt } from '../game/particles';
	import { soulSfx } from '../game/soulSfx';
	import type { SymbolState } from '../game/types';

	type Props = {
		x?: number;
		y?: number;
		symbolInfo: ReturnType<typeof getSymbolInfo>;
		state?: SymbolState;
		reel?: number;
		boardY?: number;
		oncomplete?: () => void;
	};

	const props: Props = $props();

	const symbol = $derived(String(props.symbolInfo.assetKey).replace(/^symbol\./, ''));
	const kind = $derived(fxKindOf(symbol));
	const W = $derived(SYMBOL_SIZE * props.symbolInfo.sizeRatios.width);
	const H = $derived(SYMBOL_SIZE * props.symbolInfo.sizeRatios.height);

	const quick = () => stateBet.isTurbo || isSkipping();
	const ms = (n: number) => (quick() ? Math.round(n * 0.35) : n);
	const wait = (n: number) => new Promise((r) => setTimeout(r, ms(n)));

	// shared motion: overall size, a horizontal squash (coin flip, book opening), a lift, a tilt
	const scale = new Tween(1, { duration: 0 });
	const squashX = new Tween(1, { duration: 0 });
	const lift = new Tween(0, { duration: 0 }); // in cells, up is negative
	const tilt = new Tween(0, { duration: 0 });

	// the light behind the Angel and the Demon (and the books and royals): angel.burst, tinted
	const glow = new Tween(0, { duration: 0 });
	const spin = new Tween(0, { duration: 0 });
	const isAngel = $derived(symbol === 'H1');
	const isDemon = $derived(symbol === 'H2');
	const glowTint = $derived(isDemon ? 0xff3b1a : (fxLight[symbol] ?? 0xffffff));

	// what the symbol has turned into (a royal's Heaven/Hell letter) and the smile on top
	let face = $state<string | undefined>(undefined);
	const smile = new Tween(0, { duration: 0 });
	// the Angel's and the Demon's wings: how far they are raised (radians, + = up, mirrored per side)
	const flap = new Tween(0, { duration: 0 });
	// the Scatter: its soul's swell and turn
	const soulSwell = new Tween(0, { duration: 0 });
	const soulTurn = new Tween(0, { duration: 0 });
	// the stab's light trail: 0 -> 1 as it shoots up and fades
	const streak = new Tween(0, { duration: 0 });

	// the burst: the picture cut into a 3 x 3 of shards (sub-textures of the same picture) that fly apart
	const app = getContextApp();
	const shatter = new Tween(0, { duration: 0 });
	type Shard = { tex: PIXI.Texture; x: number; y: number; w: number; h: number; dx: number; dy: number; spin: number };
	let shards = $state<Shard[]>([]);
	const makeShards = (): Shard[] => {
		const key = face ?? props.symbolInfo.assetKey;
		const base = app.stateApp.loadedAssets?.[key] as PIXI.Texture | undefined;
		if (!base || base === PIXI.Texture.EMPTY || !base.source) return [];
		const N = 3;
		const f = base.frame;
		const SW = W * faceSize;
		const SH = H * faceSize;
		const out: Shard[] = [];
		for (let i = 0; i < N; i++)
			for (let j = 0; j < N; j++) {
				const tex = new PIXI.Texture({
					source: base.source,
					frame: new PIXI.Rectangle(f.x + (f.width * i) / N, f.y + (f.height * j) / N, f.width / N, f.height / N),
				});
				const x = ((i + 0.5) / N - 0.5) * SW;
				const y = ((j + 0.5) / N - 0.5) * SH;
				const len = Math.hypot(x, y) || 1;
				const push = 0.55 + Math.random() * 0.5;
				out.push({
					tex,
					x,
					y,
					w: SW / N,
					h: SH / N,
					dx: (x / len) * push + (Math.random() - 0.5) * 0.35,
					dy: (y / len) * push + (Math.random() - 0.5) * 0.35 - 0.15,
					spin: (Math.random() - 0.5) * 4,
				});
			}
		return out;
	};
	const burstApart = async () => {
		shards = makeShards();
		glow.set(0.85, { duration: 0 });
		void glow.set(0, { duration: ms(320), easing: cubicOut });
		shatter.set(0, { duration: 0 });
		await shatter.set(1, { duration: ms(360), easing: cubicOut });
		for (const s of shards) s.tex.destroy(false);
		shards = [];
	};

	// the stab's flash at the point, and the particles of a win (Jessica's particle sheet, particles.ts):
	// gold sparkles rise from the heaven book, embers rise and cool to ash from the hell book and the
	// Demon, feathers fall from the Angel's wings
	const flash = new Tween(0, { duration: 0 });
	const motes = new Tween(0, { duration: 0 });
	const MOTES = Array.from({ length: 12 }, (_, i) => ({
		x: (Math.random() - 0.5) * 1.1, // across the open pages, in cells
		rise: 0.7 + Math.random() * 0.8,
		drift: (Math.random() - 0.5) * 0.35,
		size: 0.1 + Math.random() * 0.12,
		twinkle: 6 + Math.random() * 10,
		delay: (i / 12) * 0.45,
		i,
		rock: 0.4 + Math.random() * 0.5, // a feather's swing
	}));
	// a book's open frames are drawn on a canvas 1.5 times the closed book's (symbolFx.ts)
	const faceSize = $derived(face?.startsWith('fx.book.') ? 1.5 : 1);

	const burst = async (hold: number, to = 0.9) => {
		spin.set(0, { duration: 0 });
		spin.set(1.2, { duration: ms(hold + 600), easing: cubicOut });
		await glow.set(to, { duration: ms(140), easing: cubicOut });
		await wait(hold);
		await glow.set(0, { duration: ms(380) });
	};

	const pulse = async (times = 2) => {
		for (let i = 0; i < (quick() ? 1 : times); i++) {
			await scale.set(1.14, { duration: ms(200), easing: cubicOut });
			await scale.set(1, { duration: ms(200), easing: cubicOut });
		}
	};

	const royal = async () => {
		const side = royalSide(zoneAt(props.boardY), props.reel);
		await scale.set(1.12, { duration: ms(140), easing: cubicOut });
		await squashX.set(0, { duration: ms(150), easing: cubicIn }); // edge on
		face = `fx.royal.${symbol}.${side}`;
		glow.set(0.7, { duration: 0 });
		void glow.set(0, { duration: ms(500), easing: cubicOut });
		await squashX.set(1, { duration: ms(190), easing: backOut });
		await scale.set(1, { duration: ms(160), easing: cubicOut });
		await pulse(1);
	};

	const book = async () => {
		// a hop; the cover swings (half open); it lands flat open with a flash and the motes rise
		await lift.set(-0.12, { duration: ms(150), easing: cubicOut });
		face = `fx.book.${symbol}.half`;
		await wait(110);
		face = `fx.book.${symbol}.open`;
		void lift.set(0, { duration: ms(220), easing: backOut });
		scale.set(0.92, { duration: 0 });
		void scale.set(1, { duration: ms(260), easing: backOut });
		void burst(380, 0.75);
		motes.set(0, { duration: 0 });
		await motes.set(1, { duration: ms(1000) });
	};

	const stab = async () => {
		// pull down and back, drive up point first, flash, shake, settle
		await Promise.all([
			lift.set(0.14, { duration: ms(200), easing: quadInOut }),
			scale.set(0.94, { duration: ms(200), easing: quadInOut }),
			tilt.set(-0.08, { duration: ms(200), easing: quadInOut }),
		]);
		await Promise.all([
			lift.set(-0.24, { duration: ms(90), easing: cubicIn }),
			scale.set(1.16, { duration: ms(90), easing: cubicIn }),
			tilt.set(0.03, { duration: ms(90), easing: cubicIn }),
		]);
		flash.set(1, { duration: 0 });
		void flash.set(0, { duration: ms(360), easing: cubicOut });
		streak.set(0, { duration: 0 });
		void streak.set(1, { duration: ms(420), easing: cubicOut });
		for (const t of [0.05, -0.04, 0.02, 0]) await tilt.set(t, { duration: ms(45) });
		await wait(120);
		await Promise.all([
			lift.set(0, { duration: ms(240), easing: backOut }),
			scale.set(1, { duration: ms(240), easing: backOut }),
		]);
	};

	const beat = async () => {
		// two strong beats and a settle: up fast, down a little past rest, up again, home
		for (const [to, d] of [
			[0.42, 150],
			[-0.12, 130],
			[0.34, 140],
			[-0.08, 120],
			[0, 220],
		] as const)
			await flap.set(to, { duration: ms(d), easing: to > 0 ? cubicOut : quadInOut });
	};
	const grin = async () => {
		void burst(450);
		void beat();
		motes.set(0, { duration: 0 });
		void motes.set(1, { duration: ms(1500) });
		await scale.set(1.1, { duration: ms(160), easing: cubicOut });
		await smile.set(1, { duration: ms(220), easing: cubicOut });
		await scale.set(1, { duration: ms(200), easing: cubicOut });
		await pulse(1);
	};

	const scatter = async () => {
		// the soul swells and spins in its ring, the light bursts behind
		void burst(420, 0.8);
		soulTurn.set(0, { duration: 0 });
		void soulTurn.set(Math.PI * 2, { duration: ms(900), easing: cubicOut });
		await soulSwell.set(1, { duration: ms(200), easing: backOut });
		await tilt.set(0.05, { duration: ms(60) });
		for (const t of [-0.04, 0.025, 0]) await tilt.set(t, { duration: ms(60) });
		await soulSwell.set(0, { duration: ms(360), easing: cubicOut });
		await pulse(1);
	};

	const settle = async () => {
		await scale.set(0.9, { duration: 0 });
		await scale.set(1, { duration: ms(220), easing: backOut });
	};

	const reset = () => {
		for (const t of [squashX, scale]) t.set(1, { duration: 0 });
		for (const t of [lift, tilt, glow, smile, flash, motes, flap, soulSwell, soulTurn, streak, shatter])
			t.set(0, { duration: 0 });
		face = undefined;
	};

	// each new state plays its moment, then says it is done
	$effect(() => {
		props.symbolInfo;
		const state = props.state;
		const done = props.oncomplete;
		if (state === 'win') {
			const play =
				kind === 'royal'
					? royal
					: kind === 'book'
						? book
						: kind === 'stab'
							? stab
							: kind === 'smile'
								? grin
								: kind === 'scatter'
									? scatter
									: () => pulse(2);
			void play().then(() => done?.());
		} else if (state === 'land') {
			reset();
			soulSfx('symbol_land', 0.55);
			if (kind === 'smile') {
				void burst(60);
				flap.set(0.18, { duration: ms(110), easing: cubicOut }).then(() =>
					flap.set(0, { duration: ms(240), easing: backOut }),
				);
			}
			if (kind === 'scatter')
				soulSwell
					.set(0.6, { duration: ms(120), easing: cubicOut })
					.then(() => soulSwell.set(0, { duration: ms(300) }));
			void settle().then(() => done?.());
		} else if (state === 'explosion') {
			// it bursts: a flash, then the shards fly
			soulSfx('symbol_burst', 0.75);
			void burstApart().then(() => done?.());
		} else if (state === 'postWinStatic') {
			// keep what it turned into until it bursts
			done?.();
		} else {
			reset();
			done?.();
		}
	});

	const tipY = $derived(-H * 0.46); // the point of the spear / trident
</script>

<!-- always present (hidden when unused) so it stays behind the picture -->
<Sprite
	key="angel.burst"
	anchor={0.5}
	x={props.x}
	y={props.y}
	width={SYMBOL_SIZE * 1.9}
	height={SYMBOL_SIZE * 1.9}
	rotation={isDemon ? -spin.current : spin.current}
	tint={glowTint}
	alpha={glow.current}
	visible={(shards.length > 0 || (kind !== 'stab' && kind !== 'plain')) && glow.current > 0.01}
	blendMode="add"
/>
<Container
	x={props.x}
	y={(props.y ?? 0) + lift.current * SYMBOL_SIZE}
	rotation={tilt.current}
	visible={shards.length === 0}
>
	<Container scale={{ x: scale.current * squashX.current, y: scale.current }}>
		{#if kind === 'smile'}
			<!-- the Angel / the Demon in parts: wings behind (they beat from the shoulder), the bust, the grin -->
			{@const roots = WING_ROOTS[symbol as 'H1' | 'H2']}
			{#each [['L', 1], ['R', -1]] as const as [side, dir]}
				{@const r = roots[side]}
				<Sprite
					key={`rig.${symbol}.wing${side}`}
					anchor={{ x: r.x / 512, y: r.y / 512 }}
					x={(r.x / 512 - 0.5) * W}
					y={(r.y / 512 - 0.5) * H}
					rotation={dir * flap.current}
					width={W}
					height={H}
				/>
			{/each}
			<Sprite anchor={0.5} key={`rig.${symbol}.bust`} width={W} height={H} />
			{#if smile.current > 0.01}
				<Sprite anchor={0.5} key={`rig.${symbol}.grin`} width={W} height={H} alpha={smile.current} />
			{/if}
		{:else if kind === 'scatter'}
			<!-- the Scatter in two layers: the ring, and its soul swelling and turning inside it -->
			<Sprite anchor={0.5} key="fx.scatter.ring" width={W} height={H} />
			<Sprite
				anchor={0.5}
				key="fx.scatter.soul"
				rotation={soulTurn.current}
				width={W * (1 + 0.22 * soulSwell.current)}
				height={H * (1 + 0.22 * soulSwell.current)}
			/>
		{:else}
			<Sprite
				anchor={0.5}
				key={face ?? props.symbolInfo.assetKey}
				width={W * faceSize}
				height={H * faceSize}
			/>
		{/if}
	</Container>
	{#if kind === 'stab' && streak.current > 0.001 && streak.current < 0.999}
		<!-- the light trail: shoots up past the point and fades (painted pointing right: turned to point up) -->
		<Sprite
			key={`fx.streak.${symbol}`}
			anchor={{ x: 0.92, y: 0.5 }}
			y={tipY - H * 0.5 * streak.current}
			rotation={-Math.PI / 2}
			width={H * 1.5}
			height={H * 0.45}
			alpha={streak.current < 0.3 ? streak.current / 0.3 : 1 - (streak.current - 0.3) / 0.7}
			tint={symbol === 'M1' ? 0xffa27a : 0xffffff}
			blendMode="add"
		/>
	{/if}
	{#if kind === 'stab' && flash.current > 0.01}
		<Sprite
			key="angel.burst"
			anchor={0.5}
			y={tipY}
			width={SYMBOL_SIZE * (0.5 + 0.9 * (1 - flash.current))}
			height={SYMBOL_SIZE * (0.5 + 0.9 * (1 - flash.current))}
			tint={fxLight[symbol] ?? 0xffffff}
			alpha={flash.current}
			blendMode="add"
		/>
	{/if}
</Container>
{#if (kind === 'book' || kind === 'smile') && motes.current > 0.001 && motes.current < 0.999}
	<Container x={props.x} y={props.y}>
		{#each MOTES as p}
			{@const t = Math.max(0, Math.min(1, (motes.current - p.delay) / (1 - p.delay)))}
			{@const fade = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85}
			{#if t > 0 && t < 1}
				{#if symbol === 'H1'}
					<!-- feathers shaken from the wings: thrown out sideways, then falling and rocking -->
					<Sprite
						key={FEATHERS[p.i % FEATHERS.length]}
						anchor={0.5}
						x={(p.x * 0.5 + Math.sign(p.x || 1) * (0.25 + 0.35 * t)) * SYMBOL_SIZE}
						y={(-0.15 - 0.25 * Math.sin(t * Math.PI * 0.6) + 0.55 * t * t) * SYMBOL_SIZE}
						width={SYMBOL_SIZE * (p.size + 0.08)}
						height={SYMBOL_SIZE * (p.size + 0.08)}
						rotation={Math.sin(t * 7 + p.i) * p.rock}
						alpha={fade}
					/>
				{:else if symbol === 'L1'}
					<!-- gold sparkles rising from the pages, twinkling -->
					<Sprite
						key={SPARKS[p.i % SPARKS.length]}
						anchor={0.5}
						x={(p.x + p.drift * t) * SYMBOL_SIZE}
						y={(-0.05 - p.rise * t) * SYMBOL_SIZE}
						width={SYMBOL_SIZE * p.size * 1.6 * (0.75 + 0.25 * Math.sin(t * p.twinkle))}
						height={SYMBOL_SIZE * p.size * 1.6 * (0.75 + 0.25 * Math.sin(t * p.twinkle))}
						alpha={fade}
						blendMode="add"
					/>
				{:else}
					<!-- embers (the hell book, the Demon): rise, turn, cool to ash -->
					{@const e = emberAt(t)}
					<Sprite
						key={e.key}
						anchor={0.5}
						x={(p.x + p.drift * t) * SYMBOL_SIZE}
						y={((kind === 'smile' ? -0.2 : -0.05) - p.rise * t) * SYMBOL_SIZE}
						width={SYMBOL_SIZE * p.size * 1.2}
						height={SYMBOL_SIZE * p.size * 1.2}
						rotation={t * 3}
						alpha={fade * (e.glowing ? 1 : 0.7)}
						blendMode={e.glowing ? 'add' : 'normal'}
					/>
				{/if}
			{/if}
		{/each}
	</Container>
{/if}
{#if shards.length}
	<!-- the burst: the shards fly out from the centre, spinning, shrinking and fading -->
	<Container x={props.x} y={props.y}>
		{#each shards as s}
			{@const t = shatter.current}
			<BaseSprite
				texture={s.tex}
				anchor={0.5}
				x={s.x + s.dx * SYMBOL_SIZE * 0.9 * t}
				y={s.y + s.dy * SYMBOL_SIZE * 0.9 * t + SYMBOL_SIZE * 0.35 * t * t}
				rotation={s.spin * t}
				width={s.w * (1 - 0.35 * t)}
				height={s.h * (1 - 0.35 * t)}
				alpha={t < 0.45 ? 1 : 1 - (t - 0.45) / 0.55}
			/>
		{/each}
	</Container>
{/if}
