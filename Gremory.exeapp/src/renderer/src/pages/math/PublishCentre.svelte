<script lang="ts">
  import { CircleCheck, CircleX, TriangleAlert, LoaderCircle, ShieldCheck, FolderDown, FileArchive, FolderOpen } from '@lucide/svelte';
  import { PUBLISH_STATUS_LABEL, type MathProject } from '@shared/math.ts';
  import Modal from '../../components/Modal.svelte';
  import Term from '../../components/Term.svelte';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { math } from '../../lib/math.svelte.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';
  import { bytes, duration, pct, xMult } from '../../lib/mathFormat.ts';
  import { fullDate } from '../../lib/format.ts';

  let { projectId, project, localRuns, onChange }: { projectId: string; project: MathProject; localRuns: string[]; onChange: () => void } = $props();

  const runs = $derived(project.simulationHistory.filter((r) => r.status === 'succeeded' && r.results?.length));
  // svelte-ignore state_referenced_locally
  let runId = $state<string | null>(project.approvedRunId ?? null);
  $effect(() => {
    if (!runId || !runs.some((r) => r.id === runId)) runId = runs[0]?.id ?? null;
  });
  const run = $derived(runs.find((r) => r.id === runId) ?? null);
  const validation = $derived(run ? project.validations.find((v) => v.runId === run.id) ?? null : null);
  const job = $derived(math.job?.kind === 'validation' && math.job.projectId === projectId ? math.job : null);
  const local = $derived(run ? localRuns.includes(run.id) : false);
  let busy = $state<string | null>(null);
  let summaryOpen = $state(false);
  let saved = $state<{ path: string; files: number; bytes: number; kind: 'folder' | 'zip' } | null>(null);

  const fails = $derived(validation?.checks.filter((c) => c.level === 'fail') ?? []);
  const warns = $derived(validation?.checks.filter((c) => c.level === 'warning') ?? []);
  const passes = $derived(validation?.checks.filter((c) => c.level === 'pass') ?? []);

  async function validate(): Promise<void> {
    if (!run) return;
    busy = 'validate';
    try {
      await unwrap(api.math.validateRun(projectId, run.id));
    } catch (err) {
      toasts.error(errorMessage(err));
    } finally {
      busy = null;
    }
  }

  function askSave(): void {
    summaryOpen = true;
  }

  async function doSave(kind: 'folder' | 'zip'): Promise<void> {
    if (!run) return;
    busy = kind;
    summaryOpen = false;
    try {
      const r = await unwrap(kind === 'folder' ? api.math.savePublishFiles(projectId, run.id) : api.math.exportZip(projectId, run.id));
      if (r) {
        saved = { ...r, kind };
        toasts.success(kind === 'folder' ? 'Publish files saved and verified.' : 'Publish ZIP exported and verified.');
        onChange();
      }
    } catch (err) {
      toasts.error(errorMessage(err));
    } finally {
      busy = null;
    }
  }

  let pendingKind = $state<'folder' | 'zip'>('folder');
  const ICON = { pass: CircleCheck, warning: TriangleAlert, fail: CircleX };
</script>

