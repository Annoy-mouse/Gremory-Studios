<script lang="ts">
	// Frost symbol lab: preview the layered symbols, every animation state, grouped wins and quality profiles.
	import { onDestroy, onMount } from 'svelte';
	import { gsap } from 'gsap';
	import { Application, Container, Graphics, Text } from 'pixi.js';

	import {
		FROST_LAYERS,
		FROST_SYMBOL_IDS,
		FrostSymbol,
		createFrostFx,
		destroyFrostFx,
		loadFrostAtlas,
		playGroupWins,
		QUALITY,
		type FrostFx,
		type FrostSymbolId,
		type Quality,
	} from '../frost';

	type View = 'board' | 'single' | 'layers';
	type Props = { view?: View; quality?: Quality; symbol?: FrostSymbolId };
	const props: Props = $props();

	let view = $state<View>(props.view ?? 'board');
	let quality = $state<Quality>(props.quality ?? 'ultra');
	let letter = $state<FrostSymbolId>(props.symbol ?? 'A');
	let idle = $state(true);
	let slow = $state(false);
	let fps = $state(0);
	let worst = $state(0);
	let live = $state(0);
	let status = $state('Loading…');

	let host: HTMLDivElement;
	let app: Application | undefined;
	let fx: FrostFx | undefined;
	let stage: Container | undefined;
	let grid: FrostSymbol[][] = []; // [reel][row]
	let single: FrostSymbol | undefined;
	let frameTimes: number[] = [];
	let statsTimer: ReturnType<typeof setInterval> | undefined;
	let building = 0;

	const REELS = 6;
	const ROWS = 4;

	// winning groups in connection order: [reel, row]
	const PATHS = {
		three: [[[0, 1], [1, 1], [2, 2]]],
		five: [[[0, 0], [1, 0], [2, 1], [3, 1], [4, 0]]],
		large: [[[0, 3], [0, 2], [1, 2], [1, 1], [2, 1], [3, 1], [3, 2], [4, 2], [5, 2], [5, 3]]],
		two: [
			[[0, 3], [1, 3], [2, 3]],
			[[3, 0], [4, 1], [5, 1], [5, 2]],
		],
	} as const;

	const clearStage = () => {
		for (const s of grid.flat()) s.destroy();
		grid = [];
		single?.destroy();
		single = undefined;
		if (fx) destroyFrostFx(fx);
		fx = undefined;
		stage?.destroy({ children: true });
		stage = undefined;
	};

	const build = async () => {
		if (!app) return;
		const id = ++building;
		status = 'Loading art…';
		const tier = QUALITY[quality].tier;
		const atlases = Object.fromEntries(
			await Promise.all(FROST_SYMBOL_IDS.map(async (s) => [s, await loadFrostAtlas(s, tier)] as const)),
		) as Record<FrostSymbolId, Awaited<ReturnType<typeof loadFrostAtlas>>>;
		const atlas = atlases[letter];
		if (id !== building || !app) return;
		clearStage();
		gsap.globalTimeline.timeScale(slow ? 0.25 : 1);
		const w = app.screen.width;
		const h = app.screen.height;
		stage = new Container();
		app.stage.addChild(stage);
		const board = new Container();
		stage.addChild(board);
		fx = createFrostFx(app.renderer, quality, 7);
		stage.addChild(fx.layer);
		let seed = 11;

		if (view === 'board') {
			const cell = Math.floor(Math.min((w - 40) / (REELS + 0.4), (h - 40) / (ROWS + 0.4)));
			board.position.set(w / 2 - (cell * REELS) / 2, h / 2 - (cell * ROWS) / 2);
			const frame = new Graphics().roundRect(-10, -10, cell * REELS + 20, cell * ROWS + 20, 18).fill({ color: 0x0a1424, alpha: 0.85 });
			board.addChild(frame);
			for (let reel = 0; reel < REELS; reel++) {
				grid[reel] = [];
				for (let row = 0; row < ROWS; row++) {
					// a mixed board; each winning path below uses one letter, like a real win
					// a story with its own symbol shows it on every other cell (at real cell size), the rest mixed
					const pick = props.symbol && (reel + row) % 2 === 0 ? props.symbol : FROST_SYMBOL_IDS[(reel * 7 + row * 3) % FROST_SYMBOL_IDS.length];
					const s = new FrostSymbol({ atlas: atlases[pick], fx, size: cell, seed: seed++ * 977 });
					s.position.set(cell * (reel + 0.5), cell * (row + 0.5));
					board.addChild(s);
					grid[reel][row] = s;
				}
			}
			status = `Board: 6 × 4 at ${cell}px cells (${quality})`;
		} else if (view === 'single') {
			const size = Math.floor(Math.min(w, h) * 0.6);
			single = new FrostSymbol({ atlas, fx, size, seed: 4242 });
			single.position.set(w / 2, h / 2);
			board.addChild(single);
			status = `Single symbol at ${size}px (${quality})`;
		} else {
			// layer inspector: every layer on its own tile, in draw order
			const cols = 5;
			const tile = Math.floor(Math.min((w - 40) / cols, (h - 40) / 2) * 0.92);
			FROST_LAYERS.forEach((layer, i) => {
				const s = new FrostSymbol({ atlas, fx: fx!, size: tile / atlas.view, seed: i });
				for (const l of FROST_LAYERS) s.layers[l].visible = l === layer;
				if (layer === 'glow') s.layers.glow.alpha = 1;
				const x = 20 + tile * ((i % cols) + 0.5) + (w - 40 - tile * cols) / 2;
				const y = 20 + tile * (Math.floor(i / cols) + 0.5) + (h - 40 - tile * 2) / 2;
				const bgTile = new Graphics().rect(x - tile / 2 + 4, y - tile / 2 + 4, tile - 8, tile - 8).fill({ color: 0x1b2438 });
				const label = new Text({ text: `${i + 1}. ${layer}`, style: { fill: 0xffffff, fontSize: 14, fontFamily: 'Arial' } });
				label.position.set(x - tile / 2 + 10, y - tile / 2 + 8);
				board.addChild(bgTile);
				s.position.set(x, y);
				board.addChild(s, label);
			});
			status = 'Layer inspector: each art layer on its own';
		}
		if (idle && view !== 'layers') all().forEach((s) => s.startIdle());
	};

	const all = () => (single ? [single] : grid.flat());

	const toggleIdle = () => {
		idle = !idle;
		for (const s of all()) idle ? s.startIdle() : s.stopIdle();
	};

	const respawnLater = (syms: FrostSymbol[]) =>
		gsap.delayedCall(0.35, () =>
			syms.forEach((s, i) =>
				gsap.delayedCall(i * 0.04, () => {
					if (!s.destroyed && s.cleared) {
						s.spawn();
						if (idle) s.startIdle();
					}
				}),
			),
		);

	const land = () => {
		grid.forEach((col, reel) =>
			col.forEach((s, row) => {
				s.reset();
				gsap.delayedCall(reel * 0.09 + row * 0.015, () => s.land());
			}),
		);
		single?.land();
	};

	const anticipate = () => {
		const targets = single ? [single] : PATHS.five[0].map(([r, w]) => grid[r][w]);
		// the Star plays its own connected moment; the letters pulse
		for (const s of targets) (s.connect() ?? s.anticipate());
	};

	/** what the game does with a winning symbol: the connect moment, then the shatter */
	const connectThenShatter = async () => {
		const s = single ?? grid[2][1];
		s.reset();
		status = 'Connect…';
		await (s.connect() ?? s.anticipate().repeat(1));
		status = 'Shatter…';
		await s.win();
		status = 'Done — the cell is clear';
		respawnLater([s]);
	};

	// the connected moment on its own, kept on screen (the Gift: closed, opening, revealed, then close or reset)
	const target = () => single ?? (props.symbol ? grid[2][0] : grid[2][1]);
	const connectKeep = () => {
		const s = target();
		s.reset();
		s.stopIdle();
		const tl = s.connect();
		status = tl ? 'Connected moment (stays revealed) — Close or Reset' : 'This symbol has no connected moment';
	};
	/** stop the connected moment at a point: 'closed' (start), 'opening' (lid mid-air), 'revealed' (robot out) */
	const stopAt = (at: 'closed' | 'opening' | 'revealed') => {
		const s = target();
		s.reset();
		s.stopIdle();
		const tl = s.connect();
		if (!tl) return (status = 'This symbol has no connected moment');
		const L = tl.labels;
		const time = at === 'closed' ? 0 : at === 'opening' ? (L.open ?? L.release ?? L.swirl ?? 0.2) + 0.12 : (L.celebrate ?? L.sparkle ?? tl.duration());
		tl.pause(time);
		status = `Stopped: ${at} (${Math.round(time * 1000)} ms) — Reset to restore`;
	};
	/** the connected moment three times back to back, each one interrupting the last (repeat wins) */
	const repeatWin = () => {
		const s = target();
		s.reset();
		s.stopIdle();
		[0, 0.7, 1.4].forEach((d, i) => gsap.delayedCall(d, () => {
			s.connect();
			status = `Repeat win ${i + 1} of 3`;
		}));
	};
	const closeIt = async () => {
		const tl = target().close();
		status = tl ? 'Closing…' : 'Already closed';
		if (tl) {
			await tl;
			status = 'Closed — back at rest';
		}
	};

	const crackOnly = () => {
		const s = single ?? grid[2][1];
		s.reset();
		const tl = s.win();
		tl.pause();
		tl.tweenTo('break', { ease: 'none' });
		status = 'Cracks (stopped before the break) — press Reset to restore';
	};

	const shatter = async () => {
		const s = single ?? grid[2][1];
		s.reset();
		status = 'Shatter…';
		await s.win();
		status = 'Shatter finished — the cell is clear';
		respawnLater([s]);
	};

	const groupWin = async (key: keyof typeof PATHS) => {
		if (!fx || !grid.length) return;
		const groups = PATHS[key].map((g) => g.map(([r, w]) => grid[r][w]));
		for (const s of groups.flat()) if (s.cleared) s.reset();
		status = `Win: ${groups.map((g) => g.length).join(' + ')} symbols`;
		const t0 = performance.now();
		await playGroupWins(groups, fx);
		status = `Win finished in ${Math.round((performance.now() - t0) / (slow ? 4 : 1))} ms (game time)`;
		respawnLater(groups.flat());
	};

	const rapid = () => {
		const keys: (keyof typeof PATHS)[] = ['three', 'five', 'two', 'three', 'large', 'five', 'three', 'two'];
		keys.forEach((k, i) => gsap.delayedCall(i * 0.45, () => groupWin(k)));
		status = 'Stress: 8 overlapping wins';
	};

	const resetAll = () => {
		gsap.globalTimeline.getChildren(true, true, true).forEach((t) => t.data === 'keep' || t.kill());
		for (const s of all()) s.reset();
		fx?.particles.clear();
		if (idle) all().forEach((s) => s.startIdle());
		status = 'Reset';
	};

	const toggleSlow = () => {
		slow = !slow;
		gsap.globalTimeline.timeScale(slow ? 0.25 : 1);
	};

	onMount(async () => {
		app = new Application();
		await app.init({ resizeTo: host, background: 0x0c1730, antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1) });
		host.appendChild(app.canvas);
		let last = performance.now();
		app.ticker.add(() => {
			const now = performance.now();
			frameTimes.push(now - last);
			last = now;
			if (frameTimes.length > 120) frameTimes.shift();
		});
		statsTimer = setInterval(() => {
			fps = Math.round(app?.ticker.FPS ?? 0);
			worst = Math.round(Math.max(0, ...frameTimes) * 10) / 10;
			live = fx?.particles.count ?? 0;
		}, 500);
		await build();
		let resizeTimer: ReturnType<typeof setTimeout> | undefined;
		new ResizeObserver(() => {
			clearTimeout(resizeTimer);
			resizeTimer = setTimeout(build, 200);
		}).observe(host);
		// dev hook for automated checks
		(globalThis as Record<string, unknown>).__frostLab = { all, single: () => single, grid: () => grid, groupWin, shatter, land, crackOnly, resetAll, connectKeep, stopAt, closeIt, repeatWin, connectThenShatter, fx: () => fx };
	});

	onDestroy(() => {
		if (statsTimer) clearInterval(statsTimer);
		gsap.globalTimeline.timeScale(1);
		clearStage();
		app?.destroy(true, { children: true });
		app = undefined;
	});
