<script lang="ts">
  import { FolderSearch, LoaderCircle, Sparkles, Settings as SettingsIcon } from '@lucide/svelte';
  import type { ProjectSummary } from '@shared/ipc.ts';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { math } from '../../lib/math.svelte.ts';
  import { router } from '../../lib/router.svelte.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';

  let { projectId, game, onCreated }: { projectId: string; game: ProjectSummary; onCreated: () => void } = $props();

  let busy = $state<string | null>(null);
  const conn = $derived(math.connection);
  const sdkGames = $derived(conn?.inspection?.games ?? []);
  const official = $derived(sdkGames.filter((g) => g.official));
  const others = $derived(sdkGames.filter((g) => !g.official));
  // Official examples are named by mechanic (0_0_ways, 0_0_lines, …): suggest the one matching the game type.
  const suggested = $derived(game.gameType ? official.find((g) => g.id === `0_0_${game.gameType}`)?.id : undefined);

  async function adopt(id: string): Promise<void> {
    busy = id;
    try {
      await unwrap(api.math.createFromSdkGame(projectId, id));
      toasts.success(`Maths project created from “${id}”.`);
      onCreated();
    } catch (err) {
      toasts.error(errorMessage(err));
    } finally {
      busy = null;
    }
  }

  async function fromFolder(): Promise<void> {
    busy = 'folder';
    try {
      const r = await unwrap(api.math.createFromFolder(projectId));
      if (r) {
        toasts.success('Maths project created.');
        onCreated();
      }
    } catch (err) {
      toasts.error(errorMessage(err));
    } finally {
      busy = null;
    }
  }
</script>

<section class="card setup">
  <div class="intro">
    <span class="ico"><Sparkles size={22} /></span>
    <div>
      <h2>Set up maths for {game.name}</h2>
      <p>
        Start from a game in the Math SDK. Studio copies its Python files into this game’s folder (<code>math/game/</code>) so you can
        change them freely. The SDK itself is never modified.
      </p>
    </div>
  </div>

  {#if !conn?.inspection?.valid}
    <div class="notice">
      <p>Connect the Math SDK first.</p>
      <button class="btn primary" onclick={() => router.go({ page: 'settings' })}><SettingsIcon size={16} /> Open Math SDK settings</button>
    </div>
  {:else}
    <h3>Official examples</h3>
    <div class="list">
      {#each official as g (g.id)}
        <div class="item" class:suggested={g.id === suggested}>
          <div>
            <strong>{g.id}</strong>
            {#if g.id === suggested}<span class="badge brand">Matches {game.gameType}</span>{/if}
            <p>{g.description ?? 'No description in the SDK.'}</p>
          </div>
          <button class="btn {g.id === suggested ? 'primary' : ''}" onclick={() => adopt(g.id)} disabled={!!busy} data-testid="adopt-{g.id}">
            {#if busy === g.id}<span class="spin"><LoaderCircle size={15} /></span>{/if} Use this
          </button>
        </div>
      {/each}
    </div>
    {#if others.length}
      <h3>Other games in your SDK folder</h3>
      <div class="list">
        {#each others as g (g.id)}
          <div class="item">
            <div>
              <strong>{g.id}</strong>
              <p>{g.description ?? 'No description.'}</p>
            </div>
            <button class="btn" onclick={() => adopt(g.id)} disabled={!!busy}>{#if busy === g.id}<span class="spin"><LoaderCircle size={15} /></span>{/if} Copy into this game</button>
          </div>
        {/each}
      </div>
    {/if}
    <button class="btn ghost" onclick={fromFolder} disabled={!!busy}><FolderSearch size={16} /> Import from another folder…</button>
  {/if}
</section>

<style>
  .setup {
    padding: var(--s8);
    display: flex;
    flex-direction: column;
    gap: var(--s4);
    max-width: 880px;
  }
  .intro {
    display: flex;
    gap: var(--s4);
  }
  .intro p {
    color: var(--text-2);
    margin-top: 6px;
  }
  .ico {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    display: grid;
    place-items: center;
    background: var(--brand-soft);
    color: var(--brand);
    flex-shrink: 0;
  }
  h3 {
    margin-top: var(--s3);
  }
  .list {
    display: flex;
    flex-direction: column;
    border: 1px solid var(--border);
    border-radius: var(--radius);
  }
  .item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--s4);
    padding: var(--s3) var(--s4);
  }
  .item + .item {
    border-top: 1px solid var(--border);
  }
  .item p {
    color: var(--text-3);
    font-size: 12.5px;
    margin-top: 2px;
  }
  .item strong {
    font-family: var(--font-mono);
    font-size: 13px;
    margin-right: 6px;
  }
  .item.suggested {
    background: var(--brand-soft);
  }
  .notice {
    display: flex;
    align-items: center;
    gap: var(--s4);
    padding: var(--s4);
    border-radius: var(--radius);
    border: 1px dashed var(--border-strong);
  }
  .btn.ghost {
    align-self: flex-start;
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
