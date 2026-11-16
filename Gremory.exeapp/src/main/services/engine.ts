import { readdir, readFile, stat } from 'node:fs/promises';
import { isAbsolute, join } from 'node:path';
import type { EngineInspection } from '../../shared/ipc.ts';

const TRACKED = ['svelte', 'pixi.js', 'gsap', 'vite', 'typescript', '@sveltejs/kit', 'turbo'];

/**
 * Read-only inspection of the Gremory Engine monorepo. This only reads
 * package.json files; it never writes, installs or runs anything in the repo.
 */
export async function inspectEngine(path: string): Promise<EngineInspection> {
  const empty: EngineInspection = { path, found: false, gameApps: [], packages: [], versions: {} };
  if (!path || !isAbsolute(path)) return { ...empty, message: 'Set the engine location in Settings.' };
  const info = await stat(path).catch(() => undefined);
  if (!info?.isDirectory()) return { ...empty, message: 'Folder not found.' };

  const rootPkg = await readPkg(join(path, 'package.json'));
  if (!rootPkg) return { ...empty, message: 'No package.json found. Is this the engine repository?' };
  const hasWorkspace = await stat(join(path, 'pnpm-workspace.yaml')).then(
    () => true,
    () => false,
  );
  if (!hasWorkspace) return { ...empty, message: 'No pnpm-workspace.yaml found. Is this the engine repository?' };

  const gameApps = await listDirs(join(path, 'apps'));
  const packages = await listDirs(join(path, 'packages'));

  const versions: Record<string, string> = {};
  for (const dir of [...gameApps.map((a) => join(path, 'apps', a)), ...packages.map((p) => join(path, 'packages', p)), path]) {
    const pkg = await readPkg(join(dir, 'package.json'));
    if (!pkg) continue;
    for (const deps of [pkg.dependencies, pkg.devDependencies, pkg.peerDependencies]) {
      if (!deps || typeof deps !== 'object') continue;
      for (const name of TRACKED) {
        const v = (deps as Record<string, unknown>)[name];
        if (typeof v === 'string' && !v.startsWith('workspace:') && !versions[name]) versions[name] = v;
      }
    }
  }

  const engines = rootPkg.engines as Record<string, string> | undefined;
  return {
    path,
    found: true,
    packageName: typeof rootPkg.name === 'string' ? rootPkg.name : undefined,
    packageManager: typeof rootPkg.packageManager === 'string' ? rootPkg.packageManager : undefined,
    nodeEngine: engines?.node,
    gameApps,
    packages,
    versions,
  };
}

async function readPkg(file: string): Promise<Record<string, unknown> | undefined> {
  try {
    const parsed: unknown = JSON.parse(await readFile(file, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

async function listDirs(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries.filter((e) => e.isDirectory() && !e.name.startsWith('.')).map((e) => e.name).sort();
  } catch {
    return [];
  }
}
