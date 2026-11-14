<script lang="ts">
	// Bauble lab: Wilds and Multiplier Wilds - the same bauble, real PixiJS shader, GSAP director (one master timeline
	// per group) and the real sounds. Test setups follow the brief: single Wild, single multiplier, Wild + 25x, five
	// mixed, synchronised group fall, audio mix against the real symbol shatter, mobile sizes.
	import { onDestroy, onMount } from 'svelte';
	import { gsap } from 'gsap';
	import { Howl } from 'howler';
	import { Application, Container } from 'pixi.js';

	import { createFrostFx, destroyFrostFx, type FrostFx, type Quality } from '../frost';
	import {
		Bauble,
		BAUBLE_COLOURS,
		BAUBLE_FACES,
		baubleAudio,
		baubleDirector,
		loadBaubleAtlas,
		type BaubleColour,
		type BaubleFace,
	} from '../baubles';
	import { scatterAudio } from '../scatter';

	type View = 'single' | 'pair' | 'mixed' | 'row' | 'grid';
	type Props = { view?: View; quality?: Quality };
	const props: Props = $props();

	let view = $state<View>(props.view ?? 'single');
	let quality = $state<Quality>(props.quality ?? 'high');
	let colour = $state<BaubleColour>('ruby');
	let face = $state<BaubleFace>('WILD');
	let speed = $state(1);
	let audioOn = $state(false);
	let baubleVol = $state(1);
	let fps = $state(0);
	let worst = $state(0);
	let status = $state('Loading…');
	let syncReport = $state('');

	let host: HTMLDivElement;
	let app: Application | undefined;
	let fx: FrostFx | undefined;
	let stage: Container | undefined;
	let baubles: Bauble[] = [];
	let frameTimes: number[] = [];
	let timer: ReturnType<typeof setInterval> | undefined;
	let building = 0;
	let shatterHowl: Howl | undefined;

	const tier = () => (quality === 'mobile' || quality === 'low' ? 'sd' : 'hd');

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
		const atlas = await loadBaubleAtlas(tier());
		if (id !== building || !app) return;
		clear();
		const w = app.screen.width;
		const h = app.screen.height;
		stage = new Container();
		app.stage.addChild(stage);
		fx = createFrostFx(app.renderer, quality, 5);
		const add = (c: BaubleColour, v: BaubleFace, x: number, y: number, size: number, seed: number) => {
			const b = new Bauble({ atlas, fx: fx!, size, colour: c, value: v, seed });
			b.position.set(x, y);
			stage!.addChild(b);
			b.hold();
			baubles.push(b);
			return b;
		};
		// game cell size: the board is 6 x 4 cells
		const cell = Math.floor(Math.min((w - 40) / 6.4, (h - 40) / 4.4));
		if (view === 'single') {
			const size = Math.floor(Math.min(w, h) * 0.6);
			add(colour, face, w / 2, h / 2, size, 1);
			status = `${colour} ${face === 'WILD' ? 'WILD' : face + '×'} at ${size}px`;
		} else if (view === 'pair') {
			const size = Math.floor(Math.min(w / 2.6, h * 0.6));
			add('emerald', 'WILD', w / 2 - size * 0.6, h / 2, size, 2);
			add('ruby', 25, w / 2 + size * 0.6, h / 2, size, 3);
			status = 'WILD beside 25× — they must move as one';
		} else if (view === 'mixed') {
			const set: [BaubleColour, BaubleFace][] = [['sapphire', 'WILD'], ['ruby', 5], ['champagne', 25], ['teal', 'WILD'], ['rose', 100]];
			set.forEach(([c, v], i) => add(c, v, w / 2 + (i - 2) * cell * 1.15, h / 2 + (i % 2 ? cell * 0.45 : -cell * 0.45), cell * 1.25, 10 + i));
			status = `Five mixed baubles at game cell size (${cell}px)`;
		} else if (view === 'row') {
			BAUBLE_COLOURS.forEach((c, i) =>
				add(c, i % 2 ? 'WILD' : ([2, 5, 10, 25, 50, 100, 200, 500, 1000, 3] as const)[i], w / 2 + ((i % 5) - 2) * cell * 1.15, h / 2 + (Math.floor(i / 5) - 0.5) * cell * 1.35, cell * 1.25, i + 20),
			);
			status = `All 10 colours, WILD and multipliers (${cell}px)`;
		} else {
			const g = Math.floor(Math.min((w - 60) / 12, (h - 40) / 10.6));
			BAUBLE_COLOURS.forEach((c, row) => BAUBLE_FACES.forEach((v, col) => add(c, v, 40 + g * (col + 0.5), 20 + g * 1.05 * (row + 0.5), g * 0.98, row * 12 + col)));
			status = 'Every colour × every face (incl. WILD)';
		}
		stage.addChild(fx.layer);
		gsap.globalTimeline.timeScale(speed);
	};

	// ---------------------------------------------------------------- actions (all through the director)
	/** how far apart the group's globe angles are, sampled mid-spin: 0 = perfectly in sync */
	const measureSync = () => {
		const rots = baubles.map((b) => (b as unknown as { u: { uRot: number } }).u.uRot);
		const spread = rots.length > 1 ? Math.max(...rots) - Math.min(...rots) : 0;
		syncReport = `${baubles.length} baubles · globe angle spread mid-spin: ${spread.toFixed(4)} rad`;
	};
	const landAll = () => {
		baubles.forEach((b) => b.reset());
		baubleDirector.group('land', baubles);
		gsap.delayedCall(0.4, measureSync);
		status = 'Land → spin → reveal → heartbeat (one master timeline)';
	};
	const heartbeat = () => baubleDirector.group('heartbeat', baubles);
	const fallAll = async () => {
		status = 'Falling together (same frame, same gravity)…';
		await baubleDirector.group('fall', baubles);
		status = 'All gone off the bottom. Press Reset.';
	};
	const fallOne = () => baubles[0] && baubleDirector.fall(baubles[0]);
	const resetAll = () => {
		baubles.forEach((b) => b.reset());
		status = 'Reset';
	};

	// ---------------------------------------------------------------- audio
	const enableAudio = () => {
		audioOn = !audioOn;
		scatterAudio.setVolume(0.8);
		scatterAudio.setEnabled(audioOn);
		if (audioOn) {
			scatterAudio.preload();
			shatterHowl ??= new Howl({ src: ['/assets/audio/sounds.ogg', '/assets/audio/sounds.mp3'], sprite: { shatter: [0, 1] } });
			fetch('/assets/audio/sounds.json')
				.then((r) => r.json())
				.then((j) => {
					shatterHowl = new Howl({ src: ['/assets/audio/sounds.ogg', '/assets/audio/sounds.mp3'], sprite: j.sprite });
				});
		}
	};
	/** the real A/K/Q/J shatter sound and a group fall together: the shatter must stay on top */
	const shatterAndFall = () => {
		if (audioOn) {
			shatterHowl?.volume(0.8);
			shatterHowl?.play('sfx_multiplier_explosion_b');
		}
		baubleAudio.noteShatter();
		fallAll();
	};
	const shatterOnly = () => audioOn && (shatterHowl?.volume(0.8), shatterHowl?.play('sfx_multiplier_explosion_b'));

	onMount(async () => {
		scatterAudio.setEnabled(false);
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
		(globalThis as Record<string, unknown>).__baubleLab = { landAll, heartbeat, fallAll, fallOne, resetAll, baubles: () => baubles, sync: () => syncReport };
	});

	onDestroy(() => {
		if (timer) clearInterval(timer);
		gsap.globalTimeline.timeScale(1);
		scatterAudio.stopAll();
		shatterHowl?.unload();
		clear();
		app?.destroy(true, { children: true });
	});
