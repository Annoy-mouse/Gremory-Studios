<script lang="ts">
  import { onMount } from 'svelte';
  import { CircleCheck, CircleAlert, Copy, Download, ExternalLink, GitBranch, LogIn, LogOut, RefreshCw } from '@lucide/svelte';
  import type { GitAccount, GitRepoSummary } from '@shared/git.ts';
  import { api, errorMessage, unwrap } from '../../lib/api.ts';
  import { confirm, studio } from '../../lib/studio.svelte.ts';
  import { projects } from '../../lib/stores.svelte.ts';
  import { toasts } from '../../lib/toasts.svelte.ts';
  import HealthBadge from './HealthBadge.svelte';

  let account = $state<GitAccount | null>(null);
  let busy = $state(false);
  let code = $state<string | null>(null);
  let repos = $state<GitRepoSummary[] | null>(null);
  let filter = $state('');

  async function load(): Promise<void> {
    busy = true;
    try {
      account = await unwrap(api.git.account());
      if (account.auth.loggedIn) code = null;
    } catch (e) {
      toasts.error(errorMessage(e));
    } finally {
      busy = false;
    }
  }
  onMount(load);

  let seen = studio.githubTick;
  $effect(() => {
    if (studio.githubTick !== seen) {
      seen = studio.githubTick;
      void load();
    }
  });

  async function login(): Promise<void> {
    busy = true;
    try {
      const r = await unwrap(api.git.login());
      code = r.code;
      if (!r.code) toasts.error('GitHub didn’t give a sign-in code. Check that the GitHub CLI works, then try again.');
    } catch (e) {
      toasts.error(errorMessage(e));
    } finally {
      busy = false;
    }
  }

  async function logout(): Promise<void> {
    if (!(await confirm({ title: 'Disconnect GitHub?', message: `Sign ${account?.auth.user ?? 'this account'} out of the GitHub CLI on this computer? Other tools that use gh will be signed out too.`, confirmLabel: 'Disconnect', danger: true }))) return;
    busy = true;
    try {
      account = await unwrap(api.git.logout());
      repos = null;
    } catch (e) {
      toasts.error(errorMessage(e));
    } finally {
      busy = false;
    }
  }

  async function listRepos(): Promise<void> {
    busy = true;
    try {
      repos = await unwrap(api.git.repos());
    } catch (e) {
      toasts.error(errorMessage(e));
    } finally {
      busy = false;
    }
  }

  async function clone(r: GitRepoSummary): Promise<void> {
    busy = true;
    try {
      const res = await unwrap(api.git.clone(r.nameWithOwner));
      if (res) {
        toasts.success(res.imported ? `Cloned and added ${r.nameWithOwner} to My Games.` : `Cloned to ${res.path}.`);
        if (res.imported) await projects.refresh();
      }
    } catch (e) {
      toasts.error(errorMessage(e));
    } finally {
      busy = false;
    }
  }

  const shown = $derived((repos ?? []).filter((r) => r.nameWithOwner.toLowerCase().includes(filter.toLowerCase())));
  const health = $derived(!account ? 'not-configured' : !account.gh.found || !account.git.found ? 'configuration-required' : account.auth.loggedIn ? 'connected' : 'not-configured');
</script>

<section class="card gs-section" data-testid="github-settings">
  <header class="head">
    <h2><GitBranch size={18} /> GitHub</h2>
    <HealthBadge state={health} />
  </header>
  <p class="hint">Studio uses Git and the GitHub CLI (<code>gh</code>). Your sign-in stays in the system’s credential store; Studio never sees or saves a token.</p>

  {#if account}
    <ul class="gs-checks">
      <li><span class={account.git.found ? 'ok' : 'error'}>{#if account.git.found}<CircleCheck size={16} />{:else}<CircleAlert size={16} />{/if}</span><strong>Git</strong><span>{account.git.version ?? 'Not installed (git-scm.com)'}</span></li>
      <li><span class={account.gh.found ? 'ok' : 'error'}>{#if account.gh.found}<CircleCheck size={16} />{:else}<CircleAlert size={16} />{/if}</span><strong>GitHub CLI</strong><span>{account.gh.version ?? 'Not installed. Get it from cli.github.com'}</span></li>
      <li><span class={account.auth.loggedIn ? 'ok' : 'warning'}>{#if account.auth.loggedIn}<CircleCheck size={16} />{:else}<CircleAlert size={16} />{/if}</span><strong>Account</strong><span data-testid="github-user">{account.auth.loggedIn ? `${account.auth.user}${account.auth.scopes ? ` · scopes: ${account.auth.scopes}` : ''}` : account.auth.detail}</span></li>
    </ul>

    {#if code}
      <div class="code card">
        <p>Enter this code on GitHub to finish signing in:</p>
        <div class="gs-row">
          <strong class="mono big selectable" data-testid="github-code">{code}</strong>
          <button class="btn sm" onclick={() => navigator.clipboard.writeText(code ?? '').then(() => toasts.success('Copied.'))}><Copy size={14} /> Copy</button>
          <button class="btn sm" onclick={() => api.system.openExternal('https://github.com/login/device')}><ExternalLink size={14} /> Open github.com/login/device</button>
        </div>
        <p class="hint">Studio updates this page when GitHub confirms.</p>
      </div>
    {/if}

    <div class="gs-row">
      {#if !account.auth.loggedIn}
        <button class="btn primary" onclick={login} disabled={busy || !account.gh.found} data-testid="github-login"><LogIn size={16} /> Connect GitHub</button>
      {:else}
        <button class="btn" onclick={listRepos} disabled={busy} data-testid="github-repos">Repositories…</button>
        <button class="btn ghost" onclick={logout} disabled={busy}><LogOut size={16} /> Disconnect</button>
      {/if}
      <button class="btn icon" onclick={load} disabled={busy} title="Check again" aria-label="Check GitHub again"><span class:spin={busy}><RefreshCw size={16} /></span></button>
    </div>

    {#if repos}
      <input class="input" placeholder="Filter repositories" bind:value={filter} />
      <ul class="repos">
        {#each shown as r (r.nameWithOwner)}
          <li>
            <div>
              <strong>{r.nameWithOwner}</strong> <span class="badge">{r.visibility.toLowerCase()}</span>
              {#if r.description}<p class="hint">{r.description}</p>{/if}
            </div>
            <div class="gs-row">
              <button class="btn sm ghost" onclick={() => api.system.openExternal(r.url)} title="Open on GitHub"><ExternalLink size={14} /></button>
              <button class="btn sm" onclick={() => clone(r)} disabled={busy}><Download size={14} /> Clone…</button>
            </div>
          </li>
        {:else}
          <li class="hint">No repositories match.</li>
        {/each}
      </ul>
    {/if}
  {/if}
</section>

<style>
  .head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .code {
    padding: var(--s4);
    display: flex;
    flex-direction: column;
    gap: var(--s2);
    border-color: var(--brand);
  }
  .big {
    font-size: 22px;
    letter-spacing: 0.1em;
  }
  .repos {
    list-style: none;
    margin: 0;
    padding: 0;
    max-height: 340px;
    overflow: auto;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .repos li {
    display: flex;
    justify-content: space-between;
    gap: var(--s3);
    padding: var(--s2) var(--s3);
    border-radius: var(--radius-sm);
    background: var(--bg-elevated);
  }
</style>
