<script lang="ts">
  import { onMount } from 'svelte';
  import { Activity, RefreshCw } from '@lucide/svelte';
  import type { IntegrationState } from '@shared/engine.ts';
  import { api, unwrap } from '../../lib/api.ts';
  import { studio } from '../../lib/studio.svelte.ts';
  import HealthBadge from './HealthBadge.svelte';

  interface Row {
    id: string;
    name: string;
    state: IntegrationState;
    detail: string;
  }
  let rows = $state<Row[]>([]);
  let busy = $state(false);

  async function load(): Promise<void> {
    busy = true;
    const out: Row[] = [];
    const engine = await unwrap(api.engine.status(false)).catch(() => null);
    const engineState: IntegrationState = engine ? engine.state : 'error';
    out.push({ id: 'engine', name: 'Gremory Engine', state: engineState, detail: engine?.path ? engine.path : 'Not connected' });
    out.push({
      id: 'web-sdk',
      name: 'Stake Web SDK frontends',
      state: !engine?.path ? 'not-configured' : engine.templates.length ? (engineState === 'running' ? 'running' : engineState) : 'configuration-required',
      detail: engine?.templates.length ? `Templates: ${engine.templates.map((t) => t.mechanic).join(', ')}` : 'No templates found',
    });
    const sbRunning = studio.storybooks.filter((s) => s.status === 'running' || s.status === 'starting');
    const sbError = studio.storybooks.some((s) => s.status === 'error');
    out.push({
      id: 'storybook',
      name: 'Storybook',
      state: sbRunning.length ? 'running' : sbError ? 'error' : engine?.state === 'ready' || engine?.state === 'running' ? 'ready' : engine?.path ? 'configuration-required' : 'not-configured',
      detail: sbRunning.length ? sbRunning.map((s) => `${s.app} on port ${s.port}`).join(', ') : 'Starts per game on a free port',
    });
    out.push({ id: 'pixi', name: 'PixiJS & GSAP (Animation Studio)', state: 'ready', detail: 'Built into Studio (PixiJS 8.8.1, GSAP 3.15.1, the engine’s versions)' });
    const gh = await unwrap(api.git.account()).catch(() => null);
    out.push({
      id: 'github',
      name: 'GitHub',
      state: !gh ? 'error' : !gh.git.found || !gh.gh.found ? 'configuration-required' : gh.auth.loggedIn ? 'connected' : 'not-configured',
      detail: gh?.auth.loggedIn ? `Signed in as ${gh.auth.user}` : (gh?.auth.detail ?? 'Unavailable'),
    });
    const m = await unwrap(api.math.connection(false)).catch(() => null);
    out.push({ id: 'math', name: 'Stake Math SDK', state: !m?.sdkPath ? 'not-configured' : m.overall === 'ok' ? 'ready' : m.overall === 'error' ? 'error' : 'configuration-required', detail: m?.sdkPath ?? 'Not connected' });
    rows = out;
    busy = false;
  }
  onMount(load);
</script>

<section class="card gs-section" data-testid="integration-health">
  <header class="head">
    <h2><Activity size={18} /> Integration health</h2>
    <button class="btn icon" onclick={load} disabled={busy} aria-label="Check all again"><span class:spin={busy}><RefreshCw size={16} /></span></button>
  </header>
  <ul>
    {#each rows as r (r.id)}
      <li data-integration={r.id}>
        <div>
          <strong>{r.name}</strong>
          <p class="hint selectable">{r.detail}</p>
        </div>
        <HealthBadge state={r.state} />
      </li>
    {/each}
  </ul>
</section>

<style>
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
  }
  li {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: var(--s4);
    padding: var(--s3) 0;
  }
  li + li {
    border-top: 1px solid var(--border);
  }
  li p {
    margin-top: 2px;
    word-break: break-all;
  }
</style>
