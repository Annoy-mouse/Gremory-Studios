<script lang="ts">
  import { Plus } from '@lucide/svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import { THEME_PRESETS } from '@shared/themes.ts';
  import { router } from '../lib/router.svelte.ts';
</script>

<div class="page">
  <div class="page-inner fade-in">
    <PageHeader title="Theme Library" subtitle="Starting palettes and placeholder symbol sets for new games." />

    <div class="note">
      Built-in presets only for now. Custom themes, artwork packs and sharing themes across the studio are coming in a later phase.
    </div>

    <div class="grid">
      {#each THEME_PRESETS as t (t.presetId)}
        <article class="card theme">
          <div class="banner" style:background={t.palette.background}>
            {#each [t.palette.primary, t.palette.secondary, t.palette.accent] as c, i (i)}
              <span style:background="linear-gradient(150deg, {c}, color-mix(in srgb, {c} 50%, #000))"></span>
            {/each}
          </div>
          <div class="body">
            <h3>{t.name}</h3>
            <p>{t.description}</p>
            <div class="syms">{#each t.symbols as s (s)}<span class="badge">{s}</span>{/each}</div>
            <button class="btn sm" onclick={() => router.go({ page: 'create', themePresetId: t.presetId })} data-testid="use-theme-{t.presetId}">
              <Plus size={14} /> New game with this theme
            </button>
          </div>
        </article>
      {/each}
    </div>
  </div>
</div>

<style>
  .note {
    padding: var(--s3) var(--s4);
    border-radius: var(--radius);
    background: var(--surface);
    border: 1px dashed var(--border-strong);
    color: var(--text-2);
    font-size: 13px;
    margin-bottom: var(--s6);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: var(--s4);
  }
  .theme {
    overflow: hidden;
  }
  .banner {
    display: flex;
    justify-content: center;
    gap: 10px;
    padding: var(--s6);
  }
  .banner span {
    width: 46px;
    height: 46px;
    border-radius: 12px;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
  }
  .body {
    padding: var(--s4) var(--s5) var(--s5);
    display: flex;
    flex-direction: column;
    gap: var(--s2);
  }
  .body p {
    color: var(--text-2);
    font-size: 13px;
  }
  .syms {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    margin: var(--s1) 0 var(--s2);
  }
  .body .btn {
    align-self: flex-start;
  }
</style>
