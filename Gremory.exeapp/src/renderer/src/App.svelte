<script lang="ts">
  import { onMount } from 'svelte';
  import Sidebar from './components/Sidebar.svelte';
  import Toasts from './components/Toasts.svelte';
  import ProjectDialogs from './components/ProjectDialogs.svelte';
  import Dashboard from './pages/Dashboard.svelte';
  import MyGames from './pages/MyGames.svelte';
  import CreateGame from './pages/CreateGame.svelte';
  import ProjectView from './pages/ProjectView.svelte';
  import ThemeLibrary from './pages/ThemeLibrary.svelte';
  import Settings from './pages/Settings.svelte';
  import Help from './pages/Help.svelte';
  import ComingSoon from './pages/ComingSoon.svelte';
  import MathStudio from './pages/MathStudio.svelte';
  import { math } from './lib/math.svelte.ts';
  import { studio } from './lib/studio.svelte.ts';
  import ConfirmDialog from './components/ConfirmDialog.svelte';
  import AnimationStudio from './pages/AnimationStudio.svelte';
  import StorybookPage from './pages/StorybookPage.svelte';
  import { router } from './lib/router.svelte.ts';
  import { appInfo, projects, settings } from './lib/stores.svelte.ts';
  import { errorMessage } from './lib/api.ts';
  import { toasts } from './lib/toasts.svelte.ts';

  let ready = $state(false);
  let fatal = $state<string | null>(null);
  let sidebar: Sidebar | undefined = $state();

  onMount(async () => {
    try {
      await Promise.all([settings.load(), appInfo.load()]);
      ready = true;
      void math.init();
      void studio.init();
      await projects.refresh();
    } catch (err) {
      fatal = errorMessage(err);
    }
  });

  function routeKey(r: typeof router.current): string {
    if (r.page === 'project') return `project:${r.id}:${r.tab ?? ''}`;
    if (r.page === 'animation') return `animation:${r.projectId ?? ''}:${r.animationId ?? ''}`;
    if (r.page === 'testing') return `testing:${r.app ?? ''}`;
    if (r.page === 'math') return `math:${r.projectId ?? ''}:${r.tab ?? ''}:${r.runId ?? ''}`;
    return r.page;
  }

  function onkeydown(e: KeyboardEvent): void {
    if (!e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (k === 'n') router.go({ page: 'create' });
    else if (k === 'b') void sidebar?.toggle();
    else if (k === '1') router.go({ page: 'dashboard' });
    else if (k === '2') router.go({ page: 'games' });
    else if (k === ',') router.go({ page: 'settings' });
    else return;
    e.preventDefault();
  }

  // Surface unexpected renderer errors instead of failing silently.
  function onerror(e: Event): void {
    toasts.error(`Unexpected error: ${(e as ErrorEvent).message ?? 'unknown'}`);
  }
  function onunhandledrejection(e: PromiseRejectionEvent): void {
    toasts.error(`Unexpected error: ${errorMessage(e.reason)}`);
  }
</script>

<svelte:window {onkeydown} {onerror} {onunhandledrejection} />

{#if fatal}
  <div class="fatal" role="alert">
    <h1>Gremory Studio couldn’t start</h1>
    <p class="selectable">{fatal}</p>
    <button class="btn primary" onclick={() => location.reload()}>Try again</button>
  </div>
{:else if ready}
  <div class="shell">
    <Sidebar bind:this={sidebar} />
    <main>
      {#key routeKey(router.current)}
        {@const r = router.current}
        {#if r.page === 'dashboard'}
          <Dashboard />
        {:else if r.page === 'games'}
          <MyGames />
        {:else if r.page === 'create'}
          <CreateGame initialThemeId={r.themePresetId} />
        {:else if r.page === 'project'}
          <ProjectView id={r.id} tab={r.tab} />
        {:else if r.page === 'animation'}
          <AnimationStudio projectId={r.projectId} animationId={r.animationId} />
        {:else if r.page === 'testing'}
          <StorybookPage app={r.app} />
        {:else if r.page === 'math'}
          <MathStudio projectId={r.projectId} tab={r.tab} runId={r.runId} />
        {:else if r.page === 'themes'}
          <ThemeLibrary />
        {:else if r.page === 'settings'}
          <Settings />
        {:else if r.page === 'help'}
          <Help />
        {:else}
          <ComingSoon moduleId={r.page} />
        {/if}
      {/key}
    </main>
  </div>
  <ProjectDialogs />
  <ConfirmDialog />
{/if}
<Toasts />

<style>
  .shell {
    display: flex;
    height: 100%;
  }
  main {
    flex: 1;
    min-width: 0;
    height: 100%;
    background: radial-gradient(ellipse 80% 50% at 70% -10%, rgba(224, 64, 90, 0.06), transparent), var(--bg);
  }
  .fatal {
    height: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: var(--s4);
    padding: var(--s10);
    text-align: center;
    color: var(--text-2);
  }
</style>
