<script lang="ts">
  import { Minus, Plus } from '@lucide/svelte';

  interface Props {
    id: string;
    label: string;
    value: number;
    min: number;
    max: number;
    error?: string;
    onchange: (v: number) => void;
  }
  let { id, label, value, min, max, error, onchange }: Props = $props();

  function set(v: number): void {
    if (Number.isNaN(v)) return;
    onchange(Math.round(v));
  }
</script>

<div class="field">
  <label for={id}>{label}</label>
  <div class="stepper" class:invalid={!!error}>
    <button type="button" class="btn ghost sm icon" aria-label="Decrease {label}" onclick={() => set(value - 1)} disabled={value <= min}>
      <Minus size={15} />
    </button>
    <input
      {id}
      type="number"
      inputmode="numeric"
      {min}
      {max}
      {value}
      aria-invalid={!!error}
      aria-describedby="{id}-hint"
      oninput={(e) => set(e.currentTarget.valueAsNumber)}
      data-testid="stepper-{id}"
    />
    <button type="button" class="btn ghost sm icon" aria-label="Increase {label}" onclick={() => set(value + 1)} disabled={value >= max}>
      <Plus size={15} />
    </button>
  </div>
  {#if error}
    <p class="error-text" id="{id}-hint">{error}</p>
  {:else}
    <p class="hint" id="{id}-hint">{min}–{max}</p>
  {/if}
</div>

<style>
  .stepper {
    display: flex;
    align-items: center;
    gap: 4px;
    height: 44px;
    padding: 0 6px;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
    width: 150px;
  }
  .stepper:focus-within {
    border-color: var(--brand);
    box-shadow: 0 0 0 3px var(--brand-soft);
  }
  .stepper.invalid {
    border-color: var(--danger);
  }
  input {
    flex: 1;
    min-width: 0;
    border: 0;
    background: transparent;
    color: var(--text);
    font: inherit;
    font-size: 17px;
    font-weight: 600;
    text-align: center;
    user-select: text;
  }
  input::-webkit-inner-spin-button {
    -webkit-appearance: none;
  }
</style>
