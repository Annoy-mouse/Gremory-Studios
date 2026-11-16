<script lang="ts">
  import { CircleCheck, CircleX, Square, TriangleAlert, LoaderCircle, ChartColumn, ScrollText, FolderOpen, RotateCcw, Star, Trash2, GitCompare } from '@lucide/svelte';
  import { PUBLISH_STATUS_LABEL, type MathProject, type SimulationRecord, type ModeResult } from '@shared/math.ts';
  import Modal from '../../components/Modal.svelte';
  import Term from '../../components/Term.svelte';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { math } from '../../lib/math.svelte.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';
  import { router, type MathTab } from '../../lib/router.svelte.ts';
  import { duration, num, pct, prob, sims, xMult } from '../../lib/mathFormat.ts';
  import { fullDate } from '../../lib/format.ts';

  let { projectId, project, localRuns, advanced, onChange, go }: { projectId: string; project: MathProject; localRuns: string[]; advanced: boolean; onChange: () => void; go: (t: MathTab) => void } = $props();

  const runs = $derived(project.simulationHistory);
  let selected = $state<string[]>([]);
  let expanded = $state<string | null>(null);
  let paths = $state<Record<string, { outputDir: string; logFile: string; available: boolean }>>({});
  let logOpen = $state(false);
  let logTitle = $state('');
  let logText = $state('');
  let removing = $state<SimulationRecord | null>(null);
  let removeOutput = $state(false);
  let busy = $state(false);

  const STATUS = {
    succeeded: { icon: CircleCheck, label: 'Completed', cls: 'ok' },
    failed: { icon: CircleX, label: 'Failed', cls: 'danger' },
    cancelled: { icon: Square, label: 'Cancelled', cls: 'warn' },
    interrupted: { icon: TriangleAlert, label: 'Incomplete', cls: 'danger' },
    running: { icon: LoaderCircle, label: 'Running', cls: 'brand' },
  } as const;

  function toggle(id: string): void {
    if (selected.includes(id)) selected = selected.filter((x) => x !== id);
    else selected = [...selected.slice(-1), id];
  }

  async function expand(r: SimulationRecord): Promise<void> {
    expanded = expanded === r.id ? null : r.id;
    if (expanded && !paths[r.id]) {
      try {
        paths[r.id] = await unwrap(api.math.runPaths(projectId, r.id));
      } catch {
        /* shown as unavailable */
      }
    }
  }

  async function viewLog(r: SimulationRecord): Promise<void> {
    logTitle = `Log · ${r.id}`;
    logOpen = true;
    logText = 'Loading…';
    try {
      logText = (await unwrap(api.math.readLog(projectId, r.id))) || 'No log found on this computer.';
    } catch (err) {
      logText = errorMessage(err);
    }
  }

  async function openFolder(r: SimulationRecord): Promise<void> {
    try {
      await unwrap(api.math.openRunFolder(projectId, r.id));
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

  function rerun(r: SimulationRecord): void {
    math.pendingSettings = { settings: $state.snapshot(r.settings), from: `run ${r.label || r.id}` };
    go('simulation');
  }

  async function approve(r: SimulationRecord): Promise<void> {
    try {
      const was = project.approvedRunId === r.id;
      await unwrap(api.math.approveRun(projectId, r.id, !was));
      toasts.success(was ? 'Approval removed.' : `Run ${r.id} approved. It can’t be removed while approved.`);
      onChange();
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

  async function confirmRemove(): Promise<void> {
    if (!removing) return;
    busy = true;
    try {
      await unwrap(api.math.deleteRun(projectId, removing.id, removeOutput));
      toasts.success('Run record removed.');
      selected = selected.filter((x) => x !== removing!.id);
      removing = null;
      onChange();
    } catch (err) {
      toasts.error(errorMessage(err));
    } finally {
      busy = false;
    }
  }

  const compareRuns = $derived(selected.map((id) => runs.find((r) => r.id === id)).filter((r): r is SimulationRecord => !!r && !!r.results));
  const compareModes = $derived([...new Set(compareRuns.flatMap((r) => r.results!.map((m) => m.name)))]);
  const ROWS: { label: string; term?: string; get: (m: ModeResult | undefined) => string }[] = [
    { label: 'Weighted RTP', term: 'weightedRtp', get: (m) => pct(m?.weighted?.rtp, 3) },
    { label: 'Simulated RTP (raw)', term: 'rawRtp', get: (m) => pct(m?.raw?.rtp, 2) },
    { label: 'Hit frequency', term: 'hitFrequency', get: (m) => pct(m?.weighted?.hitFrequency) },
    { label: 'Bonus frequency', term: 'bonusFrequency', get: (m) => (m?.bonus ? prob(m.bonus.probability) : '—') },
    { label: 'Std deviation', term: 'stdDev', get: (m) => num(m?.weighted?.stdDev, 3) },
    { label: 'Average win', get: (m) => xMult(m?.weighted?.averageWinX) },
    { label: 'Max observed win', term: 'maxWin', get: (m) => xMult(m?.weighted?.maxWinX) },
    { label: 'Outcomes', get: (m) => (m?.weighted ? sims(m.weighted.outcomes) : '—') },
  ];
  const settingLine = (r: SimulationRecord) =>
    r.settings.runner === 'official' ? 'run.py defaults' : `${Object.entries(r.settings.modes).map(([m, n]) => `${m} ${sims(n)}`).join(', ')} · ${r.settings.threads} thr · opt ${r.settings.stages.optimization ? 'on' : 'off'}`;
</script>

{#if !runs.length}
  <div class="card empty"><h3>No simulations yet</h3><p>Every run you start is recorded here, including failed and cancelled ones.</p><button class="btn primary" onclick={() => go('simulation')}>Go to Simulation</button></div>
{:else}
  <section class="card">
    <div class="head">
      <div>
        <h3>Simulation history</h3>
        <p class="hint">Tick two completed runs to compare them. Records are stored in the game’s maths project; outputs stay on this computer.</p>
      </div>
      {#if selected.length}<button class="btn sm ghost" onclick={() => (selected = [])}>Clear selection</button>{/if}
    </div>
    <table data-testid="history-table">
      <thead><tr><th></th><th>Status</th><th>Run</th><th>Started</th><th>Configuration</th><th>Duration</th><th>RTP (weighted)</th><th>Publish</th><th></th></tr></thead>
      <tbody>
        {#each runs as r (r.id)}
          {@const st = STATUS[r.status]}
          {@const local = localRuns.includes(r.id)}
          <tr class:sel={selected.includes(r.id)}>
            <td><input type="checkbox" checked={selected.includes(r.id)} disabled={!r.results?.length} onchange={() => toggle(r.id)} aria-label="Select {r.id} for comparison" data-testid="cmp-{r.id}" /></td>
            <td><span class="badge {st.cls}"><st.icon size={12} /> {st.label}</span></td>
            <td>
              <button class="link mono" onclick={() => expand(r)}>{r.id}</button>
              {#if r.label}<div class="hint">{r.label}</div>{/if}
              {#if project.approvedRunId === r.id}<span class="badge ok">★ Approved</span>{/if}
            </td>
            <td>{fullDate(r.startedAt)}</td>
            <td class="cfg">{settingLine(r)}</td>
            <td>{duration(r.durationMs)}</td>
            <td>{r.results?.map((m) => `${m.name} ${pct(m.weighted?.rtp, 2)}`).join(' · ') ?? '—'}</td>
            <td>{PUBLISH_STATUS_LABEL[r.publishStatus]}</td>
            <td class="actions">
              {#if r.results?.length && local}<button class="btn ghost sm icon" title="View results" aria-label="View results" onclick={() => router.go({ page: 'math', projectId, tab: 'results', runId: r.id })}><ChartColumn size={14} /></button>{/if}
              <button class="btn ghost sm icon" title="View logs" aria-label="View logs" onclick={() => viewLog(r)}><ScrollText size={14} /></button>
              {#if local}<button class="btn ghost sm icon" title="Open output directory" aria-label="Open output directory" onclick={() => openFolder(r)}><FolderOpen size={14} /></button>{/if}
              <button class="btn ghost sm icon" title="Run again with these settings" aria-label="Run again" onclick={() => rerun(r)} disabled={!!math.job} data-testid="rerun-{r.id}"><RotateCcw size={14} /></button>
              {#if r.status === 'succeeded'}<button class="btn ghost sm icon" class:starred={project.approvedRunId === r.id} title={project.approvedRunId === r.id ? 'Remove approval' : 'Approve'} aria-label="Approve" onclick={() => approve(r)}><Star size={14} /></button>{/if}
              <button class="btn ghost sm icon" title="Remove record" aria-label="Remove record" onclick={() => { removing = r; removeOutput = false; }} disabled={r.status === 'running'} data-testid="remove-{r.id}"><Trash2 size={14} /></button>
            </td>
          </tr>
          {#if expanded === r.id}
            <tr class="detail">
              <td></td>
              <td colspan="8">
                <dl>
                  <div><dt>Simulation id</dt><dd class="mono selectable">{r.id}</dd></div>
                  <div><dt>Game</dt><dd class="mono">{project.gameId}</dd></div>
                  <div><dt>SDK revision</dt><dd class="mono">{r.sdkRevision ?? 'unknown'}{r.sdkDirty ? ' (with local modifications)' : ''}</dd></div>
                  <div><dt>Maths source revision</dt><dd class="mono">{r.sourceHash}</dd></div>
                  <div><dt>Bet modes</dt><dd>{r.settings.runner === 'official' ? 'as set in run.py' : Object.keys(r.settings.modes).join(', ')}</dd></div>
                  <div><dt>Configuration</dt><dd>{settingLine(r)} · batch {sims(r.settings.batchingSize)} · compression {r.settings.compression ? 'on' : 'off'} · analytics {r.settings.stages.analysis ? 'on' : 'off'} · format checks {r.settings.stages.formatChecks ? 'on' : 'off'}</dd></div>
                  <div><dt><Term term="seed">Seed</Term></dt><dd>{r.seeds}</dd></div>
                  <div><dt>Python</dt><dd>{r.python ?? '—'}</dd></div>
                  <div><dt>Stages completed</dt><dd>{r.stagesCompleted.join(' → ') || '—'}</dd></div>
                  <div><dt>Validation</dt><dd>{project.validations.find((v) => v.runId === r.id) ? (project.validations.find((v) => v.runId === r.id)!.passed ? 'Passed' : 'Failed') : 'Not validated'}</dd></div>
                  {#if r.error}<div><dt>Error</dt><dd class="error-text selectable">{r.error}</dd></div>{/if}
                  <div><dt>Output directory</dt><dd class="mono selectable">{paths[r.id] ? (paths[r.id].available ? paths[r.id].outputDir : 'not on this computer') : '…'}</dd></div>
                  {#if advanced}<div><dt>Log file</dt><dd class="mono selectable">{paths[r.id]?.logFile ?? '…'}</dd></div>{/if}
                </dl>
              </td>
            </tr>
          {/if}
        {/each}
      </tbody>
    </table>
  </section>

  {#if compareRuns.length === 2}
    <section class="card compare" data-testid="history-compare">
      <h3><GitCompare size={17} /> Comparing two runs</h3>
      <table>
        <thead>
          <tr><th>Mode · metric</th>{#each compareRuns as r (r.id)}<th class="mono">{r.label || r.id}<div class="hint">{settingLine(r)}</div></th>{/each}</tr>
        </thead>
        <tbody>
          {#each compareModes as mode (mode)}
            <tr class="mode-row"><td colspan="3" class="mono">{mode}</td></tr>
            {#each ROWS as row (row.label)}
              {@const a = row.get(compareRuns[0].results!.find((m) => m.name === mode))}
              {@const b = row.get(compareRuns[1].results!.find((m) => m.name === mode))}
              <tr class:diff={a !== b}>
                <td>{#if row.term}<Term term={row.term}>{row.label}</Term>{:else}{row.label}{/if}</td>
                <td>{a}</td>
                <td>{b}</td>
              </tr>
            {/each}
          {/each}
        </tbody>
      </table>
      <p class="hint">Highlighted rows differ. Runs with different code (source revision) or optimisation settings aren’t directly comparable.</p>
    </section>
  {:else if selected.length === 1}
    <p class="hint pick">Select one more completed run to compare.</p>
  {/if}
{/if}

<Modal title={logTitle} open={logOpen} onclose={() => (logOpen = false)} width={900}>
  <pre class="log selectable">{logText}</pre>
</Modal>

<Modal title="Remove run record?" open={!!removing} onclose={() => (removing = null)} {busy} width={500}>
  {#if removing}
    <p>Remove <span class="mono">{removing.id}</span> from this game’s history?</p>
    <label class="opt">
      <input type="checkbox" bind:checked={removeOutput} disabled={!localRuns.includes(removing.id)} />
      <span>Also delete its simulation output from this computer{localRuns.includes(removing.id) ? '' : ' (not present here)'}</span>
    </label>
    <p class="hint">Publish files you saved or exported to other folders are never touched. Approved runs can’t be removed.</p>
  {/if}
  {#snippet footer()}
    <button class="btn" onclick={() => (removing = null)} disabled={busy}>Cancel</button>
    <button class="btn danger" onclick={confirmRemove} disabled={busy} data-testid="remove-confirm">Remove</button>
  {/snippet}
</Modal>

<style>
  .card {
    padding: var(--s5) var(--s6);
    margin-bottom: var(--s4);
  }
  .head {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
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
    color: var(--text-3);
    font-size: 12px;
    font-weight: 600;
    padding: 6px 8px;
    border-bottom: 1px solid var(--border);
    vertical-align: bottom;
  }
  td {
    padding: 7px 8px;
    border-bottom: 1px solid var(--border);
    vertical-align: top;
  }
  tr.sel td {
    background: var(--brand-soft);
  }
  .cfg {
    color: var(--text-2);
    max-width: 260px;
  }
  .actions {
    white-space: nowrap;
  }
  .starred :global(svg) {
    color: var(--warn);
    fill: var(--warn);
  }
  .link.mono {
    white-space: nowrap;
  }
  .link {
    background: none;
    border: 0;
    padding: 0;
    color: var(--text);
    cursor: pointer;
    text-decoration: underline;
    text-underline-offset: 3px;
    text-decoration-color: var(--border-strong);
  }
  .badge.brand {
    background: var(--brand-soft);
    color: #ff8a9c;
  }
  .detail td {
    background: var(--bg-elevated);
  }
  .detail dl {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
    font-size: 12.5px;
  }
  .detail dl div {
    display: grid;
    grid-template-columns: 170px 1fr;
  }
  .detail dt {
    color: var(--text-3);
  }
  .detail dd {
    margin: 0;
    word-break: break-all;
  }
  .compare h3 {
    display: flex;
    align-items: center;
    gap: var(--s2);
    margin-bottom: var(--s3);
  }
  .compare .mode-row td {
    font-weight: 600;
    background: var(--bg-elevated);
  }
  .compare tr.diff td:not(:first-child) {
    color: var(--warn);
  }
  .pick {
    margin: -6px 0 var(--s4);
  }
  .log {
    margin: 0;
    max-height: 65vh;
    overflow: auto;
    padding: var(--s3);
    background: #08090c;
    border-radius: var(--radius-sm);
    font-family: var(--font-mono);
    font-size: 11.5px;
    color: var(--text-2);
    white-space: pre-wrap;
    word-break: break-word;
  }
  .opt {
    display: flex;
    gap: var(--s2);
    align-items: flex-start;
    margin: var(--s3) 0;
    color: var(--text);
  }
  .opt input {
    margin-top: 3px;
    accent-color: var(--danger);
  }
  .empty {
    padding: var(--s10);
    text-align: center;
    color: var(--text-2);
    display: flex;
    flex-direction: column;
    gap: var(--s2);
    align-items: center;
  }
</style>
