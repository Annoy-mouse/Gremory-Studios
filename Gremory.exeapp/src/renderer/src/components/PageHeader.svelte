<script lang="ts">
  import type { Snippet } from 'svelte';
  let { title, subtitle, actions }: { title: string; subtitle?: string; actions?: Snippet } = $props();
</script>

<header>
  <div>
    <h1>{title}</h1>
    {#if subtitle}<p>{subtitle}</p>{/if}
  </div>
  {#if actions}<div class="actions">{@render actions()}</div>{/if}
</header>

<style>
  header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: var(--s6);
    margin-bottom: var(--s8);
  }
  p {
    margin-top: 6px;
    color: var(--text-2);
    font-size: 15px;
  }
  .actions {
    display: flex;
    gap: var(--s2);
    flex-shrink: 0;
  }
</style>
