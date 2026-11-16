<script lang="ts">
  import type { Snippet } from 'svelte';
  import { GLOSSARY } from '../lib/math.svelte.ts';

  let { term, children }: { term: keyof typeof GLOSSARY | string; children: Snippet } = $props();
  const text = $derived(GLOSSARY[term] ?? term);
  const id = `term-${Math.random().toString(36).slice(2, 8)}`;
</script>

<button type="button" class="term" aria-describedby={id}>
  {@render children()}<span class="i" aria-hidden="true">?</span>
  <span class="tip" role="tooltip" {id}>{text}</span>
</button>

<style>
  .term {
    border: 0;
    background: none;
    padding: 0;
    font: inherit;
    color: inherit;
    text-align: inherit;
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    cursor: help;
    border-radius: 4px;
  }
  .i {
    display: inline-grid;
    place-items: center;
    width: 14px;
    height: 14px;
    border-radius: 50%;
    font-size: 9.5px;
    font-weight: 700;
    color: var(--text-3);
    border: 1px solid var(--border-strong);
  }
  .tip {
    position: absolute;
    left: 0;
    top: calc(100% + 6px);
    z-index: 50;
    width: 280px;
    padding: 10px 12px;
    border-radius: 8px;
    background: var(--surface-3);
    border: 1px solid var(--border-strong);
    box-shadow: var(--shadow);
    color: var(--text);
    font-size: 12.5px;
    font-weight: 400;
    line-height: 1.45;
    text-transform: none;
    letter-spacing: 0;
    white-space: normal;
    opacity: 0;
    pointer-events: none;
    transform: translateY(-2px);
    transition:
      opacity var(--dur) var(--ease),
      transform var(--dur) var(--ease);
  }
  .term:hover .tip,
  .term:focus-visible .tip {
    opacity: 1;
    transform: none;
  }
</style>
