<script lang="ts">
  import { onMount } from 'svelte';
  import { ArrowDownToLine, ArrowUpFromLine, CircleAlert, CircleCheck, ExternalLink, GitBranch, GitCommitHorizontal, Plus, RefreshCw, TriangleAlert, Link2, FolderGit2 } from '@lucide/svelte';
  import type { CommitWarning, GitAccount, GitCommit, GitStatus, GitTarget } from '@shared/git.ts';
  import { isNameWithOwner, isSafeBranch } from '@shared/git.ts';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { router } from '../../lib/router.svelte.ts';
  import { confirm } from '../../lib/studio.svelte.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';
  import { relativeTime } from '../../lib/format.ts';

  let { projectId, projectName, hasFrontend }: { projectId: string; projectName: string; hasFrontend: boolean } = $props();

  let target = $state<GitTarget>('project');
  let account = $state<GitAccount | null>(null);
  let status = $state<GitStatus | null>(null);
  let commits = $state<GitCommit[]>([]);
  let branches = $state<{ current: string | null; local: string[]; remote: string[] } | null>(null);
  let busy = $state(false);
  let selected = $state<Record<string, boolean>>({});
  let message = $state('');
  let warnings = $state<CommitWarning[] | null>(null);
  let newRepo = $state('');
  let linkName = $state('');
  let newBranch = $state('');

  async function load(fetch = false): Promise<void> {
    busy = true;
    try {
      account ??= await unwrap(api.git.account());
      const st = await unwrap(api.git.status(projectId, target, fetch));
      // Selection first: a checkbox bound to an undefined value would write false back.
      const sel: Record<string, boolean> = {};
      for (const f of st.files) sel[f.path] = selected[f.path] ?? !f.conflicted;
      selected = sel;
      status = st;
      if (status.isRepo) {
        commits = await unwrap(api.git.log(projectId, target));
        branches = await unwrap(api.git.branches(projectId, target));
      } else {
        commits = [];
        branches = null;
      }
      warnings = null;
      if (!newRepo) newRepo = projectName.toLowerCase().replace(/[^a-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '');
    } catch (e) {
      toasts.error(errorMessage(e));
    } finally {
      busy = false;
    }
  }
  onMount(() => void load(false));

  async function op(fn: () => Promise<GitStatus | void>, ok?: string): Promise<void> {
    busy = true;
    try {
      const r = await fn();
      if (r) status = r;
      if (ok) toasts.success(ok);
    } catch (e) {
      toasts.error(errorMessage(e));
    } finally {
      busy = false;
    }
    await load(false);
  }

  const chosen = $derived(Object.entries(selected).filter(([, v]) => v).map(([k]) => k));

  async function commit(): Promise<void> {
    if (!chosen.length || !message.trim()) return;
    busy = true;
    try {
      warnings = await unwrap(api.git.checkCommit(projectId, target, chosen));
    } catch (e) {
      toasts.error(errorMessage(e));
      busy = false;
      return;
    }
    busy = false;
    if (warnings.some((w) => w.kind === 'secret')) {
      toasts.error('Some files look like they contain credentials. Untick them before committing.');
      return;
    }
    if (warnings.length) {
      const ok = await confirm({ title: 'Commit with warnings?', message: 'Some files are large:', detail: warnings.map((w) => `${w.path}: ${w.detail}`).join('\n'), confirmLabel: 'Commit anyway' });
      if (!ok) return;
    }
    await op(() => unwrap(api.git.commit(projectId, target, chosen, message, warnings!.length > 0)), `Committed ${chosen.length} file${chosen.length === 1 ? '' : 's'}.`);
    message = '';
  }

  async function push(): Promise<void> {
    if (!status) return;
    const ok = await confirm({
      title: 'Push to GitHub?',
      message: `Push branch “${status.branch}” to ${status.webUrl ?? status.remoteUrl}? Everyone with access to the repository will see these commits.${target === 'engine' ? ' This is the shared engine repository.' : ''}`,
      detail: `${status.ahead || 'All'} commit(s) · never force-pushed`,
      confirmLabel: 'Push',
    });
    if (ok) await op(() => unwrap(api.git.push(projectId, target)), 'Pushed to GitHub.');
  }

  async function pull(): Promise<void> {
    await op(() => unwrap(api.git.pull(projectId, target)), 'Up to date with GitHub.');
  }

  async function createRepo(): Promise<void> {
    const ok = await confirm({ title: 'Create a private repository?', message: `Create the private GitHub repository “${newRepo}” under ${account?.auth.user} and link this game to it? Nothing is uploaded until you push.`, confirmLabel: 'Create repository' });
    if (ok) await op(() => unwrap(api.git.createRepo(projectId, newRepo, `Gremory Studio game: ${projectName}`)), 'Repository created.');
  }

  async function linkRepo(): Promise<void> {
    const ok = await confirm({ title: 'Link this repository?', message: `Link this game to ${linkName}? Make sure it’s the right one: Studio will push this game’s commits there when you choose Push.`, confirmLabel: 'Link' });
    if (ok) await op(() => unwrap(api.git.linkRepo(projectId, linkName)), 'Repository linked.');
  }

  async function switchTo(b: string, create: boolean): Promise<void> {
    await op(() => unwrap(api.git.switchBranch(projectId, target, b, create)), create ? `Created branch ${b}.` : `Switched to ${b}.`);
    newBranch = '';
  }

  const STATE_BADGE: Record<string, string> = {
    'up-to-date': 'ok',
    'local-changes': 'warn',
    unpushed: 'brand',
    'remote-changes': 'warn',
    diverged: 'danger',
    conflict: 'danger',
    'auth-required': 'danger',
    error: 'danger',
    'no-remote': '',
    'no-repo': '',
  };
  const STATE_LABEL: Record<string, string> = {
    'up-to-date': 'Up to date',
    'local-changes': 'Local changes',
    unpushed: 'Unpushed commits',
    'remote-changes': 'Remote changes',
    diverged: 'Diverged',
    conflict: 'Conflict',
    'auth-required': 'Authentication required',
    error: 'Error',
    'no-remote': 'Not linked',
    'no-repo': 'No repository',
  };
</script>

<div class="gs-tabs" role="tablist">
  <button class="gs-tab" class:on={target === 'project'} onclick={() => ((target = 'project'), load())} data-testid="git-target-project"><FolderGit2 size={15} /> Game project</button>
  <button class="gs-tab" class:on={target === 'engine'} onclick={() => ((target = 'engine'), load())} disabled={!hasFrontend} title={hasFrontend ? '' : 'Create the frontend first'} data-testid="git-target-engine"><GitBranch size={15} /> Frontend (engine repo)</button>
</div>

{#if account && (!account.gh.found || !account.auth.loggedIn)}
  <div class="card notice">
    <CircleAlert size={18} />
    <p>{!account.gh.found ? 'Install the GitHub CLI (gh) to create, link and push repositories.' : 'Sign in to GitHub to push and pull.'} Local commits still work.</p>
    <button class="btn sm" onclick={() => router.go({ page: 'settings' })}>Open Settings</button>
  </div>
{/if}

{#if status}
  <section class="card gs-section" data-testid="git-status" data-state={status.state}>
    <header class="head">
      <h2><GitBranch size={18} /> {status.branch ?? (status.isRepo ? 'Detached' : 'Not a repository')}</h2>
      <div class="gs-row">
        <span class="badge {STATE_BADGE[status.state]}" data-testid="git-state">{STATE_LABEL[status.state]}</span>
        <button class="btn icon sm" onclick={() => load(true)} disabled={busy} title="Fetch from GitHub and check again" aria-label="Refresh"><span class:spin={busy}><RefreshCw size={15} /></span></button>
      </div>
    </header>
    <p class="msg">{#if status.state === 'up-to-date'}<CircleCheck size={15} />{:else if ['conflict', 'diverged', 'auth-required', 'error'].includes(status.state)}<TriangleAlert size={15} />{/if} {status.message}</p>
    <dl class="gs-kv">
      <dt>Folder</dt><dd class="mono selectable">{status.dir}{status.scope ? ` (showing ${status.scope} only)` : ''}</dd>
      {#if status.remoteUrl}<dt>GitHub</dt><dd class="mono selectable">{status.remoteUrl}</dd>{/if}
      {#if status.upstream}<dt>Tracking</dt><dd>{status.upstream} · {status.ahead} ahead · {status.behind} behind</dd>{/if}
      {#if status.fetchedAt}<dt>Checked</dt><dd>{relativeTime(status.fetchedAt)}</dd>{/if}
    </dl>

    {#if !status.isRepo && target === 'project'}
      <div class="gs-row"><button class="btn primary" onclick={() => op(() => unwrap(api.git.init(projectId)), 'Repository created.')} disabled={busy} data-testid="git-init"><Plus size={16} /> Start a Git repository</button></div>
    {/if}

    {#if status.isRepo && !status.remoteUrl && target === 'project'}
      <div class="link-box">
        <div class="field">
          <label for="git-new">Create a private GitHub repository</label>
          <div class="gs-row"><input id="git-new" class="input mono" bind:value={newRepo} /><button class="btn primary" onclick={createRepo} disabled={busy || !account?.auth.loggedIn || !/^[A-Za-z0-9._-]{1,100}$/.test(newRepo)}><Plus size={16} /> Create</button></div>
        </div>
        <div class="field">
          <label for="git-link">…or link an existing one (owner/name)</label>
          <div class="gs-row"><input id="git-link" class="input mono" bind:value={linkName} placeholder="gremory-studios/my-game" /><button class="btn" onclick={linkRepo} disabled={busy || !account?.auth.loggedIn || !isNameWithOwner(linkName)}><Link2 size={16} /> Link</button></div>
        </div>
      </div>
    {/if}

    {#if status.isRepo}
      <div class="gs-row">
        <button class="btn" onclick={pull} disabled={busy || !status.upstream} data-testid="git-pull"><ArrowDownToLine size={16} /> Pull</button>
        <button class="btn primary" onclick={push} disabled={busy || !status.remoteUrl || ['conflict', 'diverged', 'remote-changes'].includes(status.state)} data-testid="git-push"><ArrowUpFromLine size={16} /> Push</button>
        {#if status.webUrl}<button class="btn" onclick={() => op(() => unwrap(api.git.openOnGitHub(projectId, target)))}><ExternalLink size={16} /> Open on GitHub</button>{/if}
        {#if branches}
          <select class="input br" value={branches.current ?? ''} onchange={(e) => switchTo(e.currentTarget.value, false)} disabled={busy} aria-label="Branch">
            {#each branches.local as b (b)}<option value={b}>{b}</option>{/each}
          </select>
          <input class="input br mono" placeholder="new-branch" bind:value={newBranch} />
          <button class="btn sm" onclick={() => switchTo(newBranch, true)} disabled={busy || !isSafeBranch(newBranch)}><Plus size={14} /> Branch</button>
        {/if}
      </div>
    {/if}
  </section>

  {#if status.isRepo}
    <section class="card gs-section" data-testid="git-changes">
      <h2><GitCommitHorizontal size={18} /> Changed files ({status.files.length})</h2>
      {#if status.files.length}
        <div class="files">
          {#each status.files as f (f.path)}
            <label class="file" class:conf={f.conflicted}>
              <input type="checkbox" bind:checked={selected[f.path]} disabled={f.conflicted} />
              <span class="badge {f.conflicted ? 'danger' : f.label === 'New' ? 'ok' : f.label === 'Deleted' ? 'warn' : ''}">{f.label}</span>
              <span class="mono path">{f.path}</span>
              {#if f.size !== null && f.size > 10 * 1024 * 1024}<span class="badge warn">{(f.size / 1024 / 1024).toFixed(0)} MB</span>{/if}
            </label>
          {/each}
        </div>
        <div class="gs-row">
          <input class="input grow" placeholder="Describe the change" bind:value={message} data-testid="git-message" />
          <button class="btn primary" onclick={commit} disabled={busy || !chosen.length || !message.trim() || status.state === 'conflict'} data-testid="git-commit">Commit {chosen.length} file{chosen.length === 1 ? '' : 's'}</button>
        </div>
        {#if warnings?.length}
          <ul class="warns">{#each warnings as w (w.path + w.kind)}<li class={w.kind}><TriangleAlert size={14} /> <span class="mono">{w.path}</span>: {w.detail}</li>{/each}</ul>
        {/if}
        <p class="hint">Studio checks the chosen files for credentials (keys, tokens, .env files) and very large files before committing.</p>
      {:else}
        <p class="hint">Nothing to commit.</p>
      {/if}
    </section>

    <section class="card gs-section">
      <h2>Recent commits</h2>
      <ul class="commits">
        {#each commits as c (c.hash)}
          <li><code>{c.short}</code> <span class="subj">{c.subject}</span> <span class="hint">{c.author} · {relativeTime(c.date)}</span></li>
        {:else}
          <li class="hint">No commits yet.</li>
        {/each}
      </ul>
    </section>
  {/if}
{/if}

<style>
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .notice {
    display: flex;
    gap: var(--s3);
    align-items: center;
    padding: var(--s3) var(--s4);
    margin-bottom: var(--s4);
  }
  .notice p {
    flex: 1;
  }
  .msg {
    display: flex;
    gap: 6px;
    align-items: center;
  }
  .link-box {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--s4);
  }
  .link-box .input {
    flex: 1;
  }
  .br {
    width: 160px;
    height: 34px;
  }
  .files {
    max-height: 300px;
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .file {
    display: flex;
    gap: var(--s2);
    align-items: center;
    padding: 4px 6px;
    border-radius: var(--radius-sm);
    font-size: 13px;
  }
  .file:hover {
    background: var(--bg-elevated);
  }
  .file.conf {
    background: var(--danger-soft);
  }
  .path {
    word-break: break-all;
  }
  .grow {
    flex: 1;
  }
  .warns {
    list-style: none;
    margin: 0;
    padding: 0;
    font-size: 13px;
  }
  .warns .secret {
    color: var(--danger);
  }
  .warns .large {
    color: var(--warn);
  }
  .commits {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
  }
  .subj {
    color: var(--text);
  }
</style>
