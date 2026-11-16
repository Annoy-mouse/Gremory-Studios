<script lang="ts">
  import { ArrowRight, CircleCheck, CircleDashed, CircleX, Play, TriangleAlert, LoaderCircle } from '@lucide/svelte';
  import type { ProjectSummary } from '@shared/ipc.ts';
  import { PUBLISH_STATUS_LABEL, type MathProject, type ModeResult, type SimulationRecord } from '@shared/math.ts';
  import type { MathTab } from '../../lib/router.svelte.ts';
  import Term from '../../components/Term.svelte';
  import { math } from '../../lib/math.svelte.ts';
  import { num, oneIn, pct, prob, xMult } from '../../lib/mathFormat.ts';
  import { fullDate, relativeTime } from '../../lib/format.ts';

  let { game, project, localRuns, go }: { projectId: string; game: ProjectSummary; project: MathProject; localRuns: string[]; go: (t: MathTab) => void } = $props();

  const d = $derived(project.description);
  const runs = $derived(project.simulationHistory);
  const lastRun = $derived(runs[0] ?? null);
  const lastOk = $derived(runs.find((r) => r.status === 'succeeded' && r.results?.length) ?? null);
  const lastOptimised = $derived(runs.find((r) => r.status === 'succeeded' && r.results?.length && (r.settings.stages.optimization || r.settings.runner === 'official')) ?? null);
  const latestValidation = $derived(project.validations[0] ?? null);
  const approved = $derived(project.approvedRunId ? runs.find((r) => r.id === project.approvedRunId) ?? null : null);
  const statusRun = $derived(approved ?? lastOk);
  const anyPublished = $derived(runs.some((r) => r.publishStatus !== 'not-generated'));

  const modeNames = $derived(d?.betModes.map((b) => b.name) ?? lastOk?.results?.map((r) => r.name) ?? []);
  let mode = $state<string | null>(null);
  $effect(() => {
    if (!mode || !modeNames.includes(mode)) mode = modeNames[0] ?? null;
  });
  const cfg = $derived(d?.betModes.find((b) => b.name === mode) ?? null);
  // Calculated (weighted) figures are only meaningful after optimisation; raw figures come from the latest successful run.
  const weightedSource = $derived<SimulationRecord | null>(lastOptimised ?? null);
  const wm = $derived<ModeResult | null>(weightedSource?.results?.find((m) => m.name === mode) ?? null);
  const rm = $derived<ModeResult | null>(lastOk?.results?.find((m) => m.name === mode) ?? null);
  const target = $derived(mode ? project.targets.rtpByMode[mode] : null);

  const reelLayout = $derived(
    d?.numReels ? `${d.numReels} reels × ${Array.isArray(d.numRows) ? [...new Set(d.numRows as number[])].join('/') : String(d.numRows)} rows` : game.reelsSummary ?? 'Not available',
  );

  const conn = $derived(math.connection);
  const job = $derived(math.job);
  const pyItem = $derived(conn?.health.find((h) => h.id === 'python'));
  const pkgItem = $derived(conn?.health.find((h) => h.id === 'packages'));
  const ICON = { ok: CircleCheck, warning: TriangleAlert, error: CircleX, unknown: CircleDashed };
</script>

