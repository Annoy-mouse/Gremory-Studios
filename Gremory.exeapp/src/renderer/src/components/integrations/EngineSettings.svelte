<script lang="ts">
  import { onMount } from 'svelte';
  import { Boxes, CircleAlert, CircleCheck, FolderOpen, FolderSearch, Link, Package, RefreshCw, TriangleAlert, Wrench } from '@lucide/svelte';
  import type { EngineStatus } from '@shared/engine.ts';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { studio } from '../../lib/studio.svelte.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';
  import TaskConsole from './TaskConsole.svelte';
  import HealthBadge from './HealthBadge.svelte';

  let status = $state<EngineStatus | null>(null);
  let checking = $state(false);
  let detected = $state<string[] | null>(null);
  let showTools = $state(false);

  async function load(refresh = false): Promise<void> {
    checking = true;
    try {
      status = await unwrap(api.engine.status(refresh));
    } catch (e) {
      toasts.error(errorMessage(e));
    } finally {
      checking = false;
    }
  }
  onMount(() => void load(false));

  // Re-check after an install finishes.
  let seenTick = studio.tick;
  $effect(() => {
    if (studio.tick !== seenTick) {
      seenTick = studio.tick;
      void load(true);
    }
  });

  async function act<T>(fn: () => Promise<T>, done?: (v: T) => void): Promise<void> {
    checking = true;
    try {
      const v = await fn();
      done?.(v);
    } catch (e) {
      toasts.error(errorMessage(e));
    } finally {
      checking = false;
    }
  }

  const detect = () =>
    act(
      () => unwrap(api.engine.detect()),
      (d) => {
        detected = d;
        if (!d.length) toasts.show('No engine found in the usual places. Use Browse to choose its folder.');
      },
    );
  const connect = (p: string) =>
    act(
      () => unwrap(api.engine.connect(p)),
      (s) => {
        status = s;
        detected = null;
        toasts.success('Engine connected.');
      },
    );
  const browse = () => act(() => unwrap(api.engine.browse()), (s) => s && ((status = s), toasts.success('Engine connected.')));
  const browseTool = (k: 'node' | 'pnpm') => act(() => unwrap(api.engine.browseTool(k)), (s) => s && (status = s));
  const resetTool = (k: 'node' | 'pnpm') => act(() => unwrap(api.engine.setTool(k, '')), (s) => (status = s));
  const install = () => act(() => unwrap(api.engine.install()));
  const openFolder = () => act(() => unwrap(api.engine.openFolder()));

  const depsMissing = $derived(status?.checks.some((c) => c.id === 'deps' && c.state !== 'ok') ?? false);
  const toolsOk = $derived(!!status?.node && !!status?.pnpm);
</script>

