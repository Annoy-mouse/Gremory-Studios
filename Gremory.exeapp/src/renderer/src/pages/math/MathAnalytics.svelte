<script lang="ts">
  import { Download, Search, LoaderCircle } from '@lucide/svelte';
  import type { MathProject, OutcomeRecord } from '@shared/math.ts';
  import BarChart from '../../components/BarChart.svelte';
  import Term from '../../components/Term.svelte';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';
  import { duration, num, oneIn, pct, prob, sims, xMult } from '../../lib/mathFormat.ts';
  import { fullDate } from '../../lib/format.ts';

  let { projectId, project, localRuns, advanced, initialRunId }: { projectId: string; project: MathProject; localRuns: string[]; advanced: boolean; initialRunId?: string } = $props();

  const runs = $derived(project.simulationHistory.filter((r) => r.status === 'succeeded' && r.results?.length));
  // svelte-ignore state_referenced_locally
  let runId = $state<string | null>(initialRunId ?? null);
  $effect(() => {
    if (!runId || !runs.some((r) => r.id === runId)) runId = runs[0]?.id ?? null;
  });
  const run = $derived(runs.find((r) => r.id === runId) ?? null);
  let modeName = $state<string | null>(null);
  $effect(() => {
    if (run && (!modeName || !run.results!.some((m) => m.name === modeName))) modeName = run.results![0].name;
  });
  const mode = $derived(run?.results?.find((m) => m.name === modeName) ?? null);
  const w = $derived(mode?.weighted ?? null);
  const validation = $derived(run ? project.validations.find((v) => v.runId === run.id) : null);
  const vMode = $derived(validation?.modes.find((m) => m.name === modeName) ?? null);
  const configured = $derived(project.description?.betModes.find((b) => b.name === modeName) ?? null);
  const target = $derived(modeName ? project.targets.rtpByMode[modeName] : null);

  // ---------------------------------------------------------------- outcome inspector
  let outcomeId = $state('');
  let outcome = $state<OutcomeRecord | null>(null);
  let inspecting = $state(false);
  let notable = $state<{ id: number; payoutX: number; probability: number }[]>([]);

  $effect(() => {
    outcome = null;
    notable = [];
    if (run && modeName && localRuns.includes(run.id)) {
      const r = run.id;
      const m = modeName;
      unwrap(api.math.notableOutcomes(projectId, r, m))
        .then((n) => {
          if (run?.id === r && modeName === m) notable = n;
        })
        .catch(() => undefined);
    }
  });

  async function inspect(id?: number): Promise<void> {
    if (!run || !modeName) return;
    const n = id ?? Number(outcomeId);
    if (!Number.isInteger(n) || n < 0) {
      toasts.error('Enter an outcome id (a whole number).');
      return;
    }
    outcomeId = String(n);
    inspecting = true;
    try {
      outcome = await unwrap(api.math.inspectOutcome(projectId, run.id, modeName, n));
    } catch (err) {
      outcome = null;
      toasts.error(errorMessage(err));
    } finally {
      inspecting = false;
    }
  }

  async function exportReport(fmt: 'csv' | 'json'): Promise<void> {
    if (!run) return;
    try {
      const p = await unwrap(api.math.exportReport(projectId, run.id, fmt));
      if (p) toasts.success(`Report saved to ${p}`);
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

  const boardOf = (ev: unknown): { name: string; wild?: boolean; scatter?: boolean; multiplier?: number }[][] | null => {
    const e = ev as { board?: unknown };
    return Array.isArray(e.board) && Array.isArray(e.board[0]) ? (e.board as { name: string }[][]) : null;
  };
  const firstBoard = $derived(outcome?.events.map(boardOf).find(Boolean) ?? null);
  const featureEvents = $derived((mode?.events ?? vMode?.eventTypes ?? []).filter((t) => t.probability < 0.999));
</script>

{#if !runs.length}
  <div class="card empty"><h3>No results yet</h3><p>Run a simulation first. Its real output will be analysed here.</p></div>
{:else}
  <div class="toolbar">
    <label class="field inline">
      <span class="label">Run</span>
      <select class="input sm" bind:value={runId} data-testid="analytics-run">
        {#each runs as r (r.id)}<option value={r.id}>{r.label || r.id} · {fullDate(r.startedAt)}{r.settings.stages.optimization ? ' · optimised' : ''}{localRuns.includes(r.id) ? '' : ' · (not on this computer)'}</option>{/each}
      </select>
    </label>
    {#if run}
      <div class="chips" role="radiogroup" aria-label="Bet mode">
        {#each run.results ?? [] as m (m.name)}<button class="chip" role="radio" aria-checked={modeName === m.name} class:on={modeName === m.name} onclick={() => (modeName = m.name)}>{m.name}</button>{/each}
      </div>
      <div class="spacer"></div>
      <button class="btn sm" onclick={() => exportReport('csv')}><Download size={14} /> CSV</button>
      <button class="btn sm" onclick={() => exportReport('json')}><Download size={14} /> JSON</button>
    {/if}
  </div>

  {#if run && mode}
    <p class="provenance">
      Source: run <span class="mono">{run.id}</span> · SDK {run.sdkRevision?.slice(0, 7) ?? 'unknown'}{run.sdkDirty ? ' (modified)' : ''} ·
      {run.settings.runner === 'official' ? 'game’s run.py' : `${sims(run.settings.modes[mode.name] ?? 0)} simulations`} · optimisation {run.settings.runner === 'official' ? 'per run.py' : run.settings.stages.optimization ? 'on' : 'off'} · took {duration(run.durationMs)} · code {run.sourceHash.slice(0, 10)}
    </p>
    {#if run.settings.runner === 'studio' && !run.settings.stages.optimization}
      <div class="warn-box">This run was <strong>not optimised</strong>. The published weights are the SDK’s raw sampling weights, so RTP and frequencies don’t describe the final game.</div>
    {/if}

    <div class="stats">
      <div class="card stat"><span class="k"><Term term="rtp">Target RTP</Term></span><strong>{target ? pct(target) : '—'}</strong><span class="s">your target</span></div>
      <div class="card stat"><span class="k">Configured RTP</span><strong>{configured ? pct(configured.rtp, 3) : '—'}</strong><span class="s">game_config.py</span></div>
      <div class="card stat main"><span class="k"><Term term="weightedRtp">Weighted RTP</Term></span><strong data-testid="stat-rtp">{pct(w?.rtp, 3)}</strong><span class="s" data-testid="stat-deviation"><Term term="rtpDeviation">{configured && w ? `${w.rtp - configured.rtp >= 0 ? '+' : ''}${((w.rtp - configured.rtp) * 100).toFixed(3)} pts vs configured` : 'calculated from published weights'}{target && w ? ` · ${w.rtp - target >= 0 ? '+' : ''}${((w.rtp - target) * 100).toFixed(3)} vs target` : ''}</Term></span></div>
      <div class="card stat"><span class="k">SDK RTP</span><strong>{mode.sdk ? pct(Number(mode.sdk.rtp), 3) : '—'}</strong><span class="s">{mode.sdk ? 'stats_summary.json' : 'format checks not run'}</span></div>
      <div class="card stat"><span class="k"><Term term="rawRtp">Simulated RTP (raw)</Term></span><strong>{pct(mode.raw?.rtp, 2)}</strong><span class="s">unweighted, before optimisation</span></div>
    </div>
    <div class="stats">
      <div class="card stat"><span class="k"><Term term="hitFrequency">Hit frequency</Term></span><strong>{pct(w?.hitFrequency)}</strong><span class="s">{oneIn(w?.hitFrequency)}</span></div>
      <div class="card stat"><span class="k"><Term term="stdDev">Std deviation</Term></span><strong>{num(w?.stdDev, 3)}</strong><span class="s">variance {num(w?.variance, 1)}</span></div>
      <div class="card stat"><span class="k">Average win</span><strong>{xMult(w?.averageWinX)}</strong><span class="s">per round, base bets</span></div>
      <div class="card stat"><span class="k"><Term term="maxWin">Max observed win</Term></span><strong>{xMult(w?.maxWinX)}</strong><span class="s">cap {xMult(configured?.wincap)}</span></div>
      <div class="card stat"><span class="k"><Term term="bonusFrequency">Bonus frequency</Term></span><strong data-testid="stat-bonus">{mode.bonus ? prob(mode.bonus.probability) : mode.events ? 'None' : '—'}</strong><span class="s">{mode.bonus ? mode.bonus.eventTypes.join(', ') : 'from recorded events'}</span></div>
    </div>
    <div class="stats four">
      <div class="card stat"><span class="k">Simulated rounds</span><strong data-testid="stat-outcomes">{sims(w?.outcomes ?? 0)}</strong><span class="s"><Term term="cost">cost {xMult(mode.cost)} per round</Term></span></div>
      <div class="card stat"><span class="k">Simulation duration</span><strong>{duration(run.durationMs)}</strong><span class="s">whole run, all modes</span></div>
      <div class="card stat"><span class="k">Variance</span><strong>{num(w?.variance, 2)}</strong><span class="s">of win per round, in base bets²</span></div>
      <div class="card stat"><span class="k">SDK std dev</span><strong>{mode.sdk ? num(Number(mode.sdk.std), 3) : '—'}</strong><span class="s">{mode.sdk ? 'stats_summary.json' : 'format checks not run'}</span></div>
    </div>

    <div class="charts">
      <section class="card">
        <h3>Win distribution</h3>
        <p class="hint">Probability of each payout band, in multiples of the mode cost.</p>
        {#if w}<BarChart ariaLabel="Win distribution" bars={w.bands.filter((b) => b.count > 0).map((b) => ({ label: b.label, value: b.probability, note: `(${sims(b.count)})` }))} format={(v) => prob(v)} />{/if}
      </section>
      <section class="card">
        <h3>RTP by payout band</h3>
        <p class="hint">How much of the RTP each band pays.</p>
        {#if w}<BarChart ariaLabel="RTP contribution by band" bars={w.bands.filter((b) => b.rtpContribution > 0).map((b) => ({ label: b.label, value: b.rtpContribution, colour: '#5b9cf6' }))} format={(v) => pct(v, 2)} />{/if}
      </section>
      {#if w?.gametypeRtp}
        <section class="card">
          <h3>Base game vs free game</h3>
          <p class="hint">RTP split from the SDK’s segmented lookup table.</p>
          <BarChart ariaLabel="Base vs bonus contribution" bars={[{ label: 'Base game', value: w.gametypeRtp.basegame, colour: '#3ecf8e' }, { label: 'Free game', value: w.gametypeRtp.freegame, colour: '#f0b429' }]} format={(v) => pct(v, 2)} />
        </section>
      {/if}
      {#if w?.criteria.length}
        <section class="card">
          <h3>Outcomes by <Term term="criteria">criteria</Term></h3>
          <p class="hint">Weighted probability (and RTP) of each simulation criteria.</p>
          <BarChart ariaLabel="Criteria" bars={w.criteria.map((c) => ({ label: c.name === '0' ? '0 (no win)' : c.name, value: c.probability, note: `RTP ${pct(c.rtp, 2)}`, colour: '#a78bfa' }))} format={(v) => prob(v)} />
        </section>
      {/if}
      <section class="card">
        <h3>Event frequencies</h3>
        {#if featureEvents.length}
          <p class="hint">Weighted share of rounds whose recorded events include each event type (events present in every round are hidden).</p>
          <BarChart ariaLabel="Event frequencies" bars={featureEvents.map((t) => ({ label: t.type, value: t.probability, colour: '#f472b6' }))} format={(v) => prob(v)} />
        {:else}
          <p class="hint">No feature events were recorded for this mode{mode.events ? '' : ' (the books weren’t readable)'}.</p>
        {/if}
      </section>
    </div>

    {#if runs.length > 1}
      <section class="card">
        <h3>Compare runs · {modeName}</h3>
        <table class="cmp">
          <thead><tr><th>Run</th><th>Optimised</th><th>Simulations</th><th>Weighted RTP</th><th>Hit frequency</th><th>Std dev</th><th>Max win</th></tr></thead>
          <tbody>
            {#each runs.slice(0, 10) as r (r.id)}
              {@const m = r.results?.find((x) => x.name === modeName)}
              <tr class:sel={r.id === run.id}>
                <td><button class="link mono" onclick={() => (runId = r.id)}>{r.label || r.id}</button></td>
                <td>{r.settings.runner === 'official' ? 'run.py' : r.settings.stages.optimization ? 'Yes' : 'No'}</td>
                <td>{r.settings.modes[modeName ?? ''] ? sims(r.settings.modes[modeName ?? '']) : '—'}</td>
                <td>{pct(m?.weighted?.rtp, 3)}</td>
                <td>{pct(m?.weighted?.hitFrequency)}</td>
                <td>{num(m?.weighted?.stdDev, 3)}</td>
                <td>{xMult(m?.weighted?.maxWinX)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </section>
    {/if}

    <section class="card inspector">
      <h3>Outcome inspector</h3>
      {#if !localRuns.includes(run.id)}
        <p class="hint">This run’s output isn’t on this computer.</p>
      {:else}
        <div class="insp-bar">
          <input class="input sm num" type="number" min="0" placeholder="Outcome id" bind:value={outcomeId} onkeydown={(e) => e.key === 'Enter' && inspect()} data-testid="outcome-id" />
          <button class="btn sm" onclick={() => inspect()} disabled={inspecting} data-testid="outcome-go">
            {#if inspecting}<span class="spin"><LoaderCircle size={14} /></span>{:else}<Search size={14} />{/if} Inspect
          </button>
          {#if notable.length}
            <span class="hint">Quick picks:</span>
            {#each notable.slice(0, 6) as n (n.id)}<button class="chip" onclick={() => inspect(n.id)}>#{n.id} · {xMult(n.payoutX)}</button>{/each}
          {/if}
        </div>
        {#if outcome}
          <div class="outcome" data-testid="outcome">
            <dl>
              <div><dt>Outcome</dt><dd class="mono">#{outcome.id} · {outcome.mode}</dd></div>
              <div><dt>Payout</dt><dd>{xMult(outcome.payoutX)} <span class="hint">(payoutMultiplier {outcome.payoutMultiplier})</span></dd></div>
              <div><dt><Term term="weight">Weight</Term></dt><dd>{outcome.weight ?? '—'} · {prob(outcome.probability)}</dd></div>
              <div><dt>Criteria</dt><dd>{outcome.criteria ?? '—'}</dd></div>
              <div><dt>Base / free wins</dt><dd>{outcome.baseGameWins ?? '—'} / {outcome.freeGameWins ?? '—'}</dd></div>
              <div><dt>Events</dt><dd>{outcome.events.length}: {outcome.eventTypes.join(', ')}</dd></div>
            </dl>
            {#if firstBoard}
              <div class="board-wrap">
                <span class="label">First board revealed</span>
                <div class="board" style:grid-template-columns="repeat({firstBoard.length}, auto)">
                  {#each firstBoard as reel, ri (ri)}
                    <div class="reel">{#each reel as s, si (si)}<span class="sym" class:wild={s.wild} class:scatter={s.scatter}>{s.name}{s.multiplier && s.multiplier > 1 ? `×${s.multiplier}` : ''}</span>{/each}</div>
                  {/each}
                </div>
              </div>
            {/if}
          </div>
          <details open={advanced}>
            <summary>Recorded events (JSON)</summary>
            <pre class="code">{JSON.stringify(outcome.events, null, 2)}</pre>
          </details>
        {/if}
      {/if}
    </section>
  {/if}
{/if}

<style>
  .toolbar {
    display: flex;
    align-items: center;
    gap: var(--s3);
    margin-bottom: var(--s3);
    flex-wrap: wrap;
  }
  .field.inline {
    flex-direction: row;
    align-items: center;
  }
  .input.sm {
    height: 34px;
    font-size: 13px;
  }
  .num {
    width: 140px;
  }
  .spacer {
    flex: 1;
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
  .provenance {
    font-size: 12px;
    color: var(--text-3);
    margin-bottom: var(--s4);
  }
  .warn-box {
    padding: var(--s3) var(--s4);
    margin-bottom: var(--s4);
    border-radius: var(--radius);
    background: rgba(240, 180, 41, 0.08);
    border: 1px solid rgba(240, 180, 41, 0.3);
    color: var(--text-2);
    font-size: 13px;
  }
  .stats.four {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
  .stats {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: var(--s3);
    margin-bottom: var(--s3);
  }
  .stat {
    padding: var(--s3) var(--s4);
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .stat .k {
    font-size: 11.5px;
    color: var(--text-3);
    font-weight: 600;
  }
  .stat strong {
    font-size: 20px;
    font-variant-numeric: tabular-nums;
  }
  .stat .s {
    font-size: 11.5px;
    color: var(--text-3);
  }
  .stat.main {
    border-color: var(--brand);
    background: linear-gradient(180deg, var(--brand-soft), transparent);
  }
  .charts {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--s4);
    margin: var(--s4) 0;
  }
  section.card {
    padding: var(--s5) var(--s6);
    display: flex;
    flex-direction: column;
    gap: var(--s3);
  }
  .inspector,
  .charts + section {
    margin-bottom: var(--s4);
  }
  .cmp {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
    font-variant-numeric: tabular-nums;
  }
  .cmp th {
    text-align: left;
    color: var(--text-3);
    font-size: 12px;
    padding: 6px 8px;
    border-bottom: 1px solid var(--border);
  }
  .cmp td {
    padding: 7px 8px;
    border-bottom: 1px solid var(--border);
  }
  .cmp tr.sel {
    background: var(--brand-soft);
  }
  .link {
    background: none;
    border: 0;
    color: var(--text);
    cursor: pointer;
    padding: 0;
    text-decoration: underline;
    text-underline-offset: 3px;
    text-decoration-color: var(--border-strong);
  }
  .insp-bar {
    display: flex;
    align-items: center;
    gap: var(--s2);
    flex-wrap: wrap;
  }
  .outcome {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: var(--s5);
    align-items: start;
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
    grid-template-columns: 130px 1fr;
  }
  dt {
    color: var(--text-3);
  }
  dd {
    margin: 0;
  }
  .board {
    display: grid;
    gap: 4px;
    margin-top: 6px;
  }
  .reel {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .sym {
    min-width: 46px;
    padding: 6px 4px;
    border-radius: 6px;
    background: var(--surface-3);
    font-family: var(--font-mono);
    font-size: 11.5px;
    text-align: center;
  }
  .sym.wild {
    background: rgba(240, 180, 41, 0.25);
  }
  .sym.scatter {
    background: rgba(224, 64, 90, 0.3);
  }
  details summary {
    cursor: pointer;
    color: var(--text-2);
    font-size: 13px;
  }
  .code {
    margin: var(--s2) 0 0;
    max-height: 380px;
    overflow: auto;
    padding: var(--s3);
    background: #08090c;
    border-radius: var(--radius-sm);
    font-size: 11.5px;
    color: var(--text-2);
    user-select: text;
  }
  .empty {
    padding: var(--s10);
    text-align: center;
    color: var(--text-2);
    display: flex;
    flex-direction: column;
    gap: var(--s2);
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
