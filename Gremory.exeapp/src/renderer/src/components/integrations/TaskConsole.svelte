<script lang="ts">
  import { untrack } from 'svelte';
  import { LoaderCircle, CircleCheck, CircleX, Square, ChevronDown, ChevronRight } from '@lucide/svelte';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { studio } from '../../lib/studio.svelte.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';

  /** Shows the running (or last) engine task, optionally only for one project or one kind. */
  let { projectId = null, kinds = null, open: startOpen = false }: { projectId?: string | null; kinds?: string[] | null; open?: boolean } = $props();
  let open = $state(untrack(() => startOpen));
  $effect(() => {
    if (startOpen) open = true;
  });
  let el: HTMLPreElement | undefined = $state();

  const match = (t: { projectId: string | null; kind: string } | null) => !!t && (!projectId || t.projectId === projectId || t.projectId === null) && (!kinds || kinds.includes(t.kind));
  const task = $derived(match(studio.task) ? studio.task : match(studio.lastTask) ? studio.lastTask : null);
  const lines = $derived(task ? studio.log.filter((l) => l.taskId === task.id) : []);

  $effect(() => {
    void lines.length;
    if (el && open) queueMicrotask(() => el && (el.scrollTop = el.scrollHeight));
  });

  async function cancel(): Promise<void> {
    if (!task) return;
    try {
      await unwrap(api.tasks.cancel(task.id));
    } catch (e) {
      toasts.error(errorMessage(e));
    }
  }
</script>

{#if task}
  <div class="console card" data-testid="task-console" data-status={task.status}>
    <div class="bar">
      <button class="btn ghost sm" onclick={() => (open = !open)} aria-expanded={open}>
        {#if open}<ChevronDown size={15} />{:else}<ChevronRight size={15} />{/if}
      </button>
      {#if task.status === 'running'}<span class="spin"><LoaderCircle size={16} /></span>
      {:else if task.status === 'succeeded'}<CircleCheck size={16} class="okc" />
      {:else}<CircleX size={16} class="bad" />{/if}
      <strong>{task.title}</strong>
      <span class="hint stage">{task.status === 'running' ? task.stage : task.status === 'succeeded' ? 'Finished' : task.error}</span>
      {#if task.status === 'running'}
        <button class="btn sm" onclick={cancel} data-testid="task-cancel"><Square size={13} /> Cancel</button>
      {/if}
    </div>
    {#if open}
      <pre class="gs-log" bind:this={el} data-testid="task-log">{#each lines as l, i (i)}<span class={l.stream === 'err' ? 'err' : l.stream === 'studio' ? 'studio' : ''}>{l.text}
</span>{/each}</pre>
    {/if}
  </div>
{/if}

<style>
  .console {
    padding: var(--s3) var(--s4);
    display: flex;
    flex-direction: column;
    gap: var(--s3);
  }
  .bar {
    display: flex;
    align-items: center;
    gap: var(--s2);
    min-width: 0;
  }
  .stage {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .bar :global(.okc) {
    color: var(--ok);
  }
  .bar :global(.bad) {
    color: var(--danger);
  }
</style>
