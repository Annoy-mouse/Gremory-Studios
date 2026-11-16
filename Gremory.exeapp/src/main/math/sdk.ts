import { access, readdir, readFile, stat, mkdir } from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import { cpus, freemem, homedir, totalmem } from 'node:os';
import { join, resolve } from 'node:path';
import type {
  HealthItem,
  HealthLevel,
  PythonProbe,
  SdkConnectionStatus,
  SdkGame,
  SdkInspection,
  SdkRevision,
  SystemResources,
  ToolStatus,
} from '../../shared/math.ts';
import { envWithCargo, runCapture } from './proc.ts';

/** Files and folders that identify a Stake Engine Math SDK checkout (from its actual layout). */
const REQUIRED_ENTRIES = [
  'games',
  'src',
  'utils',
  'optimization_program',
  'requirements.txt',
  'Makefile',
  'src/config/paths.py',
  'src/state/run_sims.py',
  'src/write_data/write_configs.py',
  'utils/rgs_verification.py',
  'optimization_program/run_script.py',
  'optimization_program/Cargo.toml',
];

const isWin = process.platform === 'win32';

async function exists(p: string): Promise<boolean> {
  return stat(p).then(
    () => true,
    () => false,
  );
}

export async function missingSdkEntries(root: string): Promise<string[]> {
  const missing: string[] = [];
  for (const e of REQUIRED_ENTRIES) if (!(await exists(join(root, e)))) missing.push(e);
  return missing;
}

/**
 * Looks for SDK checkouts in the usual places. Only reads directory listings;
 * follows the SDK's own structure rather than its folder name.
 */
