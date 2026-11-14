<script lang="ts">
	// Christmas tree Scatter lab: the real PixiJS renderer, GSAP animations and sound pack, driven by deterministic
	// test sequences (no random spins, nothing from the game's maths).
	import { onDestroy, onMount } from 'svelte';
	import { gsap } from 'gsap';
	import { Application, Container, Graphics, Text } from 'pixi.js';

	import { createFrostFx, destroyFrostFx, type FrostFx, type Quality } from '../frost';
	import { ScatterTree, loadScatterAtlas, celebrateTrees, anticipateTrees, calmTrees, scatterAudio } from '../scatter';

	type View = 'single' | 'board';
	type Props = { view?: View; quality?: Quality; viewport?: 'desktop' | 'mobile' };
	const props: Props = $props();

	const LAYERS = ['glow', 'tree', 'garland', 'decor', 'baubles', 'lights', 'letter', 'star'] as const;
	let view = $state<View>(props.view ?? 'single');
	let quality = $state<Quality>(props.quality ?? 'high');
	let viewport = $state<'desktop' | 'mobile'>(props.viewport ?? 'desktop');
	let layers = $state<Record<string, boolean>>(Object.fromEntries(LAYERS.map((l) => [l, true])));
	let speed = $state(1);
	let audioOn = $state(false);
	let fps = $state(0);
	let worst = $state(0);
	let status = $state('Loading…');

	let host: HTMLDivElement;
	let app: Application | undefined;
	let fx: FrostFx | undefined;
	let stage: Container | undefined;
	let trees: ScatterTree[] = [];
	let cell = 100;
	let frameTimes: number[] = [];
	let timer: ReturnType<typeof setInterval> | undefined;
	let building = 0;
	let script: gsap.core.Timeline | undefined;

	// board positions (reel, row) of up to six Scatters in a 6 x 4 grid, in landing order (left to right)
	const SPOTS: [number, number][] = [[0, 1], [1, 3], [2, 0], [3, 2], [4, 1], [5, 3]];

	const clear = () => {
		script?.kill();
		for (const t of trees) t.destroy();
		trees = [];
		if (fx) destroyFrostFx(fx);
		fx = undefined;
		stage?.destroy({ children: true });
		stage = undefined;
	};

	const build = async () => {
		if (!app) return;
		const id = ++building;
		const q = quality;
		const atlas = await loadScatterAtlas(q === 'mobile' || q === 'low' ? 'sd' : 'hd');
		if (id !== building || !app) return;
		clear();
		const w = app.screen.width;
		const h = app.screen.height;
		stage = new Container();
		app.stage.addChild(stage);
		fx = createFrostFx(app.renderer, q, 7);
		if (view === 'single') {
			cell = Math.floor(Math.min(w, h) * 0.55);
			const t = new ScatterTree({ atlas, fx, size: cell, seed: 3 });
			t.position.set(w / 2, h / 2);
			stage.addChild(t);
			trees.push(t);
		} else {
			cell = Math.floor(Math.min((w - 40) / 6.4, (h - 40) / 4.4));
			const ox = w / 2 - cell * 3;
			const oy = h / 2 - cell * 2;
			const grid = new Graphics();
			for (let x = 0; x < 6; x++)
				for (let y = 0; y < 4; y++) grid.roundRect(ox + x * cell + 3, oy + y * cell + 3, cell - 6, cell - 6, cell * 0.08).fill({ color: 0xffffff, alpha: 0.05 });
			stage.addChild(grid);
			SPOTS.forEach(([r, c], i) => {
				const t = new ScatterTree({ atlas, fx: fx!, size: cell, seed: 10 + i });
				t.position.set(ox + (r + 0.5) * cell, oy + (c + 0.5) * cell);
				stage!.addChild(t);
				trees.push(t);
			});
		}
		stage.addChild(fx.layer);
		applyLayers();
		trees.forEach((t) => t.startIdle());
		gsap.globalTimeline.timeScale(speed);
		status = `${view === 'single' ? 'One tree' : 'Board'} at ${cell}px · ${q}`;
	};

	const applyLayers = () => trees.forEach((t) => LAYERS.forEach((l) => t.setLayerVisible(l, layers[l])));

	const resetAll = () => {
		script?.kill();
		scatterAudio.stopAll();
		trees.forEach((t) => {
			t.reset();
			t.visible = true;
			t.startIdle();
		});
		if (stage) for (const c of [...stage.children]) if (c.label === 'transition') c.destroy();
	};

	/** a deterministic spin: `count` Scatters land one reel apart; `bonus` decides what the game would confirm */
	const sequence = (count: number, opts: { anticipation?: boolean; bonus?: boolean; transition?: boolean; hold?: boolean } = {}) => {
		resetAll();
		if (!fx) return;
		const used = view === 'single' ? trees.slice(0, 1) : trees.slice(0, Math.max(count, 1));
		if (view === 'board') trees.forEach((t, i) => (t.visible = i < count));
		const reel = 0.42; // seconds between reels landing (like the game's drop)
		const tl = gsap.timeline();
		const landed: ScatterTree[] = [];
		for (let i = 0; i < count; i++) {
			const tree = used[Math.min(i, used.length - 1)];
			tl.call(
				() => {
					landed.push(tree);
					scatterAudio.land(i + 1);
					tree.land(i + 1);
					if (i === 1 && opts.anticipation) {
						// the second Scatter and another can still land: anticipation on every landed tree
						gsap.delayedCall(0.35, () => {
							anticipateTrees(view === 'single' ? [tree] : landed.slice());
							scatterAudio.startAnticipation();
						});
					}
				},
				[],
				i * reel + (i >= 2 && opts.anticipation ? 1.6 : 0),
			);
		}
		if (opts.hold) {
			script = tl;
			status = 'Anticipating (holds until you pick another state)';
			return;
		}
		const end = (count - 1) * reel + (count >= 3 && opts.anticipation ? 1.6 : 0) + (count === 2 && opts.anticipation ? 2.4 : 0.5);
		tl.call(
			() => {
				const group = view === 'single' ? used : landed;
				if (opts.bonus && count >= 3) {
					scatterAudio.bonus();
					celebrateTrees(group, count, fx!).then(() => {
						if (opts.transition) transition();
					});
					status = `${count} Scatters: bonus confirmed`;
				} else {
					if (scatterAudio.anticipating) scatterAudio.stopAnticipation(true);
					calmTrees(group);
					status = count === 2 ? 'Two Scatters, no bonus: the magic settles' : 'Done';
				}
			},
			[],
			end,
		);
		script = tl;
	};

	/** stand-in for the game's bonus transition: a warm wash and the free-spins title */
	const transition = () => {
		if (!app || !stage) return;
		const w = app.screen.width;
		const h = app.screen.height;
		const c = new Container();
		c.label = 'transition';
		const wash = new Graphics().rect(0, 0, w, h).fill(0xffe2a0);
		const title = new Text({ text: 'FREE SPINS', style: { fontFamily: 'Arial Black, Arial', fontSize: Math.min(w, h) * 0.12, fill: 0xb31217, stroke: { color: 0xffffff, width: 6 } } });
		title.anchor.set(0.5);
		title.position.set(w / 2, h / 2);
		c.addChild(wash, title);
		c.alpha = 0;
		stage.addChild(c);
		gsap.timeline()
			.to(c, { alpha: 1, duration: 0.45, ease: 'sine.in' })
			.fromTo(title.scale, { x: 0.6, y: 0.6 }, { x: 1, y: 1, duration: 0.5, ease: 'back.out(2)' }, 0.2)
			.to(c, { alpha: 0, duration: 0.5 }, '+=1.2')
			.call(() => {
				c.destroy({ children: true });
				status = 'Bonus transition complete (the game takes over here)';
			});
	};

	const enableAudio = () => {
		audioOn = !audioOn;
		scatterAudio.setVolume(0.8);
		scatterAudio.setEnabled(audioOn);
		if (audioOn) scatterAudio.preload();
	};

	onMount(async () => {
		scatterAudio.setEnabled(false);
		app = new Application();
		await app.init({ resizeTo: host, background: 0x1b1438, antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1) });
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
		(globalThis as Record<string, unknown>).__scatterLab = { sequence, resetAll, trees: () => trees, setView: (v: View) => ((view = v), build()) };
	});

	onDestroy(() => {
		if (timer) clearInterval(timer);
		gsap.globalTimeline.timeScale(1);
		scatterAudio.stopAll();
		clear();
		app?.destroy(true, { children: true });
	});
