<script lang="ts">
	// Gremory Studios Animation Playground: preview every animation in `animations-gsap` on real PixiJS objects.
	// Pick an animation, adjust duration / easing / intensity, then Play, Pause and Reset. No code needed.
	import { onDestroy, onMount } from 'svelte';
	import { Application, Container, Graphics, Sprite, Text, Texture } from 'pixi.js';
	import {
		ANIMATIONS,
		EASES,
		createAnimationScope,
		registerGsapPixi,
		resetTarget,
		setRestPose,
		type AnimationTargets,
	} from 'animations-gsap';

	type Props = { initial?: string; category?: string };
	const props: Props = $props();

	const categories = [...new Set(ANIMATIONS.map((a) => a.category))];
	const visible = props.category ? ANIMATIONS.filter((a) => a.category === props.category) : ANIMATIONS;

	let selectedId = $state(props.initial ?? visible[0].id);
	const selected = $derived(ANIMATIONS.find((a) => a.id === selectedId) ?? visible[0]);
	const start = ANIMATIONS.find((a) => a.id === props.initial) ?? visible[0];
	let duration = $state(start.defaults.duration);
	let ease = $state(start.defaults.ease);
	let intensity = $state(1);
	let loop = $state(start.defaults.loops);
	let paused = $state(false);
	let fps = $state(0);
	let status = $state('Loading…');

	let host: HTMLDivElement;
	let app: Application | undefined;
	// $state.raw: reactive for the buttons, but never proxied (a proxied GSAP timeline would break)
	let current = $state.raw<gsap.core.Timeline | undefined>();
	const scope = createAnimationScope();
	let resizeObserver: ResizeObserver | undefined;

	// your own symbol images (kept until the page is reloaded)
	type CustomArt = { id: number; name: string; url: string; texture: Texture };
	let customs = $state.raw<CustomArt[]>([]);
	let activeCustom = $state<number | null>(null);
	let dragOver = $state(false);
	let nextCustomId = 1;

	// saving to the device
	let recording = $state(false);
	let showGrid = $state(true);
	const VIDEO_TYPES = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];

	const download = (blob: Blob, filename: string) => {
		const url = URL.createObjectURL(blob);
		const a = document.createElement('a');
		a.href = url;
		a.download = filename;
		document.body.appendChild(a);
		a.click();
		a.remove();
		setTimeout(() => URL.revokeObjectURL(url), 10_000);
	};

	const fileBase = () => {
		const art = customs.find((c) => c.id === activeCustom)?.name;
		return [selected.id, art].filter(Boolean).join('-').replace(/[^\w.-]+/g, '_');
	};

	const codeLine = () =>
		`${selected.id}(target, { duration: ${duration}, ease: '${ease}', intensity: ${intensity}${loop ? ', repeat: -1' : ''} })`;

	/** Record one play-through (two cycles for looping animations) and download it as a video. */
	const saveVideo = async () => {
		if (!app || recording) return;
		const type = VIDEO_TYPES.find((t) => MediaRecorder.isTypeSupported(t));
		if (!type) {
			status = "This browser can't record video";
			return;
		}
		recording = true;
		status = 'Recording…';
		const stream = app.canvas.captureStream(60);
		const recorder = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 12_000_000 });
		const chunks: Blob[] = [];
		recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
		const done = new Promise<void>((r) => (recorder.onstop = () => r()));
		recorder.start();
		play();
		const tl = current;
		const seconds = tl ? (loop ? tl.duration() * 2 : tl.totalDuration()) : duration;
		await new Promise((r) => setTimeout(r, Math.min(20, seconds + 0.4) * 1000));
		recorder.stop();
		await done;
		stream.getTracks().forEach((t) => t.stop());
		const ext = type.startsWith('video/mp4') ? 'mp4' : 'webm';
		download(new Blob(chunks, { type }), `${fileBase()}.${ext}`);
		recording = false;
		status = `Saved ${fileBase()}.${ext}`;
	};

	/** Download the current settings and the code line as a small JSON file. */
	const saveSettings = () => {
		const data = {
			animation: selected.id,
			name: selected.name,
			options: { duration, ease, intensity, ...(loop ? { repeat: -1 } : {}) },
			code: codeLine(),
			symbol: customs.find((c) => c.id === activeCustom)?.name ?? null,
		};
		download(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), `${fileBase()}.json`);
		status = `Saved ${fileBase()}.json`;
	};
	let fpsTimer: ReturnType<typeof setInterval> | undefined;

	// ---- placeholder scene ------------------------------------------------------------------------------------
	const COLORS = { tile: 0x13263a, border: 0xd9a53b, scatter: 0x2e8b57, wild: 0xb3122e, text: 0xffffff, panel: 0x0d2a22 };
	const TILE = 110;

	const tile = (label: string, fill = COLORS.tile) => {
		const c = new Container();
		const g = new Graphics()
			.roundRect(-TILE / 2, -TILE / 2, TILE, TILE, 16)
			.fill(fill)
			.stroke({ width: 5, color: COLORS.border });
		const t = new Text({ text: label, style: { fill: COLORS.text, fontFamily: 'Arial', fontWeight: '900', fontSize: label.length > 3 ? 26 : 38 } });
		t.anchor.set(0.5);
		const art = new Container(); // the placeholder look
		art.label = 'art';
		art.addChild(g, t);
		const own = new Container(); // your image, when one is chosen
		own.label = 'own';
		c.addChild(art, own);
		return c;
	};

	const scene = new Container(); // shaken by Screen shake
	const grid = new Container(); // 6 x 4 reels behind everything
	const symbol = tile('H1');
	const wild = tile('WILD', COLORS.wild);
	const scatters = [tile('S', COLORS.scatter), tile('S', COLORS.scatter), tile('S', COLORS.scatter)];
	const overlay = new Graphics().roundRect(-TILE / 2 - 8, -2 * TILE - 8, TILE + 16, 4 * TILE + 16, 18).fill(0xffe066);
	const bigText = new Text({ text: 'BIG WIN!', style: { fill: 0xffd23f, fontFamily: 'Arial Black, Arial', fontWeight: '900', fontSize: 96, stroke: { color: 0x7a0010, width: 10 } } });
	const panel = new Container();
	const character = new Container();
	const ownCharacter = new Container(); // your image used as a whole character (no separate head / arms)

	const buildCharacter = () => {
		const body = new Graphics().roundRect(-55, -120, 110, 130, 40).fill(0xc8102e).stroke({ width: 5, color: 0xffffff });
		body.label = 'body';
		body.pivot.set(0, 10); // breathe from the feet
		const head = new Container();
		head.label = 'head';
		head.addChild(
			new Graphics().circle(0, -50, 48).fill(0xf2c79b).stroke({ width: 5, color: 0x5a3d1a }),
			new Graphics().circle(-16, -58, 6).fill(0x222222).circle(16, -58, 6).fill(0x222222),
			new Graphics().roundRect(-40, -110, 80, 26, 10).fill(0xc8102e).circle(0, -116, 10).fill(0xffffff),
		);
		head.y = -120; // pivot at the neck
		const arm = (label: string, x: number) => {
			const a = new Graphics().roundRect(-12, 0, 24, 80, 12).fill(0xc8102e).stroke({ width: 4, color: 0xffffff });
			a.label = label;
			a.position.set(x, -105); // pivot at the shoulder
			return a;
		};
		character.addChild(arm('armLeft', -62), arm('armRight', 62), body, head);
	};

	const buildPanel = () => {
		const g = new Graphics().roundRect(-260, -120, 520, 240, 30).fill(COLORS.panel).stroke({ width: 6, color: COLORS.border });
		const t = new Text({ text: 'FREE SPINS\n10', style: { fill: 0xffd23f, fontFamily: 'Arial', fontWeight: '900', fontSize: 54, align: 'center' } });
		t.anchor.set(0.5);
		panel.addChild(g, t);
	};

	const buildGrid = () => {
		for (let r = 0; r < 6; r++) for (let row = 0; row < 4; row++) {
			const g = new Graphics().roundRect(0, 0, TILE * 0.8, TILE * 0.8, 10).fill({ color: 0x1d3550, alpha: 0.6 });
			g.position.set(r * TILE * 0.85, row * TILE * 0.85);
			grid.addChild(g);
		}
	};

	const allTargets = () => [scene, symbol, wild, ...scatters, overlay, bigText, panel, character, ownCharacter];

	const activeTexture = () => customs.find((c) => c.id === activeCustom)?.texture;

	/** Put the chosen image (or the placeholders) on the symbol, Wild, Scatters and character. */
	const applyCustom = () => {
		const tex = activeTexture();
		for (const t of [symbol, wild, ...scatters]) {
			const art = t.getChildByLabel('art');
			const own = t.getChildByLabel('own');
			if (!art || !own) continue;
			for (const old of own.removeChildren()) old.destroy();
			art.visible = !tex;
			if (tex) {
				const sp = new Sprite(tex);
				sp.anchor.set(0.5);
				sp.scale.set((TILE * 1.1) / Math.max(tex.width, tex.height));
				own.addChild(sp);
			}
		}
		for (const old of ownCharacter.removeChildren()) old.destroy();
		if (tex) {
			const sp = new Sprite(tex);
			sp.anchor.set(0.5, 1); // stands on its feet, like the placeholder character
			sp.scale.set(250 / Math.max(tex.width, tex.height));
			ownCharacter.addChild(sp);
		}
	};

	const addFiles = async (files: Iterable<File>) => {
		let added = 0;
		for (const f of files) {
			if (!f.type.startsWith('image/')) continue;
			const url = URL.createObjectURL(f);
			try {
				const img = new Image();
				img.src = url;
				await img.decode();
				const texture = Texture.from(img);
				const id = nextCustomId++;
				customs = [...customs, { id, name: f.name.replace(/\.[^.]+$/, ''), url, texture }];
				activeCustom = id;
				added++;
			} catch {
				URL.revokeObjectURL(url);
				status = `Couldn't read ${f.name}`;
			}
		}
		if (added) {
			applyCustom();
			play();
		}
	};

	const useCustom = (id: number | null) => {
		activeCustom = id;
		applyCustom();
		play();
	};

	const removeCustom = (id: number) => {
		const c = customs.find((x) => x.id === id);
		if (!c) return;
		customs = customs.filter((x) => x.id !== id);
		if (activeCustom === id) activeCustom = customs.at(-1)?.id ?? null;
		applyCustom(); // detach the sprites before the texture goes
		c.texture.destroy(true);
		URL.revokeObjectURL(c.url);
		play();
	};

	const onDrop = (e: DragEvent) => {
		e.preventDefault();
		dragOver = false;
		if (e.dataTransfer?.files.length) addFiles([...e.dataTransfer.files]);
	};

	/** Show only what the selected animation needs, centred in the canvas, and record rest poses. */
	const layout = () => {
		if (!app) return;
		const w = app.screen.width;
		const h = app.screen.height;
		const cx = w / 2;
		const cy = h / 2;
		for (const t of allTargets()) resetTarget(t);
		scene.position.set(0, 0);
		grid.position.set(cx - grid.width / 2, cy - grid.height / 2);
		const kind = selected.target;
		const fit = Math.min(1, w / 900, h / 600);
		symbol.visible = kind === 'symbol';
		wild.visible = kind === 'wild';
		scatters.forEach((s) => (s.visible = kind === 'symbols'));
		overlay.visible = kind === 'overlay';
		bigText.visible = kind === 'text';
		panel.visible = kind === 'panel';
		const ownChar = !!activeTexture();
		character.visible = kind === 'character' && !ownChar;
		ownCharacter.visible = kind === 'character' && ownChar;
		grid.alpha = kind === 'scene' || kind === 'overlay' || kind === 'wild' ? 1 : 0.35;
		grid.visible = showGrid;
		symbol.position.set(cx, cy);
		symbol.scale.set(fit * 1.3);
		wild.position.set(cx, cy);
		wild.scale.set(fit * 0.8);
		scatters.forEach((s, i) => {
			s.position.set(cx + (i - 1) * 180 * fit, cy);
			s.scale.set(fit);
		});
		overlay.position.set(cx, cy);
		overlay.scale.set(fit * 0.8);
		overlay.alpha = 0;
		bigText.anchor.set(0.5);
		bigText.position.set(cx, cy);
		bigText.scale.set(fit);
		panel.position.set(cx, cy);
		panel.scale.set(fit);
		character.position.set(cx, cy + 90 * fit);
		character.scale.set(fit * 1.2);
		ownCharacter.position.set(cx, cy + 120 * fit);
		ownCharacter.scale.set(fit * 1.2);
		for (const t of [scene, symbol, wild, ...scatters, overlay, bigText, panel, character, ownCharacter]) setRestPose(t);
		for (const t of [...character.children]) setRestPose(t as Container);
	};

	// ---- controls ---------------------------------------------------------------------------------------------
	const targets = (): AnimationTargets => ({
		symbol: selected.target === 'wild' ? wild : symbol,
		symbols: scatters,
		overlay,
		scene,
		text: bigText,
		panel,
		character: activeTexture() ? ownCharacter : character,
	});

	const stop = () => {
		current?.kill();
		current = undefined;
		scope.destroy();
	};

	const play = () => {
		if (!app) return;
		stop();
		layout();
		current = scope.add(selected.play(targets(), { duration, ease, intensity, repeat: loop ? -1 : undefined }));
		paused = false;
		status = `Playing “${selected.name}”`;
		current.eventCallback('onComplete', () => (status = `Finished “${selected.name}” — press Replay`));
	};

	const togglePause = () => {
		if (!current) return;
		paused = !paused;
		if (paused) current.pause();
		else current.resume();
		status = paused ? 'Paused' : `Playing “${selected.name}”`;
	};

	const reset = () => {
		stop();
		layout();
		paused = false;
		status = 'Reset — press Play';
	};

	const choose = (id: string) => {
		selectedId = id;
		const a = ANIMATIONS.find((x) => x.id === id);
		if (a) {
			duration = a.defaults.duration;
			ease = a.defaults.ease;
			loop = a.defaults.loops;
			intensity = 1;
		}
		play();
	};

	onMount(async () => {
		registerGsapPixi();
		app = new Application();
		await app.init({ resizeTo: host, background: 0x0b1620, antialias: true, autoDensity: true, resolution: Math.min(2, window.devicePixelRatio || 1) });
		host.appendChild(app.canvas);
		buildGrid();
		buildCharacter();
		buildPanel();
		scene.addChild(grid, overlay, symbol, wild, ...scatters, panel, character, ownCharacter, bigText);
		app.stage.addChild(scene);
		// keep everything centred when the window or panel is resized
		resizeObserver = new ResizeObserver(() => {
			app?.resize();
			const wasPaused = paused;
			if (current) {
				const progress = current.progress();
				play();
				current.progress(progress);
				if (wasPaused) togglePause();
			} else layout();
		});
		resizeObserver.observe(host);
		fpsTimer = setInterval(() => (fps = Math.round(app?.ticker.FPS ?? 0)), 500);
		status = 'Ready';
		play();
	});

	onDestroy(() => {
		stop();
		resizeObserver?.disconnect();
		if (fpsTimer) clearInterval(fpsTimer);
		app?.destroy(true, { children: true });
		for (const c of customs) {
			c.texture.destroy(true);
			URL.revokeObjectURL(c.url);
		}
		app = undefined;
	});
