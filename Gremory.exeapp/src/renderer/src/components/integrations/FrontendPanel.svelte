<script lang="ts">
  import { onMount } from 'svelte';
  import { Boxes, FileText, FolderOpen, Hammer, Link2, MonitorPlay, Save, Settings as SettingsIcon, Sparkles, TriangleAlert, Unlink } from '@lucide/svelte';
  import type { EngineStatus, FrontendInfo, Mechanic } from '@shared/engine.ts';
  import { isSafeAppName } from '@shared/engine.ts';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { router } from '../../lib/router.svelte.ts';
  import { confirm, studio } from '../../lib/studio.svelte.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';
  import Modal from '../Modal.svelte';
  import TaskConsole from './TaskConsole.svelte';
  import { fullDate } from '../../lib/format.ts';

  let { projectId, onpreview }: { projectId: string; onpreview: () => void } = $props();

  let engine = $state<EngineStatus | null>(null);
  let fe = $state<(FrontendInfo & { missing?: boolean }) | null>(null);
  let opts = $state<Awaited<ReturnType<typeof loadOptions>> | null>(null);
  let loading = $state(true);
  let busy = $state(false);

  // form
  let app = $state('');
  let mechanic = $state<Mechanic>('ways');
  let hud = $state(true);
  let runId = $state<string>('');
  let existing = $state('');
  let logOpen = $state(false);
  let logText = $state('');
  let lastExport = $state<{ path: string; files: number; bytes: number } | null>(null);

  async function loadOptions() {
    return unwrap(api.frontend.options(projectId));
  }

  async function load(): Promise<void> {
    loading = true;
    try {
      engine = await unwrap(api.engine.status(false));
      fe = await unwrap(api.frontend.get(projectId));
      if (!fe) {
        opts = await loadOptions();
        if (!app) app = opts.suggestedName;
        if (opts.mechanic) mechanic = opts.mechanic;
        hud = opts.hud;
        runId = opts.runs.find((r) => r.approved)?.id ?? '';
      }
    } catch (e) {
      toasts.error(errorMessage(e));
    } finally {
      loading = false;
    }
  }
  onMount(load);

  let seen = studio.tick;
  $effect(() => {
    if (studio.tick !== seen) {
      seen = studio.tick;
      void load();
    }
  });

  const engineOk = $derived(!!engine && (engine.state === 'ready' || engine.state === 'running'));
  const nameError = $derived(!app ? 'Enter a name.' : !isSafeAppName(app) ? 'Lowercase letters, numbers and dashes only (2–48 characters).' : engine?.apps.some((a) => a.dir === app) ? 'An app with this name already exists in the engine.' : ['ways', 'lines', 'cluster', 'scatter'].includes(app) ? 'That’s a template name.' : null);
  const otherApps = $derived(engine?.apps.filter((a) => !engine!.templates.some((t) => t.app === a.dir)) ?? []);
  const running = $derived(studio.task?.projectId === projectId);

  async function run<T>(fn: () => Promise<T>): Promise<T | null> {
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

  async function generate(): Promise<void> {
    if (nameError) return;
    const ok = await confirm({
      title: 'Create the frontend?',
      message: `Studio will copy the ${mechanic} template to apps/${app} in the engine and run pnpm install so the workspace links it. pnpm-lock.yaml gains an entry for the new app. Nothing else in the engine changes.`,
      detail: engine?.path,
      confirmLabel: 'Create frontend',
    });
    if (!ok) return;
    await run(() => unwrap(api.frontend.generate(projectId, { app, mechanic, hud, runId: runId || null })));
  }

  async function build(): Promise<void> {
    await run(() => unwrap(api.frontend.build(projectId)));
  }

  async function showLog(): Promise<void> {
    const t = await run(() => unwrap(api.frontend.buildLog(projectId)));
    logText = t || 'No build log yet.';
    logOpen = true;
  }

  async function exportBuild(): Promise<void> {
    const r = await run(() => unwrap(api.frontend.exportBuild(projectId)));
    if (r) {
      lastExport = r;
      toasts.success(`Saved ${r.files} files to ${r.path}`);
    }
  }

  async function link(): Promise<void> {
    if (!existing) return;
    const r = await run(() => unwrap(api.frontend.linkExisting(projectId, existing)));
    if (r) fe = r;
  }

  async function unlink(): Promise<void> {
    if (!(await confirm({ title: 'Unlink the frontend?', message: `This game will forget apps/${fe?.app}. The app stays in the engine; nothing is deleted.`, confirmLabel: 'Unlink' }))) return;
    await run(() => unwrap(api.frontend.unlink(projectId)));
    fe = null;
    await load();
  }

  const MECH_LABEL: Record<Mechanic, string> = { ways: 'Ways', lines: 'Lines', cluster: 'Cluster', scatter: 'Scatter' };
  const mb = (b: number) => `${(b / 1024 / 1024).toFixed(1)} MB`;
</script>

{#if loading && !engine}
  <p class="hint">Checking the engine…</p>
{:else if !engineOk}
  <section class="card gs-section">
    <h2><TriangleAlert size={18} /> The engine isn’t ready</h2>
    <p>{engine?.checks.filter((c) => c.state === 'error').map((c) => `${c.label}: ${c.detail}`).join(' · ') || 'Connect the Gremory Engine first.'}</p>
    <div><button class="btn primary" onclick={() => router.go({ page: 'settings' })}><SettingsIcon size={16} /> Open Engine Connection</button></div>
  </section>
{:else if !fe}
  <section class="card gs-section" data-testid="frontend-create">
    <h2><Sparkles size={18} /> Create the game’s frontend</h2>
    <p class="hint">A new app in the engine, copied from one of its templates. You can then preview it in Storybook, build it and save the build.</p>
    <div class="grid">
      <div class="field">
        <label for="fe-app">App name (folder under apps/)</label>
        <input id="fe-app" class="input mono" bind:value={app} aria-invalid={!!nameError} data-testid="frontend-app" />
        {#if nameError}<span class="error-text">{nameError}</span>{/if}
      </div>
      <div class="field">
        <span class="label">Template</span>
        <div class="gs-row">
          {#each opts?.templates ?? [] as m (m)}
            <button class="btn sm {mechanic === m ? 'primary' : ''}" onclick={() => (mechanic = m)} aria-pressed={mechanic === m} data-testid="frontend-mech-{m}">{MECH_LABEL[m]}</button>
          {/each}
        </div>
        {#if opts?.mechanic && opts.mechanic !== mechanic}<span class="hint">This game is set up as {MECH_LABEL[opts.mechanic]}.</span>{/if}
      </div>
      <div class="field">
        <label for="fe-run">Preview outcomes</label>
        <select id="fe-run" class="input" bind:value={runId} data-testid="frontend-run">
          <option value="">The template’s sample outcomes</option>
          {#each opts?.runs ?? [] as r (r.id)}<option value={r.id}>Math run {r.label}{r.approved ? ' (approved)' : ''}</option>{/each}
        </select>
        <span class="hint">Recorded Math SDK outcomes replayed in Storybook for development. They are not live RGS responses. The run must use the template’s symbols and reel count.</span>
      </div>
      <label class="toggle">
        <input type="checkbox" bind:checked={hud} disabled={!opts?.hud} data-testid="frontend-hud" />
        <span><strong>Use the Gremory HUD</strong> <span class="hint">{opts?.hud ? 'Replaces the template’s Pixi HUD with the shared HTML HUD.' : 'Not available in this engine version.'}</span></span>
      </label>
    </div>
    <div class="gs-row">
      <button class="btn primary" onclick={generate} disabled={!!nameError || busy || studio.busy} data-testid="frontend-generate"><Boxes size={16} /> Create frontend</button>
    </div>
    {#if otherApps.length}
      <details>
        <summary class="hint">Or link an app that already exists in the engine</summary>
        <div class="gs-row link">
          <select class="input" bind:value={existing}>
            <option value="">Choose an app…</option>
            {#each otherApps as a (a.dir)}<option value={a.dir}>{a.dir}{a.studioGame ? ` (${a.studioGame.name})` : ''}</option>{/each}
          </select>
          <button class="btn" onclick={link} disabled={!existing || busy}><Link2 size={16} /> Link</button>
        </div>
      </details>
    {/if}
  </section>
{:else}
  <section class="card gs-section" data-testid="frontend-info">
    <header class="head">
      <h2><Boxes size={18} /> apps/{fe.app}</h2>
      <span class="badge {fe.missing ? 'danger' : 'ok'}">{fe.missing ? 'Missing from the engine' : MECH_LABEL[fe.mechanic]}</span>
    </header>
    <dl class="gs-kv">
      <dt>Folder</dt><dd class="mono selectable">{fe.dir}</dd>
      <dt>Template</dt><dd>{fe.template}</dd>
      <dt>HUD</dt><dd>{fe.hud ? 'Gremory HUD' : 'Template HUD'}</dd>
      <dt>Preview data</dt><dd>{fe.booksSource ?? '—'} <span class="hint">(development data, not RGS)</span></dd>
      <dt>Last build</dt><dd data-testid="frontend-lastbuild">{fe.lastBuild ? `${fullDate(fe.lastBuild.at)} · ${fe.lastBuild.files} files · ${mb(fe.lastBuild.bytes)}` : 'Not built yet'}</dd>
    </dl>
    <div class="gs-row">
      <button class="btn primary" onclick={onpreview} disabled={fe.missing} data-testid="frontend-preview"><MonitorPlay size={16} /> Preview</button>
      <button class="btn" onclick={build} disabled={fe.missing || busy || studio.busy} data-testid="frontend-build"><Hammer size={16} /> Build</button>
      <button class="btn" onclick={showLog} disabled={busy}><FileText size={16} /> Build log</button>
      <button class="btn" onclick={exportBuild} disabled={!fe.lastBuild || busy || running} data-testid="frontend-export"><Save size={16} /> Save frontend build…</button>
      <button class="btn" onclick={() => run(() => unwrap(api.frontend.openFolder(projectId)))} disabled={fe.missing}><FolderOpen size={16} /> Open folder</button>
      <button class="btn ghost" onclick={unlink}><Unlink size={16} /> Unlink</button>
    </div>
    {#if lastExport}
      <p class="hint" data-testid="frontend-exported">
        Saved {lastExport.files} files ({mb(lastExport.bytes)}) to <code class="selectable">{lastExport.path}</code>.
        <button class="btn sm ghost" onclick={() => api.frontend.revealExport(lastExport!.path)}>Open</button>
      </p>
    {/if}
    <p class="hint">Builds are static sites (SvelteKit adapter-static). They aren’t Stake-approved until they pass Stake’s own review.</p>
  </section>
{/if}

<TaskConsole {projectId} kinds={['frontend-generate', 'frontend-build', 'engine-prebuild']} open={running} />

<Modal title="Build log" open={logOpen} onclose={() => (logOpen = false)} width={900}>
  <pre class="gs-log tall">{logText}</pre>
</Modal>

<style>
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--s4);
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .toggle {
    display: flex;
    gap: var(--s2);
    align-items: flex-start;
    grid-column: 1 / -1;
  }
  .link {
    margin-top: var(--s2);
  }
  .link select {
    max-width: 320px;
  }
  .tall {
    max-height: 60vh;
  }
  details summary {
    cursor: pointer;
  }
</style>