{#if !runs.length}
  <div class="card empty"><h3>Nothing to publish yet</h3><p>Run a simulation with optimisation and format checks, then validate it here.</p></div>
{:else}
  <div class="top">
    <label class="field inline">
      <span class="label">Math build</span>
      <select class="input sm" bind:value={runId} data-testid="publish-run">
        {#each runs as r (r.id)}<option value={r.id}>{r.label || r.id}{project.approvedRunId === r.id ? ' ★ approved' : ''} · {PUBLISH_STATUS_LABEL[r.publishStatus]}</option>{/each}
      </select>
    </label>
    {#if run}<span class="status s-{run.publishStatus}" data-testid="publish-status">{PUBLISH_STATUS_LABEL[run.publishStatus]}</span>{/if}
  </div>

  {#if run}
    {#if !local}
      <div class="card notice">This run’s files are not on this computer, so they can’t be validated or exported here.</div>
    {:else}
      <div class="actions card">
        <div>
          <h3>1 · Validate</h3>
          <p class="hint">Checks every file Stake’s RGS needs. Studio’s streaming checks and the SDK’s own verification both run, so large books are never loaded into memory.</p>
        </div>
        <button class="btn" onclick={validate} disabled={!!job || !!math.job || busy !== null} data-testid="publish-validate">
          {#if job}<span class="spin"><LoaderCircle size={16} /></span> Validating… {duration(Date.now() - Date.parse(job.startedAt))}{:else}<ShieldCheck size={16} /> {validation ? 'Validate again' : 'Validate'}{/if}
        </button>
      </div>
      <div class="actions card">
        <div>
          <h3>2 · Save</h3>
          <p class="hint">Copies exactly the validated files (index.json, lookup tables, compressed books) to a new folder or a ZIP, then verifies them. A manifest with file hashes, the SDK version and the configuration revision is saved <em>beside</em> the package, not inside it. Existing packages are never overwritten.</p>
        </div>
        <div class="save-btns">
          <button class="btn primary lg" onclick={() => { pendingKind = 'folder'; askSave(); }} disabled={!validation?.passed || busy !== null || !!math.job} data-testid="publish-save">
            {#if busy === 'folder'}<span class="spin"><LoaderCircle size={16} /></span>{:else}<FolderDown size={17} />{/if} Save Publish Files
          </button>
          <button class="btn" onclick={() => { pendingKind = 'zip'; askSave(); }} disabled={!validation?.passed || busy !== null || !!math.job} data-testid="publish-zip">
            {#if busy === 'zip'}<span class="spin"><LoaderCircle size={16} /></span>{:else}<FileArchive size={16} />{/if} Export Publish ZIP
          </button>
        </div>
      </div>
      {#if !validation?.passed}<p class="hint gate">Saving is enabled once this build passes validation.</p>{/if}
      {#if saved}
        <div class="card done" data-testid="publish-saved">
          <CircleCheck size={18} />
          <div>
            <strong>{saved.kind === 'folder' ? 'Saved' : 'Exported'} {saved.files} files ({bytes(saved.bytes)}), verified</strong>
            <span class="mono selectable">{saved.path}</span>
          </div>
          <button class="btn sm" onclick={() => saved && unwrap(api.math.revealExport(saved.path)).catch((e) => toasts.error(errorMessage(e)))}><FolderOpen size={14} /> Open folder</button>
        </div>
      {/if}
    {/if}

    {#if validation}
      <section class="card report" data-testid="validation-report">
        <div class="rep-head">
          <h3>{#if validation.passed}<CircleCheck size={18} /> Locally validated{:else}<CircleX size={18} /> Validation failed{/if}</h3>
          <span class="hint">{fullDate(validation.at)} · {duration(validation.durationMs)} · {passes.length} passed · {warns.length} warnings · {fails.length} failed</span>
        </div>
        <div class="modes">
          {#each validation.modes as m (m.name)}
            <div class="mode">
              <strong class="mono">{m.name}</strong>
              <span>cost {xMult(m.cost)}</span>
              <span><Term term="weightedRtp">RTP</Term> {pct(m.rtp, 3)}</span>
              <span>SDK RTP {m.sdk?.stats ? pct(m.sdk.stats.rtp, 3) : '—'}</span>
              <span>max {xMult(m.maxWinX)} / cap {xMult(m.wincapX)}</span>
              <span>{m.outcomes.toLocaleString('en-GB')} outcomes</span>
            </div>
          {/each}
        </div>
        {#if validation.submissionIssues.length}
          <div class="issues">
            <strong><Term term="submission">Stake submission limits</Term></strong>
            <ul>{#each validation.submissionIssues as i (i)}<li>{i}</li>{/each}</ul>
          </div>
        {/if}
        <ul class="checks">
          {#each [...fails, ...warns, ...passes] as c (c.id)}
            {@const Icon = ICON[c.level]}
            <li class={c.level}><Icon size={15} /><div><strong>{c.label}</strong><span class="selectable">{c.detail}</span></div></li>
          {/each}
        </ul>
        <p class="hint">“Locally validated” means these files passed Studio’s and the SDK’s checks on this computer. Uploading to Stake and Stake’s approval are separate steps. Nothing is uploaded automatically.</p>
      </section>
    {/if}
  {/if}

  {#if project.exports.length}
    <section class="card history">
      <h3>Export history</h3>
      <table>
        <thead><tr><th>When</th><th>Run</th><th>Type</th><th>Name</th><th>Files</th><th>Size</th></tr></thead>
        <tbody>
          {#each project.exports as e (e.id)}
            <tr><td>{fullDate(e.at)}</td><td class="mono">{e.runId}</td><td>{e.kind === 'zip' ? 'ZIP' : 'Folder'}</td><td class="mono">{e.name}</td><td>{e.files}</td><td>{bytes(e.bytes)}</td></tr>
          {/each}
        </tbody>
      </table>
    </section>
  {/if}
{/if}

<Modal title={pendingKind === 'folder' ? 'Save publish files' : 'Export publish ZIP'} open={summaryOpen} onclose={() => (summaryOpen = false)} width={540}>
  {#if validation && run}
    <p>Run <span class="mono">{run.id}</span> passed validation {fullDate(validation.at)} with {warns.length} warning{warns.length === 1 ? '' : 's'}.</p>
    <ul class="sum">
      {#each validation.modes as m (m.name)}<li><span class="mono">{m.name}</span>: RTP {pct(m.rtp, 3)}, {m.outcomes.toLocaleString('en-GB')} outcomes</li>{/each}
    </ul>
    {#if warns.length}<p class="hint">Warnings: {warns.map((w) => w.label).join('; ')}</p>{/if}
    <p class="hint">Next, choose a {pendingKind === 'folder' ? 'folder. Studio creates a new sub-folder inside it' : 'file name'}. Files are re-verified after saving.</p>
  {/if}
  {#snippet footer()}
    <button class="btn" onclick={() => (summaryOpen = false)}>Cancel</button>
    <button class="btn primary" onclick={() => doSave(pendingKind)} data-testid="publish-confirm">Choose location…</button>
  {/snippet}
</Modal>

<style>
  .top {
    display: flex;
    align-items: center;
    gap: var(--s4);
    margin-bottom: var(--s4);
  }
  .field.inline {
    flex-direction: row;
    align-items: center;
    white-space: nowrap;
  }
  .input.sm {
    height: 34px;
    font-size: 13px;
    min-width: 320px;
  }
  .status {
    padding: 5px 12px;
    border-radius: 999px;
    font-size: 12.5px;
    font-weight: 600;
    background: var(--surface-3);
  }
  .s-validated,
  .s-exported {
    background: rgba(62, 207, 142, 0.14);
    color: var(--ok);
  }
  .s-validation-failed {
    background: var(--danger-soft);
    color: var(--danger);
  }
  .s-generated {
    background: rgba(240, 180, 41, 0.14);
    color: var(--warn);
  }
  .card {
    padding: var(--s5) var(--s6);
    margin-bottom: var(--s4);
  }
  .actions {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--s6);
  }
  .actions p {
    margin-top: 4px;
    max-width: 640px;
  }
  .save-btns {
    display: flex;
    flex-direction: column;
    gap: var(--s2);
    align-items: stretch;
  }
  .gate {
    margin: -8px 0 var(--s4);
  }
  .done {
    display: flex;
    align-items: center;
    gap: var(--s3);
    border-color: rgba(62, 207, 142, 0.4);
  }
  .done > :global(svg) {
    color: var(--ok);
  }
  .done div {
    flex: 1;
    display: flex;
    flex-direction: column;
    font-size: 13px;
    word-break: break-all;
  }
  .rep-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: var(--s3);
  }
  .rep-head h3 {
    display: flex;
    gap: var(--s2);
    align-items: center;
  }
  .modes {
    display: flex;
    flex-direction: column;
    gap: 4px;
    margin-bottom: var(--s3);
  }
  .mode {
    display: flex;
    gap: var(--s4);
    flex-wrap: wrap;
    font-size: 13px;
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
  }
  .issues {
    padding: var(--s3) var(--s4);
    border-radius: var(--radius);
    background: var(--danger-soft);
    margin-bottom: var(--s3);
    font-size: 13px;
  }
  .issues ul {
    margin: 4px 0 0;
    padding-left: 18px;
  }
  .checks {
    list-style: none;
    margin: 0 0 var(--s3);
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
    max-height: 420px;
    overflow: auto;
  }
  .checks li {
    display: flex;
    gap: var(--s3);
    padding: 6px 8px;
    font-size: 12.5px;
    border-radius: var(--radius-sm);
  }
  .checks li > :global(svg) {
    flex-shrink: 0;
    margin-top: 2px;
  }
  .checks li div {
    display: flex;
    flex-direction: column;
  }
  .checks li span {
    color: var(--text-2);
  }
  .checks .pass > :global(svg) {
    color: var(--ok);
  }
  .checks .warning {
    background: rgba(240, 180, 41, 0.06);
  }
  .checks .warning > :global(svg) {
    color: var(--warn);
  }
  .checks .fail {
    background: var(--danger-soft);
  }
  .checks .fail > :global(svg) {
    color: var(--danger);
  }
  .history table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
  }
  .history th {
    text-align: left;
    color: var(--text-3);
    font-size: 12px;
    padding: 6px 8px;
    border-bottom: 1px solid var(--border);
  }
  .history td {
    padding: 7px 8px;
    border-bottom: 1px solid var(--border);
  }
  .sum {
    margin: var(--s2) 0;
    padding-left: 18px;
  }
  .notice,
  .empty {
    color: var(--text-2);
  }
  .empty {
    padding: var(--s10);
    text-align: center;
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
