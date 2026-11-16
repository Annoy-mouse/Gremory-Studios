<script lang="ts">
  import { FolderOpen, LoaderCircle, RefreshCw, Save } from '@lucide/svelte';
  import type { MathProject } from '@shared/math.ts';
  import Term from '../../components/Term.svelte';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';
  import { pct, xMult } from '../../lib/mathFormat.ts';
  import { relativeTime } from '../../lib/format.ts';

  let { projectId, project, advanced, onChange }: { projectId: string; project: MathProject; advanced: boolean; onChange: (p: MathProject) => void } = $props();

  let loading = $state(false);
  let error = $state<string | null>(null);
  let saving = $state(false);
  // svelte-ignore state_referenced_locally
  let rtpTargets = $state<Record<string, string>>(Object.fromEntries(Object.entries(project.targets.rtpByMode).map(([k, v]) => [k, v === null ? '' : String(+(v * 100).toFixed(3))])));
  // svelte-ignore state_referenced_locally
  let maxWin = $state(project.targets.maxWinX === null ? '' : String(project.targets.maxWinX));
  // svelte-ignore state_referenced_locally
  let hitRate = $state(project.targets.hitRate === null ? '' : String(project.targets.hitRate));
  // svelte-ignore state_referenced_locally
  let notes = $state(project.targets.notes);

  const d = $derived(project.description);

  async function reload(): Promise<void> {
    loading = true;
    error = null;
    try {
      const p = await unwrap(api.math.describe(projectId));
      onChange(p);
      for (const bm of p.description?.betModes ?? []) if (!(bm.name in rtpTargets)) rtpTargets[bm.name] = '';
      toasts.success('Configuration reloaded from the game files.');
    } catch (err) {
      error = errorMessage(err);
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    if (!project.description && !loading && !error) void reload();
  });

  // Plain-language warnings about targets that can't all be met. Based on configured values only.
  const warnings = $derived.by(() => {
    const w: string[] = [];
    for (const bm of d?.betModes ?? []) {
      const t = Number(rtpTargets[bm.name]);
      if (rtpTargets[bm.name] && Number.isFinite(t)) {
        if (t > 100) w.push(`${bm.name}: an RTP above 100% would pay out more than it takes.`);
        if (Math.abs(t / 100 - bm.rtp) > 0.00001) w.push(`${bm.name}: target ${t}% differs from the RTP configured in game_config.py (${pct(bm.rtp, 3)}). The optimiser aims for the configured value.`);
      }
      if (maxWin && Number(maxWin) > bm.wincap) w.push(`${bm.name}: target max win ${Number(maxWin).toLocaleString('en-GB')}× is above the configured cap ${bm.wincap.toLocaleString('en-GB')}×, so it can’t be reached.`);
    }
    return w;
  });

  async function saveTargets(): Promise<void> {
    saving = true;
    try {
      const p = await unwrap(
        api.math.setTargets(projectId, {
          rtpByMode: Object.fromEntries(Object.entries(rtpTargets).map(([k, v]) => [k, v === '' ? null : Number(v) / 100])),
          maxWinX: maxWin === '' ? null : Number(maxWin),
          hitRate: hitRate === '' ? null : Number(hitRate),
          notes,
        }),
      );
      onChange(p);
      toasts.success('Targets saved.');
    } catch (err) {
      toasts.error(errorMessage(err));
    } finally {
      saving = false;
    }
  }

  async function openFiles(): Promise<void> {
    try {
      await unwrap(api.math.openSource(projectId));
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

  const symbols = $derived([...new Set((d?.paytable ?? []).map((p) => p.symbol))]);
  const kinds = $derived([...new Set((d?.paytable ?? []).map((p) => String(p.kind)))].sort((a, b) => Number(b) - Number(a)));
  const pay = (sym: string, kind: string) => d?.paytable.find((p) => p.symbol === sym && String(p.kind) === kind)?.pay;
</script>

<div class="bar">
  <p class="hint">
    Read from <code>math/game/{project.gameId}/game_config.py</code> by the SDK{project.describedAt ? ` · loaded ${relativeTime(project.describedAt)}` : ''}.
  </p>
  <div class="actions">
    <button class="btn" onclick={openFiles}><FolderOpen size={15} /> Open game files</button>
    <button class="btn" onclick={reload} disabled={loading} data-testid="math-reload">
      {#if loading}<span class="spin"><LoaderCircle size={15} /></span>{:else}<RefreshCw size={15} />{/if} Reload
    </button>
  </div>
</div>

{#if error}<div class="card err"><p class="error-text selectable">{error}</p></div>{/if}

<div class="notice">
  <strong>Visual editing is coming next.</strong> Reels, symbols, paytables and bonus features will be editable here once each mechanic has a
  tested template (Milestone D). For now this page shows the real configuration, and you change it in the game files. Reload afterwards.
</div>

{#if d}
  <div class="grid">
    <section class="card">
      <h3>Overview</h3>
      <dl>
        <div><dt>Game id</dt><dd class="mono">{d.gameId}</dd></div>
        <div><dt>Win type</dt><dd>{d.winType ?? '—'}</dd></div>
        <div><dt>Reels × rows</dt><dd>{d.numReels ?? '—'} × {Array.isArray(d.numRows) ? d.numRows.join(', ') : String(d.numRows ?? '—')}</dd></div>
        <div><dt>Configured RTP</dt><dd>{pct(d.rtp, 3)}</dd></div>
        <div><dt><Term term="wincap">Win cap</Term></dt><dd>{xMult(d.wincap)}</dd></div>
        <div><dt>Reel sets</dt><dd>{d.reelSets.join(', ') || '—'}</dd></div>
        <div><dt>Special symbols</dt><dd>{Object.entries(d.specialSymbols).filter(([, v]) => v.length).map(([k, v]) => `${k}: ${v.join(', ')}`).join(' · ') || '—'}</dd></div>
      </dl>
    </section>

    <section class="card">
      <h3>Free spin triggers</h3>
      {#if Object.keys(d.freespinTriggers).length}
        {#each Object.entries(d.freespinTriggers) as [gt, map] (gt)}
          <p class="label">{gt}</p>
          <div class="chips">{#each Object.entries(map) as [n, spins] (n)}<span class="badge">{n} scatters → {spins} spins</span>{/each}</div>
        {/each}
      {:else}<p class="hint">None configured.</p>{/if}
    </section>
  </div>

  <section class="card">
    <h3>Bet modes and simulation criteria</h3>
    <table>
      <thead><tr><th>Mode</th><th>Cost</th><th>RTP</th><th>Win cap</th><th>Flags</th><th><Term term="criteria">Criteria (share of simulations)</Term></th></tr></thead>
      <tbody>
        {#each d.betModes as bm (bm.name)}
          <tr>
            <td class="mono">{bm.name}</td>
            <td>{xMult(bm.cost)}</td>
            <td>{pct(bm.rtp, 3)}</td>
            <td>{xMult(bm.wincap)}</td>
            <td>{[bm.isBuyBonus && 'bonus buy', bm.isFeature && 'feature', bm.autoCloseDisabled && 'no auto-close'].filter(Boolean).join(', ') || '—'}</td>
            <td>{bm.distributions.map((x) => `${x.criteria} ${x.quota !== null ? pct(x.quota, 1) : ''}${x.fixedAmount ? ` (${x.fixedAmount} fixed)` : ''}`).join(' · ')}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>

  {#if symbols.length}
    <section class="card">
      <h3>Paytable</h3>
      <p class="hint">Payout in multiples of the base bet, by number of matching symbols.</p>
      <div class="pt-wrap">
        <table class="pt">
          <thead><tr><th>Symbol</th>{#each kinds as k (k)}<th>{k}</th>{/each}</tr></thead>
          <tbody>
            {#each symbols as s (s)}
              <tr><td class="mono">{s}</td>{#each kinds as k (k)}<td>{pay(s, k) ?? ''}</td>{/each}</tr>
            {/each}
          </tbody>
        </table>
      </div>
    </section>
  {/if}

  {#if advanced}
    <section class="card">
      <h3>Optimisation parameters (game_optimization.py)</h3>
      {#if d.optimizationError}<p class="error-text">{d.optimizationError}</p>{/if}
      <pre class="code">{JSON.stringify(d.optimization, null, 2)}</pre>
    </section>
  {/if}
{/if}

<section class="card targets">
  <h3>Your targets</h3>
  <p class="hint">Targets are what you want. They don’t change the game: the configured values above and the simulation results are shown separately everywhere.</p>
  <div class="tg">
    {#each Object.keys(rtpTargets) as m (m)}
      <label class="field"><span class="label">Target RTP · {m} (%)</span><input class="input" type="number" step="0.01" min="50" max="100" bind:value={rtpTargets[m]} /></label>
    {/each}
    <label class="field"><span class="label">Max win (× base bet)</span><input class="input" type="number" min="1" bind:value={maxWin} /></label>
    <label class="field"><span class="label">Hit rate (1 in N)</span><input class="input" type="number" step="0.01" min="1" bind:value={hitRate} /></label>
  </div>
  <label class="field"><span class="label">Notes (volatility, feature frequency, payout shape…)</span><textarea class="input area" bind:value={notes} maxlength="4000"></textarea></label>
  {#if warnings.length}
    <ul class="warns">{#each warnings as w (w)}<li>{w}</li>{/each}</ul>
  {/if}
  <button class="btn primary" onclick={saveTargets} disabled={saving}><Save size={15} /> Save targets</button>
</section>

<style>
  .bar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: var(--s4);
  }
  .actions {
    display: flex;
    gap: var(--s2);
  }
  .notice {
    padding: var(--s3) var(--s4);
    border-radius: var(--radius);
    border: 1px dashed var(--border-strong);
    color: var(--text-2);
    font-size: 13px;
    margin-bottom: var(--s4);
  }
  .grid {
    display: grid;
    grid-template-columns: 1.3fr 1fr;
    gap: var(--s4);
    margin-bottom: var(--s4);
  }
  .card {
    padding: var(--s5) var(--s6);
    margin-bottom: var(--s4);
  }
  .grid .card {
    margin-bottom: 0;
  }
  .err {
    border-color: var(--danger);
    white-space: pre-wrap;
  }
  h3 {
    margin-bottom: var(--s3);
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
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin: 4px 0 var(--s3);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    font-size: 13px;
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
  .pt-wrap {
    overflow-x: auto;
  }
  .pt {
    width: auto;
    min-width: 360px;
    font-variant-numeric: tabular-nums;
  }
  .pt td,
  .pt th {
    text-align: right;
    padding: 5px 14px;
  }
  .pt td:first-child,
  .pt th:first-child {
    text-align: left;
  }
  .code {
    margin: 0;
    max-height: 420px;
    overflow: auto;
    padding: var(--s3);
    background: #08090c;
    border-radius: var(--radius-sm);
    font-size: 11.5px;
    color: var(--text-2);
    user-select: text;
  }
  .targets {
    display: flex;
    flex-direction: column;
    gap: var(--s3);
  }
  .tg {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: var(--s3);
  }
  .area {
    height: 80px;
    padding: var(--s2) var(--s3);
    resize: vertical;
  }
  .warns {
    margin: 0;
    padding: var(--s3) var(--s3) var(--s3) var(--s6);
    border-radius: var(--radius);
    background: rgba(240, 180, 41, 0.08);
    color: var(--warn);
    font-size: 13px;
  }
  .targets .btn {
    align-self: flex-start;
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
