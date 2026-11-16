<script lang="ts">
  import { FolderOpen, Pencil, Trash2, TriangleAlert } from '@lucide/svelte';
  import type { ProjectSummary } from '@shared/ipc.ts';
  import { GAME_TYPE_LABEL, relativeTime } from '../lib/format.ts';
  import { dialogs } from '../lib/dialogs.svelte.ts';
  import { router } from '../lib/router.svelte.ts';
  import { api, errorMessage, unwrap } from '../lib/api.ts';
  import { toasts } from '../lib/toasts.svelte.ts';

  let { project }: { project: ProjectSummary } = $props();

  function open(): void {
    router.go({ page: 'project', id: project.id });
  }
  async function reveal(): Promise<void> {
    try {
      await unwrap(api.system.revealProject(project.id));
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }
</script>

<article class="card project" style:--accent={project.accent ?? 'var(--border-strong)'} data-testid="project-card">
  <button class="main" onclick={open} aria-label="Open {project.name}">
    <div class="swatch" aria-hidden="true">
      <span>{project.name.slice(0, 1).toUpperCase()}</span>
    </div>
    <div class="info">
      <h3 class="title" data-testid="project-name">{project.name}</h3>
      <div class="meta">
        {#if project.health !== 'ok'}
          <span class="badge {project.health === 'missing' ? 'warn' : 'danger'}">
            <TriangleAlert size={12} />
            {project.health === 'missing' ? 'Folder missing' : 'Needs attention'}
          </span>
        {:else}
          {#if project.gameType}<span class="badge brand">{GAME_TYPE_LABEL[project.gameType]}</span>{/if}
          <span class="badge">Draft</span>
        {/if}
      </div>
      <p class="sub">{project.reelsSummary ?? project.problem ?? ''}</p>
      <p class="time">Edited {relativeTime(project.updatedAt)}</p>
    </div>
  </button>
  <div class="actions">
    <button class="btn ghost sm icon" title="Show in Explorer" aria-label="Show {project.name} in Explorer" onclick={reveal} disabled={project.health === 'missing'}>
      <FolderOpen size={15} />
    </button>
    <button
      class="btn ghost sm icon"
      title="Rename"
      aria-label="Rename {project.name}"
      onclick={() => dialogs.rename(project)}
      disabled={project.health !== 'ok'}
      data-testid="card-rename"
    >
      <Pencil size={15} />
    </button>
    <button class="btn ghost sm icon" title="Remove" aria-label="Remove {project.name}" onclick={() => dialogs.remove(project)} data-testid="card-delete">
      <Trash2 size={15} />
    </button>
  </div>
</article>

<style>
  .project {
    position: relative;
    overflow: hidden;
    transition:
      border-color var(--dur) var(--ease),
      transform var(--dur) var(--ease),
      box-shadow var(--dur) var(--ease);
  }
  .project::before {
    content: '';
    position: absolute;
    inset: 0 0 auto 0;
    height: 3px;
    background: var(--accent);
    opacity: 0.85;
  }
  .project:hover {
    border-color: var(--border-strong);
    transform: translateY(-2px);
    box-shadow: var(--shadow);
  }
  .main {
    display: flex;
    gap: var(--s4);
    width: 100%;
    padding: var(--s5);
    padding-right: 116px;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    border-radius: var(--radius-lg);
  }
  .swatch {
    flex-shrink: 0;
    width: 52px;
    height: 52px;
    display: grid;
    place-items: center;
    border-radius: 12px;
    background: linear-gradient(140deg, var(--accent), color-mix(in srgb, var(--accent) 35%, #0d0e13));
    font-family: var(--font-display);
    font-size: 22px;
    font-weight: 700;
    color: #fff;
    text-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
  }
  .info {
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .title {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .meta {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .sub {
    color: var(--text-2);
    font-size: 13px;
    overflow: hidden;
    text-overflow: ellipsis;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    line-clamp: 2;
    -webkit-box-orient: vertical;
  }
  .time {
    color: var(--text-3);
    font-size: 12px;
  }
  .actions {
    position: absolute;
    top: var(--s4);
    right: var(--s3);
    display: flex;
    gap: 2px;
    opacity: 0.55;
    transition: opacity var(--dur) var(--ease);
  }
  .project:hover .actions,
  .project:focus-within .actions {
    opacity: 1;
  }
</style>