</script>

<div class="lab">
	<aside>
		<h1>Frost symbols</h1>
		<p class="hint">A K Q J, Star, Bone, Bell, Snow Globe, Santa Akita, Teddy Bear and Christmas Gift. Layered art, PixiJS rendering, GSAP choreography.</p>

		<label for="view">View</label>
		<select id="view" bind:value={view} onchange={build}>
			<option value="board">Game board (6 × 4)</option>
			<option value="single">Single symbol (large)</option>
			<option value="layers">Layer inspector</option>
		</select>

		<label for="letter">Letter (single and layer views)</label>
		<select id="letter" bind:value={letter} onchange={build}>
			{#each FROST_SYMBOL_IDS as l}<option value={l}>{l}</option>{/each}
		</select>

		<label for="q">Quality</label>
		<select id="q" bind:value={quality} onchange={build}>
			<option value="ultra">Ultra</option>
			<option value="high">High</option>
			<option value="mobile">Mobile</option>
			<option value="low">Low power</option>
		</select>

		<div class="row">
			<button class:on={idle} onclick={toggleIdle}>Idle {idle ? 'on' : 'off'}</button>
			<button class:on={slow} onclick={toggleSlow}>{slow ? 'Slow ×¼' : 'Normal speed'}</button>
		</div>

		<span class="label">States</span>
		<div class="grid">
			<button onclick={land}>Reel landing</button>
			<button onclick={anticipate}>Anticipation</button>
			<button onclick={crackOnly}>Cracks only</button>
			<button onclick={shatter}>Full shatter</button>
			<button onclick={connectThenShatter}>Connect → shatter</button>
		</div>

		<span class="label">Connected moment (Gift: lid and robot · Snow Globe: shake and swirl)</span>
		<div class="grid">
			<button onclick={connectKeep}>Connect &amp; keep</button>
			<button onclick={repeatWin}>Repeat ×3</button>
			<button onclick={closeIt}>Close (stays on board)</button>
			<button onclick={() => stopAt('closed')}>Stop: at rest</button>
			<button onclick={() => stopAt('opening')}>Stop: lid off / shake</button>
			<button onclick={() => stopAt('revealed')}>Stop: robot out / snow swirl</button>
			<button onclick={resetAll}>Reset</button>
		</div>

		<span class="label">Connected wins</span>
		<div class="grid">
			<button onclick={() => groupWin('three')} disabled={view !== 'board'}>3 symbols</button>
			<button onclick={() => groupWin('five')} disabled={view !== 'board'}>5 symbols</button>
			<button onclick={() => groupWin('large')} disabled={view !== 'board'}>Large (10)</button>
			<button onclick={() => groupWin('two')} disabled={view !== 'board'}>Two groups</button>
			<button onclick={rapid} disabled={view !== 'board'}>Rapid wins</button>
			<button class="primary" onclick={resetAll}>Reset all</button>
		</div>

		<div class="stats">
			<span>{status}</span>
			<span><b class:good={fps >= 55}>{fps} FPS</b> · worst frame {worst} ms · {live} particles</span>
		</div>
	</aside>
	<div class="stage" bind:this={host}></div>
</div>

<style>
	.lab {
		display: flex;
		height: 100vh;
		background: #0c1730;
		color: #fff;
		font-family: system-ui, Arial, sans-serif;
	}
	aside {
		width: 270px;
		flex: none;
		padding: 14px;
		box-sizing: border-box;
		background: #101d38;
		border-right: 2px solid #c8102e;
		display: flex;
		flex-direction: column;
		gap: 8px;
		overflow-y: auto;
		overflow-x: hidden;
	}
	h1 {
		margin: 0;
		font-size: 19px;
	}
	.hint {
		margin: 0;
		font-size: 12px;
		opacity: 0.75;
	}
	label,
	.label {
		font-size: 12px;
		opacity: 0.85;
		margin-top: 4px;
	}
	select {
		padding: 6px;
		border-radius: 8px;
		background: #182847;
		color: #fff;
		border: 1px solid #3a5585;
	}
	.row,
	.grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
	}
	button {
		padding: 8px 4px;
		border-radius: 8px;
		border: 1px solid #3a5585;
		background: #182847;
		color: #fff;
		font-weight: 600;
		cursor: pointer;
	}
	button.on,
	button.primary {
		background: #c8102e;
		border-color: #ff6b81;
	}
	button:disabled {
		opacity: 0.35;
		cursor: default;
	}
	.stats {
		margin-top: 8px;
		padding: 8px;
		border-radius: 8px;
		background: rgba(0, 0, 0, 0.3);
		font-size: 12px;
		display: flex;
		flex-direction: column;
		gap: 4px;
	}
	.good {
		color: #7ee081;
	}
	.stage {
		flex: 1;
		min-width: 0;
		position: relative;
	}
</style>
