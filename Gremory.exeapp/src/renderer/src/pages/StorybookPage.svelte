<script lang="ts">
  import { onMount, untrack } from 'svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import StorybookPanel from '../components/integrations/StorybookPanel.svelte';
  import type { EngineStatus } from '@shared/engine.ts';
  import { api, errorMessage, unwrap } from '../lib/api.ts';
  import { router } from '../lib/router.svelte.ts';
  import { studio } from '../lib/studio.svelte.ts';

  let { app: initial }: { app?: string } = $props();
  let engine = $state<EngineStatus | null>(null);
  let error = $state<string | null>(null);
  let app = $state<string | null>(untrack(() => initial) ?? null);

  onMount(async () => {
    try {
      engine = await unwrap(api.engine.status(false));
      const withSb = engine.apps.filter((a) => a.scripts.storybook);
      if (!app || !withSb.some((a) => a.dir === app)) app = withSb.find((a) => a.studioGame)?.dir ?? withSb[0]?.dir ?? null;
    } catch (e) {
      error = errorMessage(e);
    }
  });

  const apps = $derived(engine?.apps.filter((a) => a.scripts.storybook) ?? []);
</script>

<div class="page">
  <div class="page-inner fade-in">
    <PageHeader title="Storybook" subtitle="Each game’s Storybook runs on its own free port. Studio stops them when it closes." />
    {#if error}
      <p class="error-text">{error}</p>
    {:else if engine && (!engine.path || engine.state === 'configuration-required')}
      <div class="card gs-empty">
        <p>Connect the Gremory Engine first.</p>
        <button class="btn primary" onclick={() => router.go({ page: 'settings' })}>Open Settings</button>
      </div>
    {:else if engine}
      <div class="gs-row picker">
        <label for="sb-app" class="label">Game</label>
        <select id="sb-app" class="input" bind:value={app} data-testid="sb-app">
          {#each apps as a (a.dir)}
            <option value={a.dir}>{a.dir}{a.studioGame ? ` · ${a.studioGame.name}` : ''}{studio.storybookFor(a.dir)?.status === 'running' ? ' (running)' : ''}</option>
          {/each}
        </select>
      </div>
      {#if app}
        {#key app}<StorybookPanel {app} />{/key}
      {/if}
    {:else}
      <p class="hint">Checking the engine…</p>
    {/if}
  </div>
</div>

<style>
  .picker {
    margin-bottom: var(--s4);
  }
  .picker select {
    max-width: 360px;
  }
</style>
