<script lang="ts">
  import { CircleCheck, CircleAlert, Info, X } from '@lucide/svelte';
  import { toasts } from '../lib/toasts.svelte.ts';
</script>

<div class="stack" aria-live="polite" aria-relevant="additions">
  {#each toasts.items as t (t.id)}
    <div class="toast {t.kind}" role={t.kind === 'error' ? 'alert' : 'status'}>
      <span class="ico">
        {#if t.kind === 'success'}<CircleCheck size={18} />{:else if t.kind === 'error'}<CircleAlert size={18} />{:else}<Info size={18} />{/if}
      </span>
      <p class="selectable">{t.message}</p>
      <button class="btn ghost sm icon" aria-label="Dismiss" onclick={() => toasts.dismiss(t.id)}><X size={14} /></button>
    </div>
  {/each}
</div>

<style>
  .stack {
    position: fixed;
    right: var(--s6);
    bottom: var(--s6);
    z-index: 200;
    display: flex;
    flex-direction: column;
    gap: var(--s2);
    width: 380px;
  }
  .toast {
    display: flex;
    align-items: flex-start;
    gap: var(--s3);
    padding: var(--s3) var(--s2) var(--s3) var(--s4);
    background: var(--surface-2);
    border: 1px solid var(--border-strong);
    border-left: 3px solid var(--info);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    animation: slide calc(var(--dur) * 1.4) var(--ease) both;
  }
  .toast.success {
    border-left-color: var(--ok);
  }
  .toast.error {
    border-left-color: var(--danger);
  }
  .ico {
    margin-top: 2px;
    color: var(--info);
  }
  .success .ico {
    color: var(--ok);
  }
  .error .ico {
    color: var(--danger);
  }
  p {
    flex: 1;
    padding-top: 1px;
  }
  @keyframes slide {
    from {
      opacity: 0;
      transform: translateX(16px);
    }
  }
</style>