</script>

<div class="playground">
	<aside>
		<h1>Animation Playground</h1>
		<p class="hint">Choose an animation, then use the buttons and sliders. Everything runs on real PixiJS objects with GSAP.</p>

		<label for="anim">Animation</label>
		<select id="anim" value={selectedId} onchange={(e) => choose((e.currentTarget as HTMLSelectElement).value)}>
			{#each categories as cat}
				{#if visible.some((a) => a.category === cat)}
					<optgroup label={cat}>
						{#each visible.filter((a) => a.category === cat) as a}
							<option value={a.id}>{a.name}</option>
						{/each}
					</optgroup>
				{/if}
			{/each}
		</select>
		<p class="desc">{selected.description}</p>

		<span class="label">Your symbols</span>
		<div class="symbols">
			<button class="thumb" class:on={activeCustom === null} onclick={() => useCustom(null)} title="Placeholder art" aria-pressed={activeCustom === null}>
				<span class="ph">H1</span>
			</button>
			{#each customs as c (c.id)}
				<div class="thumbwrap">
					<button class="thumb" class:on={activeCustom === c.id} onclick={() => useCustom(c.id)} title={c.name} aria-pressed={activeCustom === c.id}>
						<img src={c.url} alt={c.name} />
					</button>
					<button class="remove" onclick={() => removeCustom(c.id)} aria-label="Remove {c.name}">×</button>
				</div>
			{/each}
			<label class="thumb add" title="Add images">
				+
				<input
					type="file"
					accept="image/*"
					multiple
					aria-label="Add symbol images"
					onchange={(e) => {
						const input = e.currentTarget as HTMLInputElement;
						if (input.files) addFiles([...input.files]);
						input.value = '';
					}}
				/>
			</label>
		</div>
		<p class="hint">Add PNGs (transparent backgrounds work best), or drag them onto the stage. They're used for symbol, Wild, Scatter and character animations. Kept until you reload.</p>

		<div class="buttons">
			<button class="primary" onclick={play} disabled={recording}>{current ? '↻ Replay' : '▶ Play'}</button>
			<button onclick={togglePause} disabled={!current}>{paused ? '▶ Resume' : '❚❚ Pause'}</button>
			<button onclick={reset}>⟲ Reset</button>
		</div>

		<label for="dur">Duration: <b>{duration.toFixed(2)} s</b></label>
		<input id="dur" type="range" min="0.1" max="4" step="0.05" bind:value={duration} onchange={play} />

		<label for="int">Intensity: <b>{intensity.toFixed(1)}×</b></label>
		<input id="int" type="range" min="0.1" max="3" step="0.1" bind:value={intensity} onchange={play} />

		<label for="ease">Easing</label>
		<select id="ease" bind:value={ease} onchange={play}>
			{#each [...new Set([selected.defaults.ease, ...EASES])] as e}
				<option value={e}>{e}{e === selected.defaults.ease ? ' (default)' : ''}</option>
			{/each}
		</select>

		<label class="check"><input type="checkbox" bind:checked={loop} onchange={play} /> Loop forever</label>
		<label class="check"><input type="checkbox" bind:checked={showGrid} onchange={play} /> Show reel grid</label>

		<span class="label">Save to your device</span>
		<div class="buttons">
			<button onclick={saveVideo} disabled={recording}>{recording ? '● Recording…' : '⬇ Save video'}</button>
			<button onclick={saveSettings} disabled={recording}>⬇ Save settings</button>
		</div>

		<div class="status">
			<span>{status}</span>
			<span class:good={fps >= 55} class="fps">{fps} FPS</span>
		</div>
		<p class="code">Code: <code>{codeLine()}</code></p>
	</aside>
	<div
		class="stage"
		class:drag={dragOver}
		bind:this={host}
		role="region"
		aria-label="Animation stage: drop symbol images here"
		ondragover={(e) => {
			e.preventDefault();
			dragOver = true;
		}}
		ondragleave={() => (dragOver = false)}
		ondrop={onDrop}
	>
		{#if dragOver}<div class="drop">Drop your symbol images</div>{/if}
	</div>
</div>

<style>
	.playground {
		display: flex;
		height: 100vh;
		background: #0b1620;
		color: #fff;
		font-family: system-ui, Arial, sans-serif;
	}
	aside {
		width: 300px;
		flex: none;
		padding: 16px;
		box-sizing: border-box;
		background: #0d2a22;
		border-right: 3px solid #d9a53b;
		overflow-y: auto;
		overflow-x: hidden;
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
	h1 {
		font-size: 20px;
		margin: 0;
		color: #ffd23f;
	}
	.hint,
	.desc {
		margin: 0;
		font-size: 13px;
		color: rgba(255, 255, 255, 0.75);
	}
	.desc {
		min-height: 34px;
	}
	label {
		font-size: 13px;
		margin-top: 6px;
	}
	select,
	input[type='range'] {
		width: 100%;
	}
	select {
		padding: 6px;
		border-radius: 8px;
		background: #13263a;
		color: #fff;
		border: 1px solid #d9a53b;
	}
	.buttons {
		display: flex;
		gap: 6px;
		margin: 6px 0;
	}
	button {
		flex: 1;
		padding: 8px 4px;
		border-radius: 8px;
		border: 1px solid #d9a53b;
		background: #13263a;
		color: #fff;
		font-weight: 700;
		cursor: pointer;
	}
	button.primary {
		background: #d9a53b;
		color: #0d2a22;
	}
	button:disabled {
		opacity: 0.4;
		cursor: default;
	}
	.check {
		display: flex;
		align-items: center;
		gap: 6px;
	}
	.status {
		display: flex;
		justify-content: space-between;
		font-size: 13px;
		margin-top: 8px;
		padding: 8px;
		border-radius: 8px;
		background: rgba(0, 0, 0, 0.3);
	}
	.fps {
		color: #ff8a65;
		font-weight: 700;
	}
	.fps.good {
		color: #7ee081;
	}
	.code {
		font-size: 11px;
		color: rgba(255, 255, 255, 0.6);
		word-break: break-word;
	}
	.stage {
		flex: 1;
		min-width: 0;
		position: relative;
	}
	.stage.drag {
		outline: 4px dashed #ffd23f;
		outline-offset: -12px;
	}
	.drop {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		font-size: 28px;
		font-weight: 900;
		color: #ffd23f;
		background: rgba(0, 0, 0, 0.45);
		pointer-events: none;
	}
	.label {
		font-size: 13px;
		margin-top: 6px;
	}
	.symbols {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}
	.thumbwrap {
		position: relative;
	}
	.thumb {
		flex: none;
		width: 52px;
		height: 52px;
		padding: 3px;
		margin: 0;
		display: grid;
		place-items: center;
		border-radius: 8px;
		border: 2px solid rgba(217, 165, 59, 0.45);
		background: #13263a;
		color: #fff;
		font-size: 15px;
		font-weight: 900;
		cursor: pointer;
		box-sizing: border-box;
	}
	.thumb.on {
		border-color: #ffd23f;
		box-shadow: 0 0 0 2px #ffd23f;
	}
	.thumb img {
		max-width: 100%;
		max-height: 100%;
		object-fit: contain;
	}
	.thumb.add {
		font-size: 24px;
		border-style: dashed;
		position: relative;
	}
	.thumb.add input {
		position: absolute;
		inset: 0;
		opacity: 0;
		cursor: pointer;
	}
	.thumb.add:focus-within {
		box-shadow: 0 0 0 2px #ffd23f;
	}
	.remove {
		position: absolute;
		top: -6px;
		right: -6px;
		flex: none;
		width: 20px;
		height: 20px;
		padding: 0;
		border-radius: 50%;
		font-size: 13px;
		line-height: 1;
		background: #b3122e;
		border: 1px solid #fff;
	}
</style>
