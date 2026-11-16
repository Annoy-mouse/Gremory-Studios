<script lang="ts">
  import { ExternalLink, FolderOpen, Keyboard, Plus } from '@lucide/svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import { api, errorMessage, unwrap } from '../lib/api.ts';
  import { appInfo } from '../lib/stores.svelte.ts';
  import { router } from '../lib/router.svelte.ts';
  import { toasts } from '../lib/toasts.svelte.ts';

  async function open(url: string): Promise<void> {
    try {
      await unwrap(api.system.openExternal(url));
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }
  async function openData(): Promise<void> {
    try {
      await unwrap(api.system.openDataFolder());
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

  const SHORTCUTS = [
    ['Ctrl + N', 'Create a new game'],
    ['Ctrl + B', 'Collapse or expand the sidebar'],
    ['Ctrl + 1', 'Dashboard'],
    ['Ctrl + 2', 'My Games'],
    ['Ctrl + ,', 'Settings'],
    ['Enter', 'Next step in the Create Game wizard'],
    ['Esc', 'Close a dialog'],
  ];

  const LINKS = [
    ['Gremory Engine on GitHub', 'https://github.com/XAkenoX/gremory-engine'],
    ['Svelte documentation', 'https://svelte.dev/docs'],
    ['PixiJS documentation', 'https://pixijs.com/'],
    ['GSAP documentation', 'https://gsap.com/docs/'],
    ['Electron documentation', 'https://www.electronjs.org/docs'],
  ];
</script>

<div class="page">
  <div class="page-inner narrow fade-in">
    <PageHeader title="Help & Docs" subtitle="Everything you need to get going with Gremory Studio." />

    <section class="card block">
      <h2>Getting started</h2>
      <ol class="steps">
        <li><strong>Create a game.</strong> Click <em>Create Game</em> and follow the six steps: name, game type, reels, theme, location and review.</li>
        <li><strong>Find it again.</strong> Every game appears on the Dashboard and in <em>My Games</em>, even after you restart Studio.</li>
        <li><strong>Manage it.</strong> Open a game to see its configuration, rename it, show it in Explorer or remove it.</li>
        <li><strong>Share it.</strong> A game is a normal folder. Copy it or put it in Git, then teammates can add it with <em>Open existing</em>.</li>
      </ol>
      <button class="btn primary" onclick={() => router.go({ page: 'create' })}><Plus size={16} /> Create a game</button>
    </section>

    <section class="card block">
      <h2>What works today</h2>
      <p>One game, one identifier: the project id in <code>gremory.project.json</code> is also written into the frontend’s <code>gremory.game.json</code>, and <code>gremory.links.json</code> records its engine app, GitHub repository and animations.</p>
      <ul class="plain">
        <li>✓ Create, open, rename and remove game projects (the wizard can also set up maths, the frontend and a repository)</li>
        <li>✓ Math Studio: connect the Stake Engine Math SDK, run real simulations and optimisation, analyse results, validate and save publish files</li>
        <li>✓ Frontend (game → Frontend): create the game’s app in the Gremory Engine from the Ways, Lines, Cluster or Scatter template, build it with Turborepo and save the build</li>
        <li>✓ Preview and Storybook: run the game’s Storybook inside Studio; book stories replay recorded Math SDK outcomes (development data, not live RGS responses)</li>
        <li>✓ Animation Studio: PixiJS canvas and GSAP timeline, presets, sprite-sheet baking from real rendered frames, Add to game</li>
        <li>✓ GitHub (game → GitHub): sign in with the GitHub CLI, create or link a private repository, commit, push and pull, with secret and large-file checks</li>
        <li>○ Visual maths editor, in-app Claude edits, Asset Library, Sound Studio and live RGS testing are coming</li>
      </ul>
    </section>

    <section class="card block">
      <h2>Where your files live</h2>
      <dl>
        <div><dt>Each game</dt><dd>Its own folder, wherever you chose in the wizard. It contains <code>gremory.project.json</code>, <code>gremory.links.json</code>, a README, <code>math/</code>, <code>animations/</code> and the asset folders. The frontend lives in the engine at <code>apps/&lt;game&gt;</code>.</dd></div>
        {#if appInfo.value}
          <div><dt>Default location</dt><dd class="mono selectable">{appInfo.value.paths.defaultProjects}</dd></div>
          <div><dt>Project list</dt><dd class="mono selectable">{appInfo.value.paths.registry}</dd></div>
          <div><dt>Settings</dt><dd class="mono selectable">{appInfo.value.paths.settings}</dd></div>
        {/if}
      </dl>
      <p class="hint">Removing a game with “Also delete the project folder” moves it to the Recycle Bin. Studio never permanently deletes your files.</p>
      <button class="btn" onclick={openData}><FolderOpen size={16} /> Open app data folder</button>
    </section>

    <section class="card block">
      <h2><Keyboard size={18} /> Keyboard shortcuts</h2>
      <dl class="keys">
        {#each SHORTCUTS as [k, d] (k)}<div><dt><kbd>{k}</kbd></dt><dd>{d}</dd></div>{/each}
      </dl>
    </section>

    <section class="card block">
      <h2>Documentation</h2>
      <ul class="links">
        {#each LINKS as [label, url] (url)}
          <li><button class="btn ghost sm" onclick={() => open(url)}>{label} <ExternalLink size={13} /></button></li>
        {/each}
      </ul>
    </section>
  </div>
</div>

<style>
  .narrow {
    max-width: 820px;
  }
  .block {
    padding: var(--s6);
    margin-bottom: var(--s5);
    display: flex;
    flex-direction: column;
    gap: var(--s3);
    color: var(--text-2);
  }
  .block h2 {
    color: var(--text);
    display: flex;
    align-items: center;
    gap: var(--s2);
  }
  .block > .btn {
    align-self: flex-start;
    margin-top: var(--s2);
  }
  .steps {
    margin: 0;
    padding-left: 20px;
    display: flex;
    flex-direction: column;
    gap: var(--s2);
  }
  .steps strong {
    color: var(--text);
  }
  .plain,
  .links {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .links .btn {
    margin-left: -12px;
    color: var(--text);
  }
  dl {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: var(--s2);
  }
  dl div {
    display: grid;
    grid-template-columns: 140px 1fr;
    gap: var(--s3);
  }
  dt {
    color: var(--text-3);
  }
  dd {
    margin: 0;
    word-break: break-word;
  }
  kbd {
    font-family: var(--font-mono);
    font-size: 12px;
    padding: 2px 8px;
    border-radius: 5px;
    background: var(--surface-3);
    border: 1px solid var(--border-strong);
    border-bottom-width: 2px;
    color: var(--text);
  }
</style>
