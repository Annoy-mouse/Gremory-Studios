<script lang="ts">
  import { onDestroy } from 'svelte';
  import { Play, Square, LoaderCircle, CircleCheck, CircleX, Circle, FolderOpen, ChartColumn, ScrollText, Star, TriangleAlert } from '@lucide/svelte';
  import { SIMULATION_SIZES, checkSimSplit, PUBLISH_STATUS_LABEL, type MathProject, type SimulationSettings, type SimulationRecord } from '@shared/math.ts';
  import Modal from '../../components/Modal.svelte';
  import Term from '../../components/Term.svelte';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { math } from '../../lib/math.svelte.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';
  import { duration, pct, sims } from '../../lib/mathFormat.ts';
  import { fullDate } from '../../lib/format.ts';
  import { router, type MathTab } from '../../lib/router.svelte.ts';

  let { projectId, project, localRuns, advanced, go }: { projectId: string; project: MathProject; localRuns: string[]; advanced: boolean; go: (t: MathTab) => void } = $props();

  const modesAvailable = $derived(project.description?.betModes.map((b) => b.name) ?? []);
  const cpu = $derived(math.connection?.system.cpuCount ?? 4);
  const cargo = $derived(math.connection?.cargo.found ?? false);

  // ---------------------------------------------------------------- settings form
  let runner = $state<'studio' | 'official'>('studio');
  // Defaults are set before first render so form bindings never see undefined values.
  const initialModes = (): string[] => project.description?.betModes.map((b) => b.name) ?? [];
  let enabled = $state<Record<string, boolean>>(Object.fromEntries(initialModes().map((m) => [m, true])));
  let sizes = $state<Record<string, number>>(Object.fromEntries(initialModes().map((m) => [m, 1000])));
  let customs = $state<Record<string, string>>(Object.fromEntries(initialModes().map((m) => [m, ''])));
  let autoThreads = $state(true);
  let manualThreads = $state(4);
  let batchingSize = $state(50000);
  let compression = $state(true);
  let optimization = $state(false);
  let analysis = $state(true);
  let formatChecks = $state(true);
  let debugOutput = $state(false);
  let label = $state('');
  let starting = $state(false);
  let logRun = $state<SimulationRecord | null>(null);
  let logText = $state('');

  $effect(() => {
    for (const m of modesAvailable) {
      if (!(m in enabled)) enabled[m] = true;
      if (!(m in sizes)) sizes[m] = 1000;
      if (!(m in customs)) customs[m] = '';
    }
  });

  const chosen = $derived(
    Object.fromEntries(
      modesAvailable.filter((m) => enabled[m]).map((m) => [m, sizes[m] === -1 ? Number(customs[m]) : sizes[m]]),
    ) as Record<string, number>,
  );

  /** Largest thread count ≤ CPU cores that splits every chosen mode evenly (see checkSimSplit). */
  const autoThreadCount = $derived.by(() => {
    const counts = Object.values(chosen).filter((n) => Number.isInteger(n) && n > 0);
    for (let t = Math.min(cpu, 32); t >= 1; t--) {
      if (counts.every((n) => checkSimSplit(n, t, batchingSize).ok)) return t;
    }
    return 1;
  });
  const threads = $derived(autoThreads ? autoThreadCount : manualThreads);

  const problems = $derived.by(() => {
    const p: string[] = [];
    if (runner === 'studio' && Object.keys(chosen).length === 0) p.push('Choose at least one bet mode.');
    for (const [m, n] of Object.entries(chosen)) {
      if (!Number.isInteger(n) || n < 10) p.push(`Enter a whole number of simulations (10 or more) for “${m}”.`);
      else if (runner === 'studio') {
        const s = checkSimSplit(n, threads, batchingSize);
        if (!s.ok) p.push(`${sims(n)} simulations for “${m}” can’t be split evenly across ${threads} threads. Try ${sims(s.suggestion)}.`);
      }
    }
    if (optimization && !cargo) p.push('Optimisation needs Rust/Cargo, which wasn’t found on this computer.');
    if (!math.connection || math.connection.overall === 'error') p.push('The Math SDK connection isn’t ready (see Settings).');
    return p;
  });

  const settingsObj = $derived<SimulationSettings>({
    runner,
    modes: chosen,
    threads,
    batchingSize,
    compression,
    stages: { sims: true, optimization, analysis, formatChecks },
    rustThreads: threads,
    debugOutput,
  });

  function loadFrom(r: SimulationRecord): void {
    const s = r.settings;
    runner = s.runner;
    for (const m of modesAvailable) {
      enabled[m] = m in s.modes;
      const n = s.modes[m];
      if (n !== undefined) {
        if (SIMULATION_SIZES.some((x) => x.value === n)) sizes[m] = n;
        else {
          sizes[m] = -1;
          customs[m] = String(n);
        }
      }
    }
    autoThreads = false;
    manualThreads = s.threads;
    batchingSize = s.batchingSize;
    compression = s.compression;
    optimization = s.stages.optimization;
    analysis = s.stages.analysis;
    formatChecks = s.stages.formatChecks;
    debugOutput = s.debugOutput;
    toasts.show(`Loaded the settings of run ${r.id}.`);
  }

  async function start(): Promise<void> {
    starting = true;
    try {
      await unwrap(api.math.startSimulation(projectId, $state.snapshot(settingsObj), label));
      label = '';
    } catch (err) {
      toasts.error(errorMessage(err));
    } finally {
      starting = false;
    }
  }

  async function cancel(): Promise<void> {
    if (!math.job) return;
    try {
      await unwrap(api.math.cancel(math.job.id));
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

  // ---------------------------------------------------------------- live view
  const job = $derived(math.job && math.job.projectId === projectId && math.job.kind === 'simulation' ? math.job : null);
  const finished = $derived(!job && math.lastJob?.projectId === projectId && math.lastJob.kind === 'simulation' ? math.lastJob : null);
  const finishedRun = $derived(finished ? project.simulationHistory.find((r) => r.id === finished.runId) : null);
  let now = $state(Date.now());
  const timer = setInterval(() => (now = Date.now()), 500);
  onDestroy(() => clearInterval(timer));

  const STAGES = [
    { id: 'setup', label: 'Prepare' },
    { id: 'sims', label: 'Simulate' },
    { id: 'configs', label: 'Write configs' },
    { id: 'optimization', label: 'Optimise' },
    { id: 'analysis', label: 'Analytics' },
    { id: 'formatChecks', label: 'Format checks' },
  ];
  const plannedStages = $derived(
    job?.runId
      ? STAGES.filter((s) => {
          const r = project.simulationHistory.find((x) => x.id === job.runId);
          if (!r || r.settings.runner === 'official') return s.id === 'setup';
          return s.id === 'setup' || s.id === 'sims' || s.id === 'configs' || (r.settings.stages as Record<string, boolean>)[s.id];
        })
      : [],
  );

  let logEl: HTMLPreElement | undefined = $state();
  $effect(() => {
    void math.log.length;
    if (logEl) logEl.scrollTop = logEl.scrollHeight;
  });

  async function openLog(r: SimulationRecord): Promise<void> {
    logRun = r;
    try {
      logText = await unwrap(api.math.readLog(projectId, r.id));
    } catch (err) {
      logText = errorMessage(err);
    }
  }

  async function approve(r: SimulationRecord): Promise<void> {
    try {
      await unwrap(api.math.approveRun(projectId, r.id, project.approvedRunId !== r.id));
      toasts.success(project.approvedRunId === r.id ? 'Approval removed.' : `Run ${r.id} approved. Its output will never be replaced.`);
      math.finishedTick++;
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

  async function openFolder(r: SimulationRecord): Promise<void> {
    try {
      await unwrap(api.math.openRunFolder(projectId, r.id));
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

  const STATUS_ICON = { succeeded: CircleCheck, failed: CircleX, cancelled: Square, interrupted: TriangleAlert, running: LoaderCircle };
</script>

<div class="layout">
  <section class="card controls" aria-label="Simulation settings">
    <h3>New simulation</h3>

    <div class="field">
      <span class="label">How to run</span>
      <div class="seg" role="radiogroup">
        <button role="radio" aria-checked={runner === 'studio'} class:on={runner === 'studio'} onclick={() => (runner = 'studio')}>Studio settings</button>
        <button role="radio" aria-checked={runner === 'official'} class:on={runner === 'official'} onclick={() => (runner = 'official')} data-testid="runner-official">Game’s own run.py</button>
      </div>
      <p class="hint">
        {runner === 'studio'
          ? 'Runs the same SDK steps as run.py with the settings below.'
          : 'Runs the game’s run.py exactly as written, with its own simulation counts and options. Use this to check an untouched official example.'}
      </p>
    </div>

    {#if runner === 'studio'}
      <div class="field">
        <span class="label">Bet modes and simulation size</span>
        {#each modesAvailable as m (m)}
          <div class="mode-row">
            <label class="check"><input type="checkbox" bind:checked={enabled[m]} data-testid="mode-{m}" /> <span class="mono">{m}</span></label>
            <select class="input sm" bind:value={sizes[m]} disabled={!enabled[m]} data-testid="size-{m}">
              {#each SIMULATION_SIZES as s (s.value)}<option value={s.value}>{sims(s.value)} · {s.label}</option>{/each}
              <option value={-1}>Custom…</option>
            </select>
            {#if sizes[m] === -1}<input class="input sm num" type="number" min="10" placeholder="e.g. 25000" bind:value={customs[m]} disabled={!enabled[m]} />{/if}
          </div>
        {/each}
        {#if !modesAvailable.length}<p class="hint">Load the configuration in Mechanics to see the bet modes.</p>{/if}
      </div>

      <div class="field">
        <span class="label">Threads</span>
        <div class="mode-row">
          <label class="check"><input type="checkbox" bind:checked={autoThreads} /> Automatic ({autoThreadCount} of {cpu})</label>
          {#if !autoThreads}<input class="input sm num" type="number" min="1" max={cpu} bind:value={manualThreads} />{/if}
        </div>
      </div>

      <div class="field options">
        <span class="label">Options</span>
        <label class="check"><input type="checkbox" bind:checked={optimization} disabled={!cargo} data-testid="opt-optimization" /> <Term term="optimisation">Run optimisation</Term> {#if !cargo}<span class="hint">(needs Rust)</span>{/if}</label>
        <label class="check"><input type="checkbox" bind:checked={analysis} /> Generate analytics (statistics + Excel PAR sheet)</label>
        <label class="check"><input type="checkbox" bind:checked={formatChecks} /> Run RGS format checks</label>
        <label class="check"><input type="checkbox" bind:checked={compression} /> Compress books (required for publishing)</label>
        {#if advanced}
          <label class="check"><input type="checkbox" bind:checked={debugOutput} /> Show Python warnings in the log</label>
          <label class="field inline"><span class="label">Batch size</span><input class="input sm num" type="number" min="100" step="100" bind:value={batchingSize} /></label>
        {/if}
      </div>
      {#if !optimization}
        <p class="note">Without optimisation the SDK’s raw sampling deliberately over-represents features, so RTPs will be far from target. That’s expected for quick tests.</p>
      {/if}
    {/if}

    {#if project.simulationHistory.length}
      <label class="field">
        <span class="label">Use a saved configuration</span>
        <select class="input sm" onchange={(e) => { const r = project.simulationHistory.find((x) => x.id === e.currentTarget.value); if (r) loadFrom(r); e.currentTarget.value = ''; }}>
          <option value="">Copy settings from a previous run…</option>
          {#each project.simulationHistory.slice(0, 20) as r (r.id)}<option value={r.id}>{r.label || r.id} · {r.settings.runner === 'official' ? 'run.py' : Object.entries(r.settings.modes).map(([m, n]) => `${m} ${sims(n)}`).join(', ')}</option>{/each}
        </select>
      </label>
    {/if}

    <label class="field"><span class="label">Label (optional)</span><input class="input sm" placeholder="e.g. after paytable change" bind:value={label} maxlength="120" /></label>

    {#if problems.length && !job}
      <ul class="problems">{#each problems as p (p)}<li>{p}</li>{/each}</ul>
    {/if}

    {#if job}
      <button class="btn danger lg" onclick={cancel} data-testid="sim-cancel"><Square size={16} /> Cancel simulation</button>
    {:else}
      <button class="btn primary lg" onclick={start} disabled={starting || !!math.job || problems.length > 0} data-testid="sim-start">
        {#if starting}<span class="spin"><LoaderCircle size={17} /></span> Starting…{:else}<Play size={17} /> Start simulation{/if}
      </button>
      {#if math.job && !job}<p class="hint">Another task is running.</p>{/if}
    {/if}
  </section>

  <section class="card live" aria-live="polite">
    {#if job}
      <div class="live-head">
        <h3><span class="spin"><LoaderCircle size={17} /></span> {job.stageLabel}</h3>
        <span class="mono elapsed" data-testid="sim-elapsed">{duration(now - Date.parse(job.startedAt))}</span>
      </div>
      <ol class="stages">
        {#each plannedStages as s (s.id)}
          {@const seen = job.stagesSeen.includes(s.id)}
          {@const current = job.stage === s.id}
          <li class:done={seen && !current} class:current>
            {#if current}<span class="spin"><LoaderCircle size={14} /></span>{:else if seen}<CircleCheck size={14} />{:else}<Circle size={14} />{/if}
            {s.label}
            {#if current}<span class="hint">{duration(now - Date.parse(job.stageStartedAt))}</span>{/if}
          </li>
        {/each}
      </ol>
      {#if job.progress && job.progress.total > 0}
        <div class="progress" data-testid="sim-progress">
          <div class="pbar"><span style:width="{(job.progress.done / job.progress.total) * 100}%"></span></div>
          <span class="hint">{job.progress.label} · {job.progress.done} of {job.progress.total} threads finished</span>
        </div>
      {:else if job.stage === 'optimization'}
        <p class="hint">The optimiser doesn’t report progress, so only the elapsed time is shown. The first run also compiles it, which can take a few minutes.</p>
      {/if}
    {:else if finished}
      <div class="live-head">
        <h3 class:okc={finished.status === 'succeeded'} class:bad={finished.status !== 'succeeded'}>
          {#if finished.status === 'succeeded'}<CircleCheck size={18} /> Simulation finished{:else if finished.status === 'cancelled'}<Square size={16} /> Cancelled{:else}<CircleX size={18} /> Simulation failed{/if}
        </h3>
        {#if finishedRun}<span class="mono elapsed">{duration(finishedRun.durationMs)}</span>{/if}
      </div>
      {#if finished.error}<p class="error-text selectable" data-testid="sim-error">{finished.error}</p>{/if}
      {#if finishedRun?.results?.length}
        <table class="summary" data-testid="sim-summary">
          <thead><tr><th>Mode</th><th>Outcomes</th><th><Term term="weightedRtp">RTP (published weights)</Term></th><th><Term term="hitFrequency">Hit frequency</Term></th><th>Max win</th></tr></thead>
          <tbody>
            {#each finishedRun.results as m (m.name)}
              <tr><td class="mono">{m.name}</td><td>{sims(m.weighted?.outcomes ?? 0)}</td><td>{pct(m.weighted?.rtp, 3)}</td><td>{pct(m.weighted?.hitFrequency)}</td><td>{m.weighted?.maxWinX}×</td></tr>
            {/each}
          </tbody>
        </table>
        {#if !finishedRun.settings.stages.optimization && finishedRun.settings.runner === 'studio'}<p class="note">Not optimised: these RTPs describe raw sampling, not the final game.</p>{/if}
        <button class="btn" onclick={() => router.go({ page: 'math', projectId, tab: 'analytics', runId: finishedRun.id })}><ChartColumn size={15} /> View analytics</button>
      {/if}
    {:else}
      <div class="idle">
        <Play size={28} />
        <p>Start a simulation to see live progress and logs here.</p>
      </div>
    {/if}

    {#if job || (finished && math.log.length)}
      <div class="log-head"><span class="label">{advanced ? 'SDK output' : 'Latest output'}</span><span class="hint">{math.log.length} lines</span></div>
      <pre class="log" bind:this={logEl} data-testid="sim-log">{(advanced ? math.log : math.log.slice(-8)).map((l) => (l.stream === 'studio' ? `› ${l.text}` : l.text)).join('\n')}</pre>
    {/if}
  </section>
</div>

<section class="card history">
  <h3>Run history</h3>
  {#if !project.simulationHistory.length}
    <p class="hint">No runs yet.</p>
  {:else}
    <table data-testid="run-history">
      <thead><tr><th></th><th>Run</th><th>Started</th><th>Simulations</th><th>Optimised</th><th>Duration</th><th>RTP by mode</th><th>Publish</th><th></th></tr></thead>
      <tbody>
        {#each project.simulationHistory as r (r.id)}
          {@const Icon = STATUS_ICON[r.status]}
          {@const local = localRuns.includes(r.id)}
          <tr class={r.status}>
            <td title={r.status}><Icon size={15} /></td>
            <td><span class="mono">{r.id}</span>{#if r.label}<div class="hint">{r.label}</div>{/if}{#if project.approvedRunId === r.id}<span class="badge ok">Approved</span>{/if}</td>
            <td>{fullDate(r.startedAt)}</td>
            <td>{r.settings.runner === 'official' ? 'run.py defaults' : Object.entries(r.settings.modes).map(([m, n]) => `${m} ${sims(n)}`).join(', ')}</td>
            <td>{r.settings.runner === 'official' ? 'per run.py' : r.settings.stages.optimization ? 'Yes' : 'No'}</td>
            <td>{duration(r.durationMs)}</td>
            <td>{r.results?.map((m) => `${m.name} ${pct(m.weighted?.rtp, 2)}`).join(' · ') ?? (r.error ? '' : '—')}{#if r.error}<div class="error-text small">{r.error}</div>{/if}</td>
            <td>{PUBLISH_STATUS_LABEL[r.publishStatus]}</td>
            <td class="row-actions">
              {#if r.results?.length && local}<button class="btn ghost sm icon" title="Analytics" aria-label="Analytics" onclick={() => router.go({ page: 'math', projectId, tab: 'analytics', runId: r.id })}><ChartColumn size={14} /></button>{/if}
              <button class="btn ghost sm icon" title="Log" aria-label="View log" onclick={() => openLog(r)}><ScrollText size={14} /></button>
              {#if local}<button class="btn ghost sm icon" title="Open output folder" aria-label="Open output folder" onclick={() => openFolder(r)}><FolderOpen size={14} /></button>{/if}
              {#if r.status === 'succeeded'}<button class="btn ghost sm icon" class:starred={project.approvedRunId === r.id} title={project.approvedRunId === r.id ? 'Remove approval' : 'Approve this run'} aria-label="Approve" onclick={() => approve(r)}><Star size={14} /></button>{/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
    <p class="hint">Every run is saved separately on this computer, so later runs never overwrite earlier results. Seeds: the SDK uses fixed seeds per simulation index, so identical settings and code reproduce identical books.</p>
  {/if}
  <button class="btn ghost sm" onclick={() => go('analytics')}>Compare runs in Analytics →</button>
</section>

<Modal title={logRun ? `Log · ${logRun.id}` : 'Log'} open={!!logRun} onclose={() => (logRun = null)} width={900}>
  <pre class="log tall">{logText || 'No log found on this computer.'}</pre>
</Modal>

<style>
  .layout {
    display: grid;
    grid-template-columns: 400px minmax(0, 1fr);
    gap: var(--s4);
    align-items: start;
  }
  .card {
    padding: var(--s5) var(--s6);
  }
  .controls {
    display: flex;
    flex-direction: column;
    gap: var(--s4);
  }
  .seg {
    display: flex;
    gap: 4px;
    padding: 4px;
    background: var(--bg-elevated);
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
  }
  .seg button {
    flex: 1;
    height: 30px;
    border: 0;
    border-radius: 4px;
    background: none;
    color: var(--text-2);
    font: inherit;
    font-size: 13px;
    cursor: pointer;
  }
  .seg button.on {
    background: var(--surface-3);
    color: var(--text);
  }
  .mode-row {
    display: flex;
    align-items: center;
    gap: var(--s2);
  }
  .check {
    display: flex;
    align-items: center;
    gap: var(--s2);
    font-size: 13.5px;
    min-width: 110px;
    cursor: pointer;
  }
  .check input {
    accent-color: var(--brand);
  }
  .input.sm {
    height: 34px;
    font-size: 13px;
  }
  .num {
    width: 120px;
  }
  .options {
    gap: 6px;
  }
  .field.inline {
    flex-direction: row;
    align-items: center;
  }
  .note {
    font-size: 12.5px;
    color: var(--warn);
    padding: var(--s2) var(--s3);
    border-radius: var(--radius-sm);
    background: rgba(240, 180, 41, 0.08);
  }
  .problems {
    margin: 0;
    padding-left: 18px;
    font-size: 12.5px;
    color: var(--warn);
  }
  .live {
    min-height: 420px;
    display: flex;
    flex-direction: column;
    gap: var(--s4);
  }
  .live-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .live-head h3 {
    display: flex;
    align-items: center;
    gap: var(--s2);
  }
  .okc {
    color: var(--ok);
  }
  .bad {
    color: var(--danger);
  }
  .elapsed {
    font-size: 15px;
    color: var(--text-2);
  }
  .stages {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-wrap: wrap;
    gap: var(--s2);
  }
  .stages li {
    display: flex;
    align-items: center;
    gap: 6px;
    padding: 5px 10px;
    border-radius: 999px;
    border: 1px solid var(--border);
    font-size: 12.5px;
    color: var(--text-3);
  }
  .stages li.done {
    color: var(--text-2);
  }
  .stages li.done :global(svg) {
    color: var(--ok);
  }
  .stages li.current {
    border-color: var(--brand);
    color: var(--text);
    background: var(--brand-soft);
  }
  .progress {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .pbar {
    height: 8px;
    border-radius: 4px;
    background: var(--surface-2);
    overflow: hidden;
  }
  .pbar span {
    display: block;
    height: 100%;
    background: var(--brand);
    transition: width var(--dur) var(--ease);
  }
  .idle {
    flex: 1;
    display: grid;
    place-items: center;
    align-content: center;
    gap: var(--s3);
    color: var(--text-3);
  }
  .log-head {
    display: flex;
    justify-content: space-between;
  }
  .log {
    margin: 0;
    flex: 1;
    min-height: 140px;
    max-height: 360px;
    overflow: auto;
    padding: var(--s3);
    background: #08090c;
    border: 1px solid var(--border);
    border-radius: var(--radius-sm);
    font-family: var(--font-mono);
    font-size: 11.5px;
    line-height: 1.5;
    color: var(--text-2);
    white-space: pre-wrap;
    word-break: break-word;
    user-select: text;
  }
  .log.tall {
    max-height: 65vh;
  }
  .summary,
  .history table {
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
  }
  td {
    padding: 7px 8px;
    border-bottom: 1px solid var(--border);
    vertical-align: top;
  }
  .history {
    margin-top: var(--s4);
    display: flex;
    flex-direction: column;
    gap: var(--s3);
  }
  tr.succeeded td:first-child :global(svg) {
    color: var(--ok);
  }
  tr.failed td:first-child :global(svg),
  tr.interrupted td:first-child :global(svg) {
    color: var(--danger);
  }
  .row-actions {
    white-space: nowrap;
  }
  .starred :global(svg) {
    color: var(--warn);
    fill: var(--warn);
  }
  .small {
    font-size: 12px;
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
