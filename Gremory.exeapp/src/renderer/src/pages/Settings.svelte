<script lang="ts">
  import { onMount } from 'svelte';
  import { CircleCheck, CircleAlert, FolderOpen, HardDrive, Plug, RefreshCw } from '@lucide/svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import MathSdkSettings from '../components/MathSdkSettings.svelte';
  import type { EngineInspection } from '@shared/ipc.ts';
  import type { IntegrationDescriptor } from '@shared/integrations.ts';
  import { api, errorMessage, unwrap } from '../lib/api.ts';
  import { appInfo, settings } from '../lib/stores.svelte.ts';
  import { toasts } from '../lib/toasts.svelte.ts';

  let engine = $state<EngineInspection | null>(null);
  let inspecting = $state(false);
  let integrations = $state<IntegrationDescriptor[]>([]);
  let enginePath = $state(settings.value?.engineRepositoryPath ?? '');
  let projectsDir = $state(settings.value?.defaultProjectsDirectory ?? '');

  onMount(async () => {
    try {
      integrations = await unwrap(api.integrations.list());
    } catch (err) {
      toasts.error(errorMessage(err));
    }
    await inspect();
  });

  async function save(patch: Parameters<typeof settings.update>[0], message = 'Settings saved.'): Promise<boolean> {
    try {
      await settings.update(patch);
      toasts.success(message);
      return true;
    } catch (err) {
      toasts.error(errorMessage(err));
      return false;
    }
  }

  async function pickProjectsDir(): Promise<void> {
    const dir = await unwrap(api.system.chooseDirectory(projectsDir)).catch((e) => (toasts.error(errorMessage(e)), null));
    if (dir) {
      projectsDir = dir;
      await save({ defaultProjectsDirectory: dir }, 'Default location updated.');
    }
  }

  async function pickEngine(): Promise<void> {
    const dir = await unwrap(api.system.chooseDirectory(enginePath)).catch((e) => (toasts.error(errorMessage(e)), null));
    if (dir) {
      enginePath = dir;
      if (await save({ engineRepositoryPath: dir }, 'Engine location updated.')) await inspect();
    }
  }

  async function inspect(): Promise<void> {
    inspecting = true;
    try {
      engine = await unwrap(api.integrations.inspectEngine(enginePath));
    } catch (err) {
      toasts.error(errorMessage(err));
    } finally {
      inspecting = false;
    }
  }

  async function openData(): Promise<void> {
    try {
      await unwrap(api.system.openDataFolder());
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

  const STATUS_LABEL = { available: 'Available', 'detect-only': 'Detection only', planned: 'Planned' } as const;
</script>

<div class="page">
  <div class="page-inner narrow fade-in">
    <PageHeader title="Settings" subtitle="Changes are saved immediately." />

    <section class="card group">
      <h2>Projects</h2>
      <div class="field">
        <label for="projects-dir">Default location for new games</label>
        <div class="row">
          <input id="projects-dir" class="input mono" value={projectsDir} readonly />
          <button class="btn" onclick={pickProjectsDir}><FolderOpen size={16} /> Change…</button>
        </div>
        <p class="hint">The Create Game wizard starts here. You can still pick another folder for each game.</p>
      </div>
    </section>

    <section class="card group">
      <h2>Appearance</h2>
      <label class="toggle">
        <span>
          <strong>Reduce motion</strong>
          <span class="hint">Turns off interface animations.</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={settings.value?.reduceMotion ?? false}
          onchange={(e) => save({ reduceMotion: e.currentTarget.checked })}
          data-testid="toggle-reduce-motion"
        />
      </label>
      <label class="toggle">
        <span>
          <strong>Compact sidebar</strong>
          <span class="hint">Shows icons only. Shortcut: Ctrl+B.</span>
        </span>
        <input type="checkbox" role="switch" checked={settings.value?.sidebarCollapsed ?? false} onchange={(e) => save({ sidebarCollapsed: e.currentTarget.checked })} />
      </label>
    </section>

    <section class="card group">
      <h2>Gremory Engine</h2>
      <p class="hint">Studio reads the engine repository to detect templates and versions. It never changes anything in it.</p>
      <div class="field">
        <label for="engine-path">Engine repository</label>
        <div class="row">
          <input id="engine-path" class="input mono" value={enginePath} readonly />
          <button class="btn" onclick={pickEngine}><FolderOpen size={16} /> Change…</button>
          <button class="btn icon" onclick={inspect} disabled={inspecting} title="Check again" aria-label="Check engine again">
            <span class:spin={inspecting}><RefreshCw size={16} /></span>
          </button>
        </div>
      </div>
      {#if engine}
        {#if engine.found}
          <div class="engine ok" data-testid="engine-found">
            <p class="status"><CircleCheck size={16} /> Engine found{engine.packageName ? ` (${engine.packageName})` : ''}</p>
            <dl>
              {#if engine.packageManager}<div><dt>Package manager</dt><dd>{engine.packageManager}</dd></div>{/if}
              {#if engine.nodeEngine}<div><dt>Node.js</dt><dd>{engine.nodeEngine}</dd></div>{/if}
              <div><dt>Game templates</dt><dd>{engine.gameApps.join(', ') || 'none'}</dd></div>
              <div><dt>Packages</dt><dd>{engine.packages.length}</dd></div>
              {#each Object.entries(engine.versions) as [k, v] (k)}<div><dt>{k}</dt><dd>{v}</dd></div>{/each}
            </dl>
          </div>
        {:else}
          <p class="engine bad status" data-testid="engine-missing"><CircleAlert size={16} /> {engine.message}</p>
        {/if}
      {/if}
    </section>

    <MathSdkSettings />

    <section class="card group">
      <h2><Plug size={18} /> Integrations</h2>
      <p class="hint">Connection points prepared for upcoming phases. None of these send data anywhere yet.</p>
      <ul class="integrations">
        {#each integrations as i (i.id)}
          <li>
            <div>
              <strong>{i.name}</strong>
              <p>{i.description}</p>
            </div>
            <span class="badge {i.status === 'planned' ? '' : 'ok'}">{STATUS_LABEL[i.status]}{i.status === 'planned' ? ` · Phase ${i.phase}` : ''}</span>
          </li>
        {/each}
      </ul>
    </section>

    <section class="card group">
      <h2><HardDrive size={18} /> Storage & about</h2>
      {#if appInfo.value}
        <dl class="about">
          <div><dt>Version</dt><dd>Gremory Studio {appInfo.value.version}</dd></div>
          <div><dt>App data</dt><dd class="mono selectable">{appInfo.value.paths.userData}</dd></div>
          <div><dt>Project list</dt><dd class="mono selectable">{appInfo.value.paths.registry}</dd></div>
          <div><dt>Settings file</dt><dd class="mono selectable">{appInfo.value.paths.settings}</dd></div>
          <div>
            <dt>Runtime</dt>
            <dd>Electron {appInfo.value.versions.electron} · Chromium {appInfo.value.versions.chrome} · Node {appInfo.value.versions.node}</dd>
          </div>
        </dl>
      {/if}
      <button class="btn" onclick={openData}><FolderOpen size={16} /> Open app data folder</button>
    </section>
  </div>
</div>

<style>
  .narrow {
    max-width: 820px;
  }
  .group {
    padding: var(--s6);
    display: flex;
    flex-direction: column;
    gap: var(--s4);
    margin-bottom: var(--s5);
  }
  .group h2 {
    display: flex;
    align-items: center;
    gap: var(--s2);
  }
  .row {
    display: flex;
    gap: var(--s2);
  }
  .toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--s4);
    cursor: pointer;
  }
  .toggle > span {
    display: flex;
    flex-direction: column;
  }
  input[role='switch'] {
    appearance: none;
    width: 40px;
    height: 22px;
    border-radius: 999px;
    background: var(--surface-3);
    border: 1px solid var(--border-strong);
    position: relative;
    cursor: pointer;
    flex-shrink: 0;
    transition: background var(--dur) var(--ease);
  }
  input[role='switch']::after {
    content: '';
    position: absolute;
    top: 2px;
    left: 2px;
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: #fff;
    transition: transform var(--dur) var(--ease);
  }
  input[role='switch']:checked {
    background: var(--brand);
    border-color: var(--brand);
  }
  input[role='switch']:checked::after {
    transform: translateX(18px);
  }
  .engine {
    padding: var(--s3) var(--s4);
    border-radius: var(--radius);
    background: var(--bg-elevated);
    border: 1px solid var(--border);
  }
  .status {
    display: flex;
    align-items: center;
    gap: var(--s2);
    font-weight: 600;
  }
  .ok .status {
    color: var(--ok);
  }
  .bad {
    color: var(--warn);
  }
  dl {
    margin: var(--s3) 0 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 13px;
  }
  dl div {
    display: grid;
    grid-template-columns: 140px 1fr;
    gap: var(--s3);
  }
  dt {
    color: var(--text-3);
  }
  dd {
    margin: 0;
    word-break: break-all;
  }
  .about {
    margin: 0;
  }
  .group > .btn {
    align-self: flex-start;
  }
  .integrations {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  .integrations li {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: var(--s4);
    padding: var(--s3) 0;
  }
  .integrations li + li {
    border-top: 1px solid var(--border);
  }
  .integrations p {
    font-size: 12.5px;
    color: var(--text-3);
  }
  .integrations .badge {
    flex-shrink: 0;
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
