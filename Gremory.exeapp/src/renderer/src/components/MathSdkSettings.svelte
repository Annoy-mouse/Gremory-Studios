<script lang="ts">
  import { onMount } from 'svelte';
  import { CircleCheck, CircleX, FolderOpen, FolderSearch, LoaderCircle, RefreshCw, Search, Terminal, TriangleAlert, Cpu } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import { api, errorMessage, unwrap } from '../lib/api.ts';
  import { math } from '../lib/math.svelte.ts';
  import { settings } from '../lib/stores.svelte.ts';
  import { toasts } from '../lib/toasts.svelte.ts';

  let detecting = $state(false);
  let candidates = $state<string[] | null>(null);
  let pythonOpen = $state(false);
  let busy = $state(false);

  const c = $derived(math.connection);
  const envJob = $derived(math.job?.kind === 'environment' ? math.job : null);

  onMount(() => {
    if (!math.connection) void math.loadConnection(false);
  });

  async function act<T>(fn: () => Promise<T>, ok?: string): Promise<T | undefined> {
    busy = true;
    try {
      const r = await fn();
      if (ok) toasts.success(ok);
      return r;
    } catch (err) {
      toasts.error(errorMessage(err));
      return undefined;
    } finally {
      busy = false;
    }
  }

  async function detect(): Promise<void> {
    detecting = true;
    try {
      candidates = await unwrap(api.math.detectSdk());
      if (candidates.length === 0) toasts.show('No Math SDK found in Downloads, Documents, Desktop or your home folder. Use Browse for SDK.');
    } catch (err) {
      toasts.error(errorMessage(err));
    } finally {
      detecting = false;
    }
  }

  async function use(path: string): Promise<void> {
    const r = await act(() => unwrap(api.math.setSdkPath(path)), 'Math SDK connected.');
    if (r) {
      math.setConnection(r);
      candidates = null;
    }
  }

  async function browse(): Promise<void> {
    const r = await act(() => unwrap(api.math.browseSdk()));
    if (r) {
      math.setConnection(r);
      toasts.success('Math SDK connected.');
    }
  }

  async function setPython(path: string): Promise<void> {
    const r = await act(() => unwrap(api.math.setPython(path)), path ? 'Python updated.' : 'Using the SDK’s own environment.');
    if (r) math.setConnection(r);
  }
  async function browsePython(): Promise<void> {
    const r = await act(() => unwrap(api.math.browsePython()));
    if (r) {
      math.setConnection(r);
      toasts.success('Python updated.');
    }
  }
  async function install(): Promise<void> {
    await act(() => unwrap(api.math.installEnvironment()));
  }
  async function changeOutput(): Promise<void> {
    const r = await act(() => unwrap(api.math.setWorkspaceRoot()));
    if (r) math.setConnection(r);
  }

  const LEVEL_ICON = { ok: CircleCheck, warning: TriangleAlert, error: CircleX, unknown: TriangleAlert };
  const OVERALL = { ok: 'Connected', warning: 'Connected with warnings', error: 'Not ready', unknown: 'Unknown' };
</script>

