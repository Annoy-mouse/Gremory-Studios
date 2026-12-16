<script lang="ts" module>
	import type { MathPosition } from '../game/soulBoard';

	// Revision 7's base-game moments, drawn over the board cells (the book handlers await them).
	export type EmitterEventBaseMoments =
		// the Soul Fall: a soul drops down one column, cell by cell, hesitates over the Earth row,
		// then stops in Heaven (Mercy) or falls through into Hell (Claim)
		| {
				type: 'soulFallDrop';
				path: MathPosition[];
				outcome: 'mercy' | 'claim';
				changed: MathPosition[];
		  }
		// the Rift: the Earth row tears open and its symbols are copied up and down
		| { type: 'riftTear'; row: number; columns: number[]; copied: MathPosition[] }
		// a burst on cells: the Scales' Blessing wilds landing, a Claim's wilds, a Mercy's upgrades
		| { type: 'cellBursts'; positions: MathPosition[]; side: 'heaven' | 'hell' }
		// a dead spin's near miss: these cells glow softly, one short of a win
		| { type: 'nearMissGlow'; groups: MathPosition[][] };
</script>

<script lang="ts">
	import { Container, Sprite } from 'pixi-svelte';
	import { stateBet } from 'state-shared';

	import { getContext } from '../game/context';
	import { SYMBOL_SIZE } from '../game/constants';
	import { getSymbolX } from '../game/utils';
	import { EARTH_ROW } from '../game/soulBoard';
	import { isSkipping } from '../game/skip';
	import { soulSfx } from '../game/soulSfx';

	const context = getContext();
	const S = SYMBOL_SIZE;
	const cx = (col: number) => getSymbolX(col);
	const cy = (row: number) => (row + 0.5) * S;
	const fast = () => stateBet.isTurbo || isSkipping();
	const GOLD = 0xffe9a8;
	const EMBER = 0xff5a1a;

	let now = $state(performance.now());
	let frames = 0;
	const tick = () => {
		now = performance.now();
		if (frames > 0) requestAnimationFrame(tick);
	};
	/** keep the clock running for ms */
	const run = (ms: number) =>
		new Promise<void>((done) => {
			frames++;
			if (frames === 1) requestAnimationFrame(tick);
			setTimeout(() => {
				frames--;
				done();
			}, ms);
		});

	// --- the falling soul ------------------------------------------------------------------------
	type Key = { t: number; row: number };
	let fall = $state<{
		col: number;
		keys: Key[];
		start: number;
		hesitate: { from: number; to: number } | null;
		outcome: 'mercy' | 'claim';
		decided: number; // when the outcome shows (gold or red)
		end: number;
	} | null>(null);

	const rowAt = (f: NonNullable<typeof fall>, t: number) => {
		const k = f.keys;
		if (t <= k[0].t) return k[0].row;
		for (let i = 1; i < k.length; i++) {
			if (t <= k[i].t) {
				const a = k[i - 1],
					b = k[i];
				const u = (t - a.t) / Math.max(1, b.t - a.t);
				const e = u * u * (3 - 2 * u);
				return a.row + (b.row - a.row) * e;
			}
		}
		return k[k.length - 1].row;
	};

	// --- bursts and the rift ---------------------------------------------------------------------
	let bursts = $state<{ id: number; pos: MathPosition; color: number; start: number }[]>([]);
	let rift = $state<{ row: number; columns: number[]; start: number; ms: number } | null>(null);
	let nextId = 0;
	const BURST_MS = 650;
	const GLOW_MS = 1500;
	let glow = $state<{ cells: MathPosition[]; start: number } | null>(null);
	const burst = (positions: MathPosition[], color: number, stagger = 60) => {
		const t0 = performance.now();
		bursts = [
			...bursts.filter((b) => b.start + BURST_MS > t0),
			...positions.map((pos, i) => ({ id: nextId++, pos, color, start: t0 + i * stagger })),
		];
		return run(BURST_MS + positions.length * stagger);
	};

	context.eventEmitter.subscribeOnMount({
		soulFallDrop: async (e) => {
			const step = fast() ? 70 : 190;
			const col = e.path[0][1];
			const rows = e.path.map((p) => p[0]);
			const keys: Key[] = [{ t: 0, row: rows[0] - 1.2 }];
			let t = step * 1.5;
			let hesitate: { from: number; to: number } | null = null;
			for (const r of rows) {
				keys.push({ t, row: r });
				t += step;
				// it hangs over the Earth row: will it cross?
				if (r === EARTH_ROW - 1 || (r === rows[rows.length - 1] && !hesitate && r < EARTH_ROW)) {
					if (!hesitate) {
						const hold = fast() ? 200 : 750;
						hesitate = { from: t - step, to: t - step + hold };
						keys.push({ t: t - step + hold, row: r });
						t += hold;
					}
				}
			}
			const end = keys[keys.length - 1].t;
			fall = {
				col,
				keys,
				start: performance.now(),
				hesitate,
				outcome: e.outcome,
				decided: hesitate ? hesitate.to - 120 : end,
				end,
			};
			soulSfx('soul_land_small', 0.6);
			await run(end + 60);
			soulSfx(e.outcome === 'claim' ? 'soul_land_big' : 'soul_land', 0.9);
			fall = null;
		},
		riftTear: async (e) => {
			const ms = fast() ? 350 : 1100;
			rift = { row: e.row, columns: e.columns, start: performance.now(), ms };
			soulSfx('soul_land_big', 0.8);
			await run(ms);
			rift = null;
		},
		cellBursts: (e) => burst(e.positions, e.side === 'hell' ? EMBER : GOLD, fast() ? 20 : 80),
		nearMissGlow: (e) => {
			glow = { cells: e.groups.flat(), start: performance.now() };
			soulSfx('scatter_ping', 0.35, 0.7);
			void run(GLOW_MS).then(() => (glow = null));
		},
	});
