<script lang="ts">
	// Bauble multiplier lab: the real PixiJS renderer and GSAP animations at game cell size.
	import { onDestroy, onMount } from 'svelte';
	import { gsap } from 'gsap';
	import { Application, Container } from 'pixi.js';

	import { createFrostFx, destroyFrostFx, type FrostFx } from '../frost';
	import { Bauble, BAUBLE_COLOURS, BAUBLE_VALUES, loadBaubleAtlas, releaseBaubles, type BaubleColour, type BaubleValue } from '../baubles';

	type View = 'single' | 'row' | 'grid';
	type Props = { view?: View; quality?: 'hd' | 'sd' };
	const props: Props = $props();

	let view = $state<View>(props.view ?? 'single');
	let tier = $state<'hd' | 'sd'>(props.quality ?? 'hd');
	let colour = $state<BaubleColour>('ruby');
	let value = $state<BaubleValue>(25);
	let speed = $state(1);
	let fps = $state(0);
	let worst = $state(0);
	let status = $state('Loading…');

	let host: HTMLDivElement;
	let app: Application | undefined;
	let fx: FrostFx | undefined;
	let stage: Container | undefined;
	let baubles: Bauble[] = [];
	let frameTimes: number[] = [];
	let timer: ReturnType<typeof setInterval> | undefined;
	let building = 0;

	const clear = () => {
		for (const b of baubles) b.destroy();
		baubles = [];
		if (fx) destroyFrostFx(fx);
		fx = undefined;
		stage?.destroy({ children: true });
		stage = undefined;
	};

	const build = async () => {
		if (!app) return;
		const id = ++building;
		const atlas = await loadBaubleAtlas(tier);
		if (id !== building || !app) return;
		clear();
		const w = app.screen.width;
		const h = app.screen.height;
		stage = new Container();
		app.stage.addChild(stage);
		fx = createFrostFx(app.renderer, tier === 'hd' ? 'ultra' : 'mobile', 5);
		const add = (c: BaubleColour, v: BaubleValue, x: number, y: number, size: number, seed: number) => {
			const b = new Bauble({ atlas, fx: fx!, size, colour: c, value: v, seed });
			b.position.set(x, y);
			stage!.addChild(b);
			b.hold();
			baubles.push(b);
			return b;
		};
		if (view === 'single') {
			const size = Math.floor(Math.min(w, h) * 0.62);
			add(colour, value, w / 2, h / 2, size, 1);
			status = `${colour} ${value}× at ${size}px`;
		} else if (view === 'row') {
			// game cell size: the board is 6 x 4 cells, like the real game
			const cell = Math.floor(Math.min((w - 40) / 6.4, (h - 40) / 4.4));
			const cols = 5;
			BAUBLE_COLOURS.forEach((c, i) => {
				const v = BAUBLE_VALUES[(i * 3 + 5) % BAUBLE_VALUES.length];
				add(c, v, w / 2 + (i % cols - 2) * cell * 1.15, h / 2 + (Math.floor(i / cols) - 0.5) * cell * 1.35, cell, i + 10);
			});
			status = `All 10 colours at game cell size (${cell}px)`;
		} else {
			// every colour x every value, settled
			const cell = Math.floor(Math.min((w - 60) / 11, (h - 40) / 10.6));
			BAUBLE_COLOURS.forEach((c, row) =>
				BAUBLE_VALUES.forEach((v, col) => add(c, v, 40 + cell * (col + 0.5), 20 + cell * 1.05 * (row + 0.5), cell * 0.98, row * 11 + col)),
			);
			status = 'All 110 colour / value combinations';
		}
		stage.addChild(fx.layer);
		gsap.globalTimeline.timeScale(speed);
	};

	const landAll = () => {
		baubles.forEach((b, i) => {
			b.reset();
			b.visible = false;
			gsap.delayedCall(view === 'single' ? 0 : (i % 5) * 0.08 + Math.floor(i / 5) * 0.03, () => b.land());
		});
		status = 'Land → spin → reveal → heartbeat';
	};
	const heartbeat = () => baubles.forEach((b) => b.heartbeat());
	const release = async () => {
		status = 'Falling…';
		await releaseBaubles(baubles);
		status = 'Gone (fell off the bottom). Press Replay.';
	};
	const replay = () => {
		baubles.forEach((b) => b.reset());
		landAll();
	};
	const applyLook = () => {
		if (view === 'single') {
			baubles[0]?.setLook(colour, value);
			status = `${colour} ${value}×`;
		}
	};

	onMount(async () => {
		app = new Application();
		await app.init({ resizeTo: host, background: 0x13203d, antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1) });
		host.appendChild(app.canvas);
		let last = performance.now();
		app.ticker.add(() => {
			const now = performance.now();
			frameTimes.push(now - last);
			last = now;
			if (frameTimes.length > 120) frameTimes.shift();
		});
		timer = setInterval(() => {
			fps = Math.round(app?.ticker.FPS ?? 0);
			worst = Math.round(Math.max(0, ...frameTimes) * 10) / 10;
		}, 500);
		await build();
		let rt: ReturnType<typeof setTimeout> | undefined;
		new ResizeObserver(() => {
			clearTimeout(rt);
			rt = setTimeout(build, 200);
		}).observe(host);
		(globalThis as Record<string, unknown>).__baubleLab = { landAll, release, replay, heartbeat, baubles: () => baubles };
	});

	onDestroy(() => {
		if (timer) clearInterval(timer);
		gsap.globalTimeline.timeScale(1);
		clear();
		app?.destroy(true, { children: true });
	});