<section class="card group" data-testid="math-sdk-settings">
  <div class="head">
    <h2>Math SDK Connection</h2>
    {#if c}<span class="badge {c.overall === 'ok' ? 'ok' : c.overall === 'warning' ? 'warn' : 'danger'}" data-testid="math-overall">{OVERALL[c.overall]}</span>{/if}
  </div>
  <p class="hint">Gremory Studio runs the official Stake Engine Math SDK on this computer. It never changes the SDK folder: every game gets its own private working copy.</p>

  <div class="buttons">
    <button class="btn" onclick={detect} disabled={detecting || busy} data-testid="math-detect">
      {#if detecting}<span class="spin"><LoaderCircle size={16} /></span>{:else}<Search size={16} />{/if} Detect SDK
    </button>
    <button class="btn" onclick={browse} disabled={busy}><FolderSearch size={16} /> Browse for SDK</button>
    <button class="btn" onclick={() => math.loadConnection(true)} disabled={math.checking || busy} data-testid="math-test">
      {#if math.checking}<span class="spin"><LoaderCircle size={16} /></span>{:else}<RefreshCw size={16} />{/if} Test Connection
    </button>
    <button class="btn" onclick={() => (pythonOpen = true)} disabled={busy}><Terminal size={16} /> Configure Python</button>
    <button class="btn" onclick={() => act(() => unwrap(api.math.openSdkFolder()))} disabled={!c?.sdkPath || busy}><FolderOpen size={16} /> Open SDK Folder</button>
  </div>

  {#if candidates && candidates.length}
    <div class="candidates">
      <p class="label">Found {candidates.length} SDK folder{candidates.length === 1 ? '' : 's'}:</p>
      {#each candidates as p (p)}
        <div class="cand">
          <code class="selectable">{p}</code>
          <button class="btn sm primary" onclick={() => use(p)} disabled={busy}>Use this</button>
        </div>
      {/each}
    </div>
  {/if}

  {#if math.connectionError}
    <p class="error-text">{math.connectionError}</p>
  {:else if !c}
    <p class="hint">{math.checking ? 'Checking…' : 'Not checked yet.'}</p>
  {:else}
    <dl class="facts">
      <div><dt>SDK location</dt><dd class="mono selectable" data-testid="math-sdk-path">{c.sdkPath || 'Not set'}</dd></div>
      <div>
        <dt>Version</dt>
        <dd>
          {#if c.inspection?.revision.commit}
            Git {c.inspection.revision.shortCommit}{c.inspection.revision.branch ? ` on ${c.inspection.revision.branch}` : ''}
            {#if c.inspection.revision.dirtyFiles?.length}<span class="badge warn">{c.inspection.revision.dirtyFiles.length} modified</span>{/if}
          {:else}—{/if}
        </dd>
      </div>
      <div><dt>Python</dt><dd class="mono selectable">{c.resolvedPython || 'Not found'}{c.probe ? ` · ${c.probe.python.version}` : ''}</dd></div>
      <div>
        <dt>Environment</dt>
        <dd>
          {#if c.probe}
            {#each Object.entries(c.probe.packages).filter(([, p]) => p.required) as [n, p] (n)}
              <span class="badge {p.installed ? '' : 'danger'}">{n} {p.version ?? (p.installed ? '' : 'missing')}</span>
            {/each}
          {:else}—{/if}
        </dd>
      </div>
      <div><dt>Optimiser</dt><dd>{c.cargo.found ? c.cargo.version : 'Cargo not found'}{c.inspection?.optimiserBinary ? ' · prebuilt binary present in SDK' : ''}</dd></div>
      <div>
        <dt>Output folder</dt>
        <dd class="row-inline"><span class="mono selectable">{c.workspaceRoot}</span> <button class="btn ghost sm" onclick={changeOutput}>Change…</button></dd>
      </div>
      <div><dt>This computer</dt><dd><Cpu size={13} /> {c.system.cpuCount} CPU threads · {c.system.totalMemoryGb} GB RAM ({c.system.freeMemoryGb} GB free)</dd></div>
    </dl>

    <ul class="health" data-testid="math-health">
      {#each c.health as h (h.id)}
        {@const Icon = LEVEL_ICON[h.level]}
        <li class={h.level}>
          <Icon size={16} />
          <div><strong>{h.label}</strong><span class="selectable">{h.detail}</span></div>
        </li>
      {/each}
    </ul>
    <p class="hint">Last checked {new Date(c.checkedAt).toLocaleTimeString('en-GB')}</p>
  {/if}
</section>

<Modal title="Configure Python" open={pythonOpen} onclose={() => (pythonOpen = false)} width={620} busy={!!envJob}>
  <p>Studio needs Python 3.12+ with the SDK’s requirements (numpy, zstandard, toml, xlsxwriter…).</p>
  {#if c}
    <p class="label sp">Currently using</p>
    <code class="selectable block">{c.resolvedPython || 'nothing found'}</code>
    {#if c.inspection?.pythonCandidates.length}
      <p class="label sp">Environments found</p>
      {#each c.inspection.pythonCandidates as p (p)}
        <div class="cand">
          <code class="selectable">{p}</code>
          <button class="btn sm" onclick={() => setPython(p)} disabled={busy || p === c.resolvedPython}>{p === c.resolvedPython ? 'In use' : 'Use'}</button>
        </div>
      {/each}
    {/if}
  {/if}
  <div class="buttons sp">
    <button class="btn" onclick={browsePython} disabled={busy}><FolderSearch size={16} /> Choose python.exe…</button>
    {#if settings.value?.mathPythonPath}<button class="btn ghost" onclick={() => setPython('')} disabled={busy}>Use automatic detection</button>{/if}
  </div>
  <div class="install">
    <strong>Create a Studio environment</strong>
    <p class="hint">Creates a new virtual environment in Studio’s output folder and installs the SDK’s requirements.txt into it. Your SDK folder and its own environment are not touched. Needs internet access for pip.</p>
    <button class="btn primary" onclick={install} disabled={busy || !!math.job} data-testid="math-install-env">
      {#if envJob}<span class="spin"><LoaderCircle size={16} /></span> Installing…{:else}Install requirements{/if}
    </button>
    {#if envJob || (math.lastJob?.kind === 'environment' && math.log.length)}
      <pre class="log">{math.log.slice(-12).map((l) => l.text).join('\n')}</pre>
    {/if}
  </div>
</Modal>

<style>
  .group {
    padding: var(--s6);
    display: flex;
    flex-direction: column;
    gap: var(--s4);
    margin-bottom: var(--s5);
  }
  .head {
    display: flex;
    align-items: center;
    gap: var(--s3);
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    gap: var(--s2);
  }
  .sp {
    margin-top: var(--s4);
  }
  .candidates {
    padding: var(--s3) var(--s4);
    border-radius: var(--radius);
    background: var(--bg-elevated);
    border: 1px solid var(--border);
  }
  .cand {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--s3);
    padding: 6px 0;
  }
  .cand code,
  code.block {
    word-break: break-all;
    color: var(--text-2);
  }
  code.block {
    display: block;
    margin-top: 4px;
  }
  .facts {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
  }
  .facts div {
    display: grid;
    grid-template-columns: 130px 1fr;
    gap: var(--s3);
  }
  .facts dt {
    color: var(--text-3);
  }
  .facts dd {
    margin: 0;
    word-break: break-all;
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    align-items: center;
  }
  .row-inline .btn {
    margin-left: auto;
  }
  .health {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .health li {
    display: flex;
    gap: var(--s3);
    align-items: flex-start;
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    font-size: 13px;
  }
  .health li > :global(svg) {
    flex-shrink: 0;
    margin-top: 2px;
  }
  .health li div {
    display: flex;
    flex-direction: column;
  }
  .health li span {
    color: var(--text-2);
    word-break: break-word;
  }
  .health .ok > :global(svg) {
    color: var(--ok);
  }
  .health .warning {
    background: rgba(240, 180, 41, 0.06);
  }
  .health .warning > :global(svg) {
    color: var(--warn);
  }
  .health .error {
    background: var(--danger-soft);
  }
  .health .error > :global(svg) {
    color: var(--danger);
  }
  .install {
    margin-top: var(--s5);
    padding: var(--s4);
    border-radius: var(--radius);
    border: 1px solid var(--border);
    display: flex;
    flex-direction: column;
    gap: var(--s2);
    align-items: flex-start;
  }
  .log {
    width: 100%;
    max-height: 200px;
    overflow: auto;
    margin: 0;
    padding: var(--s3);
    background: #08090c;
    border-radius: var(--radius-sm);
    font-size: 11.5px;
    color: var(--text-2);
    user-select: text;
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