export async function detectSdks(extraRoots: string[] = []): Promise<string[]> {
  const home = homedir();
  const roots: { dir: string; depth: number }[] = [
    { dir: join(home, 'Downloads'), depth: 3 },
    { dir: join(home, 'Documents'), depth: 2 },
    { dir: join(home, 'Desktop'), depth: 2 },
    { dir: home, depth: 1 },
    ...extraRoots.map((d) => ({ dir: d, depth: 3 })),
  ];
  const found = new Set<string>();
  const seen = new Set<string>();

  async function walk(dir: string, depth: number): Promise<void> {
    const key = resolve(dir).toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    if ((await missingSdkEntries(dir)).length === 0) {
      found.add(resolve(dir));
      return;
    }
    if (depth <= 0) return;
    let entries: import('node:fs').Dirent[];
    try {
      entries = await readdir(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      if (!e.isDirectory()) continue;
      if (e.name.startsWith('.') || ['node_modules', 'AppData', 'env', '.venv', 'venv', 'target', 'library', '__pycache__'].includes(e.name)) continue;
      await walk(join(dir, e.name), depth - 1);
    }
  }

  for (const r of roots) await walk(r.dir, r.depth);
  return [...found];
}

async function gitRevision(root: string): Promise<SdkRevision> {
  const head = await runCapture('git', ['-C', root, 'rev-parse', 'HEAD'], { timeoutMs: 15_000 });
  if (head.code === 0) {
    const commit = head.stdout.trim();
    const branch = (await runCapture('git', ['-C', root, 'rev-parse', '--abbrev-ref', 'HEAD'], { timeoutMs: 15_000 })).stdout.trim() || null;
    const st = await runCapture('git', ['-C', root, 'status', '--porcelain', '--untracked-files=no'], { timeoutMs: 30_000 });
    const dirty = st.code === 0 ? st.stdout.split(/\r?\n/).filter(Boolean).map((l) => l.slice(3)) : null;
    return { commit, shortCommit: commit.slice(0, 7), branch, dirtyFiles: dirty, source: 'git' };
  }
  // Git not installed: read .git directly.
  try {
    let gitDir = join(root, '.git');
    const info = await stat(gitDir);
    if (info.isFile()) {
      const m = /gitdir:\s*(.+)/.exec(await readFile(gitDir, 'utf8'));
      if (m) gitDir = resolve(root, m[1].trim());
    }
    const headTxt = (await readFile(join(gitDir, 'HEAD'), 'utf8')).trim();
    let commit: string | null = null;
    let branch: string | null = null;
    if (headTxt.startsWith('ref:')) {
      const ref = headTxt.slice(4).trim();
      branch = ref.replace('refs/heads/', '');
      commit = (await readFile(join(gitDir, ref), 'utf8').catch(() => '')).trim() || null;
      if (!commit) {
        const packed = await readFile(join(gitDir, 'packed-refs'), 'utf8').catch(() => '');
        const line = packed.split(/\r?\n/).find((l) => l.endsWith(` ${ref}`));
        commit = line ? line.split(' ')[0] : null;
      }
    } else {
      commit = headTxt;
    }
    return { commit, shortCommit: commit?.slice(0, 7) ?? null, branch, dirtyFiles: null, source: 'git-files' };
  } catch {
    return { commit: null, shortCommit: null, branch: null, dirtyFiles: null, source: 'none' };
  }
}

async function listGames(root: string, revision: SdkRevision): Promise<SdkGame[]> {
  let tracked: Set<string> | null = null;
  if (revision.source === 'git') {
    const r = await runCapture('git', ['-C', root, 'ls-tree', '-d', '--name-only', 'HEAD', 'games/'], { timeoutMs: 15_000 });
    if (r.code === 0) tracked = new Set(r.stdout.split(/\r?\n/).filter(Boolean).map((l) => l.replace(/^games\//, '')));
  }
  const out: SdkGame[] = [];
  const entries = await readdir(join(root, 'games'), { withFileTypes: true }).catch(() => []);
  for (const e of entries) {
    if (!e.isDirectory() || e.name.startsWith('_') || e.name.startsWith('.')) continue;
    const dir = join(root, 'games', e.name);
    const hasGameConfig = await exists(join(dir, 'game_config.py'));
    if (!hasGameConfig) continue;
    let description: string | null = null;
    for (const f of ['readme.txt', 'README.md', 'readme.md']) {
      const txt = await readFile(join(dir, f), 'utf8').catch(() => null);
      if (txt) {
        description = txt.split(/\r?\n/).map((l) => l.replace(/^#+\s*/, '').trim()).filter(Boolean).slice(0, 3).join(' ').slice(0, 280);
        break;
      }
    }
    out.push({
      id: e.name,
      hasRunPy: await exists(join(dir, 'run.py')),
      hasGameConfig,
      description,
      official: tracked ? tracked.has(e.name) : /^0_0_|^template$|^fifty_fifty$/.test(e.name),
    });
  }
  return out.sort((a, b) => Number(b.official) - Number(a.official) || a.id.localeCompare(b.id));
}

export function venvPython(dir: string): string {
  return isWin ? join(dir, 'Scripts', 'python.exe') : join(dir, 'bin', 'python');
}

export async function pythonCandidates(sdkRoot: string, studioEnv: string): Promise<string[]> {
  const list: string[] = [];
  for (const dir of [studioEnv, join(sdkRoot, 'env'), join(sdkRoot, '.venv'), join(sdkRoot, 'venv')]) {
    const p = venvPython(dir);
    if (await exists(p)) list.push(p);
  }
  return list;
}

export async function inspectSdk(root: string, studioEnv: string): Promise<SdkInspection> {
  const path = resolve(root);
  const missing = await missingSdkEntries(path);
  const revision = missing.length < REQUIRED_ENTRIES.length ? await gitRevision(path) : { commit: null, shortCommit: null, branch: null, dirtyFiles: null, source: 'none' as const };
  const games = missing.includes('games') ? [] : await listGames(path, revision);
  let optimiserBinary: string | null = null;
  for (const name of isWin ? ['PigFarmRust.exe'] : ['PigFarmRust']) {
    const p = join(path, 'optimization_program', 'target', 'release', name);
    if (await exists(p)) optimiserBinary = p;
  }
  return { path, valid: missing.length === 0, missing, revision, games, optimiserBinary, pythonCandidates: await pythonCandidates(path, studioEnv) };
}

/**
 * Folder that holds Studio's bundled Python helper scripts. `mainDir` is the
 * compiled main-process folder (out/main). In packaged builds the scripts are
 * unpacked from the app archive, because Python can't read inside app.asar.
 */
export function scriptsDir(mainDir: string): string {
  return join(mainDir, '..', '..', 'resources', 'python').replace(/app\.asar([\\/])/, 'app.asar.unpacked$1');
}

/** Environment for running Python: UTF-8 output and no inherited PYTHONPATH/PYTHONHOME surprises. */
export function pythonEnv(extraPath: string[] = []): NodeJS.ProcessEnv {
  const env = envWithCargo({ ...process.env });
  delete env.PYTHONHOME;
  env.PYTHONPATH = extraPath.join(isWin ? ';' : ':');
  env.PYTHONUTF8 = '1';
  env.PYTHONIOENCODING = 'utf-8';
  env.PYTHONUNBUFFERED = '1';
  env.PYTHONDONTWRITEBYTECODE = '1';
  return env;
}

export async function probePython(python: string, scripts: string, sdkRoot: string | null): Promise<{ probe: PythonProbe | null; error: string | null }> {
  if (!python) return { probe: null, error: 'No Python interpreter selected.' };
  const args = [join(scripts, 'gs_probe.py')];
  if (sdkRoot) args.push(sdkRoot);
  const r = await runCapture(python, args, { cwd: scripts, env: pythonEnv(), timeoutMs: 120_000 });
  if (r.code !== 0) {
    return { probe: null, error: (r.stderr || r.stdout || `Python exited with code ${r.code}`).trim().split(/\r?\n/).slice(-6).join('\n') };
  }
  try {
    const line = r.stdout.trim().split(/\r?\n/).pop() ?? '';
    return { probe: JSON.parse(line) as PythonProbe, error: null };
  } catch {
    return { probe: null, error: `Unexpected output from Python: ${r.stdout.slice(0, 400)}` };
  }
}

export async function cargoStatus(): Promise<ToolStatus> {
  const r = await runCapture('cargo', ['--version'], { env: envWithCargo(), timeoutMs: 30_000 });
  if (r.code === 0) return { found: true, version: r.stdout.trim(), path: null, error: null };
  return { found: false, version: null, path: null, error: r.stderr.trim() || 'cargo was not found' };
}

export function systemResources(): SystemResources {
  const c = cpus();
  return {
    cpuCount: c.length,
    cpuModel: c[0]?.model?.trim() ?? 'unknown',
    totalMemoryGb: Math.round((totalmem() / 1024 ** 3) * 10) / 10,
    freeMemoryGb: Math.round((freemem() / 1024 ** 3) * 10) / 10,
    platform: `${process.platform} ${process.arch}`,
  };
}

async function writable(dir: string): Promise<boolean> {
  try {
    await mkdir(dir, { recursive: true });
    await access(dir, fsConstants.W_OK);
    return true;
  } catch {
    return false;
  }
}

function worst(levels: HealthLevel[]): HealthLevel {
  if (levels.includes('error')) return 'error';
  if (levels.includes('warning')) return 'warning';
  if (levels.every((l) => l === 'ok')) return 'ok';
  return 'unknown';
}

export async function connectionStatus(opts: {
  sdkPath: string;
  pythonPath: string;
  workspaceRoot: string;
  scripts: string;
  studioEnv: string;
}): Promise<SdkConnectionStatus> {
  const health: HealthItem[] = [];
  const inspection = opts.sdkPath ? await inspectSdk(opts.sdkPath, opts.studioEnv) : null;

  if (!inspection) {
    health.push({ id: 'sdk', label: 'SDK folder', level: 'error', detail: 'No SDK selected. Use Detect SDK or Browse for SDK.' });
  } else if (!inspection.valid) {
    health.push({ id: 'sdk', label: 'SDK folder', level: 'error', detail: `This folder is not a Math SDK checkout. Missing: ${inspection.missing.join(', ')}` });
  } else {
    health.push({ id: 'sdk', label: 'SDK folder', level: 'ok', detail: `${inspection.games.length} games found` });
    const rev = inspection.revision;
    if (!rev.commit) health.push({ id: 'revision', label: 'SDK revision', level: 'warning', detail: 'Not a Git checkout, so the exact SDK version cannot be recorded.' });
    else if (rev.dirtyFiles && rev.dirtyFiles.length)
      health.push({ id: 'revision', label: 'SDK revision', level: 'warning', detail: `${rev.shortCommit} with ${rev.dirtyFiles.length} locally modified file(s): ${rev.dirtyFiles.slice(0, 4).join(', ')}${rev.dirtyFiles.length > 4 ? '…' : ''}` });
    else health.push({ id: 'revision', label: 'SDK revision', level: 'ok', detail: `${rev.shortCommit}${rev.branch ? ` (${rev.branch})` : ''}${rev.source === 'git-files' ? ', read without Git' : ''}` });
  }

  const python = opts.pythonPath || inspection?.pythonCandidates[0] || '';
  const { probe, error: probeError } = python ? await probePython(python, opts.scripts, inspection?.valid ? inspection.path : null) : { probe: null, error: 'No Python environment found. Use Configure Python.' };

  if (!probe) {
    health.push({ id: 'python', label: 'Python', level: 'error', detail: probeError ?? 'Python could not be started.' });
  } else {
    const [maj, min] = probe.python.version.split('.').map(Number);
    const okVersion = maj > 3 || (maj === 3 && min >= 12);
    health.push({
      id: 'python',
      label: 'Python',
      level: okVersion ? 'ok' : 'error',
      detail: `${probe.python.version} ${probe.python.isVenv ? '(virtual environment)' : '(system)'}${okVersion ? '' : '. The SDK requires Python 3.12 or newer (setup.py).'}`,
    });
    const missing = Object.entries(probe.packages).filter(([, p]) => p.required && !p.installed);
    health.push({
      id: 'packages',
      label: 'Required packages',
      level: missing.length ? 'error' : 'ok',
      detail: missing.length ? `Missing: ${missing.map(([n]) => n).join(', ')}. Use Configure Python → Install requirements.` : 'numpy, zstandard, toml and xlsxwriter are installed',
    });
    if (probe.sdk) {
      const failed = Object.entries(probe.sdk.modules).filter(([, e]) => e);
      health.push({
        id: 'import',
        label: 'SDK import test',
        level: probe.sdk.importOk ? 'ok' : 'error',
        detail: probe.sdk.importOk ? 'All SDK modules load from the selected folder' : failed.length ? `${failed[0][0]}: ${failed[0][1]}` : probe.sdk.error ?? `SDK code loaded from ${probe.sdk.resolvedRoot}`,
      });
    }
    const url = probe.editableInstall?.directUrl?.url;
    if (url && inspection) {
      const dir = decodeURIComponent(url.replace(/^file:\/\/\/?/, '')).replace(/\//g, isWin ? '\\' : '/');
      const norm = (p: string) => resolve(isWin ? p : `/${p.replace(/^\/+/, '')}`).toLowerCase();
      if (norm(dir) !== norm(inspection.path)) {
        health.push({
          id: 'editable',
          label: 'Editable install',
          level: 'warning',
          detail: `This environment has the SDK installed from ${dir}, not from the selected folder. Studio always runs the selected SDK (it sets the module path explicitly), so this only affects manual runs outside Studio.`,
        });
      }
    }
  }

  const cargo = await cargoStatus();
  health.push({
    id: 'optimiser',
    label: 'Optimiser (Rust)',
    level: cargo.found ? 'ok' : 'warning',
    detail: cargo.found
      ? `${cargo.version}. The first optimisation run compiles the optimiser (a few minutes).`
      : 'Cargo not found. Simulations work, but optimisation needs Rust: install it from rustup.rs.',
  });

  health.push({
    id: 'workspace',
    label: 'Working folder',
    level: (await writable(opts.workspaceRoot)) ? 'ok' : 'error',
    detail: opts.workspaceRoot,
  });

  return {
    sdkPath: opts.sdkPath,
    pythonPath: opts.pythonPath,
    resolvedPython: python,
    workspaceRoot: opts.workspaceRoot,
    inspection,
    probe,
    probeError,
    cargo,
    system: systemResources(),
    health,
    overall: worst(health.map((h) => h.level)),
    checkedAt: new Date().toISOString(),
  };
}

