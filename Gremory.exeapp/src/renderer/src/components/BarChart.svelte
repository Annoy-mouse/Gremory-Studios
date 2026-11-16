<script lang="ts">
  /** Simple horizontal bar chart. Values are drawn exactly as given; no smoothing or interpolation. */
  interface Bar {
    label: string;
    value: number;
    note?: string;
    colour?: string;
  }
  interface Props {
    bars: Bar[];
    format: (v: number) => string;
    max?: number;
    ariaLabel: string;
  }
  let { bars, format, max, ariaLabel }: Props = $props();
  const top = $derived(max ?? Math.max(...bars.map((b) => b.value), 0));
</script>

<div class="chart" role="table" aria-label={ariaLabel}>
  {#each bars as b (b.label)}
    <div class="row" role="row" title="{b.label}: {format(b.value)}{b.note ? ` ${b.note}` : ''}">
      <span class="label" role="rowheader">{b.label}</span>
      <span class="track" role="cell">
        <span class="bar" style:width="{top > 0 ? Math.max(0, (b.value / top) * 100) : 0}%" style:background={b.colour ?? 'var(--brand)'}></span>
      </span>
      <span class="value" role="cell">{format(b.value)}{#if b.note}<span class="note"> {b.note}</span>{/if}</span>
    </div>
  {/each}
</div>

<style>
  .chart {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .row {
    border-radius: 4px;
    display: grid;
    grid-template-columns: 120px minmax(0, 1fr) 190px;
    align-items: center;
    gap: var(--s3);
    font-size: 12.5px;
  }
  .row:hover {
    background: var(--surface-2);
  }
  .label {
    color: var(--text-2);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .track {
    height: 12px;
    border-radius: 6px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .bar {
    display: block;
    height: 100%;
    border-radius: 6px;
    min-width: 2px;
    transition: width calc(var(--dur) * 2) var(--ease);
  }
  .value {
    font-variant-numeric: tabular-nums;
    color: var(--text);
  }
  .note {
    color: var(--text-3);
    margin-left: 6px;
  }
</style>
