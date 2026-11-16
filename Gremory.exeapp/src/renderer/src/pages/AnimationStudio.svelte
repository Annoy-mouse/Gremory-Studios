<script lang="ts">
  import { onDestroy, onMount, untrack } from 'svelte';
  import {
    Clapperboard, Copy, Download, Eye, EyeOff, FilePlus, Film, Grid3x3, ImagePlus, Lock, LockOpen, Maximize, Pause, Play, Plus, Redo2, Repeat, RotateCcw, Save, Shapes, Sparkles, Square, Trash2, Undo2, Upload, Diamond, ChevronUp, ChevronDown, PackagePlus,
  } from '@lucide/svelte';
  import type { AnimLayer, AnimProp, AnimationDoc, AnimationSummary, AnimAsset, Ease } from '@shared/animation.ts';
  import { ANIM_PROPS, ANIM_SCHEMA_VERSION, EASES, RESOLUTIONS, defaultBase, sampleTrack } from '@shared/animation.ts';
  import { api, errorMessage, unwrap } from '../lib/api.ts';
  import { projects } from '../lib/stores.svelte.ts';
  import { router } from '../lib/router.svelte.ts';
  import { confirm } from '../lib/studio.svelte.ts';
  import { toasts } from '../lib/toasts.svelte.ts';
  import { AnimStage, bakeFrames, easeFn, loadTexture } from '../lib/anim/stage.ts';
  import { PRESETS, applyPreset, newId, shapeLayer } from '../lib/anim/presets.ts';
  import Modal from '../components/Modal.svelte';

  let { projectId: initialProject, animationId: initialAnim }: { projectId?: string; animationId?: string } = $props();

  let projectId = $state<string | null>(untrack(() => initialProject) ?? null);
  let list = $state<AnimationSummary[]>([]);
  let assets = $state<AnimAsset[]>([]);
  let doc = $state<AnimationDoc | null>(null);
  let dirty = $state(false);
  let busy = $state(false);
  let selectedId = $state<string | null>(null);
  let time = $state(0);
  let playing = $state(false);
  let zoom = $state(0.5);
  let showGrid = $state(true);
  let snap = $state(true);
  let gridSize = $state(50);
  let selectedKey = $state<{ prop: AnimProp; t: number } | null>(null);
  let host: HTMLDivElement | undefined = $state();
  let stage: AnimStage | null = null;
  let stageReady = $state(false);
  let undoStack: string[] = [];
  let redoStack: string[] = [];
  let newOpen = $state(false);
  let newName = $state('Symbol win');
  let newRes = $state('symbol');
  let bakeOpen = $state(false);
  let bakeFps = $state(30);
  let bakeScale = $state(0.5);
  let bakeProgress = $state<[number, number] | null>(null);

  const layer = $derived(doc?.layers.find((l) => l.id === selectedId) ?? null);
  const projectList = $derived(projects.items.filter((p) => p.health === 'ok'));

  // ------------------------------------------------------------- loading
  async function loadProject(id: string): Promise<void> {
    try {
      list = await unwrap(api.animation.list(id));
      assets = await unwrap(api.animation.assets(id));
    } catch (e) {
      toasts.error(errorMessage(e));
    }
  }

  async function ensureTextures(d: AnimationDoc): Promise<void> {
    if (!stage || !projectId) return;
    for (const l of d.layers) {
      if (l.asset && !stage.textures[l.asset]) {
        try {
          stage.textures[l.asset] = await loadTexture(await unwrap(api.animation.readAsset(projectId, l.asset)));
        } catch (e) {
          toasts.error(errorMessage(e));
        }
      }
    }
  }

  async function open(id: string): Promise<void> {
    if (!projectId) return;
    if (dirty && !(await confirm({ title: 'Discard changes?', message: `“${doc?.name}” has unsaved changes.`, confirmLabel: 'Discard', danger: true }))) return;
    try {
      const d = await unwrap(api.animation.load(projectId, id));
      await ensureTextures(d);
      doc = d;
      time = 0;
      selectedId = d.layers[0]?.id ?? null;
      undoStack = [];
      redoStack = [];
      dirty = false;
    } catch (e) {
      toasts.error(errorMessage(e));
    }
  }

  onMount(async () => {
    stage = new AnimStage({
      onSelect: (id) => {
        selectedId = id;
        selectedKey = null;
      },
      onDrag: (id, x, y, mode, start, dx, dy) => dragLayer(id, x, y, mode, start, dx, dy),
      onDragEnd: () => {},
      onTime: (t, p) => {
        time = t;
        playing = p;
      },
      onZoom: (z) => (zoom = z),
    });
    if (host) await stage.init(host);
    stageReady = true;
    if (!projectId && projectList.length === 1) projectId = projectList[0].id;
    if (projectId) {
      await loadProject(projectId);
      if (initialAnim) await open(initialAnim);
      else if (list[0]) await open(list[0].id);
    }
  });
  onDestroy(() => stage?.destroy());

  // Rebuild the canvas whenever the document changes.
  $effect(() => {
    if (!doc || !stageReady || !stage) return;
    const snap = JSON.parse(JSON.stringify(doc)) as AnimationDoc;
    untrack(() => {
      stage!.selected = selectedId;
      stage!.setDoc(snap, time);
    });
  });
  $effect(() => {
    if (stage) stage.selected = selectedId;
  });
  $effect(() => {
    if (!stage) return;
    stage.showGrid = showGrid;
    stage.gridSize = gridSize;
    stage.drawGrid();
  });

  // ------------------------------------------------------------- editing
  function checkpoint(): void {
    if (!doc) return;
    undoStack.push(JSON.stringify(doc));
    if (undoStack.length > 80) undoStack.shift();
    redoStack = [];
    dirty = true;
  }
  function undo(): void {
    if (!doc || !undoStack.length) return;
    redoStack.push(JSON.stringify(doc));
    doc = JSON.parse(undoStack.pop()!);
    dirty = true;
  }
  function redo(): void {
    if (!doc || !redoStack.length) return;
    undoStack.push(JSON.stringify(doc));
    doc = JSON.parse(redoStack.pop()!);
    dirty = true;
  }

  const rt = (t: number) => Math.round(t * 100) / 100;

  function valueAt(l: AnimLayer, p: AnimProp, t = time): number {
    return sampleTrack(l.tracks[p], l.base[p], t, easeFn);
  }

  /** Sets a property: a keyframe at the playhead if the property is animated, otherwise its base value. */
  function setProp(l: AnimLayer, p: AnimProp, v: number, record = true): void {
    if (!Number.isFinite(v)) return;
    if (record) checkpoint();
    const track = l.tracks[p];
    if (track && track.length) upsertKey(l, p, rt(time), v);
    else l.base[p] = v;
  }

  function upsertKey(l: AnimLayer, p: AnimProp, t: number, v: number, ease?: Ease): void {
    const track = (l.tracks[p] ??= []);
    const k = track.find((x) => Math.abs(x.t - t) < 0.005);
    if (k) k.value = v;
    else {
      track.push({ t, value: v, ease: ease ?? 'power2.out' });
      track.sort((a, b) => a.t - b.t);
    }
  }

  function addKey(p: AnimProp): void {
    if (!layer) return;
    checkpoint();
    upsertKey(layer, p, rt(time), valueAt(layer, p));
    selectedKey = { prop: p, t: rt(time) };
  }

  function deleteKey(): void {
    if (!layer || !selectedKey) return;
    checkpoint();
    const tr = layer.tracks[selectedKey.prop];
    if (tr) {
      const keep = tr.filter((k) => Math.abs(k.t - selectedKey!.t) > 0.005);
      if (keep.length) layer.tracks[selectedKey.prop] = keep;
      else {
        delete layer.tracks[selectedKey.prop];
      }
    }
    selectedKey = null;
  }

  const selKey = $derived(layer && selectedKey ? (layer.tracks[selectedKey.prop]?.find((k) => Math.abs(k.t - selectedKey!.t) < 0.005) ?? null) : null);

  let dragCheckpointed = false;
  function dragLayer(id: string, x: number, y: number, mode: 'move' | 'scale' | 'rotate', start: { x: number; y: number; scaleX: number; scaleY: number; rotation: number }, dx: number, dy: number): void {
    const l = doc?.layers.find((q) => q.id === id);
    if (!l || l.locked) return;
    if (!dragCheckpointed) {
      checkpoint();
      dragCheckpointed = true;
      setTimeout(() => (dragCheckpointed = false), 400);
    }
    if (mode === 'move') {
      const sx = snap ? Math.round(x / (gridSize / 2)) * (gridSize / 2) : Math.round(x);
      const sy = snap ? Math.round(y / (gridSize / 2)) * (gridSize / 2) : Math.round(y);
      setProp(l, 'x', sx, false);
      setProp(l, 'y', sy, false);
    } else if (mode === 'scale') {
      const f = Math.max(0.05, 1 + (dx - dy) / 200);
      setProp(l, 'scaleX', +(start.scaleX * f).toFixed(3), false);
      setProp(l, 'scaleY', +(start.scaleY * f).toFixed(3), false);
    } else {
      const r = start.rotation + dx / 2;
      setProp(l, 'rotation', snap ? Math.round(r / 15) * 15 : Math.round(r), false);
    }
  }

  // ------------------------------------------------------------- documents
  async function createDoc(): Promise<void> {
    if (!projectId) return;
    const res = RESOLUTIONS.find((r) => r.id === newRes) ?? RESOLUTIONS[0];
    const slug = newName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'animation';
    const d: AnimationDoc = {
      $schema: 'gremory-studio/animation',
      schemaVersion: ANIM_SCHEMA_VERSION,
      id: `${slug}-${Date.now().toString(36).slice(-5)}`,
      name: newName.trim() || 'Animation',
      width: res.width,
      height: res.height,
      background: '#1a1426',
      duration: 1.5,
      loop: false,
      speed: 1,
      layers: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      preset: null,
    };
    try {
      await unwrap(api.animation.save(projectId, d));
      newOpen = false;
      dirty = false;
      await loadProject(projectId);
      await open(d.id);
      stage?.fit();
    } catch (e) {
      toasts.error(errorMessage(e));
    }
  }

  async function save(): Promise<void> {
    if (!doc || !projectId) return;
    busy = true;
    try {
      await unwrap(api.animation.save(projectId, JSON.parse(JSON.stringify(doc))));
      dirty = false;
      await loadProject(projectId);
      toasts.success('Animation saved.');
    } catch (e) {
      toasts.error(errorMessage(e));
    } finally {
      busy = false;
    }
  }

  async function duplicate(): Promise<void> {
    if (!doc || !projectId) return;
    if (dirty) await save();
    try {
      const s = await unwrap(api.animation.duplicate(projectId, doc.id));
      await loadProject(projectId);
      await open(s.id);
    } catch (e) {
      toasts.error(errorMessage(e));
    }
  }

  async function remove(): Promise<void> {
    if (!doc || !projectId) return;
    if (!(await confirm({ title: 'Delete this animation?', message: `“${doc.name}” will be deleted from the project. Images stay in the project.`, confirmLabel: 'Delete', danger: true }))) return;
    await unwrap(api.animation.remove(projectId, doc.id)).catch((e) => toasts.error(errorMessage(e)));
    doc = null;
    dirty = false;
    await loadProject(projectId);
  }

  async function exportConfig(): Promise<void> {
    if (!doc || !projectId) return;
    if (dirty) await save();
    const p = await unwrap(api.animation.exportConfig(projectId, doc.id)).catch((e) => (toasts.error(errorMessage(e)), null));
    if (p) toasts.success(`Exported to ${p}`);
  }

  async function addToGame(): Promise<void> {
    if (!doc || !projectId) return;
    if (dirty) await save();
    try {
      const r = await unwrap(api.animation.addToGame(projectId, doc.id));
      toasts.success(`Added to apps/${r.app}: ${r.files.length} files in src/animations.`);
      if (r.needsInstall) {
        const ok = await confirm({ title: 'Install dependencies?', message: `The game now uses gsap and pixi.js directly (at the engine’s versions). Run pnpm install so it can import them?`, confirmLabel: 'Install' });
        if (ok) await unwrap(api.engine.install());
      }
    } catch (e) {
      toasts.error(errorMessage(e));
    }
  }

  async function bake(): Promise<void> {
    if (!doc || !projectId || !stage) return;
    if (dirty) await save();
    bakeProgress = [0, 1];
    try {
      const r = await bakeFrames(JSON.parse(JSON.stringify(doc)), stage.textures, bakeFps, bakeScale, (d, t) => (bakeProgress = [d, t]));
      const saved = await unwrap(api.animation.bakeSpriteSheet(projectId, doc.id, { ...r, fps: bakeFps }));
      if (saved) toasts.success(`Sprite sheet saved: ${r.frames.length} frames → ${saved.png}`);
      bakeOpen = false;
    } catch (e) {
      toasts.error(errorMessage(e));
    } finally {
      bakeProgress = null;
    }
  }

  // ------------------------------------------------------------- layers
  function addLayer(l: AnimLayer): void {
    if (!doc) return;
    checkpoint();
    doc.layers.push(l);
    selectedId = l.id;
  }

  async function addImage(asset: AnimAsset, at?: { x: number; y: number }): Promise<void> {
    if (!doc || !projectId || !stage) return;
    if (!stage.textures[asset.file]) stage.textures[asset.file] = await loadTexture(await unwrap(api.animation.readAsset(projectId, asset.file)));
    const fit = Math.min(1, (doc.width * 0.6) / asset.width, (doc.height * 0.6) / asset.height);
    addLayer({
      id: newId(),
      name: asset.file.replace(/\.[a-z]+$/i, ''),
      asset: asset.file,
      shape: null,
      color: '#ffffff',
      width: Math.round(asset.width * fit),
      height: Math.round(asset.height * fit),
      pivotX: 0.5,
      pivotY: 0.5,
      visible: true,
      locked: false,
      blend: 'normal',
      base: { ...defaultBase(), x: Math.round(at?.x ?? doc.width / 2), y: Math.round(at?.y ?? doc.height / 2) },
      tracks: {},
    });
  }

  async function importImage(): Promise<void> {
    if (!projectId) return;
    try {
      const a = await unwrap(api.animation.importAsset(projectId));
      if (a) {
        assets = await unwrap(api.animation.assets(projectId));
        await addImage(a);
      }
    } catch (e) {
      toasts.error(errorMessage(e));
    }
  }

  async function ondrop(e: DragEvent): Promise<void> {
    e.preventDefault();
    if (!projectId || !doc || !stage) return;
    for (const f of [...(e.dataTransfer?.files ?? [])]) {
      if (!/\.(png|jpe?g|webp)$/i.test(f.name)) {
        toasts.error(`${f.name}: use PNG, JPEG or WebP.`);
        continue;
      }
      const buf = new Uint8Array(await f.arrayBuffer());
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      try {
        const a = await unwrap(api.animation.importAssetBytes(projectId, f.name, btoa(bin)));
        assets = await unwrap(api.animation.assets(projectId));
        await addImage(a, stage.toStage(e.clientX, e.clientY));
      } catch (err) {
        toasts.error(errorMessage(err));
      }
    }
  }

  function moveLayer(dir: -1 | 1): void {
    if (!doc || !layer) return;
    const i = doc.layers.indexOf(layer);
    const j = i + dir;
    if (j < 0 || j >= doc.layers.length) return;
    checkpoint();
    [doc.layers[i], doc.layers[j]] = [doc.layers[j], doc.layers[i]];
  }

  function deleteLayer(): void {
    if (!doc || !layer) return;
    checkpoint();
    doc.layers = doc.layers.filter((l) => l.id !== layer!.id);
    selectedId = null;
  }

  function preset(id: string): void {
    if (!doc || !layer) {
      toasts.show('Choose a layer for the preset first.');
      return;
    }
    checkpoint();
    try {
      applyPreset(doc, layer.id, id, rt(time));
      doc.preset = id;
      toasts.success(`${PRESETS.find((p) => p.id === id)?.name} added at ${rt(time).toFixed(2)} s.`);
    } catch (e) {
      toasts.error(errorMessage(e));
    }
  }

  // ------------------------------------------------------------- playback
  function togglePlay(): void {
    if (!stage) return;
    if (stage.playing) {
      stage.pause();
      playing = false;
    } else {
      stage.play();
      playing = true;
    }
  }
  function stop(): void {
    stage?.seek(0);
    time = 0;
    playing = false;
  }
  function restart(): void {
    stage?.seek(0);
    time = 0;
    stage?.play();
    playing = true;
  }
  function scrub(t: number): void {
    time = t;
    playing = false;
    stage?.seek(t);
  }

  // Timeline keyframe dragging
  let keyDrag: { prop: AnimProp; t: number; el: HTMLElement } | null = null;
  function keyDown(e: PointerEvent, prop: AnimProp, t: number): void {
    e.stopPropagation();
    selectedKey = { prop, t };
    scrub(t);
    keyDrag = { prop, t, el: (e.currentTarget as HTMLElement).parentElement! };
    checkpoint();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function keyMove(e: PointerEvent): void {
    if (!keyDrag || !layer || !doc) return;
    const r = keyDrag.el.getBoundingClientRect();
    const nt = rt(Math.max(0, Math.min(doc.duration, ((e.clientX - r.left) / r.width) * doc.duration)));
    const k = layer.tracks[keyDrag.prop]?.find((x) => Math.abs(x.t - keyDrag!.t) < 0.005);
    if (k && nt !== keyDrag.t && !layer.tracks[keyDrag.prop]!.some((x) => x !== k && Math.abs(x.t - nt) < 0.005)) {
      k.t = nt;
      layer.tracks[keyDrag.prop]!.sort((a, b) => a.t - b.t);
      keyDrag.t = nt;
      selectedKey = { prop: keyDrag.prop, t: nt };
      scrub(nt);
    }
  }
  function keyUp(): void {
    keyDrag = null;
  }
  function rulerDown(e: PointerEvent): void {
    if (!doc) return;
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    scrub(rt(Math.max(0, Math.min(doc.duration, ((e.clientX - r.left) / r.width) * doc.duration))));
  }

  function onkeydown(e: KeyboardEvent): void {
    const tag = (e.target as HTMLElement).tagName;
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.ctrlKey && e.key.toLowerCase() === 'z') {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
    } else if (e.ctrlKey && e.key.toLowerCase() === 'y') {
      e.preventDefault();
      redo();
    } else if (e.ctrlKey && e.key.toLowerCase() === 's') {
      e.preventDefault();
      void save();
    } else if (e.key === ' ' && doc) {
      e.preventDefault();
      togglePlay();
    } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedKey) {
      e.preventDefault();
      deleteKey();
    }
  }

  // Leaving with unsaved changes
  $effect(() => {
    if (!dirty) {
      router.setGuard(null);
      return;
    }
    router.setGuard((to) => {
      void confirm({ title: 'Leave without saving?', message: `“${doc?.name}” has unsaved changes.`, confirmLabel: 'Leave', danger: true }).then((ok) => {
        if (ok) {
          dirty = false;
          router.force(to);
        }
      });
      return false;
    });
    return () => router.setGuard(null);
  });

  const PROP_LABEL: Record<AnimProp, string> = { x: 'X', y: 'Y', scaleX: 'Scale X', scaleY: 'Scale Y', rotation: 'Rotation °', alpha: 'Opacity', tint: 'Tint', blur: 'Blur' };
  const hex = (n: number) => `#${Math.round(n).toString(16).padStart(6, '0').slice(-6)}`;
  const ticks = $derived(doc ? Array.from({ length: Math.floor(doc.duration / 0.25) + 1 }, (_, i) => i * 0.25) : []);
