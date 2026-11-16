<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import { ExternalLink, FileText, LoaderCircle, Play, RefreshCw, RotateCcw, Square, TriangleAlert } from '@lucide/svelte';
  import type { StoryEntry } from '@shared/engine.ts';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { confirmer, studio } from '../../lib/studio.svelte.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';
  import Modal from '../Modal.svelte';

  /** Storybook for one engine app, embedded in an isolated view. */
  let { app, projectId = null }: { app: string; projectId?: string | null } = $props();

  let stories = $state<StoryEntry[]>([]);
  let selected = $state<string | null>(null);
  let busy = $state(false);
  let logOpen = $state(false);
  let host: HTMLDivElement | undefined = $state();
  let shown = false;

  const sb = $derived(studio.storybookFor(app));
  const logs = $derived(sb ? (studio.sbLogs[sb.id] ?? []) : []);
  const overlay = $derived(logOpen || !!confirmer.current);

  async function call<T>(fn: () => Promise<T>): Promise<T | null> {
    busy = true;
    try {
      return await fn();
    } catch (e) {
      toasts.error(errorMessage(e));
      return null;
    } finally {
      busy = false;
    }
  }

  async function start(): Promise<void> {
    const s = await call(() => unwrap(api.storybook.start(projectId ? { projectId } : { app })));
    if (s && !studio.storybooks.some((x) => x.id === s.id)) studio.storybooks.push(s);
  }
  async function stop(): Promise<void> {
    if (!sb) return;
    shown = false;
    await call(() => unwrap(api.storybook.stop(sb.id)));
    stories = [];
  }
  async function restart(): Promise<void> {
    if (!sb) return;
    shown = false;
    stories = [];
    const s = await call(() => unwrap(api.storybook.restart(sb.id)));
    if (s && !studio.storybooks.some((x) => x.id === s.id)) studio.storybooks.push(s);
  }
  async function refresh(): Promise<void> {
    if (!sb || sb.status !== 'running') return;
    const list = await call(() => unwrap(api.storybook.stories(sb.id)));
    if (list) {
      stories = list;
      if (!selected || !list.some((s) => s.id === selected)) selected = list.find((s) => s.id === 'mode-base-book--random')?.id ?? list[0]?.id ?? null;
    }
    await api.storybook.reloadView();
  }

  function rect() {
    const r = host!.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  }

  async function show(): Promise<void> {
    if (!sb || sb.status !== 'running' || !host || overlay) return;
    await tick();
    const res = await api.storybook.showView(sb.id, selected, rect());
    shown = res.ok;
    if (!res.ok) toasts.error(res.error.message);
  }

  // Load stories when the server becomes ready.
  $effect(() => {
    if (sb?.status === 'running' && stories.length === 0) void refresh();
  });
  // Show the selected story (and re-show when it changes or a dialog closes).
  $effect(() => {
    void selected;
    if (overlay) {
      void api.storybook.hideView();
      shown = false;
    } else if (sb?.status === 'running' && stories.length) void show();
    else if (shown) {
      void api.storybook.hideView();
      shown = false;
    }
  });

  let ro: ResizeObserver | null = null;
  const reposition = () => {
    if (shown && host) void api.storybook.setViewBounds(rect());
  };
  onMount(() => {
    ro = new ResizeObserver(reposition);
    if (host) ro.observe(host);
    window.addEventListener('resize', reposition);
    document.addEventListener('scroll', reposition, true);
  });
  onDestroy(() => {
    ro?.disconnect();
    window.removeEventListener('resize', reposition);
    document.removeEventListener('scroll', reposition, true);
    void api.storybook.hideView();
  });

  const groups = $derived(
    stories.reduce<Record<string, StoryEntry[]>>((acc, s) => {
      (acc[s.title] ??= []).push(s);
      return acc;
    }, {}),
  );
</script>

