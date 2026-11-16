<script lang="ts">
  import { Check, Plus } from '@lucide/svelte';
  import { moduleById, type ModuleId } from '../lib/modules.ts';
  import { router } from '../lib/router.svelte.ts';
  import { INTEGRATIONS } from '@shared/integrations.ts';

  let { moduleId }: { moduleId: ModuleId } = $props();
  const mod = $derived(moduleById(moduleId)!);
  const integrations = $derived(INTEGRATIONS.filter((i) => mod.integrations?.includes(i.id)));
  const phase = $derived(integrations.length ? Math.min(...integrations.map((i) => i.phase)) : null);
</script>

<div class="page">
  <div class="wrap fade-in">
    <div class="art" aria-hidden="true">
      <mod.icon size={44} strokeWidth={1.4} />
    </div>
    <span class="badge">Coming soon{phase ? ` · planned for Phase ${phase}` : ''}</span>
    <h1>{mod.label}</h1>
    <p class="lead">{mod.description}</p>
    <p class="honest">This area isn’t built yet. Nothing here is functional, and no data is saved.</p>

    {#if mod.planned?.length}
      <div class="card planned">
        <h3>What’s planned</h3>
        <ul>
          {#each mod.planned as item (item)}
            <li><Check size={15} />{item}</li>
          {/each}
        </ul>
      </div>
    {/if}

    <button class="btn primary" onclick={() => router.go({ page: 'create' })}>
      <Plus size={16} /> Create a game instead
    </button>
  </div>
</div>

<style>
  .wrap {
    max-width: 560px;
    margin: 6vh auto 0;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--s4);
  }
  .art {
    width: 96px;
    height: 96px;
    display: grid;
    place-items: center;
    border-radius: 28px;
    color: var(--brand);
    background: radial-gradient(circle at 30% 20%, var(--brand-soft), transparent 70%), var(--surface);
    border: 1px solid var(--border);
    margin-bottom: var(--s2);
  }
  h1 {
    font-size: 30px;
  }
  .lead {
    font-size: 16px;
    color: var(--text-2);
  }
  .honest {
    font-size: 13px;
    color: var(--text-3);
  }
  .planned {
    width: 100%;
    text-align: left;
    padding: var(--s5) var(--s6);
    margin: var(--s2) 0 var(--s4);
  }
  .planned h3 {
    margin-bottom: var(--s3);
  }
  ul {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: var(--s2);
    color: var(--text-2);
  }
  li {
    display: flex;
    gap: var(--s3);
    align-items: center;
  }
  li :global(svg) {
    color: var(--text-3);
    flex-shrink: 0;
  }
</style>
