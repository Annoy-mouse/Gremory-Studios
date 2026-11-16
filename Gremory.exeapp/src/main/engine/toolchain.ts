import { readdir, readFile, realpath, stat } from 'node:fs/promises';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { runCapture } from '../math/proc.ts';

/**
 * Finds Node.js and pnpm without relying on a shell. On Windows, Studio is
 * usually started from the Start menu, so per-shell tools such as fnm aren't
 * on PATH: their install folders are searched as well.
 *
 * pnpm is always run as an explicit executable (pnpm.exe) or as
 * `node <pnpm.cjs>`, never through a .cmd shim or a shell.
 */

export interface ToolInfo {
  path: string;
  version: string;
  source: string;
}

export interface PnpmInfo extends ToolInfo {
  /** 'exe': run directly. 'script': run with node. */
  kind: 'exe' | 'script';
}

export interface Toolchain {
  node: ToolInfo | null;
  nodeCandidates: ToolInfo[];
  pnpm: PnpmInfo | null;
  git: ToolInfo | null;
  problems: string[];
}

const isWin = process.platform === 'win32';
const exists = (p: string) => stat(p).then(() => true, () => false);

/** Compare dotted versions (e.g. "22.16.0" vs "22.12"). */
export function compareVersions(a: string, b: string): number {
  const pa = a.replace(/^v/, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  const pb = b.replace(/^v/, '').split(/[.-]/).map((x) => parseInt(x, 10) || 0);
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d) return d;
  }
  return 0;
}

/** True if `version` satisfies a simple range such as ">=22.16.0", "^22", "22.x" or "20 || 22". */
export function satisfies(version: string, range: string | undefined): boolean {
  if (!range) return true;
  return range.split('||').some((part) => {
    const r = part.trim();
    let m: RegExpMatchArray | null;
    if ((m = r.match(/^>=\s*v?([\d.]+)$/))) return compareVersions(version, m[1]) >= 0;
    if ((m = r.match(/^>\s*v?([\d.]+)$/))) return compareVersions(version, m[1]) > 0;
    if ((m = r.match(/^\^v?(\d+)(?:\.[\d.]+)?$/))) return version.replace(/^v/, '').split('.')[0] === m[1] && compareVersions(version, r.slice(1)) >= 0;
    if ((m = r.match(/^v?(\d+)(?:\.x)?$/))) return version.replace(/^v/, '').split('.')[0] === m[1];
    return true; // unknown syntax: don't block
  });
}

async function whichAll(name: string): Promise<string[]> {
  const r = await runCapture(isWin ? 'where' : 'which', isWin ? [name] : ['-a', name], { timeoutMs: 15_000 });
  return r.code === 0 ? r.stdout.split(/\r?\n/).map((l) => l.trim()).filter(Boolean) : [];
}

async function nodeVersion(path: string): Promise<string | null> {
  const r = await runCapture(path, ['--version'], { timeoutMs: 20_000 });
  return r.code === 0 ? r.stdout.trim().replace(/^v/, '') : null;
}