{#snippet value(v: string, source: string, empty = 'Not available')}
  {#if v === '—'}<strong class="na">{empty}</strong>{:else}<strong>{v}</strong>{/if}
  <span class="src">{source}</span>
{/snippet}

<div class="top">
  <section class="card current">
    <span class="eyebrow">Current game</span>
    <h2>{game.name}</h2>
    <dl>
      <div><dt>Mechanic</dt><dd>{d?.winType ?? game.gameType ?? 'Not available'}</dd></div>
      <div><dt>Reel layout</dt><dd>{reelLayout}</dd></div>
      <div><dt>Maths project</dt><dd><span class="mono">{project.gameId}</span> · {project.source.kind === 'sdk-example' ? 'from official example' : 'linked SDK game'} “{project.source.name}”</dd></div>
      <div><dt>Last simulation</dt><dd>{lastRun ? `${relativeTime(lastRun.startedAt)} · ${lastRun.status}` : 'None yet'}</dd></div>
      <div><dt>Status</dt><dd>{statusRun ? PUBLISH_STATUS_LABEL[statusRun.publishStatus] : 'Not simulated'}{approved ? ' · approved run' : ''}</dd></div>
    </dl>
    <button class="btn primary lg run" onclick={() => go('simulation')} disabled={!!job} data-testid="dash-run">
      {#if job}<span class="spin"><LoaderCircle size={17} /></span> Simulation running…{:else}<Play size={17} /> Run Simulation{/if}
    </button>
  </section>

  <section class="card system" data-testid="dash-system">
    <span class="eyebrow">System status</span>
    <ul>
      {#if conn}
        {@const sdkLevel = conn.inspection?.valid ? 'ok' : 'error'}
        {@const SdkIcon = ICON[sdkLevel]}
        <li class={sdkLevel}><SdkIcon size={15} /><span>Math SDK</span><em>{conn.inspection?.valid ? `Connected · ${conn.inspection.revision.shortCommit ?? 'unknown version'}` : 'Disconnected'}</em></li>
        {@const pyLevel = pyItem?.level === 'ok' && pkgItem?.level === 'ok' ? 'ok' : pyItem?.level === 'error' || pkgItem?.level === 'error' ? 'error' : 'warning'}
        {@const PyIcon = ICON[pyLevel]}
        <li class={pyLevel}><PyIcon size={15} /><span>Python environment</span><em>{pyLevel === 'ok' ? `Ready · ${conn.probe?.python.version}` : (pkgItem?.level === 'error' ? pkgItem.detail : pyItem?.detail) ?? 'Unknown'}</em></li>
      {:else}
        <li class="unknown"><CircleDashed size={15} /><span>Math SDK</span><em>{math.checking ? 'Checking…' : 'Not checked'}</em></li>
      {/if}
      <li class={job ? 'ok' : 'unknown'}>
        {#if job}<span class="spin"><LoaderCircle size={15} /></span>{:else}<CircleDashed size={15} />{/if}
        <span>SDK execution</span><em>{job ? `${job.kind === 'simulation' ? 'Simulating' : job.kind === 'validation' ? 'Validating' : 'Installing'} · ${job.stageLabel}` : 'Idle'}</em>
      </li>
      <li class={lastOk ? 'ok' : 'unknown'}>{#if lastOk}<CircleCheck size={15} />{:else}<CircleDashed size={15} />{/if}<span>Last successful simulation</span><em>{lastOk ? fullDate(lastOk.finishedAt ?? lastOk.startedAt) : 'None yet'}</em></li>
      <li class={latestValidation ? (latestValidation.passed ? 'ok' : 'error') : 'unknown'}>
        {#if latestValidation?.passed}<CircleCheck size={15} />{:else if latestValidation}<CircleX size={15} />{:else}<CircleDashed size={15} />{/if}
        <span>Latest validation</span><em>{latestValidation ? `${latestValidation.passed ? 'Passed' : 'Failed'} · ${relativeTime(latestValidation.at)}` : 'Not validated'}</em>
      </li>
      <li class={anyPublished ? 'ok' : 'unknown'}>{#if anyPublished}<CircleCheck size={15} />{:else}<CircleDashed size={15} />{/if}<span>Publish files</span><em>{project.exports.length ? `Exported ${project.exports.length}×` : anyPublished ? 'Generated' : 'Not generated'}</em></li>
    </ul>
  </section>
</div>

<section class="card overview" data-testid="dash-overview">
  <div class="ov-head">
    <div>
      <span class="eyebrow">Mathematical overview</span>
      <p class="hint">
        Configured values come from game_config.py. Calculated values come from the published weights of the latest
        {lastOptimised ? 'optimised' : ''} run. Simulated values are plain averages of the latest run. Nothing is estimated.
      </p>
    </div>
    {#if modeNames.length > 1}
      <div class="chips" role="radiogroup" aria-label="Bet mode">
        {#each modeNames as m (m)}<button class="chip" role="radio" aria-checked={mode === m} class:on={mode === m} onclick={() => (mode = m)}>{m}</button>{/each}
      </div>
    {/if}
  </div>
  <div class="ov-grid">
    <div class="cell">
      <span class="k"><Term term="rtp">Target RTP</Term></span>
      {@render value(target ? pct(target) : '—', 'your target', 'Not set')}
    </div>
    <div class="cell">
      <span class="k">Configured RTP</span>
      {@render value(cfg ? pct(cfg.rtp, 3) : '—', 'game_config.py')}
    </div>
    <div class="cell main">
      <span class="k"><Term term="weightedRtp">Calculated RTP</Term></span>
      {@render value(wm?.weighted ? pct(wm.weighted.rtp, 3) : '—', weightedSource ? `run ${weightedSource.id}` : 'needs an optimised run', 'Not calculated')}
    </div>
    <div class="cell">
      <span class="k"><Term term="rawRtp">Simulated RTP</Term></span>
      {@render value(rm?.raw ? pct(rm.raw.rtp, 2) : '—', lastOk ? `raw, run ${lastOk.id}` : 'no runs yet', 'Not simulated')}
    </div>
    <div class="cell">
      <span class="k"><Term term="hitFrequency">Hit frequency</Term></span>
      {@render value(wm?.weighted ? `${pct(wm.weighted.hitFrequency)} · ${oneIn(wm.weighted.hitFrequency)}` : '—', 'calculated', 'Not calculated')}
    </div>
    <div class="cell">
      <span class="k"><Term term="maxWin">Maximum win</Term></span>
      {@render value(cfg ? `${xMult(cfg.wincap)} cap` : '—', wm?.weighted ? `observed ${xMult(wm.weighted.maxWinX)}` : 'configured')}
    </div>
    <div class="cell">
      <span class="k"><Term term="bonusFrequency">Bonus frequency</Term></span>
      {@render value(wm?.bonus ? prob(wm.bonus.probability) : '—', wm?.bonus ? wm.bonus.eventTypes.join(', ') : wm ? 'no trigger events' : '', wm ? 'None recorded' : 'Not calculated')}
    </div>
    <div class="cell">
      <span class="k"><Term term="stdDev">Volatility (std dev)</Term></span>
      {@render value(wm?.weighted ? num(wm.weighted.stdDev, 3) : '—', 'SDK definition: √variance ÷ cost', 'Not calculated')}
    </div>
  </div>
  {#if !d}
    <p class="hint">The game’s configuration hasn’t loaded. Open <button class="link" onclick={() => go('builder')}>Math Builder</button> to see the error.</p>
  {/if}
  {#if lastOk && !lastOptimised}
    <p class="note">Calculated values need an optimised run. Without optimisation the SDK’s raw sampling isn’t the final game. Turn on “Run optimisation” in Simulation.</p>
  {/if}
</section>

{#if lastOk?.results?.length}
  <div class="foot">
    <button class="btn" onclick={() => go('results')}>
      View latest results <ArrowRight size={14} />
    </button>
    {#if localRuns.length === 0}<span class="hint">Run outputs aren’t on this computer; history is still shown.</span>{/if}
  </div>
{/if}

<style>
  .top {
    display: grid;
    grid-template-columns: minmax(0, 1.25fr) minmax(0, 1fr);
    gap: var(--s4);
    margin-bottom: var(--s4);
  }
  .card {
    padding: var(--s5) var(--s6);
  }
  .eyebrow {
    font-size: 11.5px;
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    color: var(--text-3);
  }
  .current {
    display: flex;
    flex-direction: column;
    gap: var(--s3);
  }
  .current h2 {
    font-size: 24px;
  }
  dl {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 5px;
    font-size: 13px;
  }
  dl div {
    display: grid;
    grid-template-columns: 120px 1fr;
  }
  dt {
    color: var(--text-3);
  }
  dd {
    margin: 0;
  }
  .run {
    align-self: flex-start;
    margin-top: var(--s2);
  }
  .system ul {
    list-style: none;
    margin: var(--s3) 0 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .system li {
    display: grid;
    grid-template-columns: 18px 170px 1fr;
    align-items: center;
    gap: var(--s2);
    padding: 7px 8px;
    border-radius: var(--radius-sm);
    font-size: 13px;
  }
  .system li em {
    font-style: normal;
    color: var(--text-2);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .system li.ok > :global(svg) {
    color: var(--ok);
  }
  .system li.warning > :global(svg) {
    color: var(--warn);
  }
  .system li.error {
    background: var(--danger-soft);
  }
  .system li.error > :global(svg) {
    color: var(--danger);
  }
  .system li.unknown > :global(svg) {
    color: var(--text-3);
  }
  .overview {
    display: flex;
    flex-direction: column;
    gap: var(--s4);
  }
  .ov-head {
    display: flex;
    justify-content: space-between;
    gap: var(--s4);
    align-items: flex-start;
  }
  .ov-head p {
    margin-top: 4px;
    max-width: 720px;
  }
  .ov-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--s3);
  }
  .cell {
    display: flex;
    flex-direction: column;
    gap: 3px;
    padding: var(--s3) var(--s4);
    border-radius: var(--radius);
    background: var(--bg-elevated);
    border: 1px solid var(--border);
  }
  .cell.main {
    border-color: var(--brand);
    background: linear-gradient(180deg, var(--brand-soft), transparent);
  }
  .k {
    font-size: 11.5px;
    font-weight: 600;
    color: var(--text-3);
  }
  .cell :global(strong) {
    font-size: 19px;
    font-variant-numeric: tabular-nums;
  }
  .cell :global(strong.na) {
    font-size: 14px;
    color: var(--text-3);
    font-weight: 500;
  }
  .cell :global(.src) {
    font-size: 11.5px;
    color: var(--text-3);
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .chips {
    display: flex;
    gap: 4px;
  }
  .chip {
    height: 30px;
    padding: 0 12px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--bg-elevated);
    color: var(--text-2);
    font: inherit;
    font-size: 12.5px;
    cursor: pointer;
  }
  .chip.on {
    border-color: var(--brand);
    background: var(--brand-soft);
    color: var(--text);
  }
  .note {
    font-size: 12.5px;
    color: var(--warn);
    padding: var(--s2) var(--s3);
    border-radius: var(--radius-sm);
    background: rgba(240, 180, 41, 0.08);
  }
  .link {
    background: none;
    border: 0;
    padding: 0;
    color: var(--brand);
    font: inherit;
    cursor: pointer;
    text-decoration: underline;
  }
  .foot {
    display: flex;
    align-items: center;
    gap: var(--s3);
    margin-top: var(--s4);
  }
  .spin {
    display: inline-flex;
    animation: spin 0.8s linear infinite;
  }
  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }
</style>
