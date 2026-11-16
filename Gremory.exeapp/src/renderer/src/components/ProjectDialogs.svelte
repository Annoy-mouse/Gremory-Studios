<script lang="ts">
  import { TriangleAlert } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import { dialogs } from '../lib/dialogs.svelte.ts';
  import { api, ApiError, errorMessage, unwrap } from '../lib/api.ts';
  import { projects } from '../lib/stores.svelte.ts';
  import { toasts } from '../lib/toasts.svelte.ts';
  import { router } from '../lib/router.svelte.ts';
  import { validateGameName } from '@shared/game-config.ts';

  let busy = $state(false);

  // ---- rename
  let newName = $state('');
  let renameError = $state<string | undefined>();
  let touched = $state(false);

  // ---- delete
  let deleteFiles = $state(false);
  let deleteError = $state<string | undefined>();

  $effect(() => {
    const d = dialogs.current;
    if (d?.kind === 'rename') {
      newName = d.project.name;
      renameError = undefined;
      touched = false;
    }
    if (d?.kind === 'delete') {
      deleteFiles = false;
      deleteError = undefined;
    }
  });

  const liveRenameError = $derived(touched ? validateGameName(newName) : undefined);

  async function submitRename(e?: Event): Promise<void> {
    e?.preventDefault();
    const d = dialogs.current;
    if (d?.kind !== 'rename') return;
    touched = true;
    if (validateGameName(newName)) return;
    if (newName.trim() === d.project.name) {
      dialogs.close();
      return;
    }
    busy = true;
    try {
      const updated = await unwrap(api.projects.rename(d.project.id, newName.trim()));
      projects.upsert(updated);
      toasts.success(`Renamed to “${updated.name}”.`);
      dialogs.close();
    } catch (err) {
      renameError = err instanceof ApiError ? (err.fields.name ?? err.message) : errorMessage(err);
    } finally {
      busy = false;
    }
  }

  async function submitDelete(): Promise<void> {
    const d = dialogs.current;
    if (d?.kind !== 'delete') return;
    busy = true;
    try {
      const res = await unwrap(api.projects.remove(d.project.id, { deleteFiles }));
      projects.drop(d.project.id);
      toasts.success(res.trashed ? `“${d.project.name}” was moved to the Recycle Bin.` : `“${d.project.name}” was removed from your list. Its files were kept.`);
      dialogs.close();
      if (router.current.page === 'project') router.go({ page: 'games' });
    } catch (err) {
      deleteError = errorMessage(err);
    } finally {
      busy = false;
    }
  }
</script>

<Modal title="Rename game" open={dialogs.current?.kind === 'rename'} onclose={() => dialogs.close()} {busy}>
  <form class="form" onsubmit={submitRename} id="rename-form">
    <div class="field">
      <label for="rename-input">Game name</label>
      <input
        id="rename-input"
        class="input"
        bind:value={newName}
        oninput={() => (touched = true)}
        maxlength={60}
        aria-invalid={!!(liveRenameError || renameError)}
        aria-describedby="rename-hint"
        data-autofocus
        data-testid="rename-input"
      />
      {#if liveRenameError || renameError}
        <p class="error-text" id="rename-hint">{liveRenameError ?? renameError}</p>
      {:else}
        <p class="hint" id="rename-hint">The project folder on disk keeps its original name.</p>
      {/if}
    </div>
  </form>
  {#snippet footer()}
    <button class="btn" onclick={() => dialogs.close()} disabled={busy}>Cancel</button>
    <button class="btn primary" type="submit" form="rename-form" disabled={busy || !!liveRenameError} data-testid="rename-confirm">
      {busy ? 'Saving…' : 'Rename'}
    </button>
  {/snippet}
</Modal>

<Modal title="Remove game" open={dialogs.current?.kind === 'delete'} onclose={() => dialogs.close()} {busy} width={500}>
  {#if dialogs.current?.kind === 'delete'}
    {@const p = dialogs.current.project}
    <p>Remove <strong class="name">{p.name}</strong> from Gremory Studio?</p>
    <label class="option" class:on={deleteFiles}>
      <input type="checkbox" bind:checked={deleteFiles} disabled={p.health === 'missing'} data-testid="delete-files" />
      <span>
        <strong>Also delete the project folder</strong>
        <span class="hint">
          {#if p.health === 'missing'}
            The folder can’t be found, so there is nothing on disk to delete.
          {:else}
            Moves <code class="selectable">{p.path}</code> to the Recycle Bin, so you can still restore it.
          {/if}
        </span>
      </span>
    </label>
    {#if !deleteFiles}
      <p class="hint keep">Without this option, the files stay on disk and you can add the project back later with “Open existing”.</p>
    {/if}
    {#if deleteError}
      <p class="error-text alert" role="alert"><TriangleAlert size={14} /> {deleteError}</p>
    {/if}
  {/if}
  {#snippet footer()}
    <button class="btn" onclick={() => dialogs.close()} disabled={busy}>Cancel</button>
    <button class="btn danger" onclick={submitDelete} disabled={busy} data-testid="delete-confirm">
      {busy ? 'Removing…' : deleteFiles ? 'Delete game' : 'Remove from list'}
    </button>
  {/snippet}
</Modal>

<style>
  .form {
    padding-top: var(--s1);
  }
  .name {
    color: var(--text);
  }
  .option {
    display: flex;
    gap: var(--s3);
    align-items: flex-start;
    margin-top: var(--s4);
    padding: var(--s3) var(--s4);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    cursor: pointer;
    transition: border-color var(--dur) var(--ease);
  }
  .option.on {
    border-color: var(--danger);
    background: var(--danger-soft);
  }
  .option input {
    margin-top: 3px;
    accent-color: var(--danger);
  }
  .option > span {
    display: flex;
    flex-direction: column;
    gap: 2px;
    color: var(--text);
  }
  .option code {
    word-break: break-all;
  }
  .keep {
    margin-top: var(--s3);
  }
  .alert {
    display: flex;
    gap: 6px;
    align-items: center;
    margin-top: var(--s3);
  }
</style>