<section class="card gs-section" data-testid="engine-settings">
  <header class="head">
    <h2><Boxes size={18} /> Engine Connection</h2>
    {#if status}<HealthBadge state={status.state} />{/if}
  </header>
  <p class="hint">
    The Gremory Engine (Stake Web SDK monorepo) that Studio builds game frontends in. Studio adds new games as new folders under <code>apps/</code>; it never changes the templates or packages.
  </p>

  <div class="field">
    <label for="engine-path-input">Engine folder</label>
    <div class="gs-row">
      <input id="engine-path-input" class="input mono grow" value={status?.path ?? ''} readonly placeholder="Not connected" data-testid="engine-path" />
      <button class="btn" onclick={detect} disabled={checking}><FolderSearch size={16} /> Connect</button>
      <button class="btn" onclick={browse} disabled={checking}><FolderOpen size={16} /> Browse…</button>
      <button class="btn icon" onclick={() => load(true)} disabled={checking} title="Test the connection again" aria-label="Test connection" data-testid="engine-test">
        <span class:spin={checking}><RefreshCw size={16} /></span>
      </button>
    </div>
    {#if detected && detected.length}
      <div class="found">
        <p class="hint">Found {detected.length === 1 ? 'an engine' : `${detected.length} engines`}:</p>
        {#each detected as d (d)}
          <div class="gs-row"><code class="selectable grow">{d}</code><button class="btn sm primary" onclick={() => connect(d)} data-testid="engine-use"><Link size={14} /> Use this</button></div>
        {/each}
      </div>
    {/if}
  </div>

  {#if status}
    <ul class="gs-checks" data-testid="engine-checks">
      {#each status.checks as c (c.id)}
        <li data-check={c.id} data-state={c.state}>
          <span class={c.state}>
            {#if c.state === 'ok'}<CircleCheck size={16} />{:else if c.state === 'warning'}<TriangleAlert size={16} />{:else}<CircleAlert size={16} />{/if}
          </span>
          <strong>{c.label}</strong>
          <span class="detail">{c.detail}</span>
        </li>
      {/each}
    </ul>

    {#if status.templates.length}
      <dl class="gs-kv">
        <dt>Templates</dt>
        <dd>
          {#each status.templates as t (t.mechanic)}
            <span class="badge" title="{t.numReels} reels × {t.numRows?.join('/')} rows">{t.mechanic} · {t.numReels}×{t.numRows?.[0]}</span>
          {/each}
        </dd>
        <dt>Game apps</dt>
        <dd>{status.apps.filter((a) => !status!.templates.some((t) => t.app === a.dir)).map((a) => a.dir).join(', ') || 'none yet'}</dd>
        {#if status.git}<dt>Git</dt><dd>{status.git.branch ?? 'detached'}{status.git.changes ? ` · ${status.git.changes} uncommitted changes` : ' · clean'}</dd>{/if}
        {#each Object.entries(status.versions) as [k, v] (k)}<dt>{k}</dt><dd class="mono">{v}</dd>{/each}
      </dl>
    {/if}

    <div class="gs-row">
      {#if depsMissing && toolsOk}
        <button class="btn primary" onclick={install} disabled={studio.busy} data-testid="engine-install"><Package size={16} /> Install dependencies</button>
      {/if}
      <button class="btn" onclick={openFolder} disabled={!status.path}><FolderOpen size={16} /> Open folder</button>
      <button class="btn ghost" onclick={() => (showTools = !showTools)}><Wrench size={16} /> Node.js & pnpm</button>
    </div>

    {#if showTools}
      <div class="tools">
        <dl class="gs-kv">
          <dt>Node.js</dt>
          <dd>{#if status.node}<code class="selectable">{status.node.path}</code> · {status.node.version} ({status.node.source}){:else}not found{/if}</dd>
          <dt>pnpm</dt>
          <dd>{#if status.pnpm}<code class="selectable">{status.pnpm.path}</code> · {status.pnpm.version} ({status.pnpm.source}){:else}not found{/if}</dd>
        </dl>
        <p class="hint">Studio looks on PATH and in fnm, nvm-windows, Volta and the Node.js installer folders. Choose a program yourself if it picks the wrong one.</p>
        <div class="gs-row">
          <button class="btn sm" onclick={() => browseTool('node')}>Choose node…</button>
          <button class="btn sm" onclick={() => browseTool('pnpm')}>Choose pnpm…</button>
          <button class="btn sm ghost" onclick={() => resetTool('node')}>Detect node</button>
          <button class="btn sm ghost" onclick={() => resetTool('pnpm')}>Detect pnpm</button>
        </div>
      </div>
    {/if}
  {/if}
  <TaskConsole kinds={['engine-install', 'engine-prebuild']} />
</section>

<style>
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .grow {
    flex: 1;
    min-width: 200px;
  }
  .found {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: var(--s3);
    border: 1px dashed var(--border-strong);
    border-radius: var(--radius-sm);
  }
  .detail {
    color: var(--text-2);
    word-break: break-word;
  }
  .gs-kv dd .badge {
    margin: 0 4px 4px 0;
  }
  .tools {
    display: flex;
    flex-direction: column;
    gap: var(--s3);
    padding: var(--s4);
    background: var(--bg-elevated);
    border-radius: var(--radius);
  }
</style>