/** Folders where fnm, nvm-windows, Volta and the official installer put node. */
async function knownNodeLocations(): Promise<{ path: string; source: string }[]> {
  const out: { path: string; source: string }[] = [];
  const home = homedir();
  const exe = isWin ? 'node.exe' : 'node';
  const fnmRoots = [
    process.env.FNM_DIR,
    isWin ? join(process.env.APPDATA ?? join(home, 'AppData', 'Roaming'), 'fnm') : join(home, '.local', 'share', 'fnm'),
    isWin ? join(process.env.LOCALAPPDATA ?? join(home, 'AppData', 'Local'), 'fnm') : join(home, '.fnm'),
    join(home, '.fnm'),
  ].filter(Boolean) as string[];
  for (const root of fnmRoots) {
    const versions = join(root, 'node-versions');
    for (const v of await readdir(versions).catch(() => [] as string[])) {
      const p = isWin ? join(versions, v, 'installation', exe) : join(versions, v, 'installation', 'bin', exe);
      if (await exists(p)) out.push({ path: p, source: `fnm (${v})` });
    }
  }
  if (isWin) {
    for (const p of [
      join(process.env.ProgramFiles ?? 'C:\\Program Files', 'nodejs', exe),
      process.env.NVM_SYMLINK ? join(process.env.NVM_SYMLINK, exe) : '',
      join(process.env.LOCALAPPDATA ?? join(home, 'AppData', 'Local'), 'Volta', 'tools', 'image', 'node'),
    ].filter(Boolean)) {
      if (await exists(p)) out.push({ path: p, source: 'installed' });
    }
    const nvmHome = process.env.NVM_HOME;
    if (nvmHome) {
      for (const v of await readdir(nvmHome).catch(() => [] as string[])) {
        const p = join(nvmHome, v, exe);
        if (await exists(p)) out.push({ path: p, source: `nvm-windows (${v})` });
      }
    }
  } else {
    const nvmDir = join(home, '.nvm', 'versions', 'node');
    for (const v of await readdir(nvmDir).catch(() => [] as string[])) {
      const p = join(nvmDir, v, 'bin', exe);
      if (await exists(p)) out.push({ path: p, source: `nvm (${v})` });
    }
  }
  return out;
}

async function pnpmVersion(p: PnpmInfo, node: string | null): Promise<string | null> {
  const [file, args] = p.kind === 'exe' ? [p.path, ['--version']] : [node ?? 'node', [p.path, '--version']];
  const r = await runCapture(file, args, { timeoutMs: 60_000, env: { ...process.env, COREPACK_ENABLE_DOWNLOAD_PROMPT: '0' } });
  return r.code === 0 ? r.stdout.trim().split(/\r?\n/).pop()!.trim() : null;
}

async function pnpmCandidates(nodePath: string | null): Promise<{ kind: 'exe' | 'script'; path: string; source: string }[]> {
  const out: { kind: 'exe' | 'script'; path: string; source: string }[] = [];
  const home = homedir();
  for (const w of await whichAll('pnpm')) {
    if (isWin) {
      if (/\.exe$/i.test(w)) out.push({ kind: 'exe', path: w, source: 'PATH' });
      else {
        // npm/corepack shims: run the JavaScript entry point with node instead of the .cmd file.
        for (const js of [join(dirname(w), 'node_modules', 'pnpm', 'bin', 'pnpm.cjs'), join(dirname(w), 'node_modules', 'corepack', 'dist', 'pnpm.js')]) {
          if (await exists(js)) out.push({ kind: 'script', path: js, source: 'PATH' });
        }
      }
    } else {
      const real = await realpath(w).catch(() => w);
      out.push(/\.c?js$/.test(real) ? { kind: 'script', path: real, source: 'PATH' } : { kind: 'exe', path: w, source: 'PATH' });
    }
  }
  if (isWin) {
    const local = process.env.LOCALAPPDATA ?? join(home, 'AppData', 'Local');
    const roaming = process.env.APPDATA ?? join(home, 'AppData', 'Roaming');
    for (const p of [join(local, 'pnpm', 'pnpm.exe'), process.env.PNPM_HOME ? join(process.env.PNPM_HOME, 'pnpm.exe') : '']) {
      if (p && (await exists(p))) out.push({ kind: 'exe', path: p, source: 'standalone' });
    }
    const npmGlobal = join(roaming, 'npm', 'node_modules', 'pnpm', 'bin', 'pnpm.cjs');
    if (await exists(npmGlobal)) out.push({ kind: 'script', path: npmGlobal, source: 'npm global' });
  }
  if (nodePath) {
    const base = isWin ? dirname(nodePath) : join(dirname(nodePath), '..', 'lib');
    for (const js of [join(base, 'node_modules', 'pnpm', 'bin', 'pnpm.cjs'), join(base, 'node_modules', 'corepack', 'dist', 'pnpm.js')]) {
      if (await exists(js)) out.push({ kind: 'script', path: js, source: js.includes('corepack') ? 'corepack' : 'node global' });
    }
  }
  const seen = new Set<string>();
  return out.filter((c) => (seen.has(c.path.toLowerCase()) ? false : (seen.add(c.path.toLowerCase()), true)));
}

