<script lang="ts">
  import { ArrowRight, FolderOpen, Plus, Sparkles } from '@lucide/svelte';
  import ProjectCard from '../components/ProjectCard.svelte';
  import { projects } from '../lib/stores.svelte.ts';
  import { router } from '../lib/router.svelte.ts';
  import { MODULES } from '../lib/modules.ts';
  import { importExisting } from '../lib/actions.ts';

  const recent = $derived(projects.items.slice(0, 6));
  const studios = MODULES.filter((m) => m.group === 'studios');
  const greeting = (() => {
    const h = new Date().getHours();
    return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  })();
</script>

<div class="page">
  <div class="page-inner fade-in">
    <section class="hero">
      <div class="hero-text">
        <span class="eyebrow"><Sparkles size={14} /> {greeting}</span>
        <h1>What will you build today?</h1>
        <p>Start a new slot game in a few steps, or pick up where you left off.</p>
        <div class="cta">
          <button class="btn primary lg" onclick={() => router.go({ page: 'create' })} data-testid="dashboard-create">
            <Plus size={18} strokeWidth={2.4} /> Create Game
          </button>
          <button class="btn lg" onclick={importExisting}>
            <FolderOpen size={17} /> Open existing
          </button>
        </div>
      </div>
      <div class="hero-art" aria-hidden="true">
        {#each [0, 1, 2, 3, 4] as c (c)}
          <div class="reel" style:--d="{c * 90}ms">
            {#each [0, 1, 2] as r (r)}<span style:--h={(c * 47 + r * 83) % 360}></span>{/each}
          </div>
        {/each}
      </div>
    </section>

    <section>
      <div class="section-head">
        <h2>Recent games</h2>
        {#if projects.items.length > 0}
          <button class="btn ghost sm" onclick={() => router.go({ page: 'games' })}>View all ({projects.items.length}) <ArrowRight size={14} /></button>
        {/if}
      </div>
      {#if !projects.loaded}
        <div class="grid">{#each [0, 1, 2] as i (i)}<div class="card skeleton"></div>{/each}</div>
      {:else if projects.error}
        <div class="card empty"><p class="error-text">Couldn’t load your games: {projects.error}</p></div>
      {:else if recent.length === 0}
        <div class="card empty" data-testid="dashboard-empty">
          <h3>No games yet</h3>
          <p>Your games will appear here. Create your first one to get started.</p>
          <button class="btn primary" onclick={() => router.go({ page: 'create' })}><Plus size={16} /> Create your first game</button>
        </div>
      {:else}
        <div class="grid">
          {#each recent as p (p.id)}<ProjectCard project={p} />{/each}
        </div>
      {/if}
    </section>

    <section>
      <div class="section-head"><h2>Studios</h2></div>
      <div class="tiles">
        {#each studios as m (m.id)}
          <button class="card tile" onclick={() => router.go({ page: m.id } as never)}>
            <span class="tile-icon"><m.icon size={20} strokeWidth={1.7} /></span>
            <span class="tile-text">
              <strong>{m.label}</strong>
              <span>{m.description}</span>
            </span>
            {#if m.status === 'coming-soon'}<span class="badge">Soon</span>{:else if m.status === 'partial'}<span class="badge ok">Presets</span>{/if}
          </button>
        {/each}
      </div>
    </section>
  </div>
</div>

<style>
  section + section {
    margin-top: var(--s10);
  }
  .hero {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--s8);
    padding: var(--s10);
    border-radius: 20px;
    border: 1px solid var(--border);
    background:
      radial-gradient(ellipse at 85% 30%, rgba(224, 64, 90, 0.22), transparent 55%),
      radial-gradient(ellipse at 10% 120%, rgba(91, 156, 246, 0.12), transparent 50%),
      var(--surface);
    overflow: hidden;
  }
  .eyebrow {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #ff8a9c;
    font-weight: 600;
    font-size: 13px;
  }
  .hero h1 {
    font-size: 34px;
    margin: var(--s2) 0;
  }
  .hero p {
    font-size: 16px;
    color: var(--text-2);
  }
  .cta {
    display: flex;
    gap: var(--s3);
    margin-top: var(--s6);
  }
  .hero-art {
    display: flex;
    gap: 8px;
    padding: 14px;
    border-radius: 16px;
    background: rgba(0, 0, 0, 0.3);
    border: 1px solid rgba(255, 255, 255, 0.06);
    flex-shrink: 0;
  }
  .reel {
    display: flex;
    flex-direction: column;
    gap: 8px;
    animation: drop 700ms var(--ease) both;
    animation-delay: var(--d);
  }
  .reel span {
    width: 42px;
    height: 42px;
    border-radius: 11px;
    background: linear-gradient(150deg, hsl(var(--h) 70% 62%), hsl(calc(var(--h) + 30) 65% 38%));
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25);
  }
  @keyframes drop {
    from {
      opacity: 0;
      transform: translateY(-24px);
    }
  }
  @media (max-width: 1080px) {
    .hero-art {
      display: none;
    }
  }
  .section-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: var(--s4);
  }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
    gap: var(--s4);
  }
  .skeleton {
    height: 132px;
    background: linear-gradient(90deg, var(--surface) 0%, var(--surface-2) 50%, var(--surface) 100%);
    background-size: 200% 100%;
    animation: shimmer 1.2s linear infinite;
  }
  @keyframes shimmer {
    to {
      background-position: -200% 0;
    }
  }
  .empty {
    padding: var(--s10);
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--s3);
    color: var(--text-2);
    border-style: dashed;
  }
  .empty h3 {
    color: var(--text);
  }
  .empty .btn {
    margin-top: var(--s2);
  }
  .tiles {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
    gap: var(--s3);
  }
  .tile {
    display: flex;
    align-items: flex-start;
    gap: var(--s3);
    padding: var(--s4);
    text-align: left;
    color: inherit;
    font: inherit;
    cursor: pointer;
    transition:
      border-color var(--dur) var(--ease),
      background var(--dur) var(--ease);
  }
  .tile:hover {
    border-color: var(--border-strong);
    background: var(--surface-2);
  }
  .tile-icon {
    display: grid;
    place-items: center;
    width: 38px;
    height: 38px;
    border-radius: 10px;
    background: var(--surface-3);
    color: var(--text-2);
    flex-shrink: 0;
  }
  .tile-text {
    flex: 1;
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .tile-text span {
    font-size: 12.5px;
    color: var(--text-3);
    line-height: 1.4;
  }
</style>
