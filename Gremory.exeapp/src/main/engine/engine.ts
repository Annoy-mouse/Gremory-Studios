import { readdir, readFile, stat } from 'node:fs/promises';
import { isAbsolute, join, resolve } from 'node:path';
import { MECHANICS, type EngineCheck, type EngineStatus, type EngineTemplate, type Mechanic } from '../../shared/engine.ts';
import { runCapture } from '../math/proc.ts';
import { detectToolchain, readJsonFile, type Toolchain } from './toolchain.ts';

const exists = (p: string) => stat(p).then(() => true, () => false);

interface PkgJson {
  name?: string;
  packageManager?: string;
  engines?: { node?: string };
  scripts?: Record<string, string>;
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

/** Reads numReels / numRows / gameID from a template's src/game/config.ts without executing it. */
export async function readTemplateConfig(appDir: string): Promise<{ numReels: number | null; numRows: number[] | null; gameId: string | null }> {
  const txt = await readFile(join(appDir, 'src', 'game', 'config.ts'), 'utf8').catch(() => '');
  const reels = /numReels:\s*(\d+)/.exec(txt);
  const rows = /numRows:\s*\[([\d,\s]+)\]/.exec(txt);
  const id = /gameID:\s*'([^']+)'/.exec(txt);
  return {
    numReels: reels ? Number(reels[1]) : null,
    numRows: rows ? rows[1].split(',').map((x) => Number(x.trim())).filter((n) => Number.isFinite(n) && n > 0) : null,
    gameId: id ? id[1] : null,
  };
}

/** Looks for the engine next to Studio, in the home folder and in the configured location. */
export async function detectEngine(candidates: string[]): Promise<string[]> {
  const found: string[] = [];
  for (const c of candidates) {
    if (!c || !isAbsolute(c)) continue;
    const p = resolve(c);
    if ((await exists(join(p, 'pnpm-workspace.yaml'))) && (await exists(join(p, 'apps'))) && (await exists(join(p, 'packages')))) {
      if (!found.includes(p)) found.push(p);
    }
  }
  return found;
}