<section class="card sb" data-testid="storybook-panel" data-status={sb?.status ?? 'stopped'}>
  <header class="bar">
    <strong>Storybook · {app}</strong>
    {#if sb?.status === 'running'}<span class="badge ok">Running on port {sb.port}</span>
    {:else if sb?.status === 'starting'}<span class="badge brand"><span class="spin"><LoaderCircle size={12} /></span> Starting (the first start compiles everything: up to a few minutes)</span>
    {:else if sb?.status === 'error'}<span class="badge danger">Error</span>
    {:else}<span class="badge">Stopped</span>{/if}
    <span class="grow"></span>
    {#if !sb || sb.status === 'stopped' || sb.status === 'error'}
      <button class="btn sm primary" onclick={start} disabled={busy || studio.busy} data-testid="sb-start"><Play size={14} /> Launch</button>
    {:else}
      <button class="btn sm" onclick={stop} disabled={busy} data-testid="sb-stop"><Square size={14} /> Stop</button>
      <button class="btn sm" onclick={restart} disabled={busy}><RotateCcw size={14} /> Restart</button>
      <button class="btn sm" onclick={refresh} disabled={busy || sb.status !== 'running'} title="Reload stories"><RefreshCw size={14} /> Refresh</button>
      <button class="btn sm" onclick={() => sb && api.storybook.openInBrowser(sb.id, selected ?? undefined)} disabled={sb.status !== 'running'}><ExternalLink size={14} /> Open in browser</button>
    {/if}
    <button class="btn sm ghost" onclick={() => (logOpen = true)} disabled={!sb}><FileText size={14} /> Logs</button>
  </header>
  {#if sb?.status === 'error'}
    <p class="err"><TriangleAlert size={15} /> {sb.error}</p>
  {/if}
  <p class="hint label">Development preview. Book stories replay recorded Math SDK outcomes through the game; they are not live RGS responses.</p>
  <div class="body">
    <nav class="stories" aria-label="Stories">
      {#each Object.entries(groups) as [title, list] (title)}
        <p class="group">{title}</p>
        {#each list as s (s.id)}
          <button class="story" class:on={selected === s.id} onclick={() => (selected = s.id)} data-story={s.id}>{s.name}</button>
        {/each}
      {:else}
        <p class="hint pad">{sb?.status === 'running' ? 'Loading stories…' : 'Launch Storybook to see the stories.'}</p>
      {/each}
    </nav>
    <div class="view" bind:this={host} data-testid="sb-view">
      {#if !sb || sb.status !== 'running'}
        <div class="placeholder">{sb?.status === 'starting' ? 'Starting Storybook…' : 'Not running'}</div>
      {:else if overlay}
        <div class="placeholder">Preview hidden while a dialog is open.</div>
      {/if}
    </div>
  </div>
</section>

<Modal title="Storybook logs" open={logOpen} onclose={() => (logOpen = false)} width={900}>
  <pre class="gs-log tall" data-testid="sb-logs">{logs.join('\n') || 'No output yet.'}</pre>
</Modal>

<style>
  .sb {
    padding: var(--s3);
    display: flex;
    flex-direction: column;
    gap: var(--s2);
  }
  .bar {
    display: flex;
    align-items: center;
    gap: var(--s2);
    flex-wrap: wrap;
  }
  .grow {
    flex: 1;
  }
  .label {
    margin: 0;
  }
  .err {
    color: var(--danger);
    display: flex;
    gap: 6px;
    align-items: center;
    font-size: 13px;
  }
  .body {
    display: grid;
    grid-template-columns: 220px 1fr;
    gap: var(--s3);
    height: min(70vh, 720px);
    min-height: 420px;
  }
  .stories {
    overflow: auto;
    border-right: 1px solid var(--border);
    padding-right: var(--s2);
  }
  .group {
    font-size: 11px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--text-3);
    margin: var(--s3) 0 4px;
  }
  .story {
    display: block;
    width: 100%;
    text-align: left;
    padding: 5px 8px;
    border: 0;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text-2);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }
  .story:hover {
    color: var(--text);
  }
  .story.on {
    background: var(--surface-3);
    color: var(--text);
  }
  .view {
    position: relative;
    background: #08090c;
    border-radius: var(--radius);
    overflow: hidden;
  }
  .placeholder {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    color: var(--text-3);
  }
  .pad {
    padding: var(--s3);
  }
  .tall {
    max-height: 60vh;
  }
</style>
