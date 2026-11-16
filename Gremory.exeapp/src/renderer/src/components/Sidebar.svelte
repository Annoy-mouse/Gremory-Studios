<script lang="ts">
  import { PanelLeftClose, PanelLeftOpen, Plus } from '@lucide/svelte';
  import Logo from './Logo.svelte';
  import { MODULES, type StudioModule } from '../lib/modules.ts';
  import { router } from '../lib/router.svelte.ts';
  import { settings } from '../lib/stores.svelte.ts';
  import { toasts } from '../lib/toasts.svelte.ts';
  import { errorMessage } from '../lib/api.ts';

  const collapsed = $derived(settings.value?.sidebarCollapsed ?? false);
  const groups = $derived({
    main: MODULES.filter((m) => m.group === 'main'),
    studios: MODULES.filter((m) => m.group === 'studios'),
    footer: MODULES.filter((m) => m.group === 'footer'),
  });

  function isActive(m: StudioModule): boolean {
    const page = router.current.page;
    return page === m.id || (m.id === 'games' && page === 'project');
  }

  export async function toggle(): Promise<void> {
    try {
      await settings.update({ sidebarCollapsed: !collapsed });
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }
</script>

{#snippet navItem(m: StudioModule)}
  <li>
    <button
      class="nav-item"
      class:active={isActive(m)}
      aria-current={isActive(m) ? 'page' : undefined}
      title={collapsed ? m.label : undefined}
      onclick={() => router.go({ page: m.id } as never)}
      data-testid="nav-{m.id}"
    >
      <m.icon size={19} strokeWidth={1.8} />
      <span class="label">{m.label}</span>
      {#if m.status === 'coming-soon' && !collapsed}<span class="soon">Soon</span>{/if}
    </button>
  </li>
{/snippet}

<aside class:collapsed aria-label="Main navigation">
  <div class="brand">
    <Logo size={30} />
    <div class="brand-text">
      <strong>Gremory Studio</strong>
      <span>Slot game builder</span>
    </div>
  </div>

  <div class="create">
    <button class="btn primary create-btn" onclick={() => router.go({ page: 'create' })} title={collapsed ? 'Create Game' : undefined} data-testid="sidebar-create">
      <Plus size={18} strokeWidth={2.4} />
      <span class="label">Create Game</span>
    </button>
  </div>

  <nav>
    <ul>{#each groups.main as m (m.id)}{@render navItem(m)}{/each}</ul>
    <div class="section-label">Studios</div>
    <ul>{#each groups.studios as m (m.id)}{@render navItem(m)}{/each}</ul>
  </nav>

  <div class="footer">
    <ul>{#each groups.footer as m (m.id)}{@render navItem(m)}{/each}</ul>
    <button
      class="nav-item collapse"
      onclick={toggle}
      aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
      title={collapsed ? 'Expand sidebar (Ctrl+B)' : 'Collapse sidebar (Ctrl+B)'}
      data-testid="sidebar-toggle"
    >
      {#if collapsed}<PanelLeftOpen size={19} strokeWidth={1.8} />{:else}<PanelLeftClose size={19} strokeWidth={1.8} />{/if}
      <span class="label">Collapse</span>
    </button>
  </div>
</aside>

<style>
  aside {
    width: var(--sidebar-w);
    flex-shrink: 0;
    display: flex;
    flex-direction: column;
    background: var(--bg-elevated);
    border-right: 1px solid var(--border);
    padding: var(--s4) var(--s3);
    transition: width calc(var(--dur) * 1.4) var(--ease);
    overflow: hidden;
  }
  aside.collapsed {
    width: var(--sidebar-w-collapsed);
  }
  .brand {
    display: flex;
    align-items: center;
    gap: var(--s3);
    padding: var(--s1) var(--s2) var(--s5);
    min-height: 48px;
  }
  .brand :global(svg) {
    flex-shrink: 0;
  }
  .brand-text {
    display: flex;
    flex-direction: column;
    line-height: 1.2;
    white-space: nowrap;
  }
  .brand-text strong {
    font-family: var(--font-display);
    font-size: 15px;
  }
  .brand-text span {
    font-size: 12px;
    color: var(--text-3);
  }
  .create {
    padding: 0 0 var(--s4);
  }
  .create-btn {
    width: 100%;
    height: 40px;
    justify-content: flex-start;
    padding: 0 12px;
    overflow: hidden;
  }
  .create-btn :global(svg) {
    flex-shrink: 0;
  }
  nav {
    flex: 1;
    overflow-y: auto;
    overflow-x: hidden;
  }
  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  .section-label {
    margin: var(--s5) 0 var(--s2);
    padding: 0 var(--s3);
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: var(--text-3);
    white-space: nowrap;
    transition: opacity var(--dur) var(--ease);
  }
  .nav-item {
    position: relative;
    width: 100%;
    display: flex;
    align-items: center;
    gap: var(--s3);
    height: 38px;
    padding: 0 12px;
    border: 0;
    border-radius: var(--radius-sm);
    background: transparent;
    color: var(--text-2);
    font: inherit;
    font-weight: 500;
    cursor: pointer;
    white-space: nowrap;
    transition:
      background var(--dur) var(--ease),
      color var(--dur) var(--ease);
  }
  .nav-item :global(svg) {
    flex-shrink: 0;
  }
  .nav-item:hover {
    background: var(--surface-2);
    color: var(--text);
  }
  .nav-item.active {
    background: var(--brand-soft);
    color: var(--text);
  }
  .nav-item.active::before {
    content: '';
    position: absolute;
    left: -12px;
    top: 9px;
    bottom: 9px;
    width: 3px;
    border-radius: 0 3px 3px 0;
    background: var(--brand);
  }
  .nav-item.active :global(svg) {
    color: var(--brand);
  }
  .soon {
    margin-left: auto;
    font-size: 10.5px;
    font-weight: 600;
    color: var(--text-3);
    border: 1px solid var(--border);
    border-radius: 999px;
    padding: 0 7px;
    line-height: 18px;
  }
  .footer {
    border-top: 1px solid var(--border);
    padding-top: var(--s3);
    margin-top: var(--s3);
  }
  .collapse {
    margin-top: 2px;
    color: var(--text-3);
  }
  .label,
  .brand-text,
  .section-label {
    transition: opacity var(--dur) var(--ease);
  }
  .collapsed .label,
  .collapsed .brand-text {
    opacity: 0;
    pointer-events: none;
  }
  .collapsed .section-label {
    opacity: 0;
    height: 0;
    margin: var(--s3) 0;
    overflow: hidden;
    border-top: 1px solid var(--border);
  }
  .collapsed .brand {
    padding-left: 6px;
  }
</style>