export async function detectToolchain(opts: { nodeOverride?: string; pnpmOverride?: string; nodeRange?: string }): Promise<Toolchain> {
  const problems: string[] = [];
  const candidates: ToolInfo[] = [];
  const paths = [
    ...(opts.nodeOverride ? [{ path: opts.nodeOverride, source: 'chosen in Settings' }] : []),
    ...(await whichAll('node')).map((p) => ({ path: p, source: 'PATH' })),
    ...(await knownNodeLocations()),
  ];
  const seen = new Set<string>();
  for (const c of paths) {
    const key = c.path.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    const v = await nodeVersion(c.path);
    if (v) candidates.push({ path: c.path, version: v, source: c.source });
  }
  // Prefer the override, then the newest version that satisfies the engine's "engines.node".
  let node: ToolInfo | null = null;
  if (opts.nodeOverride) node = candidates.find((c) => c.source === 'chosen in Settings') ?? null;
  if (!node) {
    const ok = candidates.filter((c) => satisfies(c.version, opts.nodeRange)).sort((a, b) => compareVersions(b.version, a.version));
    node = ok[0] ?? candidates.sort((a, b) => compareVersions(b.version, a.version))[0] ?? null;
  }
  if (!node) problems.push('Node.js was not found. Install it (e.g. with fnm) or choose node.exe in Settings.');
  else if (!satisfies(node.version, opts.nodeRange)) problems.push(`Node.js ${node.version} doesn’t meet the engine’s requirement (${opts.nodeRange}).`);

  let pnpm: PnpmInfo | null = null;
  const pc = opts.pnpmOverride
    ? [{ kind: (/\.c?js$/i.test(opts.pnpmOverride) ? 'script' : 'exe') as 'exe' | 'script', path: opts.pnpmOverride, source: 'chosen in Settings' }]
    : await pnpmCandidates(node?.path ?? null);
  for (const c of pc) {
    const info = { ...c, version: '' };
    const v = await pnpmVersion(info, node?.path ?? null);
    if (v) {
      pnpm = { ...info, version: v };
      break;
    }
  }
  if (!pnpm) problems.push('pnpm was not found. Install it with “npm install -g pnpm@10”, or choose pnpm in Settings.');

  let git: ToolInfo | null = null;
  const g = await runCapture('git', ['--version'], { timeoutMs: 15_000 });
  if (g.code === 0) git = { path: 'git', version: g.stdout.trim().replace(/^git version /, ''), source: 'PATH' };

  return { node, nodeCandidates: candidates, pnpm, git, problems };
}

/** Environment for running pnpm and the engine's scripts with the selected Node first on PATH. */
export function toolEnv(tc: Toolchain, extra: NodeJS.ProcessEnv = {}): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, ...extra };
  const key = Object.keys(env).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
  if (tc.node) env[key] = [dirname(tc.node.path), env[key] ?? ''].join(delimiter);
  env.COREPACK_ENABLE_DOWNLOAD_PROMPT = '0';
  env.FORCE_COLOR = '0';
  env.NO_COLOR = '1';
  env.CI = env.CI ?? '';
  return env;
}

/** The executable and leading arguments that run pnpm. */
export function pnpmCommand(tc: Toolchain, args: string[]): { file: string; args: string[] } {
  if (!tc.pnpm) throw new Error('pnpm is not available.');
  if (tc.pnpm.kind === 'exe') return { file: tc.pnpm.path, args };
  return { file: tc.node?.path ?? 'node', args: [tc.pnpm.path, ...args] };
}

export async function readJsonFile<T>(p: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(p, 'utf8')) as T;
  } catch {
    return null;
  }
}