export async function inspectEngineFull(path: string, tools: { nodeOverride?: string; pnpmOverride?: string }): Promise<{ status: EngineStatus; toolchain: Toolchain | null }> {
  const checks: EngineCheck[] = [];
  const add = (id: string, label: string, state: EngineCheck['state'], detail: string) => checks.push({ id, label, state, detail });
  const base: EngineStatus = {
    path,
    state: 'not-configured',
    checks,
    packageName: null,
    packageManager: null,
    nodeRange: null,
    node: null,
    pnpm: null,
    git: null,
    templates: [],
    apps: [],
    packages: [],
    versions: {},
    hud: false,
    animationsPackage: false,
    checkedAt: new Date().toISOString(),
  };
  if (!path) {
    add('folder', 'Engine folder', 'error', 'Not set. Use Connect to find it, or Browse.');
    return { status: base, toolchain: null };
  }
  const root = await readJsonFile<PkgJson>(join(path, 'package.json'));
  const required = ['package.json', 'pnpm-workspace.yaml', 'turbo.json', 'apps', 'packages'];
  const missing: string[] = [];
  for (const r of required) if (!(await exists(join(path, r)))) missing.push(r);
  if (!root || missing.length) {
    add('folder', 'Engine folder', 'error', `Not a Stake Web SDK monorepo. Missing: ${missing.join(', ') || 'package.json'}`);
    base.state = 'configuration-required';
    return { status: base, toolchain: null };
  }
  add('folder', 'Engine folder', 'ok', `${root.name ?? 'monorepo'} (pnpm workspace + Turborepo)`);
  base.packageName = root.name ?? null;
  base.packageManager = root.packageManager ?? null;
  base.nodeRange = root.engines?.node ?? null;

  // Apps and templates
  const appNames = (await readdir(join(path, 'apps'), { withFileTypes: true }).catch(() => []))
    .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  for (const name of appNames) {
    const dir = join(path, 'apps', name);
    const pkg = await readJsonFile<PkgJson>(join(dir, 'package.json'));
    if (!pkg) continue;
    const studio = await readJsonFile<{ id: string; name: string; mechanic: Mechanic }>(join(dir, 'gremory.game.json'));
    base.apps.push({ name: pkg.name ?? name, dir: name, scripts: pkg.scripts ?? {}, studioGame: studio ? { id: studio.id, name: studio.name, mechanic: studio.mechanic } : null, installed: await exists(join(dir, 'node_modules')) });
  }
  for (const m of MECHANICS) {
    const dir = join(path, 'apps', m);
    if (!(await exists(join(dir, 'src', 'game', 'config.ts')))) continue;
    const cfg = await readTemplateConfig(dir);
    const stories = await readdir(join(dir, 'src', 'stories')).catch(() => [] as string[]);
    base.templates.push({
      mechanic: m,
      app: m,
      ...cfg,
      hasStories: stories.some((f) => f.endsWith('.stories.svelte')),
      hasBookData: await exists(join(dir, 'src', 'stories', 'data', 'base_books.ts')),
    } satisfies EngineTemplate);
  }
  const missingTemplates = MECHANICS.filter((m) => !base.templates.some((t) => t.mechanic === m));
  add('templates', 'Game templates', base.templates.length ? (missingTemplates.length ? 'warning' : 'ok') : 'error', base.templates.length ? `${base.templates.map((t) => t.mechanic).join(', ')}${missingTemplates.length ? ` (missing: ${missingTemplates.join(', ')})` : ''}` : 'No Ways/Lines/Cluster/Scatter templates in apps/');

  base.packages = (await readdir(join(path, 'packages'), { withFileTypes: true }).catch(() => [])).filter((e) => e.isDirectory()).map((e) => e.name).sort();

  // Gremory HUD and animation library (present in newer engine versions)
  const uiIndex = await readFile(join(path, 'packages', 'components-ui-html', 'index.ts'), 'utf8').catch(() => '');
  const hudIndex = await readFile(join(path, 'packages', 'components-ui-html', 'src', 'hud', 'index.ts'), 'utf8').catch(() => '');
  base.hud = /src\/hud/.test(uiIndex) && /EngineHud/.test(hudIndex);
  add('hud', 'Gremory HUD', base.hud ? 'ok' : 'warning', base.hud ? 'components-ui-html exports EngineHud' : 'Not in this engine version; new games keep the template’s own HUD.');
  base.animationsPackage = await exists(join(path, 'packages', 'animations-gsap', 'package.json'));

  // Versions from the template packages
  const tPkg = (await readJsonFile<PkgJson>(join(path, 'apps', base.templates[0]?.app ?? 'ways', 'package.json'))) ?? {};
  const sbPkg = (await readJsonFile<PkgJson>(join(path, 'packages', 'config-storybook', 'package.json'))) ?? {};
  for (const [k, src] of [
    ['svelte', tPkg],
    ['pixi.js', tPkg],
    ['gsap', tPkg],
    ['vite', tPkg],
    ['@sveltejs/kit', tPkg],
    ['storybook', sbPkg],
  ] as const) {
    const v = src.dependencies?.[k] ?? src.devDependencies?.[k];
    if (v) base.versions[k] = v;
  }
  if (base.packageManager) base.versions.pnpm = base.packageManager.replace(/^pnpm@/, '');

  // Toolchain
  const tc = await detectToolchain({ ...tools, nodeRange: base.nodeRange ?? undefined });
  base.node = tc.node;
  base.pnpm = tc.pnpm;
  if (!tc.node) add('node', 'Node.js', 'error', tc.problems.find((p) => p.includes('Node')) ?? 'Not found');
  else add('node', 'Node.js', tc.problems.some((p) => p.includes('Node')) ? 'error' : 'ok', `${tc.node.version} (${tc.node.source})${base.nodeRange ? ` · engine needs ${base.nodeRange}` : ''}`);
  if (!tc.pnpm) add('pnpm', 'pnpm', 'error', tc.problems.find((p) => p.includes('pnpm')) ?? 'Not found');
  else add('pnpm', 'pnpm', 'ok', `${tc.pnpm.version} (${tc.pnpm.source})${base.packageManager ? ` · engine pins ${base.packageManager}` : ''}`);

  // Dependencies installed?
  const modules = await exists(join(path, 'node_modules', '.modules.yaml'));
  const notInstalled = base.apps.filter((a) => base.templates.some((t) => t.app === a.dir) && !a.installed).map((a) => a.dir);
  add(
    'deps',
    'Dependencies',
    modules && !notInstalled.length ? 'ok' : 'error',
    modules ? (notInstalled.length ? `Not installed for: ${notInstalled.join(', ')}. Use Install dependencies.` : 'Installed (node_modules present)') : 'Not installed. Use Install dependencies (pnpm install).',
  );

  // Git (information only)
  if (tc.git) {
    const br = await runCapture('git', ['-C', path, 'rev-parse', '--abbrev-ref', 'HEAD'], { timeoutMs: 15_000 });
    const st = await runCapture('git', ['-C', path, 'status', '--porcelain'], { timeoutMs: 30_000 });
    base.git = { version: tc.git.version, branch: br.code === 0 ? br.stdout.trim() : null, changes: st.code === 0 ? st.stdout.split(/\r?\n/).filter(Boolean).length : null };
  }

  const errors = checks.filter((c) => c.state === 'error');
  base.state = errors.length ? 'configuration-required' : 'ready';
  return { status: base, toolchain: tc };
}

export function appDir(enginePath: string, app: string): string {
  return join(enginePath, 'apps', app);
}
