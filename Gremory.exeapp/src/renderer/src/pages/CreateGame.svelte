<script lang="ts">
  import { onDestroy } from 'svelte';
  import { ArrowLeft, ArrowRight, Check, FolderOpen, LoaderCircle, Pencil } from '@lucide/svelte';
  import GridPreview from '../components/GridPreview.svelte';
  import NumberStepper from '../components/NumberStepper.svelte';
  import Modal from '../components/Modal.svelte';
  import {
    GAME_TYPES,
    LIMITS,
    REEL_PRESETS,
    defaultReels,
    describeReels,
    slugify,
    validateGameName,
    validateReels,
    type FieldErrors,
    type GameType,
    type ReelConfig,
  } from '@shared/game-config.ts';
  import { THEME_PRESETS, findThemePreset } from '@shared/themes.ts';
  import { api, ApiError, errorMessage, unwrap } from '../lib/api.ts';
  import { projects, settings } from '../lib/stores.svelte.ts';
  import { router, type Route } from '../lib/router.svelte.ts';
  import { toasts } from '../lib/toasts.svelte.ts';
  import { GAME_TYPE_LABEL } from '../lib/format.ts';

  let { initialThemeId }: { initialThemeId?: string } = $props();

  const STEPS = [
    { id: 'name', label: 'Name' },
    { id: 'type', label: 'Game type' },
    { id: 'reels', label: 'Reels' },
    { id: 'theme', label: 'Theme' },
    { id: 'location', label: 'Location' },
    { id: 'review', label: 'Review' },
  ] as const;
  type StepId = (typeof STEPS)[number]['id'];

  // ------------------------------------------------------------------ state
  let step = $state(0);
  let furthest = $state(0);
  let name = $state('');
  let nameTouched = $state(false);
  let gameType = $state<GameType | null>(null);
  // Reel settings are kept per type so switching back and forth keeps edits.
  let reelsByType = $state<Record<GameType, ReelConfig>>({
    ways: defaultReels('ways'),
    lines: defaultReels('lines'),
    cluster: defaultReels('cluster'),
    scatter: defaultReels('scatter'),
  });
  // svelte-ignore state_referenced_locally
  let themeId = $state<string | null>(initialThemeId && findThemePreset(initialThemeId) ? initialThemeId : null);
  let location = $state(settings.value?.defaultProjectsDirectory ?? '');
  let locationError = $state<string | undefined>();
  let checking = $state(false);
  let creating = $state(false);
  let createError = $state<string | undefined>();
  let leaveTarget = $state<Route | null>(null);

  // Optional set-up after the project is created (Review step).
  let setup = $state<{ engine: boolean; engineReady: boolean; math: boolean; mathGame: string | null; github: boolean; githubUser: string | null; gitFound: boolean }>({
    engine: false,
    engineReady: false,
    math: false,
    mathGame: null,
    github: false,
    githubUser: null,
    gitFound: false,
  });
  let setupLoaded = false;
  let progress = $state<string | null>(null);

  async function loadSetup(): Promise<void> {
    if (setupLoaded) return;
    setupLoaded = true;
    const [eng, mc, gh] = await Promise.all([
      unwrap(api.engine.status(false)).catch(() => null),
      unwrap(api.math.connection(false)).catch(() => null),
      unwrap(api.git.account()).catch(() => null),
    ]);
    setup.engineReady = !!eng && (eng.state === 'ready' || eng.state === 'running');
    setup.mathGame = mc?.inspection?.games.map((g) => g.id).find((g) => gameType && g === `0_0_${gameType}`) ?? null;
    setup.githubUser = gh?.auth.loggedIn ? gh.auth.user : null;
    setup.gitFound = !!gh?.git.found;
  }
  $effect(() => {
    if (STEPS[step].id === 'review') void loadSetup();
  });

  const reels = $derived(gameType ? reelsByType[gameType] : null);
  const reelErrors = $derived<FieldErrors>(gameType && reels ? validateReels(gameType, reels) : {});
  const nameError = $derived(validateGameName(name));
  const theme = $derived(themeId ? findThemePreset(themeId) : undefined);
  const targetPath = $derived(location.trim() ? joinPath(location.trim(), slugify(name || 'game')) : '');
  const dirty = $derived(name.trim() !== '' || gameType !== null || (themeId !== null && themeId !== initialThemeId));

  function stepValid(id: StepId): boolean {
    switch (id) {
      case 'name':
        return !nameError;
      case 'type':
        return gameType !== null;
      case 'reels':
        return gameType !== null && Object.keys(reelErrors).length === 0;
      case 'theme':
        return themeId !== null;
      case 'location':
        return location.trim() !== '' && !locationError;
      case 'review':
        return true;
    }
  }

  // ------------------------------------------------------------ navigation
  async function next(): Promise<void> {
    const id = STEPS[step].id;
    if (id === 'name') nameTouched = true;
    if (!stepValid(id)) return;
    if (id === 'location') {
      const ok = await verifyLocation();
      if (!ok) return;
    }
    goTo(step + 1);
  }

  function back(): void {
    if (step > 0) goTo(step - 1);
  }

  function goTo(i: number): void {
    if (i < 0 || i >= STEPS.length) return;
    // Can jump back freely; forward only up to the furthest validated step.
    if (i > furthest + 1) return;
    for (let s = 0; s < i; s++) if (!stepValid(STEPS[s].id)) return;
    step = i;
    furthest = Math.max(furthest, i);
    createError = undefined;
  }

  async function verifyLocation(): Promise<boolean> {
    checking = true;
    locationError = undefined;
    try {
      await unwrap(api.projects.checkLocation(location.trim(), name.trim()));
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.fields.name) {
        step = 0;
        return false;
      }
      locationError = err instanceof ApiError ? (err.fields.location ?? err.message) : errorMessage(err);
      return false;
    } finally {
      checking = false;
    }
  }

  async function browse(): Promise<void> {
    try {
      const dir = await unwrap(api.system.chooseDirectory(location || undefined));
      if (dir) {
        location = dir;
        locationError = undefined;
      }
    } catch (err) {
      toasts.error(errorMessage(err));
    }
  }

  async function create(): Promise<void> {
    if (!gameType || !reels || !themeId) return;
    creating = true;
    createError = undefined;
    try {
      const created = await unwrap(
        api.projects.create({
          name: name.trim(),
          gameType,
          reels: $state.snapshot(reels),
          themePresetId: themeId,
          parentDirectory: location.trim(),
        }),
      );
      projects.upsert(created);
      toasts.success(`“${created.name}” was created.`);
      // Optional set-up, in order. Each step reports its own problem without undoing the project.
      if (setup.math && setup.mathGame) {
        progress = 'Linking the maths project…';
        await unwrap(api.math.createFromSdkGame(created.id, setup.mathGame)).catch((e) => toasts.error(`Maths: ${errorMessage(e)}`));
      }
      if (setup.github && setup.githubUser) {
        progress = 'Creating the private GitHub repository…';
        await unwrap(api.git.createRepo(created.id, created.path.split(/[\\/]/).pop() ?? created.name, `Gremory Studio game: ${created.name}`)).catch((e) => toasts.error(`GitHub: ${errorMessage(e)}`));
      } else if (setup.github && setup.gitFound) {
        progress = 'Starting a Git repository…';
        await unwrap(api.git.init(created.id)).catch((e) => toasts.error(`Git: ${errorMessage(e)}`));
      }
      if (setup.engine && setup.engineReady && gameType) {
        progress = 'Creating the frontend…';
        const ok = await unwrap(api.frontend.generate(created.id, { app: created.path.split(/[\\/]/).pop() ?? '', mechanic: gameType, hud: true, runId: null })).then(
          () => true,
          (e) => (toasts.error(`Frontend: ${errorMessage(e)}`), false),
        );
        router.force({ page: 'project', id: created.id, tab: ok ? 'frontend' : 'overview' });
        return;
      }
      router.force({ page: 'project', id: created.id });
    } catch (err) {
      if (err instanceof ApiError) {
        // Send the user back to the step that needs fixing.
        if (err.fields.name) {
          nameTouched = true;
          step = 0;
        } else if (err.fields.location) {
          locationError = err.fields.location;
          step = 4;
        } else if (err.fields.theme) step = 3;
        else if (err.fields.gameType) step = 1;
        else if (Object.keys(err.fields).length) step = 2;
      }
      createError = errorMessage(err);
    } finally {
      creating = false;
    }
  }

  function setReel(key: string, v: number): void {
    if (!gameType) return;
    reelsByType[gameType] = { ...reelsByType[gameType], [key]: v } as ReelConfig;
  }

  function joinPath(dir: string, leaf: string): string {
    const sep = dir.includes('\\') || /^[a-z]:/i.test(dir) ? '\\' : '/';
    return dir.replace(/[\\/]+$/, '') + sep + leaf;
  }

  function onKey(e: KeyboardEvent): void {
    if (e.key === 'Enter' && !e.shiftKey && (e.target as HTMLElement).tagName !== 'BUTTON' && STEPS[step].id !== 'review') {
      e.preventDefault();
      void next();
    }
  }

  // The folder check depends on the name, so a new name clears a stale location error.
  $effect(() => {
    void name;
    locationError = undefined;
  });

  // Ask before leaving with unsaved choices.
  router.setGuard((to) => {
    if (!dirty || creating) return true;
    leaveTarget = to;
    return false;
  });
  onDestroy(() => router.setGuard(null));

  const isCustomPreset = $derived(gameType && reels ? !REEL_PRESETS[gameType].some((p) => JSON.stringify(p.reels) === JSON.stringify(reels)) : false);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="page wizard" onkeydown={onKey}>
  <div class="layout fade-in">
    <div class="main-col">
      <header class="head">
        <h1>Create a new game</h1>
        <p>Set up the basics. You can change most of this later.</p>
      </header>

      <ol class="stepper" aria-label="Steps">
        {#each STEPS as s, i (s.id)}
          <li>
            <button
              class="step"
              class:current={i === step}
              class:done={i < step || (i <= furthest && i !== step && stepValid(s.id))}
              aria-current={i === step ? 'step' : undefined}
              disabled={i > furthest || creating}
              onclick={() => goTo(i)}
              data-testid="step-{s.id}"
            >
              <span class="dot">{#if i < step}<Check size={13} strokeWidth={3} />{:else}{i + 1}{/if}</span>
              <span class="step-label">{s.label}</span>
            </button>
          </li>
        {/each}
      </ol>

      <section class="card panel" aria-live="polite">
        {#key step}
          <div class="step-body fade-in">
            {#if STEPS[step].id === 'name'}
              <h2>What’s your game called?</h2>
              <p class="lead">Pick a working title. You can rename it at any time.</p>
              <div class="field">
                <label for="game-name">Game name</label>
                <!-- svelte-ignore a11y_autofocus -->
                <input
                  id="game-name"
                  class="input lg"
                  placeholder="e.g. Santa Paws"
                  bind:value={name}
                  onblur={() => (nameTouched = true)}
                  maxlength={LIMITS.name.max}
                  autofocus
                  aria-invalid={nameTouched && !!nameError}
                  aria-describedby="game-name-hint"
                  data-testid="wizard-name"
                />
                {#if nameTouched && nameError}
                  <p class="error-text" id="game-name-hint">{nameError}</p>
                {:else}
                  <p class="hint" id="game-name-hint">Folder name: <code>{slugify(name || 'game')}</code></p>
                {/if}
              </div>
            {:else if STEPS[step].id === 'type'}
              <h2>Choose a game type</h2>
              <p class="lead">This decides how wins are evaluated. It matches the templates in the Gremory Engine.</p>
              <div class="options" role="radiogroup" aria-label="Game type">
                {#each GAME_TYPES as t (t.id)}
                  <button
                    class="option"
                    role="radio"
                    aria-checked={gameType === t.id}
                    class:selected={gameType === t.id}
                    onclick={() => (gameType = t.id)}
                    data-testid="type-{t.id}"
                  >
                    <div class="option-art"><GridPreview reels={defaultReels(t.id)} maxWidth={120} maxHeight={64} /></div>
                    <div>
                      <strong>{t.label}</strong>
                      <p>{t.summary}</p>
                    </div>
                    <span class="check" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
                  </button>
                {/each}
              </div>
            {:else if STEPS[step].id === 'reels' && gameType && reels}
              <h2>Configure the {gameType === 'ways' || gameType === 'lines' ? 'reels' : 'grid'}</h2>
              <p class="lead">Start from a common layout or set your own.</p>
              <div class="presets" role="radiogroup" aria-label="Layout presets">
                {#each REEL_PRESETS[gameType] as p (p.id)}
                  {@const on = JSON.stringify(p.reels) === JSON.stringify(reels)}
                  <button class="chip" role="radio" aria-checked={on} class:on onclick={() => gameType && (reelsByType[gameType] = structuredClone(p.reels))}>
                    {p.label}
                  </button>
                {/each}
                <span class="chip custom" class:on={isCustomPreset} aria-hidden={!isCustomPreset}>Custom</span>
              </div>
              <div class="steppers">
                {#if reels.kind === 'ways'}
                  <NumberStepper id="reels" label="Reels" value={reels.reels} {...LIMITS.ways.reels} error={reelErrors.reels} onchange={(v) => setReel('reels', v)} />
                  <NumberStepper id="rows" label="Rows" value={reels.rows} {...LIMITS.ways.rows} error={reelErrors.rows} onchange={(v) => setReel('rows', v)} />
                {:else if reels.kind === 'lines'}
                  <NumberStepper id="reels" label="Reels" value={reels.reels} {...LIMITS.lines.reels} error={reelErrors.reels} onchange={(v) => setReel('reels', v)} />
                  <NumberStepper id="rows" label="Rows" value={reels.rows} {...LIMITS.lines.rows} error={reelErrors.rows} onchange={(v) => setReel('rows', v)} />
                  <NumberStepper id="paylines" label="Paylines" value={reels.paylines} {...LIMITS.lines.paylines} error={reelErrors.paylines} onchange={(v) => setReel('paylines', v)} />
                {:else if reels.kind === 'cluster'}
                  <NumberStepper id="columns" label="Columns" value={reels.columns} {...LIMITS.cluster.columns} error={reelErrors.columns} onchange={(v) => setReel('columns', v)} />
                  <NumberStepper id="rows" label="Rows" value={reels.rows} {...LIMITS.cluster.rows} error={reelErrors.rows} onchange={(v) => setReel('rows', v)} />
                  <NumberStepper
                    id="minClusterSize"
                    label="Min. cluster size"
                    value={reels.minClusterSize}
                    {...LIMITS.cluster.minClusterSize}
                    error={reelErrors.minClusterSize}
                    onchange={(v) => setReel('minClusterSize', v)}
                  />
                {:else}
                  <NumberStepper id="columns" label="Columns" value={reels.columns} {...LIMITS.scatter.columns} error={reelErrors.columns} onchange={(v) => setReel('columns', v)} />
                  <NumberStepper id="rows" label="Rows" value={reels.rows} {...LIMITS.scatter.rows} error={reelErrors.rows} onchange={(v) => setReel('rows', v)} />
                  <NumberStepper id="minMatch" label="Min. matching" value={reels.minMatch} {...LIMITS.scatter.minMatch} error={reelErrors.minMatch} onchange={(v) => setReel('minMatch', v)} />
                {/if}
              </div>
              {#if Object.keys(reelErrors).length === 0}
                <p class="summary-line" data-testid="reels-summary">{describeReels(reels)}</p>
              {/if}
              {#if reels.kind === 'lines'}
                <p class="hint">Payline shapes are defined later, in the math configuration.</p>
              {/if}
            {:else if STEPS[step].id === 'theme'}
              <h2>Pick a starting theme</h2>
              <p class="lead">A theme sets a colour palette and placeholder symbol names. No artwork is generated.</p>
              <div class="themes" role="radiogroup" aria-label="Theme">
                {#each THEME_PRESETS as t (t.presetId)}
                  <button
                    class="theme"
                    role="radio"
                    aria-checked={themeId === t.presetId}
                    class:selected={themeId === t.presetId}
                    onclick={() => (themeId = t.presetId)}
                    data-testid="theme-{t.presetId}"
                  >
                    <span class="swatches" style:background={t.palette.background}>
                      {#each [t.palette.primary, t.palette.secondary, t.palette.accent] as c (c)}<span style:background={c}></span>{/each}
                    </span>
                    <strong>{t.name}</strong>
                    <span class="desc">{t.description}</span>
                    <span class="check" aria-hidden="true"><Check size={14} strokeWidth={3} /></span>
                  </button>
                {/each}
              </div>
            {:else if STEPS[step].id === 'location'}
              <h2>Where should it be saved?</h2>
              <p class="lead">Studio creates a new folder for the game inside this location.</p>
              <div class="field">
                <label for="location">Location</label>
                <div class="row">
                  <input
                    id="location"
                    class="input"
                    bind:value={location}
                    oninput={() => (locationError = undefined)}
                    aria-invalid={!!locationError}
                    aria-describedby="location-hint"
                    spellcheck="false"
                    data-testid="wizard-location"
                  />
                  <button class="btn" onclick={browse}><FolderOpen size={16} /> Browse…</button>
                </div>
                {#if locationError}
                  <p class="error-text" id="location-hint" data-testid="location-error">{locationError}</p>
                {:else}
                  <p class="hint" id="location-hint">The game will be created at <code class="selectable">{targetPath}</code></p>
                {/if}
              </div>
            {:else if STEPS[step].id === 'review' && gameType && reels && theme}
              <h2>Review and create</h2>
              <p class="lead">Check the details below. Use <em>Edit</em> to change anything.</p>
              <dl class="review">
                <div><dt>Name</dt><dd data-testid="review-name">{name.trim()}</dd><button class="btn ghost sm" onclick={() => goTo(0)}><Pencil size={13} /> Edit</button></div>
                <div><dt>Game type</dt><dd>{GAME_TYPE_LABEL[gameType]}</dd><button class="btn ghost sm" onclick={() => goTo(1)}><Pencil size={13} /> Edit</button></div>
                <div><dt>Layout</dt><dd>{describeReels(reels)}</dd><button class="btn ghost sm" onclick={() => goTo(2)}><Pencil size={13} /> Edit</button></div>
                <div><dt>Theme</dt><dd>{theme.name}</dd><button class="btn ghost sm" onclick={() => goTo(3)}><Pencil size={13} /> Edit</button></div>
                <div><dt>Folder</dt><dd class="selectable path">{targetPath}</dd><button class="btn ghost sm" onclick={() => goTo(4)}><Pencil size={13} /> Edit</button></div>
              </dl>
              <div class="note">
                This creates a project folder with a validated <code>gremory.project.json</code> (the game’s shared identifier) and empty asset folders.
              </div>
              <div class="setup" data-testid="wizard-setup">
                <p class="label">Also set up (optional)</p>
                <label class="opt" class:off={!setup.mathGame}>
                  <input type="checkbox" bind:checked={setup.math} disabled={!setup.mathGame} data-testid="setup-math" />
                  <span><strong>Maths project</strong> <span class="hint">{setup.mathGame ? `Start from the Math SDK example ${setup.mathGame}.` : 'Connect the Math SDK in Settings to use this.'}</span></span>
                </label>
                <label class="opt" class:off={!setup.engineReady}>
                  <input type="checkbox" bind:checked={setup.engine} disabled={!setup.engineReady} data-testid="setup-engine" />
                  <span><strong>Frontend in the engine</strong> <span class="hint">{setup.engineReady ? `Copy the ${GAME_TYPE_LABEL[gameType]} template to apps/${targetPath.split(/[\\/]/).pop()} with the Gremory HUD and run pnpm install. It uses the template’s board layout.` : 'Connect the Gremory Engine in Settings to use this.'}</span></span>
                </label>
                <label class="opt" class:off={!setup.gitFound}>
                  <input type="checkbox" bind:checked={setup.github} disabled={!setup.gitFound} data-testid="setup-github" />
                  <span><strong>{setup.githubUser ? 'Private GitHub repository' : 'Git repository'}</strong> <span class="hint">{setup.githubUser ? `Create a private repository under ${setup.githubUser} and link it. Nothing is pushed until you choose Push.` : setup.gitFound ? 'A local Git repository. Sign in to GitHub in Settings to create one on GitHub.' : 'Install Git to use this.'}</span></span>
                </label>
              </div>
              {#if progress && creating}<p class="hint" data-testid="wizard-progress">{progress}</p>{/if}
              {#if createError}
                <p class="error-text" role="alert" data-testid="create-error">{createError}</p>
              {/if}
            {/if}
          </div>
        {/key}

        <footer class="nav">
          <button class="btn" onclick={back} disabled={step === 0 || creating} data-testid="wizard-back"><ArrowLeft size={16} /> Back</button>
          <span class="count">Step {step + 1} of {STEPS.length}</span>
          {#if STEPS[step].id === 'review'}
            <button class="btn primary lg" onclick={create} disabled={creating} data-testid="wizard-create">
              {#if creating}<span class="spin"><LoaderCircle size={17} /></span> Creating…{:else}<Check size={17} /> Create game{/if}
            </button>
          {:else}
            <button class="btn primary" onclick={next} disabled={!stepValid(STEPS[step].id) || checking} data-testid="wizard-next">
              {#if checking}<span class="spin"><LoaderCircle size={16} /></span> Checking…{:else}Next <ArrowRight size={16} />{/if}
            </button>
          {/if}
        </footer>
      </section>
    </div>

    <aside class="preview card" aria-label="Preview">
      <span class="badge">Preview</span>
      <div class="preview-stage" style:background={theme?.palette.background ?? 'var(--bg-elevated)'}>
        {#if reels && Object.keys(reelErrors).length === 0}
          <GridPreview {reels} palette={theme?.palette} maxWidth={250} maxHeight={220} />
        {:else}
          <p class="hint">Choose a game type to see the layout.</p>
        {/if}
      </div>
      <h3 class="preview-name">{name.trim() || 'Untitled game'}</h3>
      <dl class="mini">
        <div><dt>Type</dt><dd>{gameType ? GAME_TYPE_LABEL[gameType] : '—'}</dd></div>
        <div><dt>Layout</dt><dd>{reels && gameType && Object.keys(reelErrors).length === 0 ? describeReels(reels) : '—'}</dd></div>
        <div><dt>Theme</dt><dd>{theme?.name ?? '—'}</dd></div>
      </dl>
      {#if theme}
        <div class="symbols">
          {#each theme.symbols as s (s)}<span class="badge">{s}</span>{/each}
        </div>
      {/if}
    </aside>
  </div>
</div>

<Modal title="Discard this game?" open={leaveTarget !== null} onclose={() => (leaveTarget = null)}>
  <p>You haven’t created the game yet. If you leave now, your choices will be lost.</p>
  {#snippet footer()}
    <button class="btn" onclick={() => (leaveTarget = null)} data-autofocus>Keep editing</button>
    <button
      class="btn danger"
      onclick={() => {
        const t = leaveTarget;
        leaveTarget = null;
        if (t) router.force(t);
      }}>Discard</button
    >
  {/snippet}
</Modal>

<style>
  .setup {
    margin-top: var(--s4);
    display: flex;
    flex-direction: column;
    gap: var(--s2);
  }
  .opt {
    display: flex;
    gap: var(--s2);
    align-items: flex-start;
    font-size: 13.5px;
  }
  .opt.off {
    opacity: 0.6;
  }
  .layout {
    max-width: 1180px;
    margin: 0 auto;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 320px;
    gap: var(--s6);
    align-items: start;
  }
  @media (max-width: 1100px) {
    .layout {
      grid-template-columns: 1fr;
    }
    .preview {
      display: none;
    }
  }
  .head p {
    color: var(--text-2);
    margin-top: 6px;
    font-size: 15px;
  }
  .stepper {
    list-style: none;
    display: flex;
    gap: 4px;
    padding: 0;
    margin: var(--s6) 0 var(--s4);
  }
  .stepper li {
    flex: 1;
  }
  .step {
    width: 100%;
    display: flex;
    align-items: center;
    gap: var(--s2);
    padding: var(--s2) var(--s3);
    border: 0;
    border-bottom: 2px solid var(--border);
    background: none;
    color: var(--text-3);
    font: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
    transition:
      color var(--dur) var(--ease),
      border-color var(--dur) var(--ease);
  }
  .step:disabled {
    cursor: default;
  }
  .step:not(:disabled):hover {
    color: var(--text);
  }
  .step.done {
    color: var(--text-2);
    border-bottom-color: color-mix(in srgb, var(--brand) 50%, var(--border));
  }
  .step.current {
    color: var(--text);
    border-bottom-color: var(--brand);
  }
  .dot {
    display: grid;
    place-items: center;
    width: 22px;
    height: 22px;
    border-radius: 50%;
    background: var(--surface-3);
    font-size: 11.5px;
    flex-shrink: 0;
  }
  .step.current .dot,
  .step.done .dot {
    background: var(--brand);
    color: #fff;
  }
  .step-label {
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .panel {
    display: flex;
    flex-direction: column;
    min-height: 480px;
  }
  .step-body {
    flex: 1;
    padding: var(--s8);
    display: flex;
    flex-direction: column;
    gap: var(--s4);
  }
  .step-body h2 {
    font-size: 22px;
  }
  .lead {
    color: var(--text-2);
    margin-top: -8px;
    margin-bottom: var(--s2);
  }
  .nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: var(--s4) var(--s6);
    border-top: 1px solid var(--border);
  }
  .count {
    color: var(--text-3);
    font-size: 13px;
  }
  .options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--s3);
  }
  .option,
  .theme {
    position: relative;
    display: flex;
    gap: var(--s4);
    align-items: center;
    padding: var(--s4);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    background: var(--bg-elevated);
    color: inherit;
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition:
      border-color var(--dur) var(--ease),
      background var(--dur) var(--ease);
  }
  .option:hover,
  .theme:hover {
    border-color: var(--border-strong);
  }
  .option.selected,
  .theme.selected {
    border-color: var(--brand);
    background: var(--brand-soft);
  }
  .option p {
    font-size: 12.5px;
    color: var(--text-2);
    margin-top: 2px;
  }
  .option-art {
    flex-shrink: 0;
    width: 144px;
    display: flex;
    justify-content: center;
  }
  .check {
    position: absolute;
    top: 10px;
    right: 10px;
    display: grid;
    place-items: center;
    width: 20px;
    height: 20px;
    border-radius: 50%;
    background: var(--brand);
    color: #fff;
    opacity: 0;
    transform: scale(0.6);
    transition:
      opacity var(--dur) var(--ease),
      transform var(--dur) var(--ease);
  }
  .selected .check {
    opacity: 1;
    transform: none;
  }
  .presets {
    display: flex;
    gap: var(--s2);
    flex-wrap: wrap;
  }
  .chip {
    height: 34px;
    padding: 0 14px;
    border-radius: 999px;
    border: 1px solid var(--border);
    background: var(--bg-elevated);
    color: var(--text-2);
    font: inherit;
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
  }
  .chip:hover {
    color: var(--text);
    border-color: var(--border-strong);
  }
  .chip.on {
    border-color: var(--brand);
    background: var(--brand-soft);
    color: var(--text);
  }
  .chip.custom {
    cursor: default;
    opacity: 0.4;
  }
  .chip.custom.on {
    opacity: 1;
  }
  .steppers {
    display: flex;
    gap: var(--s6);
    flex-wrap: wrap;
    margin-top: var(--s2);
  }
  .summary-line {
    font-size: 15px;
    font-weight: 600;
    color: var(--text);
  }
  .themes {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
    gap: var(--s3);
  }
  .theme {
    flex-direction: column;
    align-items: flex-start;
    gap: 6px;
  }
  .theme .desc {
    font-size: 12px;
    color: var(--text-3);
    line-height: 1.4;
  }
  .swatches {
    display: flex;
    gap: 4px;
    padding: 6px;
    border-radius: 8px;
    margin-bottom: 4px;
  }
  .swatches span {
    width: 22px;
    height: 22px;
    border-radius: 6px;
  }
  .row {
    display: flex;
    gap: var(--s2);
  }
  .review {
    margin: 0;
    border: 1px solid var(--border);
    border-radius: var(--radius);
  }
  .review > div {
    display: grid;
    grid-template-columns: 120px 1fr auto;
    align-items: center;
    gap: var(--s3);
    padding: var(--s3) var(--s4);
  }
  .review > div + div {
    border-top: 1px solid var(--border);
  }
  .review dt {
    color: var(--text-3);
    font-size: 13px;
  }
  .review dd {
    margin: 0;
    font-weight: 500;
    min-width: 0;
  }
  .path {
    font-family: var(--font-mono);
    font-size: 12.5px;
    word-break: break-all;
  }
  .note {
    padding: var(--s3) var(--s4);
    border-radius: var(--radius);
    background: rgba(91, 156, 246, 0.08);
    border: 1px solid rgba(91, 156, 246, 0.25);
    color: var(--text-2);
    font-size: 13px;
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
  .preview {
    position: sticky;
    top: 0;
    padding: var(--s5);
    display: flex;
    flex-direction: column;
    gap: var(--s4);
    margin-top: 102px;
  }
  .preview .badge {
    align-self: flex-start;
  }
  .preview-stage {
    display: grid;
    place-items: center;
    min-height: 220px;
    border-radius: var(--radius);
    padding: var(--s4);
    transition: background calc(var(--dur) * 2) var(--ease);
    text-align: center;
  }
  .preview-name {
    font-size: 18px;
    word-break: break-word;
  }
  .mini {
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .mini div {
    display: flex;
    justify-content: space-between;
    gap: var(--s3);
    font-size: 13px;
  }
  .mini dt {
    color: var(--text-3);
  }
  .mini dd {
    margin: 0;
    text-align: right;
  }
  .symbols {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }
</style>