</script>

<div class="lab">
	<aside>
		<h1>Christmas baubles</h1>
		<p class="hint">Wilds and Multiplier Wilds: one renderer, one director, one clock. They never break.</p>

		<label for="v">Test</label>
		<select id="v" bind:value={view} onchange={build}>
			<option value="single">1 / 2 · Single bauble</option>
			<option value="pair">3 · WILD + 25× together</option>
			<option value="mixed">4 · Five mixed (game size)</option>
			<option value="row">All 10 colours (game size)</option>
			<option value="grid">Every colour × face</option>
		</select>

		<label for="f">Face (single)</label>
		<select id="f" bind:value={face} onchange={build} disabled={view !== 'single'}>
			{#each BAUBLE_FACES as v}<option value={v}>{v === 'WILD' ? 'WILD' : `${v}×`}</option>{/each}
		</select>

		<label for="c">Colour (single)</label>
		<select id="c" bind:value={colour} onchange={build} disabled={view !== 'single'}>
			{#each BAUBLE_COLOURS as c}<option value={c}>{c}</option>{/each}
		</select>

		<label for="q">Performance profile</label>
		<select id="q" bind:value={quality} onchange={build}>
			<option value="ultra">Ultra</option>
			<option value="high">High (desktop)</option>
			<option value="mobile">Mobile</option>
			<option value="low">Low</option>
		</select>

		<label for="s">Speed: {speed}×</label>
		<input id="s" type="range" min="0.1" max="1.5" step="0.05" bind:value={speed} oninput={() => gsap.globalTimeline.timeScale(speed)} />

		<button class:on={audioOn} onclick={enableAudio}>{audioOn ? '🔊 Sound on' : '🔈 Tap to enable sound'}</button>
		<label for="bv">Bauble sound volume: {Math.round(baubleVol * 100)}%</label>
		<input id="bv" type="range" min="0" max="1.5" step="0.05" bind:value={baubleVol} oninput={() => baubleAudio.setVolume(baubleVol)} />

		<div class="grid">
			<button class="primary" onclick={landAll}>▶ Spin & reveal (group)</button>
			<button onclick={heartbeat}>♥ Heartbeat (group)</button>
			<button onclick={fallAll}>⬇ Fall together</button>
			<button onclick={fallOne}>⬇ Fall one</button>
			<button onclick={shatterAndFall}>💥 Shatter + fall</button>
			<button onclick={shatterOnly}>💥 Shatter only</button>
			<button onclick={resetAll}>⟲ Reset</button>
		</div>

		<div class="stats">
			<span>{status}</span>
			{#if syncReport}<span>{syncReport}</span>{/if}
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
	.stage {
		flex: 1;
		min-width: 0;
	}
</style>
