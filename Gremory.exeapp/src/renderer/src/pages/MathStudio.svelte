<script lang="ts">
  import { onMount } from 'svelte';
  import { LayoutDashboard, SlidersHorizontal, Play, ChartColumn, Bot, Package, Settings as SettingsIcon, Plus, LoaderCircle, ScrollText, Gauge } from '@lucide/svelte';
  import type { MathProject } from '@shared/math.ts';
  import { api, errorMessage, unwrap } from '../lib/api.ts';
  import { math } from '../lib/math.svelte.ts';
  import { projects, settings } from '../lib/stores.svelte.ts';
  import { router, type MathTab } from '../lib/router.svelte.ts';
  import { toasts } from '../lib/toasts.svelte.ts';
  import MathSetup from './math/MathSetup.svelte';
  import MathDashboard from './math/MathDashboard.svelte';
  import MathMechanics from './math/MathMechanics.svelte';
  import SimulationCentre from './math/SimulationCentre.svelte';
  import MathAnalytics from './math/MathAnalytics.svelte';
  import SimulationHistory from './math/SimulationHistory.svelte';
  import MathOptimizer from './math/MathOptimizer.svelte';
  import MathDesigner from './math/MathDesigner.svelte';
  import PublishCentre from './math/PublishCentre.svelte';

  let { projectId: initialProject, tab: initialTab, runId }: { projectId?: string; tab?: MathTab; runId?: string } = $props();

  const games = $derived(projects.items.filter((p) => p.health === 'ok'));
  // svelte-ignore state_referenced_locally
  let selected = $state<string | null>(initialProject ?? null);
  // svelte-ignore state_referenced_locally
  let tab = $state<MathTab>(initialTab ?? 'dashboard');
  let project = $state<MathProject | null>(null);
  let localRuns = $state<string[]>([]);
  let loading = $state(false);
  let loadError = $state<string | null>(null);

  const TABS: { id: MathTab; label: string; icon: typeof LayoutDashboard; planned?: boolean }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'simulation', label: 'Simulation', icon: Play },
    { id: 'results', label: 'Results', icon: ChartColumn },
    { id: 'history', label: 'History', icon: ScrollText },
    { id: 'builder', label: 'Math Builder', icon: SlidersHorizontal, planned: true },
    { id: 'optimizer', label: 'Optimizer', icon: Gauge, planned: true },
    { id: 'designer', label: 'AI Designer', icon: Bot, planned: true },
    { id: 'publishing', label: 'Publish Centre', icon: Package },
  ];

  onMount(() => {
    if (!math.connection) void math.loadConnection(false);
  });

  $effect(() => {
    if (!selected && games.length) selected = games[0].id;
  });

  async function load(id: string): Promise<void> {
    loading = true;
    loadError = null;
    try {
      const r = await unwrap(api.math.getProject(id));
      project = r.project;
      localRuns = r.localRuns;
    } catch (err) {
      loadError = errorMessage(err);
      project = null;
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    if (selected) void load(selected);
  });

  // Reload after a simulation/validation finishes.
  let lastTick = 0;
  $effect(() => {
    const t = math.finishedTick;
    if (t !== lastTick) {
      lastTick = t;
      if (selected) void load(selected);
    }
  });

  let lastJobId: string | null = null;
  $effect(() => {
    const id = math.job?.id ?? null;
    if (id && id !== lastJobId) {
      lastJobId = id;
      if (selected && math.job?.projectId === selected) void load(selected);
    }
  });

  function reload(): Promise<void> {
    return selected ? load(selected) : Promise.resolve();
  }

  async function toggleAdvanced(): Promise<void> {
    try {
      await settings.update({ mathAdvanced: !settings.value?.mathAdvanced });
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

  const game = $derived(games.find((g) => g.id === selected) ?? null);
  const advanced = $derived(settings.value?.mathAdvanced ?? false);
  const conn = $derived(math.connection);
</script>

<div class="page">
  <div class="page-inner fade-in">
    <header class="head">
      <div>
        <h1>Math Studio</h1>
        <p>Design, simulate, validate and export game maths with the Stake Engine Math SDK.</p>
      </div>
      <div class="head-actions">
        {#if games.length}
          <label class="picker">
            <span class="sr-only">Game</span>
            <select class="input" bind:value={selected} data-testid="math-game-select">
              {#each games as g (g.id)}<option value={g.id}>{g.name}</option>{/each}
            </select>
          </label>
        {/if}
        <label class="mode-toggle" title="Advanced mode shows Python paths, SDK logs and raw data">
          <input type="checkbox" role="switch" checked={advanced} onchange={toggleAdvanced} data-testid="math-advanced" />
          <span>Advanced</span>
        </label>
      </div>
    </header>

    {#if conn && conn.overall === 'error'}
      <div class="banner" role="alert">
        <strong>The Math SDK isn’t ready.</strong>
        <span>{conn.health.find((h) => h.level === 'error')?.detail}</span>
        <button class="btn sm" onclick={() => router.go({ page: 'settings' })}><SettingsIcon size={14} /> Open Math SDK settings</button>
      </div>
    {/if}

    {#if !games.length}
      <div class="card empty">
        <h3>Create a game first</h3>
        <p>Maths projects belong to a Gremory Studio game.</p>
        <button class="btn primary" onclick={() => router.go({ page: 'create' })}><Plus size={16} /> Create Game</button>
      </div>
    {:else if loading && !project}
      <p class="hint"><span class="spin"><LoaderCircle size={14} /></span> Loading…</p>
    {:else if loadError}
      <div class="card empty"><p class="error-text">{loadError}</p></div>
    {:else if selected && game && !project}
      <MathSetup projectId={selected} {game} onCreated={reload} />
    {:else if selected && game && project}
      <nav class="tabs" aria-label="Math Studio sections">
        {#each TABS as t (t.id)}
          <button class="tab" class:on={tab === t.id} aria-current={tab === t.id ? 'page' : undefined} onclick={() => (tab = t.id)} data-testid="math-tab-{t.id}">
            <t.icon size={16} />
            {t.label}
            {#if t.id === 'simulation' && math.job?.projectId === selected}<span class="live" title="Running"></span>{/if}
            {#if t.planned}<span class="planned" title="Partly built: more arrives in a later phase" aria-label="planned"></span>{/if}
          </button>
        {/each}
      </nav>
      {#key selected}
        {#if tab === 'dashboard'}
          <MathDashboard projectId={selected} {game} {project} {localRuns} go={(t: MathTab) => (tab = t)} />
        {:else if tab === 'builder'}
          <MathMechanics projectId={selected} {project} {advanced} onChange={(p: MathProject) => (project = p)} />
        {:else if tab === 'simulation'}
          <SimulationCentre projectId={selected} {game} {project} {localRuns} {advanced} go={(t: MathTab) => (tab = t)} />
        {:else if tab === 'results'}
          <MathAnalytics projectId={selected} {project} {localRuns} {advanced} initialRunId={runId} />
        {:else if tab === 'history'}
          <SimulationHistory projectId={selected} {project} {localRuns} {advanced} onChange={reload} go={(t: MathTab) => (tab = t)} />
        {:else if tab === 'optimizer'}
          <MathOptimizer {project} {advanced} go={(t: MathTab) => (tab = t)} />
        {:else if tab === 'designer'}
          <MathDesigner projectId={selected} {project} />
        {:else}
          <PublishCentre projectId={selected} {project} {localRuns} onChange={reload} />
        {/if}
      {/key}
    {/if}
  </div>
</div>

<style>
  .head {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: var(--s6);
    margin-bottom: var(--s5);
  }
  .head p {
    color: var(--text-2);
    margin-top: 6px;
    font-size: 15px;
  }
  .head-actions {
    display: flex;
    align-items: center;
    gap: var(--s4);
  }
  .picker select {
    min-width: 240px;
    height: 38px;
  }
  .mode-toggle {
    display: flex;
    align-items: center;
    gap: var(--s2);
    font-size: 13px;
    color: var(--text-2);
    cursor: pointer;
  }
  .mode-toggle input {
    appearance: none;
    width: 34px;
    height: 20px;
    border-radius: 999px;
    background: var(--surface-3);
    border: 1px solid var(--border-strong);
    position: relative;
    cursor: pointer;
  }
  .mode-toggle input::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    background: #fff;
    transition: transform var(--dur) var(--ease);
  }
  .mode-toggle input:checked {
    background: var(--brand);
    border-color: var(--brand);
  }
  .mode-toggle input:checked::after {
    transform: translateX(14px);
  }
  .banner {
    display: flex;
    align-items: center;
    gap: var(--s3);
    flex-wrap: wrap;
    padding: var(--s3) var(--s4);
    margin-bottom: var(--s5);
    border-radius: var(--radius);
    background: var(--danger-soft);
    border: 1px solid rgba(239, 83, 80, 0.35);
    font-size: 13px;
  }
  .banner span {
    color: var(--text-2);
    flex: 1;
  }
  .tabs {
    display: flex;
    gap: 4px;
    padding: 4px;
    margin-bottom: var(--s6);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    max-width: 100%;
    flex-wrap: wrap;
    width: max-content;
  }
  .tab {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 34px;
    padding: 0 12px;
    border: 0;
    border-radius: var(--radius-sm);
    background: none;
    color: var(--text-2);
    font: inherit;
    font-weight: 500;
    font-size: 13px;
    cursor: pointer;
  }
  .tab:hover {
    color: var(--text);
  }
  .tab.on {
    background: var(--surface-3);
    color: var(--text);
  }
  .tab.on :global(svg) {
    color: var(--brand);
  }
  .planned {
    width: 6px;
    height: 6px;
    border-radius: 50%;
    border: 1.5px solid var(--text-3);
  }
  .live {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: var(--ok);
    animation: pulse 1.2s ease-in-out infinite;
  }
  @keyframes pulse {
    50% {
      opacity: 0.3;
    }
  }
  .empty {
    padding: var(--s10);
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--s3);
    color: var(--text-2);
  }
  .spin {
    display: inline-flex;
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
