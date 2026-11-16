<script lang="ts">
  import type { Snippet } from 'svelte';
  import { X } from '@lucide/svelte';

  interface Props {
    title: string;
    open: boolean;
    onclose: () => void;
    width?: number;
    /** Prevent closing while a request is in flight. */
    busy?: boolean;
    children: Snippet;
    footer?: Snippet;
  }
  let { title, open, onclose, width = 460, busy = false, children, footer }: Props = $props();

  let dialogEl: HTMLDivElement | undefined = $state();
  let previouslyFocused: Element | null = null;
  const titleId = `modal-title-${Math.random().toString(36).slice(2, 8)}`;

  $effect(() => {
    if (open && dialogEl) {
      previouslyFocused = document.activeElement;
      // Focus the first focusable control, or the dialog itself.
      const first = dialogEl.querySelector<HTMLElement>('[data-autofocus], input, button:not([data-close]), select, textarea');
      (first ?? dialogEl).focus();
      return () => (previouslyFocused as HTMLElement | null)?.focus?.();
    }
  });

  function onkeydown(e: KeyboardEvent): void {
    if (e.key === 'Escape' && !busy) {
      e.stopPropagation();
      onclose();
    }
    if (e.key === 'Tab' && dialogEl) {
      // Keep focus inside the dialog.
      const items = [...dialogEl.querySelectorAll<HTMLElement>('button, input, select, textarea, [tabindex]:not([tabindex="-1"])')].filter(
        (el) => !el.hasAttribute('disabled'),
      );
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  }
</script>

{#if open}
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div class="backdrop" onclick={() => !busy && onclose()}>
    <div
      bind:this={dialogEl}
      class="dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabindex="-1"
      style:width="{width}px"
      onclick={(e) => e.stopPropagation()}
      {onkeydown}
    >
      <header>
        <h2 id={titleId}>{title}</h2>
        <button class="btn ghost sm icon" data-close aria-label="Close" onclick={onclose} disabled={busy}>
          <X size={16} />
        </button>
      </header>
      <div class="body">{@render children()}</div>
      {#if footer}
        <footer>{@render footer()}</footer>
      {/if}
    </div>
  </div>
{/if}

<style>
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: grid;
    place-items: center;
    background: rgba(5, 6, 10, 0.62);
    backdrop-filter: blur(3px);
    animation: fade var(--dur) var(--ease) both;
  }
  .dialog {
    max-width: calc(100vw - 48px);
    max-height: calc(100vh - 48px);
    display: flex;
    flex-direction: column;
    background: var(--surface);
    border: 1px solid var(--border-strong);
    border-radius: var(--radius-lg);
    box-shadow: var(--shadow-lg);
    animation: pop calc(var(--dur) * 1.3) var(--ease) both;
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--s5) var(--s5) 0 var(--s6);
  }
  .body {
    padding: var(--s4) var(--s6) var(--s5);
    overflow-y: auto;
    color: var(--text-2);
  }
  footer {
    display: flex;
    justify-content: flex-end;
    gap: var(--s2);
    padding: var(--s4) var(--s6);
    border-top: 1px solid var(--border);
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }
  @keyframes pop {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.98);
    }
  }
</style>
