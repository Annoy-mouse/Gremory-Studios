<script lang="ts">
  import { ArrowRight, CircleCheck, CircleDashed } from '@lucide/svelte';
  import type { ProjectSummary } from '@shared/ipc.ts';
  import { PUBLISH_STATUS_LABEL, type MathProject } from '@shared/math.ts';
  import type { MathTab } from '../../lib/router.svelte.ts';
  import Term from '../../components/Term.svelte';
  import { pct, num, xMult } from '../../lib/mathFormat.ts';
  import { fullDate, relativeTime } from '../../lib/format.ts';

  let { game, project, localRuns, go }: { projectId: string; game: ProjectSummary; project: MathProject; localRuns: string[]; go: (t: MathTab) => void } = $props();

  const d = $derived(project.description);
  const runs = $derived(project.simulationHistory);
  const lastRun = $derived(runs[0] ?? null);
  const lastOk = $derived(runs.find((r) => r.status === 'succeeded' && r.results?.length) ?? null);
  const lastValidation = $derived(project.validations.find((v) => v.passed) ?? null);
  const latestValidation = $derived(project.validations[0] ?? null);
  const verifiedRun = $derived(lastValidation ? runs.find((r) => r.id === lastValidation.runId) : null);
  const approved = $derived(project.approvedRunId ? runs.find((r) => r.id === project.approvedRunId) : null);
  const readinessRun = $derived(approved ?? verifiedRun ?? lastOk);

  const steps = $derived([
    { label: 'Maths project created', done: true, tab: 'mechanics' as MathTab },
    { label: 'Configuration loaded from game_config.py', done: !!d, tab: 'mechanics' as MathTab },
    { label: 'First simulation', done: !!lastOk, tab: 'simulation' as MathTab },
    { label: 'Optimised simulation', done: runs.some((r) => r.status === 'succeeded' && r.settings.stages.optimization), tab: 'simulation' as MathTab },
    { label: 'Publish files validated', done: !!lastValidation, tab: 'publishing' as MathTab },
    { label: 'Publish files exported', done: project.exports.length > 0, tab: 'publishing' as MathTab },
  ]);
  const next = $derived(steps.find((s) => !s.done));
</script>

