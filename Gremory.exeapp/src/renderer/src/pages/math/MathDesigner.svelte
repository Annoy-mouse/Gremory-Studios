<script lang="ts">
  import { onMount } from 'svelte';
  import { Bot, Copy, FileText, LoaderCircle, ShieldCheck } from '@lucide/svelte';
  import type { MathProject } from '@shared/math.ts';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';

  let { projectId, project }: { projectId: string; project: MathProject } = $props();

  let request = $state('');
  let brief = $state('');
  let building = $state(false);
  let cli = $state<{ found: boolean; version: string | null } | null>(null);

  onMount(async () => {
    try {
      cli = await unwrap(api.math.claudeCli());
    } catch {
      cli = { found: false, version: null };
    }
  });

  async function build(): Promise<void> {
    building = true;
    try {
      brief = await unwrap(api.math.claudeBrief(projectId, request));
    } catch (err) {
      toasts.error(errorMessage(err));
    } finally {
      building = false;
    }
  }

  async function copy(): Promise<void> {
    try {
      await navigator.clipboard.writeText(brief);
      toasts.success('Brief copied. Paste it into Claude.');
    } catch {
      toasts.error('Couldn’t copy to the clipboard. Select the text and copy it manually.');
    }
  }

  async function openSource(): Promise<void> {
    try {
      await unwrap(api.math.openSource(projectId));
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }
</script>

<div class="grid">
  <section class="card main">
    <div class="title"><span class="ico"><Bot size={20} /></span><h3>Describe what you want</h3></div>
    <textarea
      class="input area"
      placeholder="e.g. Make this a 6×4 ways game with tumbling reels, free spins with multiplying wilds, 96.5% RTP, high volatility and a 20,000× max win."
      bind:value={request}
      maxlength="4000"
      data-testid="designer-request"
    ></textarea>
    <button class="btn primary" onclick={build} disabled={building} data-testid="designer-build">
      {#if building}<span class="spin"><LoaderCircle size={15} /></span>{:else}<FileText size={15} />{/if} Prepare brief for Claude
    </button>

    {#if brief}
      <div class="brief-head">
        <span class="label">Brief: current configuration, your targets and real measured results</span>
        <button class="btn sm" onclick={copy} data-testid="designer-copy"><Copy size={14} /> Copy</button>
      </div>
      <pre class="brief selectable" data-testid="designer-brief">{brief}</pre>
      <ol class="flow">
        <li>Paste the brief into Claude and review the proposed changes.</li>
        <li>Apply the changes you approve to the game files (<button class="link" onclick={openSource}>open math/game/{project.gameId}</button>). Studio keeps them separate from the SDK.</li>
        <li>Back in Studio: Mechanics → Reload, then run a simulation. Only Studio’s measured results count.</li>
        <li>Use Git on the game folder to accept or revert a change.</li>
      </ol>
    {/if}
  </section>

  <aside class="card side">
    <h3>How this works today</h3>
    <p>
      For now Claude is used through a <strong>copy-to-Claude workflow</strong>. Studio prepares an accurate brief from the SDK configuration
      and your latest real results; you paste it into Claude.
    </p>
    <p class="status">
      Claude Code CLI on this computer:
      {#if cli === null}<span class="spin"><LoaderCircle size={13} /></span>{:else if cli.found}<span class="badge ok">found · {cli.version}</span>{:else}<span class="badge">not found</span>{/if}
    </p>
    <p class="hint">
      Direct, in-app changes by Claude (an isolated workspace, an approve/reject diff, then automatic simulation) are planned next. They will use
      Claude Code with its own sign-in, so no API keys are stored in Studio.
    </p>
    <div class="rule">
      <ShieldCheck size={16} />
      <span>Claude never supplies RTPs or probabilities in Studio. Every number shown comes from SDK output or Studio’s calculations over it, and only validation can mark maths as ready.</span>
    </div>
  </aside>
</div>

<style>
  .grid {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 340px;
    gap: var(--s4);
    align-items: start;
  }
  .card {
    padding: var(--s5) var(--s6);
    display: flex;
    flex-direction: column;
    gap: var(--s3);
  }
  .title {
    display: flex;
    align-items: center;
    gap: var(--s3);
  }
  .ico {
    width: 36px;
    height: 36px;
    border-radius: 10px;
    display: grid;
    place-items: center;
    background: var(--brand-soft);
    color: var(--brand);
  }
  .area {
    height: 110px;
    padding: var(--s3);
    resize: vertical;
    line-height: 1.5;
  }
  .main > .btn {
    align-self: flex-start;
  }
  .brief-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: var(--s2);
  }
  .brief {
    margin: 0;
    max-height: 420px;
    overflow: auto;
    padding: var(--s3);
    background: #08090c;
    border-radius: var(--radius-sm);
    font-size: 11.5px;
    color: var(--text-2);
    white-space: pre-wrap;
  }
  .flow {
    margin: 0;
    padding-left: 20px;
    display: flex;
    flex-direction: column;
    gap: 4px;
    color: var(--text-2);
    font-size: 13px;
  }
  .side p {
    color: var(--text-2);
    font-size: 13px;
  }
  .status {
    display: flex;
    align-items: center;
    gap: var(--s2);
    flex-wrap: wrap;
  }
  .rule {
    display: flex;
    gap: var(--s2);
    padding: var(--s3);
    border-radius: var(--radius);
    background: rgba(62, 207, 142, 0.07);
    border: 1px solid rgba(62, 207, 142, 0.25);
    font-size: 12.5px;
    color: var(--text-2);
  }
  .rule :global(svg) {
    color: var(--ok);
    flex-shrink: 0;
    margin-top: 2px;
  }
  .link {
    background: none;
    border: 0;
    padding: 0;
    color: var(--brand);
    cursor: pointer;
    font: inherit;
    text-decoration: underline;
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
