<script lang="ts">
  import { gridSize, type ReelConfig } from '@shared/game-config.ts';

  interface Props {
    reels: ReelConfig;
    palette?: { primary: string; secondary: string; accent: string; background: string };
    /** Max rendered width in px. */
    maxWidth?: number;
    maxHeight?: number;
  }
  let { reels, palette, maxWidth = 260, maxHeight = 180 }: Props = $props();

  const dims = $derived(gridSize(reels));
  const cols = $derived(dims[0]);
  const rows = $derived(dims[1]);
  const gap = 4;
  const cell = $derived(Math.max(8, Math.min(40, Math.floor(Math.min((maxWidth - gap * (cols - 1)) / cols, (maxHeight - gap * (rows - 1)) / rows)))));
  const colours = $derived(palette ? [palette.primary, palette.secondary, palette.accent] : ['#e0405a', '#5b9cf6', '#f0b429']);
  const isReels = $derived(reels.kind === 'ways' || reels.kind === 'lines');

  // Deterministic "symbol" pattern so the preview doesn't flicker between renders.
  function tone(c: number, r: number): string {
    const h = Math.imul(c + 1, 2654435761) ^ Math.imul(r + 7, 40503);
    return colours[Math.abs(h >> 7) % colours.length];
  }
</script>

<div
  class="grid"
  class:reels={isReels}
  style:grid-template-columns="repeat({cols}, {cell}px)"
  style:gap="{gap}px"
  role="img"
  aria-label="{cols} by {rows} {isReels ? 'reels' : 'grid'}"
>
  {#each Array.from({ length: cols }, (_, c) => c) as c (c)}
    <div class="col" style:gap="{gap}px">
      {#each Array.from({ length: rows }, (_, r) => r) as r (r)}
        <span class="cell" style:width="{cell}px" style:height="{cell}px" style:--tone={tone(c, r)}></span>
      {/each}
    </div>
  {/each}
</div>

<style>
  .grid {
    display: grid;
    grid-auto-flow: column;
    width: max-content;
    padding: 10px;
    border-radius: 10px;
    background: rgba(0, 0, 0, 0.28);
    border: 1px solid rgba(255, 255, 255, 0.06);
  }
  .col {
    display: flex;
    flex-direction: column;
  }
  .reels .col {
    padding: 3px;
    margin: -3px;
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.03);
  }
  .cell {
    display: block;
    border-radius: 22%;
    background: color-mix(in srgb, var(--tone) 55%, #11131a);
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.15);
    transition:
      width var(--dur) var(--ease),
      height var(--dur) var(--ease);
  }
</style>
