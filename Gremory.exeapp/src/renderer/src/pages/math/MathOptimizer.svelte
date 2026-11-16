<script lang="ts">
  import { Gauge, Play } from '@lucide/svelte';
  import type { MathProject } from '@shared/math.ts';
  import Term from '../../components/Term.svelte';
  import { pct } from '../../lib/mathFormat.ts';
  import type { MathTab } from '../../lib/router.svelte.ts';

  let { project, advanced, go }: { project: MathProject; advanced: boolean; go: (t: MathTab) => void } = $props();

  type Cond = { rtp?: number | null; hr?: number | string | null; av_win?: number | null; search_conditions?: unknown };
  const opt = $derived((project.description?.optimization ?? null) as Record<string, { conditions?: Record<string, Cond>; parameters?: Record<string, unknown> }> | null);
  const optimisedRuns = $derived(project.simulationHistory.filter((r) => r.status === 'succeeded' && r.settings.stages.optimization).length);
</script>

<div class="grid">
  <section class="card intro">
    <span class="ico"><Gauge size={22} /></span>
    <div>
      <h3>Optimizer</h3>
      <p>
        <Term term="optimisation">Optimisation</Term> already works: turn on <strong>Run optimisation</strong> in Simulation and the SDK’s Rust
        optimiser re-weights outcomes to the targets in the game’s <code>game_optimization.py</code>. This game has {optimisedRuns} optimised run{optimisedRuns === 1 ? '' : 's'} so far.
      </p>
      <p class="planned">
        <span class="badge">Planned</span> Editing targets visually, multi-objective tuning, snapshots and side-by-side comparison of optimiser results will be added here.
      </p>
      <button class="btn primary" onclick={() => go('simulation')}><Play size={15} /> Run an optimised simulation</button>
    </div>
  </section>
</div>

<section class="card">
  <h3>Current optimisation targets</h3>
  <p class="hint">Read from game_optimization.py by the SDK. These are the optimiser’s inputs, not measured results.</p>
  {#if !opt}
    <p class="hint">Not available. Load the configuration in Math Builder.</p>
  {:else}
    {#each Object.entries(opt) as [mode, cfg] (mode)}
      <h4 class="mono">{mode}</h4>
      <table>
        <thead><tr><th>Criteria</th><th>RTP share</th><th>Hit rate (1 in)</th><th>Average win</th></tr></thead>
        <tbody>
          {#each Object.entries(cfg?.conditions ?? {}) as [crit, c] (crit)}
            <tr><td class="mono">{crit}</td><td>{c.rtp !== undefined && c.rtp !== null ? pct(Number(c.rtp), 2) : '—'}</td><td>{c.hr ?? '—'}</td><td>{c.av_win ?? '—'}</td></tr>
          {/each}
        </tbody>
      </table>
      {#if advanced && cfg?.parameters}<pre class="code">{JSON.stringify(cfg.parameters, null, 2)}</pre>{/if}
    {/each}
  {/if}
</section>

<style>
  .card {
    padding: var(--s5) var(--s6);
    margin-bottom: var(--s4);
  }
  .intro {
    display: flex;
    gap: var(--s4);
  }
  .intro p {
    color: var(--text-2);
    margin: 6px 0 var(--s3);
    max-width: 760px;
  }
  .planned {
    display: flex;
    gap: var(--s2);
    align-items: center;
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
  h4 {
    margin: var(--s4) 0 var(--s2);
    font-size: 13px;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }
  th {
    text-align: left;
    color: var(--text-3);
    font-size: 12px;
    padding: 6px 8px;
    border-bottom: 1px solid var(--border);
  }
  td {
    padding: 6px 8px;
    border-bottom: 1px solid var(--border);
  }
  .code {
    margin: var(--s2) 0 0;
    max-height: 300px;
    overflow: auto;
    padding: var(--s3);
    background: #08090c;
    border-radius: var(--radius-sm);
    font-size: 11.5px;
    color: var(--text-2);
  }
</style>
