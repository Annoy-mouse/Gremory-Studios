<script lang="ts">
  import Modal from './Modal.svelte';
  import { confirmer } from '../lib/studio.svelte.ts';
</script>

{#if confirmer.current}
  {@const c = confirmer.current}
  <Modal title={c.title} open={true} onclose={() => confirmer.answer(false)} width={500}>
    <p>{c.message}</p>
    {#if c.detail}<p class="hint selectable detail">{c.detail}</p>{/if}
    {#snippet footer()}
      <button class="btn" onclick={() => confirmer.answer(false)} data-autofocus data-testid="confirm-cancel">Cancel</button>
      <button class="btn {c.danger ? 'danger' : 'primary'}" onclick={() => confirmer.answer(true)} data-testid="confirm-ok">{c.confirmLabel}</button>
    {/snippet}
  </Modal>
{/if}

<style>
  .detail {
    margin-top: var(--s3);
    white-space: pre-wrap;
    word-break: break-word;
  }
</style>