</script>

<div class="lab">
	<aside>
		<h1>Christmas tree Scatter</h1>
		<p class="hint">Real PixiJS + GSAP + sounds. Test sequences are scripted here; the game drives the real ones.</p>

		<label for="v">View</label>
		<select id="v" bind:value={view} onchange={build}>
			<option value="single">Single tree (large)</option>
			<option value="board">Board (game cell size)</option>
		</select>

		<label for="vp">Viewport</label>
		<select id="vp" bind:value={viewport}>
			<option value="desktop">Desktop</option>
			<option value="mobile">Mobile (390 × 844)</option>
		</select>

		<label for="q">Performance quality</label>
		<select id="q" bind:value={quality} onchange={build}>
			<option value="ultra">Ultra</option>
			<option value="high">High (desktop)</option>
			<option value="mobile">Mobile</option>
			<option value="low">Low</option>
		</select>

		<label for="s">Speed: {speed}×</label>
		<input id="s" type="range" min="0.1" max="1.5" step="0.05" bind:value={speed} oninput={() => gsap.globalTimeline.timeScale(speed)} />

		<button class:on={audioOn} onclick={enableAudio}>{audioOn ? '🔊 Sound on' : '🔈 Tap to enable sound'}</button>

		<div class="grid">
			<button onclick={resetAll}>✦ Static / idle</button>
			<button onclick={() => sequence(1)}>① First Scatter</button>
			<button onclick={() => sequence(2)}>② Second Scatter</button>
			<button onclick={() => sequence(2, { anticipation: true, hold: true })}>② + anticipation</button>
			<button onclick={() => sequence(2, { anticipation: true, bonus: false })}>Anticipation, no bonus</button>
			<button class="primary" onclick={() => sequence(3, { anticipation: true, bonus: true })}>③ Bonus (3)</button>
			<button class="primary" onclick={() => sequence(4, { anticipation: true, bonus: true })}>④ Bonus (4)</button>
			<button class="primary" onclick={() => sequence(5, { anticipation: true, bonus: true })}>⑤ Bonus (5)</button>
			<button class="primary" onclick={() => sequence(6, { anticipation: true, bonus: true })}>⑥ Bonus (6)</button>
			<button onclick={() => sequence(3, { anticipation: true, bonus: true, transition: true })}>Full bonus + transition</button>
		</div>

		<fieldset>
			<legend>Art layers</legend>
			{#each LAYERS as l}
				<label class="check"><input type="checkbox" bind:checked={layers[l]} onchange={applyLayers} /> {l}</label>
			{/each}
		</fieldset>

		<div class="stats">
			<span>{status}</span>
			<span><b class:good={fps >= 55}>{fps} FPS</b> · worst frame {worst} ms</span>
		</div>
	</aside>
	<div class="wrap">
		<div class="stage" class:mobile={viewport === 'mobile'} bind:this={host}></div>
	</div>
</div>

<style>
	.lab {
		display: flex;
		height: 100vh;
		background: #1b1438;
		color: #fff;
		font-family: system-ui, Arial, sans-serif;
	}
	aside {
		width: 270px;
		flex: none;
		padding: 14px;
		box-sizing: border-box;
		overflow-y: auto;
		display: flex;
		flex-direction: column;
		gap: 6px;
		background: rgba(0, 0, 0, 0.25);
	}
	h1 {
		font-size: 17px;
		margin: 0;
	}
	.hint {
		font-size: 12px;
		opacity: 0.7;
		margin: 0 0 6px;
	}
	label {
		font-size: 12px;
		opacity: 0.85;
	}
	select,
	button {
		font: inherit;
		font-size: 13px;
		padding: 6px 8px;
		border-radius: 6px;
		border: 1px solid rgba(255, 255, 255, 0.2);
		background: rgba(255, 255, 255, 0.08);
		color: #fff;
		cursor: pointer;
	}
	button.primary {
		background: #b8860b;
		border-color: #f0c040;
	}
	button.on {
		background: #1f7a3a;
	}
	.grid {
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 6px;
		margin-top: 6px;
	}
	fieldset {
		border: 1px solid rgba(255, 255, 255, 0.15);
		border-radius: 6px;
		display: grid;
		grid-template-columns: 1fr 1fr;
		gap: 2px;
		margin-top: 6px;
	}
	.check {
		display: flex;
		gap: 4px;
		align-items: center;
	}
	.stats {
		margin-top: auto;
		font-size: 12px;
		display: flex;
		flex-direction: column;
		gap: 4px;
		opacity: 0.85;
	}
	.good {
		color: #6f6;
	}
	.wrap {
		flex: 1;
		display: flex;
		align-items: center;
		justify-content: center;
		min-width: 0;
	}
	.stage {
		width: 100%;
		height: 100%;
	}
	.stage.mobile {
		width: 390px;
		height: 844px;
		max-height: 100%;
		border: 2px solid rgba(255, 255, 255, 0.2);
		border-radius: 24px;
		overflow: hidden;
	}
</style>
