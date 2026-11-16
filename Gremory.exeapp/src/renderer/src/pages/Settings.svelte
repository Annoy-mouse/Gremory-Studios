<script lang="ts">
  import { FolderOpen, HardDrive } from '@lucide/svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import MathSdkSettings from '../components/MathSdkSettings.svelte';
  import EngineSettings from '../components/integrations/EngineSettings.svelte';
  import GitHubSettings from '../components/integrations/GitHubSettings.svelte';
  import IntegrationHealth from '../components/integrations/IntegrationHealth.svelte';
  import { api, errorMessage, unwrap } from '../lib/api.ts';
  import { appInfo, settings } from '../lib/stores.svelte.ts';
  import { toasts } from '../lib/toasts.svelte.ts';

  let projectsDir = $state(settings.value?.defaultProjectsDirectory ?? '');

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

  async function openData(): Promise<void> {
    try {
      await unwrap(api.system.openDataFolder());
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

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

    <EngineSettings />

    <GitHubSettings />

    <MathSdkSettings />

    <IntegrationHealth />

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
</style>
