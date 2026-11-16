<script lang="ts">
  import { untrack } from 'svelte';
  import { ArrowLeft, FolderOpen, Pencil, Trash2, TriangleAlert, Clapperboard, Images, AudioLines, Sigma, LayoutGrid, Boxes, MonitorPlay, GitBranch } from '@lucide/svelte';
  import FrontendPanel from '../components/integrations/FrontendPanel.svelte';
  import StorybookPanel from '../components/integrations/StorybookPanel.svelte';
  import GitPanel from '../components/integrations/GitPanel.svelte';
  import type { FrontendInfo } from '@shared/engine.ts';
  import type { ProjectTab } from '../lib/router.svelte.ts';
  import { studio } from '../lib/studio.svelte.ts';
  import GridPreview from '../components/GridPreview.svelte';
  import type { ProjectDetail } from '@shared/ipc.ts';
  import { api, errorMessage, unwrap } from '../lib/api.ts';
  import { projects } from '../lib/stores.svelte.ts';
  import { router } from '../lib/router.svelte.ts';
  import { dialogs } from '../lib/dialogs.svelte.ts';
  import { toasts } from '../lib/toasts.svelte.ts';
  import { GAME_TYPE_LABEL, fullDate, relativeTime } from '../lib/format.ts';
  import { describeReels } from '@shared/game-config.ts';

  let { id, tab: initialTab = 'overview' }: { id: string; tab?: ProjectTab } = $props();
  let tab = $state<ProjectTab>(untrack(() => initialTab));
  let frontend = $state<FrontendInfo | null>(null);

  async function loadFrontend(): Promise<void> {
    frontend = await unwrap(api.frontend.get(id)).catch(() => null);
  }
  $effect(() => {
    void studio.tick;
    void loadFrontend();
  });

  const TABS: { id: ProjectTab; label: string; icon: typeof LayoutGrid }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutGrid },
    { id: 'frontend', label: 'Frontend', icon: Boxes },
    { id: 'preview', label: 'Preview', icon: MonitorPlay },
    { id: 'git', label: 'GitHub', icon: GitBranch },
  ];

  let detail = $state<ProjectDetail | null>(null);
  let loadError = $state<string | null>(null);

  async function load(projectId: string): Promise<void> {
    loadError = null;
    try {
      detail = await unwrap(api.projects.get(projectId));
      const opened = await unwrap(api.projects.markOpened(projectId));
      projects.upsert(opened);
    } catch (err) {
      loadError = errorMessage(err);
    }
  }

  $effect(() => {
    void load(id);
  });

  // Keep the header in sync after a rename from the dialog.
  const summary = $derived(projects.items.find((p) => p.id === id) ?? detail?.summary);
  const config = $derived(detail?.config);

  async function reveal(): Promise<void> {
    try {
      await unwrap(api.system.revealProject(id));
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

  const NEXT = [
    { icon: Images, label: 'Add artwork', page: 'assets' },
    { icon: AudioLines, label: 'Add sound', page: 'sound' },
  ] as const;
</script>

<div class="page">
  <div class="page-inner fade-in">
    <button class="btn ghost sm backlink" onclick={() => router.go({ page: 'games' })}><ArrowLeft size={15} /> My Games</button>

    {#if loadError}
      <div class="card notice"><TriangleAlert size={18} /> <p>{loadError}</p></div>
    {:else if !detail || !summary}
      <p class="hint">Loading…</p>
    {:else}
      <header class="head" style:--accent={summary.accent ?? 'var(--brand)'}>
        <div class="title-block">
          <div class="badges">
            {#if summary.gameType}<span class="badge brand">{GAME_TYPE_LABEL[summary.gameType]}</span>{/if}
            {#if frontend}<span class="badge ok">Frontend: apps/{frontend.app}</span>{:else}<span class="badge">No frontend yet</span>{/if}
          </div>
          <h1 data-testid="project-title">{summary.name}</h1>
          <p class="sub">Created {fullDate(summary.createdAt)} · edited {relativeTime(summary.updatedAt)}</p>
        </div>
        <div class="actions">
          <button class="btn" onclick={reveal} disabled={summary.health === 'missing'}><FolderOpen size={16} /> Show in Explorer</button>
          <button class="btn" onclick={() => dialogs.rename(summary)} disabled={summary.health !== 'ok'} data-testid="project-rename"><Pencil size={15} /> Rename</button>
          <button class="btn ghost icon" title="Remove" aria-label="Remove game" onclick={() => dialogs.remove(summary)} data-testid="project-delete"><Trash2 size={16} /></button>
        </div>
      </header>

      {#if summary.health !== 'ok'}
        <div class="card notice warn" role="alert">
          <TriangleAlert size={18} />
          <div>
            <strong>{summary.health === 'missing' ? 'Project folder not found' : 'This project needs attention'}</strong>
            <p>{summary.problem}</p>
            <p class="hint">Expected at <code class="selectable">{summary.path}</code>. If you moved it, remove it from the list and use “Open existing” to add it from its new location.</p>
          </div>
        </div>
      {/if}

      <nav class="gs-tabs" aria-label="Game sections">
        {#each TABS as t (t.id)}
          <button class="gs-tab" class:on={tab === t.id} onclick={() => (tab = t.id)} data-testid="project-tab-{t.id}"><t.icon size={15} /> {t.label}</button>
        {/each}
        <button class="gs-tab" onclick={() => router.go({ page: 'math', projectId: id })}><Sigma size={15} /> Maths</button>
        <button class="gs-tab" onclick={() => router.go({ page: 'animation', projectId: id })} data-testid="project-tab-animation"><Clapperboard size={15} /> Animation</button>
      </nav>

      {#if tab === 'frontend'}
        <FrontendPanel projectId={id} onpreview={() => (tab = 'preview')} />
      {:else if tab === 'preview'}
        {#if frontend}
          <StorybookPanel app={frontend.app} projectId={id} />
        {:else}
          <div class="card gs-empty"><p>Create the game’s frontend first.</p><button class="btn primary" onclick={() => (tab = 'frontend')}>Go to Frontend</button></div>
        {/if}
      {:else if tab === 'git'}
        <GitPanel projectId={id} projectName={summary.name} hasFrontend={!!frontend} />
      {:else if config}
        <div class="cols">
          <section class="card stage-card">
            <div class="stage" style:background={config.theme.palette.background}>
              <GridPreview reels={config.reels} palette={config.theme.palette} maxWidth={520} maxHeight={320} />
            </div>
            <p class="hint center">Layout preview only. Symbols and art come from the Asset Library later.</p>
          </section>

          <section class="card facts">
            <h3>Configuration</h3>
            <dl>
              <div><dt>Game type</dt><dd>{GAME_TYPE_LABEL[config.gameType]}</dd></div>
              <div><dt>Layout</dt><dd>{describeReels(config.reels)}</dd></div>
              <div><dt>Theme</dt><dd>{config.theme.name}</dd></div>
              <div>
                <dt>Palette</dt>
                <dd class="palette">
                  {#each Object.entries(config.theme.palette) as [k, c] (k)}<span title="{k}: {c}" style:background={c}></span>{/each}
                </dd>
              </div>
              <div><dt>Symbols</dt><dd class="syms">{#each config.theme.symbols as s (s)}<span class="badge">{s}</span>{/each}</dd></div>
            </dl>
            <h3 class="files-h">Files</h3>
            <dl>
              <div><dt>Folder</dt><dd class="mono selectable path">{summary.path}</dd></div>
              <div><dt>Config</dt><dd class="mono selectable path">{detail.configPath}</dd></div>
            </dl>
          </section>
        </div>

        <section class="next">
          <h2>Next steps</h2>
          <div class="next-grid">
            <button class="card next-item ready" onclick={() => router.go({ page: 'math', projectId: id })} data-testid="project-math">
              <Sigma size={18} />
              <span>Design the maths</span>
              <span class="badge ok">Ready</span>
            </button>
            <button class="card next-item ready" onclick={() => (tab = 'frontend')} data-testid="project-frontend">
              <Boxes size={18} />
              <span>{frontend ? 'Build the frontend' : 'Create the frontend'}</span>
              <span class="badge ok">Ready</span>
            </button>
            <button class="card next-item ready" onclick={() => router.go({ page: 'animation', projectId: id })}>
              <Clapperboard size={18} />
              <span>Animate symbols</span>
              <span class="badge ok">Ready</span>
            </button>
            <button class="card next-item ready" onclick={() => (tab = 'git')}>
              <GitBranch size={18} />
              <span>Share on GitHub</span>
              <span class="badge ok">Ready</span>
            </button>
            {#each NEXT as n (n.page)}
              <button class="card next-item" onclick={() => router.go({ page: n.page })}>
                <n.icon size={18} />
                <span>{n.label}</span>
                <span class="badge">Soon</span>
              </button>
            {/each}
          </div>
        </section>
      {/if}
    {/if}
  </div>
</div>

<style>
  .backlink {
    margin: 0 0 var(--s4) -12px;
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: flex-end;
    gap: var(--s6);
    margin-bottom: var(--s6);
  }
  .badges {
    display: flex;
    gap: 6px;
    margin-bottom: var(--s2);
  }
  .head h1 {
    font-size: 32px;
    word-break: break-word;
  }
  .sub {
    color: var(--text-3);
    margin-top: 4px;
  }
  .actions {
    display: flex;
    gap: var(--s2);
    flex-shrink: 0;
  }
  .notice {
    display: flex;
    gap: var(--s3);
    padding: var(--s4) var(--s5);
    margin-bottom: var(--s5);
    color: var(--text-2);
  }
  .notice.warn {
    border-color: rgba(240, 180, 41, 0.4);
  }
  .notice :global(svg) {
    color: var(--warn);
    flex-shrink: 0;
    margin-top: 2px;
  }
  .notice strong {
    color: var(--text);
  }
  .cols {
    display: grid;
    grid-template-columns: minmax(0, 1.4fr) minmax(300px, 1fr);
    gap: var(--s5);
  }
  @media (max-width: 1100px) {
    .cols {
      grid-template-columns: 1fr;
    }
  }
  .stage-card {
    padding: var(--s4);
    display: flex;
    flex-direction: column;
    gap: var(--s3);
  }
  .stage {
    display: grid;
    place-items: center;
    min-height: 360px;
    border-radius: var(--radius);
  }
  .center {
    text-align: center;
  }
  .facts {
    padding: var(--s5) var(--s6);
  }
  .facts dl {
    margin: var(--s3) 0 0;
    display: flex;
    flex-direction: column;
    gap: var(--s3);
  }
  .facts dl div {
    display: grid;
    grid-template-columns: 90px 1fr;
    gap: var(--s3);
    font-size: 13.5px;
  }
  .facts dt {
    color: var(--text-3);
  }
  .facts dd {
    margin: 0;
    min-width: 0;
  }
  .files-h {
    margin-top: var(--s6);
  }
  .path {
    word-break: break-all;
    color: var(--text-2);
  }
  .palette {
    display: flex;
    gap: 6px;
  }
  .palette span {
    width: 22px;
    height: 22px;
    border-radius: 6px;
    border: 1px solid rgba(255, 255, 255, 0.1);
  }
  .syms {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
  .next {
    margin-top: var(--s8);
  }
  .next h2 {
    margin-bottom: var(--s4);
  }
  .next-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));
    gap: var(--s3);
  }
  .next-item {
    display: flex;
    align-items: center;
    gap: var(--s3);
    padding: var(--s4);
    color: var(--text-2);
    font: inherit;
    font-weight: 500;
    cursor: pointer;
    text-align: left;
  }
  .next-item:hover {
    border-color: var(--border-strong);
    color: var(--text);
  }
  .next-item .badge {
    margin-left: auto;
  }
</style>
