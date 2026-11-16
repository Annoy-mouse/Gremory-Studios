<script lang="ts">
  import { onDestroy, onMount, tick } from 'svelte';
  import { Play, Square, LoaderCircle, CircleCheck, CircleX, Circle, FolderOpen, ChartColumn, ScrollText, TriangleAlert, Terminal } from '@lucide/svelte';
  import type { ProjectSummary } from '@shared/ipc.ts';
  import { SIMULATION_SIZES, checkSimSplit, type MathProject, type SimulationSettings, type SimulationRecord } from '@shared/math.ts';
  import Modal from '../../components/Modal.svelte';
  import Term from '../../components/Term.svelte';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { math } from '../../lib/math.svelte.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';
  import { duration, pct, sims, xMult, prob } from '../../lib/mathFormat.ts';
  import { relativeTime } from '../../lib/format.ts';
  import type { MathTab } from '../../lib/router.svelte.ts';

  let { projectId, game, project, localRuns, advanced, go }: { projectId: string; game: ProjectSummary; project: MathProject; localRuns: string[]; advanced: boolean; go: (t: MathTab) => void } = $props();

  const modesAvailable = $derived(project.description?.betModes.map((b) => b.name) ?? []);
  const cpu = $derived(math.connection?.system.cpuCount ?? 4);
  const cargo = $derived(math.connection?.cargo.found ?? false);

  // ---------------------------------------------------------------- settings form
  // Defaults are set before first render so form bindings never see undefined values.
  const initialModes = (): string[] => project.description?.betModes.map((b) => b.name) ?? [];
  let runner = $state<'studio' | 'official'>('studio');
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
  let logOpen = $state(false);
  let logText = $state('');
  let logTitle = $state('');

  $effect(() => {
    for (const m of modesAvailable) {
      if (!(m in enabled)) enabled[m] = true;
      if (!(m in sizes)) sizes[m] = 1000;
      if (!(m in customs)) customs[m] = '';
    }
  });

  const chosen = $derived(
    Object.fromEntries(modesAvailable.filter((m) => enabled[m]).map((m) => [m, sizes[m] === -1 ? Number(customs[m]) : sizes[m]])) as Record<string, number>,
  );

  /** Largest thread count ≤ CPU cores that splits every chosen mode evenly (see checkSimSplit). */
  const autoThreadCount = $derived.by(() => {
    const counts = Object.values(chosen).filter((n) => Number.isInteger(n) && n > 0);
    for (let t = Math.min(cpu, 32); t >= 1; t--) if (counts.every((n) => checkSimSplit(n, t, batchingSize).ok)) return t;
    return 1;
  });
  const threads = $derived(autoThreads ? autoThreadCount : manualThreads);

  const problems = $derived.by(() => {
    const p: string[] = [];
    if (runner === 'studio') {
      if (Object.keys(chosen).length === 0) p.push('Choose at least one bet mode.');
      for (const [m, n] of Object.entries(chosen)) {
        if (!Number.isInteger(n) || n < 10) p.push(`Enter a whole number of simulations (10 or more) for “${m}”.`);
        else {
          const s = checkSimSplit(n, threads, batchingSize);
          if (!s.ok) p.push(`${sims(n)} simulations for “${m}” can’t be split evenly across ${threads} threads. Try ${sims(s.suggestion)}.`);
        }
      }
      if (!autoThreads && (!Number.isInteger(manualThreads) || manualThreads < 1)) p.push('Threads must be at least 1.');
      if (optimization && !cargo) p.push('Optimisation needs Rust/Cargo, which wasn’t found on this computer.');
    }
    if (!math.connection || math.connection.overall === 'error') p.push('The Math SDK connection isn’t ready (see Settings).');
    if (!project.description) p.push('The game’s configuration hasn’t loaded. Open Math Builder to see why.');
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

  function apply(s: SimulationSettings, from: string): void {
    runner = s.runner;
    for (const m of modesAvailable) {
      if (s.runner !== 'official') enabled[m] = m in s.modes;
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
    optimization = s.stages.optimization && cargo;
    analysis = s.stages.analysis;
    formatChecks = s.stages.formatChecks;
    debugOutput = s.debugOutput;
    toasts.show(`Loaded the settings of ${from}. Check them, then press Start.`);
  }

  onMount(() => {
    if (math.pendingSettings) {
      apply(math.pendingSettings.settings, math.pendingSettings.from);
      math.pendingSettings = null;
    }
  });

  async function start(): Promise<void> {
    starting = true;
    try {
      await unwrap(api.math.startSimulation(projectId, $state.snapshot(settingsObj), label));
      label = '';
      await tick();
      monitorEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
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

  // ---------------------------------------------------------------- live monitor
  let monitorEl: HTMLElement | undefined = $state();
  const job = $derived(math.job && math.job.projectId === projectId && math.job.kind === 'simulation' ? math.job : null);
  const jobRun = $derived(job ? project.simulationHistory.find((r) => r.id === job.runId) ?? null : null);
  const finished = $derived(!job && math.lastJob?.projectId === projectId && math.lastJob.kind === 'simulation' ? math.lastJob : null);
  const finishedRun = $derived(finished ? project.simulationHistory.find((r) => r.id === finished.runId) ?? null : null);
  const shownRun = $derived(jobRun ?? finishedRun);
  let now = $state(Date.now());
  const timer = setInterval(() => (now = Date.now()), 500);
  onDestroy(() => clearInterval(timer));

  // Counted from the SDK's real output.
  const warnings = $derived(math.log.filter((l) => /warning|VIOLATED|won't accept/i.test(l.text)).length);
  const errors = $derived(math.log.filter((l) => /^Traceback|Error\b|Exception\b/.test(l.text)).length);

  const STAGES = [
    { id: 'setup', label: 'Prepare' },
    { id: 'sims', label: 'Simulate' },
    { id: 'configs', label: 'Write configs' },
    { id: 'optimization', label: 'Optimise' },
    { id: 'analysis', label: 'Analytics' },
    { id: 'formatChecks', label: 'Format checks' },
  ];
  const plannedStages = $derived(
    jobRun
      ? STAGES.filter((s) => {
          if (jobRun.settings.runner === 'official') return s.id === 'setup';
          return s.id === 'setup' || s.id === 'sims' || s.id === 'configs' || (jobRun.settings.stages as Record<string, boolean>)[s.id];
        })
      : [],
  );

  function describeRun(r: SimulationRecord | null): string {
    if (!r) return '';
    if (r.settings.runner === 'official') return 'Game’s own run.py (its own counts and options)';
    return `${Object.entries(r.settings.modes).map(([m, n]) => `${m}: ${sims(n)}`).join(' · ')} · ${r.settings.threads} threads · optimisation ${r.settings.stages.optimization ? 'on' : 'off'}`;
  }

  let consoleEl: HTMLPreElement | undefined = $state();
  $effect(() => {
    void math.log.length;
    if (consoleEl) consoleEl.scrollTop = consoleEl.scrollHeight;
  });

  async function viewLog(r: SimulationRecord): Promise<void> {
    logTitle = `Log · ${r.id}`;
    logOpen = true;
    try {
      logText = await unwrap(api.math.readLog(projectId, r.id));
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

  const STATUS_ICON = { succeeded: CircleCheck, failed: CircleX, cancelled: Square, interrupted: TriangleAlert, running: LoaderCircle };
  const recent = $derived(project.simulationHistory.slice(0, 4));
</script>

<div class="layout">
  <section class="card controls" aria-label="Simulation settings">
    <h3>New simulation</h3>

    <div class="field">
      <span class="label">How to run</span>
      <div class="seg" role="radiogroup">
        <button role="radio" aria-checked={runner === 'studio'} class:on={runner === 'studio'} onclick={() => (runner = 'studio')} disabled={!!job}>Studio settings</button>
        <button role="radio" aria-checked={runner === 'official'} class:on={runner === 'official'} onclick={() => (runner = 'official')} disabled={!!job} data-testid="runner-official">Game’s own run.py</button>
      </div>
      <p class="hint">
        {runner === 'studio'
          ? 'Runs the SDK’s own steps (create_books → configs → optional optimisation, analytics and format checks) with the settings below.'
          : 'Runs the game’s run.py exactly as written, with its own simulation counts and options. Use this to check an untouched official example.'}
      </p>
    </div>

    {#if runner === 'studio'}
      <fieldset class="field" disabled={!!job}>
        <legend class="label">Bet modes and simulation size</legend>
        {#each modesAvailable as m (m)}
          {@const bm = project.description?.betModes.find((b) => b.name === m)}
          <div class="mode-row">
            <label class="check"><input type="checkbox" bind:checked={enabled[m]} data-testid="mode-{m}" /> <span class="mono">{m}</span></label>
            <select class="input sm" bind:value={sizes[m]} disabled={!enabled[m]} data-testid="size-{m}" aria-label="Simulations for {m}">
              {#each SIMULATION_SIZES as s (s.value)}<option value={s.value}>{sims(s.value)} · {s.label}</option>{/each}
              <option value={-1}>Custom…</option>
            </select>
            {#if sizes[m] === -1}<input class="input sm num" type="number" min="10" placeholder="e.g. 25000" bind:value={customs[m]} disabled={!enabled[m]} aria-label="Custom simulations for {m}" data-testid="custom-{m}" />{/if}
          </div>
          {#if bm}<p class="mode-hint">cost {xMult(bm.cost)}{bm.isBuyBonus ? ' · bonus buy' : ''} · cap {xMult(bm.wincap)}</p>{/if}
        {/each}
        {#if !modesAvailable.length}<p class="hint">Bet modes appear once the configuration loads.</p>{/if}
      </fieldset>

      <fieldset class="field" disabled={!!job}>
        <legend class="label">Workers</legend>
        <div class="mode-row">
          <label class="check"><input type="checkbox" bind:checked={autoThreads} /> Automatic ({autoThreadCount} of {cpu} CPU threads)</label>
          {#if !autoThreads}<input class="input sm num" type="number" min="1" max={cpu} bind:value={manualThreads} aria-label="Threads" />{/if}
        </div>
      </fieldset>

      <fieldset class="field options" disabled={!!job}>
        <legend class="label">Options</legend>
        <p class="fixed"><CircleCheck size={14} /> Outcome generation: always on (the books are what everything else is built from)</p>
        <label class="check"><input type="checkbox" bind:checked={optimization} disabled={!cargo} data-testid="opt-optimization" /> <Term term="optimisation">Run optimisation</Term> {#if !cargo}<span class="hint">(needs Rust)</span>{/if}</label>
        <label class="check"><input type="checkbox" bind:checked={analysis} /> Generate analytics (statistics + Excel PAR sheet)</label>
        <label class="check"><input type="checkbox" bind:checked={formatChecks} /> Run RGS format checks</label>
        <label class="check"><input type="checkbox" bind:checked={compression} /> Compress books (required for publishing)</label>
        <label class="check"><input type="checkbox" bind:checked={debugOutput} /> Debug logging (show Python warnings)</label>
        <p class="fixed"><Term term="seed">Seed</Term>: fixed by the SDK, so results are reproducible</p>
        {#if advanced}
          <label class="field inline"><span class="label">Batch size</span><input class="input sm num" type="number" min="100" step="100" bind:value={batchingSize} /></label>
        {/if}
      </fieldset>
      {#if !optimization}
        <p class="note">Without optimisation the SDK’s raw sampling deliberately over-represents features, so RTPs will be far from target. That’s expected for quick tests.</p>
      {/if}
    {/if}

    <label class="field"><span class="label">Label (optional)</span><input class="input sm" placeholder="e.g. after paytable change" bind:value={label} maxlength="120" disabled={!!job} /></label>

    {#if problems.length && !job}
      <ul class="problems" data-testid="sim-problems">{#each problems as p (p)}<li>{p}</li>{/each}</ul>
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

  <section class="card monitor" bind:this={monitorEl} aria-live="polite" data-testid="sim-monitor">
    {#if job || finished}
      <div class="mon-meta">
        <div><span class="k">Game</span><strong>{game.name}</strong></div>
        <div><span class="k">Simulation</span><strong>{describeRun(shownRun)}</strong></div>
        {#if shownRun}<div><span class="k">Run</span><strong class="mono">{shownRun.id}</strong></div>{/if}
      </div>
    {/if}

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
          <span class="hint">{job.progress.label} · {job.progress.done} of {job.progress.total} worker threads finished (reported by the SDK)</span>
        </div>
      {:else if job.stage === 'optimization'}
        <p class="hint">The optimiser doesn’t report progress, so only the elapsed time is shown. The first run also compiles it, which can take a few minutes.</p>
      {:else}
        <p class="hint">The SDK doesn’t report a percentage for this stage, so the stage and elapsed time are shown.</p>
      {/if}
    {:else if finished}
      <div class="live-head">
        <h3 class:okc={finished.status === 'succeeded'} class:bad={finished.status !== 'succeeded'} data-testid="sim-final">
          {#if finished.status === 'succeeded'}<CircleCheck size={18} /> Simulation finished{:else if finished.status === 'cancelled'}<Square size={16} /> Cancelled{:else}<CircleX size={18} /> Simulation failed{/if}
        </h3>
        {#if finishedRun}<span class="mono elapsed">{duration(finishedRun.durationMs)}</span>{/if}
      </div>
      {#if finished.error}<p class="error-text selectable" data-testid="sim-error">{finished.error}</p>{/if}
      {#if finished.status === 'cancelled'}<p class="hint">Partial output was kept for diagnosis but is marked as cancelled and never used as a result.</p>{/if}
      {#if finishedRun?.results?.length}
        <table class="summary" data-testid="sim-summary">
          <thead><tr><th>Mode</th><th>Outcomes</th><th><Term term="weightedRtp">RTP (published weights)</Term></th><th><Term term="hitFrequency">Hit frequency</Term></th><th><Term term="bonusFrequency">Bonus frequency</Term></th><th>Max observed</th></tr></thead>
          <tbody>
            {#each finishedRun.results as m (m.name)}
              <tr><td class="mono">{m.name}</td><td>{sims(m.weighted?.outcomes ?? 0)}</td><td>{pct(m.weighted?.rtp, 3)}</td><td>{pct(m.weighted?.hitFrequency)}</td><td>{m.bonus ? prob(m.bonus.probability) : '—'}</td><td>{xMult(m.weighted?.maxWinX)}</td></tr>
            {/each}
          </tbody>
        </table>
        {#if !finishedRun.settings.stages.optimization && finishedRun.settings.runner === 'studio'}<p class="note">Not optimised: these RTPs describe raw sampling, not the final game.</p>{/if}
      {/if}
      {#if finishedRun}
        <div class="done-actions">
          {#if finishedRun.results?.length}<button class="btn primary" onclick={() => go('results')} data-testid="sim-view-results"><ChartColumn size={15} /> View results</button>{/if}
          <button class="btn" onclick={() => viewLog(finishedRun)} data-testid="sim-view-log"><ScrollText size={15} /> View logs</button>
          {#if localRuns.includes(finishedRun.id)}<button class="btn" onclick={() => openFolder(finishedRun)}><FolderOpen size={15} /> Open output directory</button>{/if}
        </div>
      {/if}
    {:else}
      <div class="idle">
        <Play size={28} />
        <p>Choose a size and press <strong>Start simulation</strong>. Live progress appears here.</p>
        <p class="hint">Tip: start with 1,000 for a quick check, then use optimisation for real figures.</p>
      </div>
    {/if}

    {#if job || (finished && math.log.length)}
      <div class="counters">
        <span class="badge {warnings ? 'warn' : ''}"><TriangleAlert size={12} /> {warnings} warning{warnings === 1 ? '' : 's'}</span>
        <span class="badge {errors ? 'danger' : ''}"><CircleX size={12} /> {errors} error{errors === 1 ? '' : 's'}</span>
        <span class="hint">{math.log.length} log lines</span>
      </div>
      <details class="console" open={advanced}>
        <summary><Terminal size={14} /> Developer console (SDK output)</summary>
        <pre class="log" bind:this={consoleEl} data-testid="sim-log">{math.log.map((l) => (l.stream === 'studio' ? `› ${l.text}` : l.stream === 'err' ? `! ${l.text}` : l.text)).join('\n')}</pre>
      </details>
    {/if}
  </section>
</div>

{#if recent.length}
  <section class="card recent">
    <div class="rec-head"><h3>Recent runs</h3><button class="btn ghost sm" onclick={() => go('history')} data-testid="sim-history-link">Full history →</button></div>
    <ul>
      {#each recent as r (r.id)}
        {@const Icon = STATUS_ICON[r.status]}
        <li class={r.status}>
          <Icon size={14} />
          <span class="mono">{r.label || r.id}</span>
          <span class="hint">{relativeTime(r.startedAt)} · {r.status}</span>
          <span class="rt">{r.results?.map((m) => `${m.name} ${pct(m.weighted?.rtp, 2)}`).join(' · ') ?? ''}</span>
        </li>
      {/each}
    </ul>
  </section>
{/if}

<Modal title={logTitle} open={logOpen} onclose={() => (logOpen = false)} width={900}>
  <pre class="log tall selectable">{logText || 'No log found on this computer.'}</pre>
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
  fieldset {
    border: 0;
    margin: 0;
    padding: 0;
    min-width: 0;
  }
  legend {
    padding: 0;
    margin-bottom: var(--s2);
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
  .mode-hint {
    font-size: 11.5px;
    color: var(--text-3);
    margin: -2px 0 6px 26px;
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
  .fixed {
    display: flex;
    align-items: center;
    gap: 6px;
    font-size: 12.5px;
    color: var(--text-3);
  }
  .fixed :global(svg) {
    color: var(--ok);
  }
  .input.sm {
    height: 34px;
    font-size: 13px;
  }
  .num {
    width: 120px;
  }
  .options {
    display: flex;
    flex-direction: column;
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
  .monitor {
    min-height: 460px;
    display: flex;
    flex-direction: column;
    gap: var(--s4);
    scroll-margin-top: 16px;
  }
  .mon-meta {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s6);
    padding-bottom: var(--s3);
    border-bottom: 1px solid var(--border);
  }
  .mon-meta div {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .mon-meta .k {
    font-size: 11.5px;
    color: var(--text-3);
    font-weight: 600;
  }
  .mon-meta strong {
    font-size: 13.5px;
    font-weight: 500;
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
    gap: var(--s2);
    color: var(--text-3);
    text-align: center;
  }
  .done-actions {
    display: flex;
    gap: var(--s2);
    flex-wrap: wrap;
  }
  .counters {
    display: flex;
    align-items: center;
    gap: var(--s2);
  }
  .console summary {
    display: flex;
    align-items: center;
    gap: 6px;
    cursor: pointer;
    font-size: 13px;
    color: var(--text-2);
    margin-bottom: var(--s2);
  }
  .log {
    margin: 0;
    max-height: 340px;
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
  .summary {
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
  }
  .recent {
    margin-top: var(--s4);
  }
  .rec-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: var(--s2);
  }
  .recent ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .recent li {
    display: grid;
    grid-template-columns: 18px minmax(0, 1.2fr) minmax(0, 1fr) minmax(0, 1.4fr);
    gap: var(--s2);
    align-items: center;
    padding: 6px 4px;
    font-size: 13px;
  }
  .recent li.succeeded > :global(svg) {
    color: var(--ok);
  }
  .recent li.failed > :global(svg),
  .recent li.interrupted > :global(svg) {
    color: var(--danger);
  }
  .rt {
    color: var(--text-2);
    font-variant-numeric: tabular-nums;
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
