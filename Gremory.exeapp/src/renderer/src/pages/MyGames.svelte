<script lang="ts">
  import { FolderOpen, Plus, RefreshCw, Search } from '@lucide/svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import ProjectCard from '../components/ProjectCard.svelte';
  import { projects } from '../lib/stores.svelte.ts';
  import { router } from '../lib/router.svelte.ts';
  import { importExisting } from '../lib/actions.ts';
  import { GAME_TYPES, type GameType } from '@shared/game-config.ts';

  let query = $state('');
  let type = $state<GameType | 'all'>('all');
  let refreshing = $state(false);

  const filtered = $derived(
    projects.items.filter(
      (p) => (type === 'all' || p.gameType === type) && (query.trim() === '' || p.name.toLowerCase().includes(query.trim().toLowerCase())),
    ),
  );

  async function refresh(): Promise<void> {
    refreshing = true;
    await projects.refresh();
    refreshing = false;
  }
</script>

<div class="page">
  <div class="page-inner fade-in">
    <PageHeader title="My Games" subtitle="Every game project Gremory Studio knows about on this computer.">
      {#snippet actions()}
        <button class="btn" onclick={importExisting}><FolderOpen size={16} /> Open existing</button>
        <button class="btn primary" onclick={() => router.go({ page: 'create' })}><Plus size={16} /> Create Game</button>
      {/snippet}
    </PageHeader>

    {#if projects.items.length > 0}
      <div class="toolbar">
        <label class="search">
          <Search size={16} />
          <span class="sr-only">Search games</span>
          <input class="input" placeholder="Search games" bind:value={query} />
        </label>
        <div class="chips" role="radiogroup" aria-label="Filter by game type">
          {#each [{ id: 'all', label: 'All' }, ...GAME_TYPES] as t (t.id)}
            <button class="chip" role="radio" aria-checked={type === t.id} class:on={type === t.id} onclick={() => (type = t.id as GameType | 'all')}>{t.label}</button>
          {/each}
        </div>
        <button class="btn ghost icon" title="Refresh" aria-label="Refresh list" onclick={refresh} disabled={refreshing}>
          <span class:spin={refreshing}><RefreshCw size={16} /></span>
        </button>
      </div>
    {/if}

    {#if !projects.loaded}
      <p class="hint">Loading…</p>
    {:else if projects.error}
      <p class="error-text">Couldn’t load your games: {projects.error}</p>
    {:else if projects.items.length === 0}
      <div class="card empty">
        <h3>No games yet</h3>
        <p>Create a game and it will be listed here, even after you close the app.</p>
        <button class="btn primary" onclick={() => router.go({ page: 'create' })}><Plus size={16} /> Create Game</button>
      </div>
    {:else if filtered.length === 0}
      <div class="card empty"><p>No games match your search.</p></div>
    {:else}
      <div class="grid" data-testid="games-grid">
        {#each filtered as p (p.id)}<ProjectCard project={p} />{/each}
      </div>
    {/if}
  </div>
</div>

<style>
  .toolbar {
    display: flex;
    align-items: center;
    gap: var(--s3);
    margin-bottom: var(--s5);
  }
  .search {
    position: relative;
    width: 280px;
  }
  .search :global(svg) {
    position: absolute;
    left: 12px;
    top: 12px;
    color: var(--text-3);
  }
  .search .input {
    padding-left: 38px;
  }
  .chips {
    display: flex;
    gap: 4px;
    padding: 4px;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 999px;
  }
  .chip {
    height: 30px;
    padding: 0 14px;
    border: 0;
    border-radius: 999px;
    background: transparent;
    color: var(--text-2);
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    transition: background var(--dur) var(--ease);
  }
  .chip:hover {
    color: var(--text);
  }
  .chip.on {
    background: var(--surface-3);
    color: var(--text);
  }
  .toolbar > .btn {
    margin-left: auto;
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
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: var(--s4);
  }
  .empty {
    padding: var(--s10);
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--s3);
    color: var(--text-2);
    border-style: dashed;
  }
  .empty h3 {
    color: var(--text);
  }
</style>