</script>

<div class="lab">
	<aside>
		<h1>Bauble multipliers</h1>
		<p class="hint">Real PixiJS + GSAP. Colour is decoration only; the value always comes from the game.</p>

		<label for="v">View</label>
		<select id="v" bind:value={view} onchange={build}>
			<option value="single">Single (large)</option>
			<option value="row">All 10 colours (game size)</option>
			<option value="grid">Every colour × value</option>
		</select>

		<label for="c">Colour</label>
		<select id="c" bind:value={colour} onchange={applyLook} disabled={view !== 'single'}>
			{#each BAUBLE_COLOURS as c}<option value={c}>{c}</option>{/each}
		</select>

		<label for="val">Multiplier</label>
		<select id="val" bind:value={value} onchange={applyLook} disabled={view !== 'single'}>
			{#each BAUBLE_VALUES as v}<option value={v}>{v}×</option>{/each}
		</select>

		<label for="q">Quality</label>
		<select id="q" bind:value={tier} onchange={build}>
			<option value="hd">Desktop (HD)</option>
			<option value="sd">Mobile (SD)</option>
		</select>

		<label for="s">Speed: {speed}×</label>
		<input id="s" type="range" min="0.1" max="1" step="0.05" bind:value={speed} oninput={() => gsap.globalTimeline.timeScale(speed)} />

		<div class="grid">
			<button class="primary" onclick={replay}>▶ Land & reveal</button>
			<button onclick={heartbeat}>♥ Heartbeat</button>
			<button onclick={release}>⬇ Release (fall)</button>
			<button onclick={() => baubles.forEach((b) => b.reset())}>⟲ Reset</button>
		</div>

		<div class="stats">
			<span>{status}</span>
			<span><b class:good={fps >= 55}>{fps} FPS</b> · worst frame {worst} ms · {baubles.length} baubles</span>
		</div>
	</aside>
	<div class="stage" bind:this={host}></div>
</div>

<style>
	.lab {
		display: flex;
		height: 100vh;
		background: #13203d;
		color: #fff;
		font-family: system-ui, Arial, sans-serif;
	}
	aside {
		width: 260px;
		flex: none;
		padding: 14px;
		box-sizing: border-box;
		background: #0f1a33;
		border-right: 2px solid #d4a017;
		display: flex;
		flex-direction: column;
		gap: 7px;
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
	label {
		font-size: 12px;
		opacity: 0.85;
		margin-top: 3px;
	}
	select {
		padding: 6px;
		border-radius: 8px;
		background: #182847;
		color: #fff;
		border: 1px solid #3a5585;
	}
	.grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
		margin-top: 6px;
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
	button.primary {
		background: #d4a017;
		color: #1a1200;
		border-color: #ffe08a;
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