<div class="grid">
  <section class="card hero-card">
    <span class="badge">Maths project</span>
    <h2>{game.name}</h2>
    <dl>
      <div><dt>SDK game</dt><dd class="mono">{project.gameId}</dd></div>
      <div><dt>Based on</dt><dd>{project.source.kind === 'sdk-example' ? 'Official example' : 'Copied game'} “{project.source.name}”{project.source.sdkRevision ? ` · SDK ${project.source.sdkRevision}` : ''}</dd></div>
      <div><dt>Game type</dt><dd>{d?.winType ?? '—'}{d?.numReels ? ` · ${d.numReels} reels` : ''}</dd></div>
      <div><dt>Working name</dt><dd>{d?.workingName ?? '—'}</dd></div>
    </dl>
    {#if next}
      <button class="btn primary" onclick={() => go(next.tab)}>Next: {next.label.toLowerCase()} <ArrowRight size={15} /></button>
    {/if}
  </section>

  <section class="card">
    <h3>Progress</h3>
    <ol class="steps">
      {#each steps as s (s.label)}
        <li class:done={s.done}>
          {#if s.done}<CircleCheck size={16} />{:else}<CircleDashed size={16} />{/if}
          <button class="link" onclick={() => go(s.tab)}>{s.label}</button>
        </li>
      {/each}
    </ol>
  </section>
</div>

<section class="card modes">
  <div class="sec-head">
    <h3>Bet modes</h3>
    <span class="hint">
      Configured = from game_config.py. Verified = from the last <em>passed</em> validation{verifiedRun ? ` (run ${verifiedRun.id})` : ''}.
    </span>
  </div>
  {#if !d}
    <p class="hint">The configuration hasn’t been loaded yet. Open <button class="link" onclick={() => go('mechanics')}>Mechanics</button> to load it.</p>
  {:else}
    <table>
      <thead>
        <tr>
          <th>Mode</th>
          <th><Term term="cost">Cost</Term></th>
          <th>Configured RTP</th>
          <th><Term term="weightedRtp">Verified RTP</Term></th>
          <th>Target RTP</th>
          <th><Term term="stdDev">Std dev</Term></th>
          <th><Term term="wincap">Max win</Term></th>
          <th>Type</th>
        </tr>
      </thead>
      <tbody>
        {#each d.betModes as bm (bm.name)}
          {@const vm = lastValidation?.modes.find((m) => m.name === bm.name)}
          {@const wr = lastOk?.results?.find((m) => m.name === bm.name)}
          <tr>
            <td class="mono">{bm.name}</td>
            <td>{xMult(bm.cost)}</td>
            <td>{pct(bm.rtp)}</td>
            <td>{#if vm?.sdk?.stats}<strong>{pct(vm.sdk.stats.rtp, 3)}</strong>{:else}<span class="muted">Not verified</span>{/if}</td>
            <td>{project.targets.rtpByMode[bm.name] ? pct(project.targets.rtpByMode[bm.name]) : '—'}</td>
            <td>{wr?.weighted ? num(wr.weighted.stdDev, 3) : '—'}</td>
            <td>{xMult(bm.wincap)}</td>
            <td>{bm.isBuyBonus ? 'Bonus buy' : bm.isFeature ? 'Feature' : 'Standard'}</td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#if wrNote(lastOk)}<p class="hint">{wrNote(lastOk)}</p>{/if}
  {/if}
</section>

<div class="grid three">
  <section class="card stat">
    <span class="k">Last simulation</span>
    {#if lastRun}
      <strong>{relativeTime(lastRun.startedAt)}</strong>
      <span class="hint">{fullDate(lastRun.startedAt)} · {lastRun.status}{lastRun.status === 'succeeded' && !localRuns.includes(lastRun.id) ? ' · output not on this computer' : ''}</span>
    {:else}<strong>Never</strong><span class="hint">Run one from Simulation.</span>{/if}
  </section>
  <section class="card stat">
    <span class="k">Last successful validation</span>
    {#if lastValidation}
      <strong>{relativeTime(lastValidation.at)}</strong><span class="hint">Run {lastValidation.runId}</span>
    {:else if latestValidation}
      <strong class="bad">Failed</strong><span class="hint">{latestValidation.checks.filter((c) => c.level === 'fail').length} problem(s)</span>
    {:else}<strong>Never</strong><span class="hint">Validate from Publishing.</span>{/if}
  </section>
  <section class="card stat">
    <span class="k">Publish readiness</span>
    <strong>{readinessRun ? PUBLISH_STATUS_LABEL[readinessRun.publishStatus] : PUBLISH_STATUS_LABEL['not-generated']}</strong>
    <span class="hint">{approved ? `Approved run ${approved.id}` : 'No run approved yet'} · never “Stake approved” until confirmed by Stake</span>
  </section>
</div>

<script lang="ts" module>
  import type { SimulationRecord } from '@shared/math.ts';
  function wrNote(r: SimulationRecord | null): string {
    if (!r) return '';
    return r.settings.stages.optimization
      ? `Std dev from run ${r.id} (optimised).`
      : `Std dev from run ${r.id}, which was not optimised, so it does not describe the final game.`;
  }
</script>

<style>
  .grid {
    display: grid;
    grid-template-columns: 1.4fr 1fr;
    gap: var(--s4);
    margin-bottom: var(--s4);
  }
  .grid.three {
    grid-template-columns: repeat(3, 1fr);
    margin-top: var(--s4);
  }
  .card {
    padding: var(--s5) var(--s6);
  }
  .hero-card {
    display: flex;
    flex-direction: column;
    gap: var(--s3);
    align-items: flex-start;
  }
  dl {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 13px;
    width: 100%;
  }
  dl div {
    display: grid;
    grid-template-columns: 110px 1fr;
  }
  dt {
    color: var(--text-3);
  }
  dd {
    margin: 0;
  }
  .steps {
    list-style: none;
    padding: 0;
    margin: var(--s3) 0 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .steps li {
    display: flex;
    align-items: center;
    gap: var(--s2);
    color: var(--text-3);
  }
  .steps li.done {
    color: var(--text);
  }
  .steps li.done :global(svg) {
    color: var(--ok);
  }
  .link {
    background: none;
    border: 0;
    padding: 0;
    color: inherit;
    font: inherit;
    cursor: pointer;
    text-decoration: underline;
    text-decoration-color: var(--border-strong);
    text-underline-offset: 3px;
  }
  .sec-head {
    display: flex;
    justify-content: space-between;
    align-items: baseline;
    gap: var(--s4);
    margin-bottom: var(--s3);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  th {
    text-align: left;
    font-weight: 600;
    color: var(--text-3);
    font-size: 12px;
    padding: 6px 8px;
    border-bottom: 1px solid var(--border);
  }
  td {
    padding: 8px;
    border-bottom: 1px solid var(--border);
  }
  .muted {
    color: var(--text-3);
  }
  .stat {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .stat .k {
    font-size: 12px;
    color: var(--text-3);
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }
  .stat strong {
    font-size: 18px;
  }
  .bad {
    color: var(--danger);
  }
</style>
