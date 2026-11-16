import { isAbsolute } from 'node:path';
import type { Settings } from '../../shared/ipc.ts';
import { AppFailure } from '../errors.ts';
import { Mutex, readJson, writeJsonAtomic } from './json-store.ts';

export class SettingsService {
  private cache: Settings | undefined;
  private readonly lock = new Mutex();

  constructor(
    private readonly file: string,
    private readonly defaults: Settings,
  ) {}

  async get(): Promise<Settings> {
    if (this.cache) return { ...this.cache };
    let stored: unknown;
    try {
      stored = await readJson(this.file);
    } catch (err) {
      // Corrupt settings should never stop the app from starting.
      console.warn('[gremory-studio] settings file unreadable, using defaults:', err);
    }
    this.cache = { ...this.defaults, ...sanitise(stored) };
    return { ...this.cache };
  }

  update(patch: unknown): Promise<Settings> {
    return this.lock.run(async () => {
      if (typeof patch !== 'object' || patch === null) throw new AppFailure('INVALID_INPUT', 'Invalid settings.');
      const clean = sanitise(patch);
      const p = patch as Record<string, unknown>;
      for (const key of Object.keys(p)) {
        if (!(key in clean)) throw new AppFailure('INVALID_INPUT', `Invalid value for setting “${key}”.`);
      }
      const next = { ...(await this.get()), ...clean };
      await writeJsonAtomic(this.file, next);
      this.cache = next;
      return { ...next };
    });
  }
}

/** Keeps only known keys with correct types. */
function sanitise(input: unknown): Partial<Settings> {
  if (typeof input !== 'object' || input === null) return {};
  const i = input as Record<string, unknown>;
  const out: Partial<Settings> = {};
  if (typeof i.defaultProjectsDirectory === 'string' && isAbsolute(i.defaultProjectsDirectory)) {
    out.defaultProjectsDirectory = i.defaultProjectsDirectory;
  }
  if (typeof i.engineRepositoryPath === 'string' && (i.engineRepositoryPath === '' || isAbsolute(i.engineRepositoryPath))) {
    out.engineRepositoryPath = i.engineRepositoryPath;
  }
  for (const key of ['mathSdkPath', 'mathPythonPath', 'engineNodePath', 'enginePnpmPath'] as const) {
    if (typeof i[key] === 'string' && (i[key] === '' || isAbsolute(i[key] as string))) out[key] = i[key] as string;
  }
  if (typeof i.mathWorkspaceRoot === 'string' && isAbsolute(i.mathWorkspaceRoot)) out.mathWorkspaceRoot = i.mathWorkspaceRoot;
  for (const key of ['sidebarCollapsed', 'reduceMotion', 'mathAdvanced'] as const) {
    if (typeof i[key] === 'boolean') out[key] = i[key];
  }
  return out;
}