</script>

{#if fall}
	{@const t = now - fall.start}
	{@const row = rowAt(fall, t)}
	{@const shown = t >= fall.decided}
	{@const tint = shown ? (fall.outcome === 'claim' ? EMBER : GOLD) : 0xffffff}
	{@const wobble =
		fall.hesitate && t > fall.hesitate.from && t < fall.hesitate.to
			? Math.sin((t - fall.hesitate.from) / 45) * S * 0.06
			: 0}
	{@const moving = t < fall.end && !(fall.hesitate && t > fall.hesitate.from && t < fall.hesitate.to)}
	<Container x={cx(fall.col) + wobble} y={cy(row)}>
		<!-- Jessica's soul (art/fx): its trail streams up behind it while it falls, and the soul turns
		     gold (Mercy) or red (Claim) as its fate shows -->
		<Sprite
			key="moment.trail"
			anchor={{ x: 0.5, y: 0.93 }}
			width={S * 0.9}
			height={S * 1.8}
			tint={tint}
			alpha={moving ? 0.85 : 0.25}
			blendMode="add"
		/>
		<Sprite
			key="moment.soul"
			anchor={0.5}
			width={S * (1.05 + 0.05 * Math.sin(t / 90))}
			height={S * (1.05 + 0.05 * Math.sin(t / 90))}
			tint={tint}
		/>
	</Container>
{/if}

{#if rift}
	{@const u = Math.min(1, (now - rift.start) / rift.ms)}
	<!-- Jessica's tear (art/fx) rips open along the Earth row: it widens from the middle out, gapes,
	     then fades as the symbols spill -->
	{@const c0 = Math.min(...rift.columns)}
	{@const c1 = Math.max(...rift.columns)}
	{@const open = Math.min(1, u * 1.8)}
	<Sprite
		key="moment.rift"
		anchor={0.5}
		x={(cx(c0) + cx(c1)) / 2}
		y={cy(rift.row)}
		width={(c1 - c0 + 1.6) * S * (0.3 + 0.7 * open)}
		height={S * (0.4 + 0.9 * open)}
		alpha={u > 0.8 ? 1 - (u - 0.8) / 0.2 * 0.7 : 1}
	/>
{/if}

{#if glow}
	{@const t = (now - glow.start) / GLOW_MS}
	<!-- a soft pulse on each cell of the near miss, twice, then gone -->
	{#each glow.cells as p (`${p[0]},${p[1]}`)}
		<Sprite
			key="soul.BLUE.glow"
			anchor={0.5}
			x={cx(p[1])}
			y={cy(p[0])}
			width={S * 1.3}
			height={S * 1.3}
			tint={0xfff1c4}
			alpha={0.55 * Math.sin(Math.min(1, t) * Math.PI * 2) ** 2}
			blendMode="add"
		/>
	{/each}
{/if}

{#each bursts as b (b.id)}
	{@const t = (now - b.start) / BURST_MS}
	{#if t >= 0 && t < 1}
		<Sprite
			key={b.color === EMBER ? 'moment.ringHell' : 'moment.ringHeaven'}
			anchor={0.5}
			x={cx(b.pos[1])}
			y={cy(b.pos[0])}
			width={S * (0.6 + 0.9 * t)}
			height={S * (0.6 + 0.9 * t)}
			alpha={t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85}
		/>
	{/if}
{/each}
