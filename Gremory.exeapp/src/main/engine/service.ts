import { readFile, rm, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { MECHANICS, type EngineStatus, type FrontendInfo, type Mechanic, type StorybookState, type StoryEntry } from '../../shared/engine.ts';
import type { StudioTaskState } from '../../shared/studio-events.ts';
import type { GameConfig } from '../../shared/game-config.ts';
import type { MathProject } from '../../shared/math.ts';
import { AppFailure } from '../errors.ts';
import { readJson, writeJsonAtomic } from '../services/json-store.ts';
import { detectEngine, inspectEngineFull, readTemplateConfig } from './engine.ts';
import { DEV_ADAPTER_NOTE, MANIFEST_FILE, copyTemplate, exportBuild, inspectBuild, personaliseApp, sampleBooks, templateSymbols, validateAppName, writeBooks, type GameManifest } from './frontend.ts';
import { fetchStories, type StorybookManager } from './storybook.ts';
import type { TaskRunner } from './tasks.ts';
import { pnpmCommand, toolEnv, type Toolchain } from './toolchain.ts';

export const LINKS_FILE = 'gremory.links.json';

/** Per-project links to other systems. Portable: no absolute paths. */
export interface ProjectLinks {
  frontend?: { app: string; mechanic: Mechanic; createdAt: string; hud: boolean; lastBuild?: FrontendInfo['lastBuild'] };
  github?: { owner: string; repo: string; url: string; linkedAt: string; branch?: string };
  animations?: string[];
}

export interface EngineDeps {
  getSettings(): Promise<{ enginePath: string; nodePath: string; pnpmPath: string }>;
  updateSettings(patch: { enginePath?: string; nodePath?: string; pnpmPath?: string }): Promise<void>;
  projectPath(id: string): Promise<string>;
  projectConfig(id: string): Promise<GameConfig | null>;
  mathProject(id: string): Promise<MathProject | null>;
  runPublishDir(id: string, runId: string): Promise<string | null>;
  tasks: TaskRunner;
  storybooks: StorybookManager;
  chooseFolder(title: string, defaultPath?: string): Promise<string | null>;
  chooseFile(title: string, filters: { name: string; extensions: string[] }[]): Promise<string | null>;
  openPath(p: string): Promise<void>;
  openUrl(url: string): Promise<void>;
  appVersion: string;
  logDir: string;
}

const fail = (m: string) => new AppFailure('INVALID_INPUT', m);
const exists = (p: string) => stat(p).then(() => true, () => false);

export class EngineService {
  private cache: { status: EngineStatus; toolchain: Toolchain | null } | null = null;

  constructor(private readonly d: EngineDeps) {}

  // ------------------------------------------------------------ connection

  async status(refresh = false): Promise<EngineStatus> {
    const s = await this.d.getSettings();
    if (!refresh && this.cache && this.cache.status.path === s.enginePath) return this.withRunning(this.cache.status);
    const r = await inspectEngineFull(s.enginePath && (await exists(s.enginePath)) ? s.enginePath : s.enginePath, { nodeOverride: s.nodePath || undefined, pnpmOverride: s.pnpmPath || undefined });
    if (s.enginePath && !(await exists(s.enginePath))) {
      r.status.checks.splice(0, r.status.checks.length, { id: 'folder', label: 'Engine folder', state: 'error', detail: 'That folder no longer exists. Use Connect or Browse.' });
      r.status.state = 'configuration-required';
    }
    this.cache = r;
    return this.withRunning(r.status);
  }

  private withRunning(s: EngineStatus): EngineStatus {
    const running = this.d.storybooks.list().some((x) => x.status === 'running' || x.status === 'starting') || this.d.tasks.busy;
    return { ...s, state: s.state === 'ready' && running ? 'running' : s.state };
  }

  async detect(): Promise<string[]> {
    const s = await this.d.getSettings();
    const home = homedir();
    return detectEngine([s.enginePath, join(home, 'gremory-engine'), join(home, 'Documents', 'gremory-engine'), join(home, 'source', 'repos', 'gremory-engine'), resolve(this.d.logDir, '..', '..')].filter(Boolean));
  }

  async connect(path: unknown): Promise<EngineStatus> {
    if (typeof path !== 'string' || !isAbsolute(path)) throw fail('Choose the engine folder.');
    const p = resolve(path);
    const found = await detectEngine([p]);
    if (!found.length) throw fail('That folder isn’t a Stake Web SDK monorepo (it needs pnpm-workspace.yaml, apps/ and packages/).');
    await this.d.updateSettings({ enginePath: p });
    return this.status(true);
  }

  async browse(): Promise<EngineStatus | null> {
    const p = await this.d.chooseFolder('Choose the Gremory Engine folder', (await this.d.getSettings()).enginePath || homedir());
    return p ? this.connect(p) : null;
  }

  async openFolder(): Promise<void> {
    const s = await this.d.getSettings();
    if (!s.enginePath || !(await exists(s.enginePath))) throw fail('The engine folder isn’t set.');
    await this.d.openPath(s.enginePath);
  }

  async setTool(kind: unknown, path: unknown): Promise<EngineStatus> {
    if (kind !== 'node' && kind !== 'pnpm') throw fail('Unknown tool.');
    if (typeof path !== 'string' || (path && !isAbsolute(path))) throw fail('Choose the program file.');
    if (path && !(await exists(path))) throw fail('That file doesn’t exist.');
    await this.d.updateSettings(kind === 'node' ? { nodePath: path } : { pnpmPath: path });
    return this.status(true);
  }

  async browseTool(kind: unknown): Promise<EngineStatus | null> {
    if (kind !== 'node' && kind !== 'pnpm') throw fail('Unknown tool.');
    const win = process.platform === 'win32';
    const p = await this.d.chooseFile(
      kind === 'node' ? 'Choose node.exe' : 'Choose pnpm (pnpm.exe or pnpm.cjs)',
      kind === 'node' ? [{ name: 'Node.js', extensions: win ? ['exe'] : ['*'] }] : [{ name: 'pnpm', extensions: win ? ['exe', 'cjs', 'js'] : ['*'] }],
    );
    return p ? this.setTool(kind, p) : null;
  }

  private async ready(): Promise<{ status: EngineStatus; tc: Toolchain }> {
    const status = await this.status(false);
    const tc = this.cache?.toolchain;
    if (!status.path || status.checks.find((c) => c.id === 'folder')?.state === 'error') throw fail('Connect the engine in Settings → Engine Connection first.');
    if (!tc?.node || !tc.pnpm) throw fail('Node.js and pnpm are needed. See Settings → Engine Connection.');
    return { status, tc };
  }

  private pnpm(tc: Toolchain, args: string[], cwd: string, extraEnv: NodeJS.ProcessEnv = {}) {
    const c = pnpmCommand(tc, args);
    return { file: c.file, args: c.args, cwd, env: toolEnv(tc, extraEnv) };
  }

  /** pnpm install for the whole workspace. Runs only when the user asks. */
  async install(): Promise<StudioTaskState> {
    const { status, tc } = await this.ready();
    return this.d.tasks.start('engine-install', 'Install engine dependencies', {}, async (ctx) => {
      ctx.stage('Installing dependencies (pnpm install)');
      const r = await ctx.run({ label: 'pnpm install', ...this.pnpm(tc, ['install', '--prefer-offline', '--no-frozen-lockfile'], status.path), timeoutMs: 30 * 60_000 });
      if (r.code !== 0) throw new Error(`pnpm install failed (exit ${r.code}). See the log.`);
      await this.status(true);
      return { installed: true };
    }, join(this.d.logDir, 'engine-tasks.log'));
  }

  // ------------------------------------------------------------ links

  async links(projectId: string): Promise<ProjectLinks> {
    return ((await readJson(join(await this.d.projectPath(projectId), LINKS_FILE)).catch(() => null)) as ProjectLinks | null) ?? {};
  }

  async saveLinks(projectId: string, patch: Partial<ProjectLinks>): Promise<ProjectLinks> {
    const cur = await this.links(projectId);
    const next = { ...cur, ...patch };
    await writeJsonAtomic(join(await this.d.projectPath(projectId), LINKS_FILE), next);
    return next;
  }

  // ------------------------------------------------------------ frontend

  async frontend(projectId: string): Promise<FrontendInfo | null> {
    const l = (await this.links(projectId)).frontend;
    const s = await this.d.getSettings();
    if (!l || !s.enginePath) return null;
    const dir = join(s.enginePath, 'apps', l.app);
    const manifest = (await readJson(join(dir, MANIFEST_FILE)).catch(() => null)) as GameManifest | null;
    if (!manifest) return { app: l.app, dir, mechanic: l.mechanic, template: l.mechanic, createdAt: l.createdAt, hud: l.hud, booksSource: null, lastBuild: l.lastBuild ?? null, missing: true } as FrontendInfo & { missing: boolean };
    return {
      app: l.app,
      dir,
      mechanic: manifest.mechanic,
      template: manifest.template,
      createdAt: manifest.createdAt,
      hud: manifest.hud,
      booksSource: manifest.books.source === 'math-run' ? `Math run ${manifest.books.runId?.slice(0, 8)} (${manifest.books.base} base, ${manifest.books.bonus} bonus outcomes)` : 'Template’s sample outcomes',
      lastBuild: l.lastBuild ?? null,
    };
  }

  /** Suggests the template and checks a recorded math run can drive the preview. */
  async generationOptions(projectId: string): Promise<{ mechanic: Mechanic | null; suggestedName: string; runs: { id: string; label: string; approved: boolean }[]; hud: boolean; templates: Mechanic[] }> {
    const cfg = await this.d.projectConfig(projectId);
    const st = await this.status(false);
    const mp = await this.d.mathProject(projectId);
    const runs = (mp?.simulationHistory ?? [])
      .filter((r) => r.status === 'succeeded')
      .map((r) => ({ id: r.id, label: `${new Date(r.startedAt).toLocaleString()}${r.label ? ` · ${r.label}` : ''}`, approved: mp?.approvedRunId === r.id }))
      .reverse();
    return { mechanic: cfg?.gameType ?? null, suggestedName: cfg?.slug ?? '', runs, hud: st.hud, templates: st.templates.map((t) => t.mechanic) };
  }

  async generate(projectId: string, input: unknown): Promise<StudioTaskState> {
    const inp = (input ?? {}) as { app?: unknown; mechanic?: unknown; hud?: unknown; runId?: unknown; install?: unknown };
    const { status, tc } = await this.ready();
    if ((await this.links(projectId)).frontend) throw fail('This game already has a frontend. Open it from the Frontend tab.');
    const app = String(inp.app ?? '');
    const mechanic = String(inp.mechanic ?? '') as Mechanic;
    const nameProblem = validateAppName(status.path, app);
    if (nameProblem) throw new AppFailure('INVALID_INPUT', nameProblem, { app: nameProblem });
    if (!MECHANICS.includes(mechanic)) throw fail('Choose Ways, Lines, Cluster or Scatter.');
    const template = status.templates.find((t) => t.mechanic === mechanic);
    if (!template) throw fail(`The engine has no ${mechanic} template.`);
    const target = join(status.path, 'apps', app);
    if (await exists(target)) throw new AppFailure('ALREADY_EXISTS', `apps/${app} already exists in the engine. Choose another name.`, { app: 'Already exists' });
    const hud = inp.hud === true && status.hud;
    const runId = typeof inp.runId === 'string' && inp.runId ? inp.runId : null;
    const cfg = await this.d.projectConfig(projectId);
    const mp = await this.d.mathProject(projectId);
    const title = cfg?.name ?? app;
    const publishDir = runId ? await this.d.runPublishDir(projectId, runId) : null;
    if (runId && !publishDir) throw fail('That run’s output isn’t on this computer any more.');

    return this.d.tasks.start('frontend-generate', `Create frontend “${app}”`, { projectId, app }, async (ctx) => {
      ctx.stage(`Copying the ${mechanic} template to apps/${app}`);
      let created = false;
      try {
        const n = await copyTemplate(join(status.path, 'apps', template.app), target);
        created = true;
        ctx.log(`Copied ${n} files and folders (build output and node_modules skipped).`);

        ctx.stage('Personalising the app');
        const run = runId ? mp?.simulationHistory.find((r) => r.id === runId) : null;
        const res = run?.results ?? [];
        const base = res.find((m) => m.name === 'base');
        const rtp = runId && base?.weighted ? `${(base.weighted.rtp * 100).toFixed(2)}% (measured, ${run?.id.slice(0, 8)})` : undefined;
        const maxWin = runId && base?.weighted ? `${base.weighted.maxWinX.toLocaleString('en-GB')}× bet (observed)` : undefined;
        const changed = await personaliseApp(target, { app, title, mechanic, hud, hudInfo: { title, rtp, maxWin } });
        ctx.log(`Updated: ${changed.join(', ')}${hud ? ' · Gremory HUD added in place of the template’s Pixi HUD' : ''}`);

        let books: GameManifest['books'] = { source: 'template', runId: null, sdkGameId: null, base: 0, bonus: 0, note: DEV_ADAPTER_NOTE };
        if (publishDir) {
          ctx.stage('Loading recorded outcomes from the math run');
          const symbols = await templateSymbols(target);
          const cfgT = await readTemplateConfig(target);
          const b = await sampleBooks(publishDir, 'base', symbols, cfgT.numReels, 60);
          if (b.problem) throw new Error(`The math run doesn’t fit the ${mechanic} template: ${b.problem} Choose no run (template outcomes) or a run of a matching game.`);
          await writeBooks(target, 'base_books.ts', b.books);
          const bb = await sampleBooks(publishDir, 'bonus', symbols, cfgT.numReels, 30);
          if (!bb.problem && bb.books.length) await writeBooks(target, 'bonus_books.ts', bb.books);
          books = { source: 'math-run', runId, sdkGameId: mp?.gameId ?? null, base: b.books.length, bonus: bb.problem ? 0 : bb.books.length, note: DEV_ADAPTER_NOTE };
          ctx.log(`Wrote ${books.base} base and ${books.bonus} bonus outcomes to src/stories/data (development preview data, not RGS responses).`);
        }

        const manifest: GameManifest = {
          $schema: 'gremory-studio/game-frontend',
          schemaVersion: 1,
          id: projectId,
          name: title,
          slug: app,
          mechanic,
          template: template.app,
          createdAt: new Date().toISOString(),
          createdWith: `Gremory Studio ${this.d.appVersion}`,
          hud,
          books,
          animations: [],
        };
        await writeJsonAtomic(join(target, MANIFEST_FILE), manifest);

        if (inp.install !== false) {
          ctx.stage('Linking the new app into the workspace (pnpm install)');
          const r = await ctx.run({ label: 'pnpm install', ...this.pnpm(tc, ['install', '--prefer-offline', '--no-frozen-lockfile'], status.path), timeoutMs: 30 * 60_000 });
          if (r.code !== 0) throw new Error(`pnpm install failed (exit ${r.code}). See the log.`);
        }
        await this.saveLinks(projectId, { frontend: { app, mechanic, createdAt: manifest.createdAt, hud } });
        await this.status(true);
        return { app, dir: target, hud, books: books.source };
      } catch (e) {
        // Remove only the folder this task created; never anything else.
        if (created && !(await this.links(projectId)).frontend) {
          ctx.log(`Removing the partly created apps/${app}.`);
          await rm(target, { recursive: true, force: true }).catch(() => undefined);
        }
        throw e;
      }
    }, join(this.d.logDir, 'engine-tasks.log'));
  }

  private async appOf(projectId: string): Promise<{ app: string; dir: string; status: EngineStatus; tc: Toolchain }> {
    const { status, tc } = await this.ready();
    const l = (await this.links(projectId)).frontend;
    if (!l) throw fail('This game has no frontend yet.');
    const dir = join(status.path, 'apps', l.app);
    if (!(await exists(join(dir, 'package.json')))) throw fail(`apps/${l.app} is missing from the engine.`);
    return { app: l.app, dir, status, tc };
  }

  /** Builds dependencies first (turbo "^build"), then the app with vite. */
  async build(projectId: string): Promise<StudioTaskState> {
    const { app, dir, status, tc } = await this.appOf(projectId);
    return this.d.tasks.start('frontend-build', `Build “${app}”`, { projectId, app }, async (ctx) => {
      ctx.stage('Building with Turborepo');
      const started = Date.now();
      const r = await ctx.run({
        label: 'turbo build',
        ...this.pnpm(tc, ['exec', 'turbo', 'run', 'build', `--filter=${app}`, '--output-logs=full'], status.path),
        doneWhen: (l) => /Wrote site to|✔ done/.test(l) && l.includes(app),
        settleMs: 10_000,
        timeoutMs: 20 * 60_000,
      });
      ctx.stage('Checking the build output');
      const out = await inspectBuild(join(dir, 'build'));
      const fresh = (await stat(join(dir, 'build', 'index.html')).catch(() => null))?.mtimeMs ?? 0;
      if (r.code !== 0 && !r.forcedStop) throw new Error(`The build failed (exit ${r.code}). See the build log.`);
      if (!out.ok) throw new Error(out.problem ?? 'The build output is incomplete.');
      if (fresh < started - 1000) throw new Error('The build didn’t write a new index.html.');
      ctx.log(`Build OK: ${out.files} files, ${(out.bytes / 1024 / 1024).toFixed(1)} MB in apps/${app}/build`);
      const lastBuild = { at: new Date().toISOString(), ok: true, files: out.files, bytes: out.bytes };
      const l = (await this.links(projectId)).frontend!;
      await this.saveLinks(projectId, { frontend: { ...l, lastBuild } });
      return lastBuild;
    }, join(this.d.logDir, `build-${app}.log`));
  }

  async buildLog(projectId: string): Promise<string> {
    const l = (await this.links(projectId)).frontend;
    if (!l) return '';
    const txt = await readFile(join(this.d.logDir, `build-${l.app}.log`), 'utf8').catch(() => '');
    return txt.length > 400_000 ? txt.slice(-400_000) : txt;
  }

  async exportBuild(projectId: string): Promise<{ path: string; files: number; bytes: number } | null> {
    const { app, dir } = await this.appOf(projectId);
    const check = await inspectBuild(join(dir, 'build'));
    if (!check.ok) throw fail(`Build the frontend first (${check.problem}).`);
    const dest = await this.d.chooseFolder('Save the frontend build to…', homedir());
    if (!dest) return null;
    if (resolve(dest).startsWith(resolve(dir))) throw fail('Choose a folder outside the game’s own folder.');
    const l = (await this.links(projectId)).frontend!;
    return exportBuild(join(dir, 'build'), dest, app, { game: app, projectId, mechanic: l.mechanic, builtAt: l.lastBuild?.at ?? null, studio: this.d.appVersion });
  }

  async openAppFolder(projectId: string): Promise<void> {
    const { dir } = await this.appOf(projectId);
    await this.d.openPath(dir);
  }

  /** Forget the link (the engine app is left alone). */
  async unlinkFrontend(projectId: string): Promise<ProjectLinks> {
    const cur = await this.links(projectId);
    delete cur.frontend;
    await writeJsonAtomic(join(await this.d.projectPath(projectId), LINKS_FILE), cur);
    return cur;
  }

  /** Link an app that already exists in the engine (e.g. created by a teammate). */
  async linkExisting(projectId: string, app: unknown): Promise<FrontendInfo | null> {
    const { status } = await this.ready();
    const a = status.apps.find((x) => x.dir === app);
    if (!a) throw fail('That app isn’t in the engine.');
    const mech = (a.studioGame?.mechanic ?? (MECHANICS.includes(a.dir as Mechanic) ? a.dir : null)) as Mechanic | null;
    await this.saveLinks(projectId, { frontend: { app: a.dir, mechanic: mech ?? 'ways', createdAt: new Date().toISOString(), hud: false } });
    return this.frontend(projectId);
  }

  // ------------------------------------------------------------ storybook

  /** Make sure workspace packages that ship as built code (e.g. pixi-svelte/dist) exist. */
  private async ensurePackagesBuilt(app: string, status: EngineStatus, tc: Toolchain): Promise<void> {
    if (await exists(join(status.path, 'packages', 'pixi-svelte', 'dist', 'index.js'))) return;
    const t = this.d.tasks.start('engine-prebuild', 'Build engine packages', { app }, async (ctx) => {
      ctx.stage('Building workspace packages Storybook needs');
      const r = await ctx.run({ label: 'turbo build deps', ...this.pnpm(tc, ['exec', 'turbo', 'run', 'build', `--filter=${app}^...`], status.path), timeoutMs: 15 * 60_000 });
      if (r.code !== 0) throw new Error('Building the engine packages failed. See the log.');
      return {};
    });
    const done = await this.d.tasks.done(t.id);
    if (done.status !== 'succeeded') throw fail(done.error ?? 'Building the engine packages failed.');
  }

  async startStorybook(target: { projectId?: unknown; app?: unknown }): Promise<StorybookState> {
    const { status, tc } = await this.ready();
    let app: string;
    if (typeof target.projectId === 'string') app = (await this.appOf(target.projectId)).app;
    else if (typeof target.app === 'string' && status.apps.some((a) => a.dir === target.app)) app = target.app;
    else throw fail('Choose a game.');
    const dir = join(status.path, 'apps', app);
    if (!(await exists(join(dir, '.storybook')))) throw fail(`apps/${app} has no Storybook configuration.`);
    if (!(await exists(join(dir, 'node_modules')))) throw fail('Install the engine dependencies first (Settings → Engine Connection).');
    await this.ensurePackagesBuilt(app, status, tc);
    const c = pnpmCommand(tc, []);
    return this.d.storybooks.start(app, {
      file: c.file,
      args: (port) => [...c.args, 'exec', 'storybook', 'dev', '-p', String(port), '--ci', '--no-open', '--host', '127.0.0.1'],
      cwd: dir,
      env: toolEnv(tc, { PUBLIC_CHROMATIC: 'true', BROWSER: 'none', STORYBOOK_DISABLE_TELEMETRY: '1' }),
    });
  }

  async stories(id: unknown): Promise<StoryEntry[]> {
    const s = typeof id === 'string' ? this.d.storybooks.get(id) : null;
    if (!s || s.status !== 'running' || !s.url) throw fail('Storybook isn’t running.');
    return fetchStories(s.url);
  }

  async openStorybookInBrowser(id: unknown, storyId?: unknown): Promise<void> {
    const s = typeof id === 'string' ? this.d.storybooks.get(id) : null;
    if (!s?.url) throw fail('Storybook isn’t running.');
    const u = new URL(s.url);
    if (typeof storyId === 'string' && /^[a-z0-9-_]+$/i.test(storyId)) u.searchParams.set('path', `/story/${storyId}`);
    await this.d.openUrl(u.toString());
  }
}