</script>

<svelte:window {onkeydown} />

<div class="studio" data-testid="animation-studio">
  <header class="top">
    <h1><Clapperboard size={18} /> Animation Studio</h1>
    <select class="input sm" bind:value={projectId} onchange={() => projectId && ((doc = null), loadProject(projectId))} aria-label="Game" data-testid="anim-project">
      <option value={null}>Choose a game…</option>
      {#each projectList as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
    </select>
    {#if projectId}
      <select class="input sm" value={doc?.id ?? ''} onchange={(e) => open(e.currentTarget.value)} aria-label="Animation" data-testid="anim-select">
        <option value="" disabled>{list.length ? 'Open an animation…' : 'No animations yet'}</option>
        {#each list as a (a.id)}<option value={a.id}>{a.name}</option>{/each}
      </select>
      <button class="btn sm" onclick={() => (newOpen = true)} data-testid="anim-new"><FilePlus size={15} /> New</button>
    {/if}
    <span class="grow"></span>
    {#if doc}
      <button class="btn sm icon" onclick={undo} title="Undo (Ctrl+Z)" aria-label="Undo"><Undo2 size={15} /></button>
      <button class="btn sm icon" onclick={redo} title="Redo (Ctrl+Y)" aria-label="Redo"><Redo2 size={15} /></button>
      <button class="btn sm primary" onclick={save} disabled={busy || !dirty} data-testid="anim-save"><Save size={15} /> {dirty ? 'Save' : 'Saved'}</button>
      <button class="btn sm" onclick={duplicate} title="Duplicate"><Copy size={15} /></button>
      <button class="btn sm" onclick={exportConfig} title="Export config (JSON)"><Download size={15} /> Export</button>
      <button class="btn sm" onclick={() => (bakeOpen = true)} title="Render frames into a sprite sheet"><Film size={15} /> Sprite sheet</button>
      <button class="btn sm" onclick={addToGame} data-testid="anim-add-to-game"><PackagePlus size={15} /> Add to game</button>
      <button class="btn sm ghost icon" onclick={remove} title="Delete animation" aria-label="Delete animation"><Trash2 size={15} /></button>
    {/if}
  </header>

  <div class="main">
    <aside class="left">
      <div class="panel-h">Layers</div>
      {#if doc}
        <div class="gs-row tools">
          <button class="btn sm" onclick={importImage} title="Import an image (or drop files on the canvas)"><ImagePlus size={14} /> Image</button>
          <button class="btn sm" onclick={() => addLayer(shapeLayer('Shape', 'circle', 160, 160, doc!.width / 2, doc!.height / 2, 0xe0405a))} data-testid="anim-add-shape"><Shapes size={14} /> Shape</button>
        </div>
        <ul class="layers">
          {#each [...doc.layers].reverse() as l (l.id)}
            <li class:on={l.id === selectedId}>
              <button class="lname" onclick={() => ((selectedId = l.id), (selectedKey = null))}>{l.name}</button>
              <button class="ic" onclick={() => (checkpoint(), (l.visible = !l.visible))} aria-label="Toggle visibility">{#if l.visible}<Eye size={13} />{:else}<EyeOff size={13} />{/if}</button>
              <button class="ic" onclick={() => (l.locked = !l.locked)} aria-label="Toggle lock">{#if l.locked}<Lock size={13} />{:else}<LockOpen size={13} />{/if}</button>
            </li>
          {:else}
            <li class="hint pad">Add an image or a shape, or drop images on the canvas.</li>
          {/each}
        </ul>
        {#if layer}
          <div class="gs-row tools">
            <button class="btn sm icon" onclick={() => moveLayer(1)} title="Bring forward" aria-label="Bring forward"><ChevronUp size={14} /></button>
            <button class="btn sm icon" onclick={() => moveLayer(-1)} title="Send backward" aria-label="Send backward"><ChevronDown size={14} /></button>
            <button class="btn sm icon ghost" onclick={deleteLayer} title="Delete layer" aria-label="Delete layer"><Trash2 size={14} /></button>
          </div>
        {/if}
        <div class="panel-h">Presets</div>
        <div class="presets">
          {#each PRESETS as p (p.id)}
            <button class="preset" onclick={() => preset(p.id)} title={p.description} disabled={!layer} data-preset={p.id}><Sparkles size={13} /> {p.name}</button>
          {/each}
        </div>
        {#if assets.length}
          <div class="panel-h">Project images</div>
          <div class="assets">
            {#each assets as a (a.file)}<button class="asset" onclick={() => addImage(a)} title="Add {a.file} ({a.width}×{a.height})">{a.file}</button>{/each}
          </div>
        {/if}
      {/if}
    </aside>

    <section class="center">
      <div class="canvas" bind:this={host} ondragover={(e) => e.preventDefault()} ondrop={ondrop} role="application" aria-label="Animation canvas" data-testid="anim-canvas">
        {#if !doc}
          <div class="empty">
            {#if !projectId}Choose a game to start.{:else if list.length}Open an animation from the list.{:else}<button class="btn primary" onclick={() => (newOpen = true)}><Plus size={16} /> New animation</button>{/if}
          </div>
        {/if}
      </div>
      {#if doc}
        <div class="viewbar gs-row">
          <button class="btn sm icon" class:on={showGrid} onclick={() => (showGrid = !showGrid)} title="Grid" aria-label="Grid"><Grid3x3 size={14} /></button>
          <label class="hint chk"><input type="checkbox" bind:checked={snap} /> Snap</label>
          <select class="input sm tiny" bind:value={gridSize} aria-label="Grid size"><option value={10}>10px</option><option value={25}>25px</option><option value={50}>50px</option><option value={100}>100px</option></select>
          <button class="btn sm icon" onclick={() => stage?.fit()} title="Fit" aria-label="Fit"><Maximize size={14} /></button>
          <span class="hint">{Math.round(zoom * 100)}%</span>
          <span class="grow"></span>
          <select class="input sm" value={RESOLUTIONS.find((r) => r.width === doc!.width && r.height === doc!.height)?.id ?? ''} onchange={(e) => { const r = RESOLUTIONS.find((x) => x.id === e.currentTarget.value); if (r && doc) { checkpoint(); doc.width = r.width; doc.height = r.height; setTimeout(() => stage?.fit()); } }} aria-label="Resolution" data-testid="anim-resolution">
            <option value="" disabled>{doc.width}×{doc.height}</option>
            {#each RESOLUTIONS as r (r.id)}<option value={r.id}>{r.label}</option>{/each}
          </select>
          <span class="hint">Drag: move · Shift+drag: scale · Alt+drag: rotate · wheel: zoom · drag empty space: pan</span>
        </div>
      {/if}
    </section>

    <aside class="right">
      {#if doc}
        <div class="panel-h">Animation</div>
        <div class="props">
          <label>Name<input class="input sm" value={doc.name} onchange={(e) => (checkpoint(), (doc!.name = e.currentTarget.value.slice(0, 80) || doc!.name))} /></label>
          <label>Duration (s)<input class="input sm" type="number" min="0.1" max="120" step="0.1" value={doc.duration} onchange={(e) => (checkpoint(), (doc!.duration = Math.max(0.1, Math.min(120, +e.currentTarget.value || 1))))} /></label>
          <label>Background<input class="input sm" type="color" value={doc.background} onchange={(e) => (checkpoint(), (doc!.background = e.currentTarget.value))} /></label>
          <label>Width<input class="input sm" type="number" min="16" max="8192" value={doc.width} onchange={(e) => (checkpoint(), (doc!.width = Math.max(16, Math.min(8192, Math.round(+e.currentTarget.value)))))} /></label>
          <label>Height<input class="input sm" type="number" min="16" max="8192" value={doc.height} onchange={(e) => (checkpoint(), (doc!.height = Math.max(16, Math.min(8192, Math.round(+e.currentTarget.value)))))} /></label>
        </div>
        {#if layer}
          <div class="panel-h">Layer · {layer.name}</div>
          <div class="props">
            <label>Name<input class="input sm" value={layer.name} onchange={(e) => (checkpoint(), (layer!.name = e.currentTarget.value.slice(0, 60) || layer!.name))} /></label>
            <label>Width<input class="input sm" type="number" min="1" value={layer.width} onchange={(e) => (checkpoint(), (layer!.width = Math.max(1, +e.currentTarget.value)))} /></label>
            <label>Height<input class="input sm" type="number" min="1" value={layer.height} onchange={(e) => (checkpoint(), (layer!.height = Math.max(1, +e.currentTarget.value)))} /></label>
            <label>Pivot X<input class="input sm" type="number" min="0" max="1" step="0.05" value={layer.pivotX} onchange={(e) => (checkpoint(), (layer!.pivotX = Math.max(0, Math.min(1, +e.currentTarget.value))))} /></label>
            <label>Pivot Y<input class="input sm" type="number" min="0" max="1" step="0.05" value={layer.pivotY} onchange={(e) => (checkpoint(), (layer!.pivotY = Math.max(0, Math.min(1, +e.currentTarget.value))))} /></label>
            <label>Blend<select class="input sm" value={layer.blend} onchange={(e) => (checkpoint(), (layer!.blend = e.currentTarget.value as AnimLayer['blend']))}><option>normal</option><option>add</option><option>screen</option><option>multiply</option></select></label>
          </div>
          <div class="panel-h">Properties at {time.toFixed(2)} s</div>
          <div class="props anim">
            {#each ANIM_PROPS as p (p)}
              {@const animated = !!layer.tracks[p]?.length}
              <div class="prop" class:animated>
                <span>{PROP_LABEL[p]}</span>
                {#if p === 'tint'}
                  <input class="input sm" type="color" value={hex(valueAt(layer, p))} onchange={(e) => setProp(layer!, p, parseInt(e.currentTarget.value.slice(1), 16))} />
                {:else}
                  <input class="input sm" type="number" step={p === 'alpha' || p.startsWith('scale') ? 0.05 : 1} value={+valueAt(layer, p).toFixed(3)} onchange={(e) => setProp(layer!, p, +e.currentTarget.value)} data-prop={p} />
                {/if}
                <button class="ic key" class:on={animated} onclick={() => addKey(p)} title="Add keyframe at the playhead" aria-label="Add {PROP_LABEL[p]} keyframe" data-key={p}><Diamond size={13} /></button>
              </div>
            {/each}
          </div>
          {#if selKey && selectedKey}
            <div class="panel-h">Keyframe · {PROP_LABEL[selectedKey.prop]} @ {selKey.t.toFixed(2)} s</div>
            <div class="props">
              <label>Ease (into this key)<select class="input sm" value={selKey.ease} onchange={(e) => (checkpoint(), (selKey!.ease = e.currentTarget.value as Ease))} data-testid="anim-ease">{#each EASES as ez (ez)}<option value={ez}>{ez}</option>{/each}</select></label>
              <button class="btn sm ghost" onclick={deleteKey}><Trash2 size={13} /> Delete keyframe</button>
            </div>
          {/if}
        {/if}
      {/if}
    </aside>
  </div>

  {#if doc}
    <footer class="timeline">
      <div class="transport gs-row">
        <button class="btn sm icon" onclick={togglePlay} aria-label={playing ? 'Pause' : 'Play'} data-testid="anim-play">{#if playing}<Pause size={15} />{:else}<Play size={15} />{/if}</button>
        <button class="btn sm icon" onclick={stop} aria-label="Stop"><Square size={15} /></button>
        <button class="btn sm icon" onclick={restart} aria-label="Restart"><RotateCcw size={15} /></button>
        <button class="btn sm icon" class:on={doc.loop} onclick={() => (checkpoint(), (doc!.loop = !doc!.loop))} aria-label="Loop" title="Loop"><Repeat size={15} /></button>
        <label class="hint">Speed
          <select class="input sm tiny" value={doc.speed} onchange={(e) => (checkpoint(), (doc!.speed = +e.currentTarget.value))}>
            {#each [0.25, 0.5, 1, 1.5, 2] as s (s)}<option value={s}>{s}×</option>{/each}
          </select>
        </label>
        <span class="mono time" data-testid="anim-time">{time.toFixed(2)} / {doc.duration.toFixed(2)} s</span>
        <input class="scrub" type="range" min="0" max={doc.duration} step="0.01" value={time} oninput={(e) => scrub(+e.currentTarget.value)} aria-label="Scrub" data-testid="anim-scrub" />
      </div>
      <div class="tracks" onpointermove={keyMove} onpointerup={keyUp} role="presentation">
        <div class="trow ruler"><span class="tl">Time</span><div class="lane" onpointerdown={rulerDown} role="presentation">
          {#each ticks as t (t)}<span class="tick" style:left="{(t / doc.duration) * 100}%">{Number.isInteger(t) ? `${t}s` : ''}</span>{/each}
          <span class="head" style:left="{(time / doc.duration) * 100}%"></span>
        </div></div>
        {#each doc.layers as l (l.id)}
          {@const props = (Object.keys(l.tracks) as AnimProp[]).filter((p) => l.tracks[p]?.length)}
          {#if l.id === selectedId}
            {#each props as p (p)}
              <div class="trow"><span class="tl">{l.name} · {PROP_LABEL[p]}</span><div class="lane" onpointerdown={rulerDown} role="presentation">
                {#each l.tracks[p] ?? [] as k (k.t)}
                  <button class="kf" class:sel={selectedKey?.prop === p && Math.abs(selectedKey.t - k.t) < 0.005} style:left="{(k.t / doc.duration) * 100}%" onpointerdown={(e) => keyDown(e, p, k.t)} title="{PROP_LABEL[p]} = {p === 'tint' ? hex(k.value) : k.value} · {k.ease}" aria-label="Keyframe {k.t}s"></button>
                {/each}
                <span class="head" style:left="{(time / doc.duration) * 100}%"></span>
              </div></div>
            {:else}
              <div class="trow"><span class="tl">{l.name}</span><div class="lane"><span class="hint nokeys">No keyframes. Use ◆ in the inspector or a preset.</span></div></div>
            {/each}
          {:else if props.length}
            <div class="trow dim"><button class="tl tlb" onclick={() => (selectedId = l.id)}>{l.name}</button><div class="lane">
              {#each [...new Set(props.flatMap((p) => (l.tracks[p] ?? []).map((k) => k.t)))] as t (t)}<span class="kf small" style:left="{(t / doc.duration) * 100}%"></span>{/each}
            </div></div>
          {/if}
        {/each}
      </div>
    </footer>
  {/if}
</div>

<Modal title="New animation" open={newOpen} onclose={() => (newOpen = false)}>
  <div class="form">
    <label class="field">Name<input class="input" bind:value={newName} data-testid="anim-new-name" /></label>
    <label class="field">Stage size<select class="input" bind:value={newRes}>{#each RESOLUTIONS as r (r.id)}<option value={r.id}>{r.label}</option>{/each}</select></label>
  </div>
  {#snippet footer()}
    <button class="btn" onclick={() => (newOpen = false)}>Cancel</button>
    <button class="btn primary" onclick={createDoc} disabled={!newName.trim()} data-testid="anim-new-create">Create</button>
  {/snippet}
</Modal>

<Modal title="Bake a sprite sheet" open={bakeOpen} onclose={() => (bakeOpen = false)} busy={!!bakeProgress}>
  <p>Studio renders every frame of the timeline and packs them into one PNG with a JSON atlas (PixiJS/TexturePacker format).</p>
  <div class="form">
    <label class="field">Frame rate<select class="input" bind:value={bakeFps}><option value={12}>12 fps</option><option value={24}>24 fps</option><option value={30}>30 fps</option><option value={60}>60 fps</option></select></label>
    <label class="field">Scale<select class="input" bind:value={bakeScale}><option value={0.25}>25%</option><option value={0.5}>50%</option><option value={1}>100%</option></select></label>
  </div>
  {#if doc}<p class="hint">{Math.max(1, Math.round(doc.duration * bakeFps))} frames at {Math.round(doc.width * bakeScale)}×{Math.round(doc.height * bakeScale)}.</p>{/if}
  {#if bakeProgress}<p class="hint">Rendering frame {bakeProgress[0]} of {bakeProgress[1]}…</p>{/if}
  {#snippet footer()}
    <button class="btn" onclick={() => (bakeOpen = false)} disabled={!!bakeProgress}>Cancel</button>
    <button class="btn primary" onclick={bake} disabled={!!bakeProgress}><Upload size={15} /> Render and save…</button>
  {/snippet}
</Modal>

<style>
  .studio {
    height: 100%;
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .top {
    display: flex;
    align-items: center;
    gap: var(--s2);
    padding: var(--s3) var(--s4);
    border-bottom: 1px solid var(--border);
    flex-wrap: wrap;
  }
  .top h1 {
    font-size: 16px;
    display: flex;
    gap: 8px;
    align-items: center;
    margin-right: var(--s3);
  }
  .input.sm {
    height: 30px;
    font-size: 12.5px;
    padding: 0 8px;
    width: auto;
  }
  .tiny {
    width: 74px !important;
  }
  .grow {
    flex: 1;
  }
  .main {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: 230px 1fr 260px;
  }
  .left,
  .right {
    overflow: auto;
    padding: var(--s3);
    border-right: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: var(--s2);
  }
  .right {
    border-right: 0;
    border-left: 1px solid var(--border);
  }
  .panel-h {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-3);
    margin-top: var(--s2);
  }
  .tools {
    gap: 4px;
  }
  .layers {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .layers li {
    display: flex;
    align-items: center;
    border-radius: var(--radius-sm);
  }
  .layers li.on {
    background: var(--surface-3);
  }
  .lname {
    flex: 1;
    text-align: left;
    background: none;
    border: 0;
    color: var(--text-2);
    font: inherit;
    font-size: 13px;
    padding: 5px 6px;
    cursor: pointer;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .on .lname {
    color: var(--text);
  }
  .ic {
    background: none;
    border: 0;
    color: var(--text-3);
    padding: 4px;
    cursor: pointer;
    display: inline-flex;
  }
  .ic:hover {
    color: var(--text);
  }
  .key.on {
    color: var(--brand);
  }
  .pad {
    padding: 6px;
  }
  .presets {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .preset,
  .asset {
    text-align: left;
    display: flex;
    gap: 6px;
    align-items: center;
    background: var(--bg-elevated);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    color: var(--text-2);
    font: inherit;
    font-size: 12.5px;
    padding: 5px 8px;
    cursor: pointer;
  }
  .preset:hover:not(:disabled),
  .asset:hover {
    color: var(--text);
    border-color: var(--border-strong);
  }
  .preset:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .assets {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .center {
    display: flex;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
  }
  .canvas {
    flex: 1;
    position: relative;
    min-height: 0;
    overflow: hidden;
  }
  .canvas :global(canvas) {
    position: absolute;
    inset: 0;
    display: block;
  }
  .empty {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--text-3);
    z-index: 1;
  }
  .viewbar {
    padding: 6px var(--s3);
    border-top: 1px solid var(--border);
    gap: 6px;
  }
  .btn.on {
    border-color: var(--brand);
    color: var(--brand);
  }
  .chk {
    display: flex;
    gap: 4px;
    align-items: center;
  }
  .props {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .props label {
    display: grid;
    grid-template-columns: 90px 1fr;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: var(--text-2);
  }
  .props label .input {
    width: 100%;
  }
  .prop {
    display: grid;
    grid-template-columns: 74px 1fr 24px;
    gap: 6px;
    align-items: center;
    font-size: 12.5px;
    color: var(--text-2);
  }
  .prop.animated span {
    color: var(--brand);
  }
  .prop .input {
    width: 100%;
  }
  .timeline {
    border-top: 1px solid var(--border);
    padding: var(--s2) var(--s3);
    max-height: 260px;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .transport label {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .time {
    font-size: 12px;
    min-width: 110px;
  }
  .scrub {
    flex: 1;
    accent-color: var(--brand);
  }
  .tracks {
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .trow {
    display: grid;
    grid-template-columns: 200px 1fr;
    align-items: center;
    min-height: 22px;
  }
  .trow.dim {
    opacity: 0.7;
  }
  .tl {
    font-size: 12px;
    color: var(--text-2);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding-right: 8px;
  }
  .tlb {
    background: none;
    border: 0;
    font: inherit;
    font-size: 12px;
    text-align: left;
    cursor: pointer;
  }
  .lane {
    position: relative;
    height: 20px;
    background: var(--bg-elevated);
    border-radius: 4px;
    margin-right: 10px;
  }
  .ruler .lane {
    cursor: pointer;
    background: none;
    border-bottom: 1px solid var(--border);
  }
  .tick {
    position: absolute;
    top: 0;
    bottom: 0;
    border-left: 1px solid var(--border);
    font-size: 10px;
    color: var(--text-3);
    padding-left: 2px;
  }
  .head {
    position: absolute;
    top: -2px;
    bottom: -2px;
    width: 2px;
    margin-left: -1px;
    background: var(--brand);
    pointer-events: none;
  }
  .kf {
    position: absolute;
    top: 50%;
    width: 10px;
    height: 10px;
    margin: -5px 0 0 -5px;
    transform: rotate(45deg);
    background: #ffd34d;
    border: 1px solid #000;
    padding: 0;
    cursor: ew-resize;
  }
  .kf.small {
    width: 7px;
    height: 7px;
    margin: -3.5px 0 0 -3.5px;
    cursor: default;
  }
  .kf.sel {
    background: var(--brand);
    box-shadow: 0 0 0 2px #fff;
  }
  .nokeys {
    position: absolute;
    left: 8px;
    top: 2px;
    font-size: 11px;
  }
  .form {
    display: flex;
    flex-direction: column;
    gap: var(--s3);
  }
</style>
