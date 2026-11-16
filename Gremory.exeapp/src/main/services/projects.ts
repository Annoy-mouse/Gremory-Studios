import { access, mkdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { constants as fsConstants } from 'node:fs';
import { isAbsolute, join, normalize, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import {
  CONFIG_FILE_NAME,
  CONFIG_SCHEMA_VERSION,
  describeReels,
  isGameType,
  normaliseReels,
  slugify,
  validateGameConfig,
  validateGameName,
  validateReels,
  type GameConfig,
  type NewGameInput,
  type ReelConfig,
} from '../../shared/game-config.ts';
import { findThemePreset } from '../../shared/themes.ts';
import type { ProjectDetail, ProjectSummary, RemoveProjectOptions } from '../../shared/ipc.ts';
import { AppFailure } from '../errors.ts';
import { Mutex, readJson, writeJsonAtomic } from './json-store.ts';

/** One entry in the registry kept in the app's data folder. */
interface RegistryEntry {
  id: string;
  path: string;
  addedAt: string;
  lastOpenedAt: string | null;
  /** Last known values, shown if the project folder goes missing. */
  cachedName: string;
  cachedGameType: string | null;
}

interface Registry {
  version: 1;
  projects: RegistryEntry[];
}

export interface ProjectServiceOptions {
  registryFile: string;
  /** Folder the app may create on demand (the default projects location). */
  defaultProjectsDirectory: () => Promise<string>;
  /** Moves a folder to the OS Recycle Bin. Injected so tests can run without Electron. */
  trash: (path: string) => Promise<void>;
  appVersion: string;
}

const SUBFOLDERS = ['assets/symbols', 'assets/backgrounds', 'assets/audio', 'assets/animations', 'exports'];

export class ProjectService {
  private readonly lock = new Mutex();

  constructor(private readonly opts: ProjectServiceOptions) {}

  // -------------------------------------------------------------------------
  // Registry
  // -------------------------------------------------------------------------

  private async readRegistry(): Promise<Registry> {
    let raw: unknown;
    try {
      raw = await readJson(this.opts.registryFile);
    } catch (err) {
      // Preserve the unreadable file for recovery instead of silently overwriting it.
      const backup = `${this.opts.registryFile}.corrupt-${Date.now()}`;
      console.error('[gremory-studio] project registry is corrupt; backing up to', backup, err);
      await rename(this.opts.registryFile, backup).catch(() => undefined);
      return { version: 1, projects: [] };
    }
    if (!raw || typeof raw !== 'object' || !Array.isArray((raw as Registry).projects)) {
      return { version: 1, projects: [] };
    }
    const projects = (raw as Registry).projects.filter(
      (p): p is RegistryEntry => !!p && typeof p.id === 'string' && typeof p.path === 'string',
    );
    return { version: 1, projects };
  }

  private writeRegistry(reg: Registry): Promise<void> {
    return writeJsonAtomic(this.opts.registryFile, reg);
  }

  private async findEntry(id: unknown): Promise<{ reg: Registry; entry: RegistryEntry }> {
    if (typeof id !== 'string' || id.length === 0) throw new AppFailure('INVALID_INPUT', 'Missing project id.');
    const reg = await this.readRegistry();
    const entry = reg.projects.find((p) => p.id === id);
    if (!entry) throw new AppFailure('NOT_FOUND', 'That project is no longer in your list.');
    return { reg, entry };
  }

  // -------------------------------------------------------------------------
  // Reading
  // -------------------------------------------------------------------------

  private async loadConfig(entry: RegistryEntry): Promise<{ config: GameConfig | null; health: ProjectSummary['health']; problem?: string }> {
    const file = join(entry.path, CONFIG_FILE_NAME);
    let raw: unknown;
    try {
      raw = await readJson(file);
    } catch {
      return { config: null, health: 'invalid', problem: `${CONFIG_FILE_NAME} is not valid JSON.` };
    }
    if (raw === undefined) {
      return { config: null, health: 'missing', problem: 'The project folder or its configuration file could not be found.' };
    }
    const problems = validateGameConfig(raw);
    if (problems.length > 0) return { config: null, health: 'invalid', problem: problems.join(' ') };
    const config = raw as GameConfig;
    if (config.id !== entry.id) {
      return { config: null, health: 'invalid', problem: 'The configuration file belongs to a different project.' };
    }
    return { config, health: 'ok' };
  }

  private toSummary(entry: RegistryEntry, config: GameConfig | null, health: ProjectSummary['health'], problem?: string): ProjectSummary {
    return {
      id: entry.id,
      name: config?.name ?? entry.cachedName,
      path: entry.path,
      gameType: config?.gameType ?? (isGameType(entry.cachedGameType) ? entry.cachedGameType : null),
      reelsSummary: config ? describeReels(config.reels) : null,
      themeName: config?.theme.name ?? null,
      accent: config?.theme.palette.primary ?? null,
      createdAt: config?.createdAt ?? entry.addedAt,
      updatedAt: config?.updatedAt ?? entry.addedAt,
      lastOpenedAt: entry.lastOpenedAt,
      health,
      ...(problem ? { problem } : {}),
    };
  }

  async list(): Promise<ProjectSummary[]> {
    const reg = await this.readRegistry();
    const out = await Promise.all(
      reg.projects.map(async (entry) => {
        const { config, health, problem } = await this.loadConfig(entry);
        return this.toSummary(entry, config, health, problem);
      }),
    );
    // Most recently used first.
    return out.sort((a, b) => recency(b).localeCompare(recency(a)));
  }

  async get(id: unknown): Promise<ProjectDetail> {
    const { entry } = await this.findEntry(id);
    const { config, health, problem } = await this.loadConfig(entry);
    return { summary: this.toSummary(entry, config, health, problem), config, configPath: join(entry.path, CONFIG_FILE_NAME) };
  }

  /** Where a new project would be created, or a field error explaining why it can't. */
  async checkLocation(parentDirectory: unknown, name: unknown): Promise<{ targetPath: string }> {
    const nameError = validateGameName(name);
    if (nameError) throw new AppFailure('INVALID_INPUT', nameError, { name: nameError });
    const parent = await this.resolveParent(parentDirectory, false);
    const targetPath = join(parent, slugify(name as string));
    if (await exists(targetPath)) {
      const msg = `A folder called “${slugify(name as string)}” already exists in this location. Choose another name or location.`;
      throw new AppFailure('ALREADY_EXISTS', msg, { location: msg });
    }
    return { targetPath };
  }

  private async resolveParent(parentDirectory: unknown, createIfDefault: boolean): Promise<string> {
    if (typeof parentDirectory !== 'string' || parentDirectory.trim() === '') {
      const msg = 'Choose where to store the project.';
      throw new AppFailure('INVALID_INPUT', msg, { location: msg });
    }
    const trimmed = parentDirectory.trim();
    if (!isAbsolute(trimmed)) {
      const msg = 'Use a full folder path, for example C:\\Users\\You\\Documents.';
      throw new AppFailure('INVALID_INPUT', msg, { location: msg });
    }
    const parent = resolve(normalize(trimmed));
    const info = await stat(parent).catch(() => undefined);
    if (!info) {
      const defaultDir = resolve(await this.opts.defaultProjectsDirectory());
      if (samePath(parent, defaultDir)) {
        if (createIfDefault) await mkdir(parent, { recursive: true });
        return parent;
      }
      const msg = 'That folder does not exist.';
      throw new AppFailure('INVALID_INPUT', msg, { location: msg });
    }
    if (!info.isDirectory()) {
      const msg = 'That path is a file, not a folder.';
      throw new AppFailure('INVALID_INPUT', msg, { location: msg });
    }
    try {
      await access(parent, fsConstants.W_OK);
    } catch {
      const msg = 'You do not have permission to write to that folder.';
      throw new AppFailure('FORBIDDEN', msg, { location: msg });
    }
    return parent;
  }

  // -------------------------------------------------------------------------
  // Writing
  // -------------------------------------------------------------------------

  create(input: unknown): Promise<ProjectSummary> {
    return this.lock.run(async () => {
      const i = validateNewGameInput(input);
      const theme = findThemePreset(i.themePresetId)!;
      const parent = await this.resolveParent(i.parentDirectory, true);
      const slug = slugify(i.name);
      const target = join(parent, slug);

      const reg = await this.readRegistry();
      if (await exists(target)) {
        const msg = `A folder called “${slug}” already exists in this location. Choose another name or location.`;
        throw new AppFailure('ALREADY_EXISTS', msg, { location: msg });
      }

      const now = new Date().toISOString();
      const config: GameConfig = {
        $schema: 'gremory-studio/game-config',
        schemaVersion: CONFIG_SCHEMA_VERSION,
        id: randomUUID(),
        name: i.name,
        slug,
        gameType: i.gameType,
        reels: normaliseReels(i.reels),
        theme: {
          presetId: theme.presetId,
          name: theme.name,
          palette: { ...theme.palette },
          symbols: [...theme.symbols],
        },
        status: 'draft',
        createdAt: now,
        updatedAt: now,
        studio: { createdWith: `Gremory Studio ${this.opts.appVersion}` },
      };
      const problems = validateGameConfig(config);
      if (problems.length) throw new AppFailure('INTERNAL', `Generated configuration failed validation: ${problems.join(' ')}`);

      // Create the folder exclusively (fails if something appeared since the check).
      try {
        await mkdir(target);
      } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'EEXIST') {
          const msg = `A folder called “${slug}” already exists in this location.`;
          throw new AppFailure('ALREADY_EXISTS', msg, { location: msg });
        }
        throw err;
      }
      try {
        for (const sub of SUBFOLDERS) await mkdir(join(target, sub), { recursive: true });
        await writeJsonAtomic(join(target, CONFIG_FILE_NAME), config);
        await writeFile(join(target, 'README.md'), projectReadme(config), 'utf8');

        reg.projects.push({
          id: config.id,
          path: target,
          addedAt: now,
          lastOpenedAt: now,
          cachedName: config.name,
          cachedGameType: config.gameType,
        });
        await this.writeRegistry(reg);
      } catch (err) {
        // Roll back: only remove the folder this call just created.
        await rm(target, { recursive: true, force: true }).catch(() => undefined);
        throw err;
      }
      return this.toSummary(reg.projects[reg.projects.length - 1], config, 'ok');
    });
  }

  rename(id: unknown, name: unknown): Promise<ProjectSummary> {
    return this.lock.run(async () => {
      const nameError = validateGameName(name);
      if (nameError) throw new AppFailure('INVALID_INPUT', nameError, { name: nameError });
      const { reg, entry } = await this.findEntry(id);
      const { config, problem } = await this.loadConfig(entry);
      if (!config) throw new AppFailure('INVALID_PROJECT', `Can’t rename: ${problem ?? 'the project could not be read.'}`);
      const updated: GameConfig = { ...config, name: (name as string).trim(), updatedAt: new Date().toISOString() };
      await writeJsonAtomic(join(entry.path, CONFIG_FILE_NAME), updated);
      entry.cachedName = updated.name;
      await this.writeRegistry(reg);
      return this.toSummary(entry, updated, 'ok');
    });
  }

  markOpened(id: unknown): Promise<ProjectSummary> {
    return this.lock.run(async () => {
      const { reg, entry } = await this.findEntry(id);
      entry.lastOpenedAt = new Date().toISOString();
      await this.writeRegistry(reg);
      const { config, health, problem } = await this.loadConfig(entry);
      return this.toSummary(entry, config, health, problem);
    });
  }

  remove(id: unknown, options: unknown): Promise<{ removed: true; trashed: boolean }> {
    return this.lock.run(async () => {
      const deleteFiles = !!(options && typeof options === 'object' && (options as RemoveProjectOptions).deleteFiles === true);
      const { reg, entry } = await this.findEntry(id);
      let trashed = false;
      if (deleteFiles) {
        const { config, health } = await this.loadConfig(entry);
        if (health === 'ok' && config) {
          // Safety: only trash a folder whose config proves it is this project.
          await this.opts.trash(entry.path);
          trashed = true;
        } else if (health === 'invalid') {
          throw new AppFailure(
            'INVALID_PROJECT',
            'This folder’s configuration could not be verified, so Studio will not delete it. Remove it from the list instead and delete the folder yourself if you are sure.',
          );
        }
        // 'missing': nothing on disk to delete; just forget it.
      }
      reg.projects = reg.projects.filter((p) => p.id !== entry.id);
      await this.writeRegistry(reg);
      return { removed: true, trashed };
    });
  }

  importExisting(folder: string): Promise<ProjectSummary> {
    return this.lock.run(async () => {
      const dir = resolve(folder);
      const raw = await readJson(join(dir, CONFIG_FILE_NAME)).catch(() => {
        throw new AppFailure('INVALID_PROJECT', `${CONFIG_FILE_NAME} in that folder is not valid JSON.`);
      });
      if (raw === undefined) {
        throw new AppFailure('NOT_FOUND', `That folder is not a Gremory Studio project (no ${CONFIG_FILE_NAME} found).`);
      }
      const problems = validateGameConfig(raw);
      if (problems.length) throw new AppFailure('INVALID_PROJECT', `The project file is invalid: ${problems.join(' ')}`);
      const config = raw as GameConfig;
      const reg = await this.readRegistry();
      const existing = reg.projects.find((p) => p.id === config.id);
      if (existing) {
        if (samePath(existing.path, dir)) return this.toSummary(existing, config, 'ok');
        throw new AppFailure('ALREADY_EXISTS', `“${config.name}” is already in your list at ${existing.path}.`);
      }
      const entry: RegistryEntry = {
        id: config.id,
        path: dir,
        addedAt: new Date().toISOString(),
        lastOpenedAt: new Date().toISOString(),
        cachedName: config.name,
        cachedGameType: config.gameType,
      };
      reg.projects.push(entry);
      await this.writeRegistry(reg);
      return this.toSummary(entry, config, 'ok');
    });
  }

  /** Path of a registered project, for "Show in Explorer". */
  async pathOf(id: unknown): Promise<string> {
    return (await this.findEntry(id)).entry.path;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function validateNewGameInput(input: unknown): NewGameInput {
  if (!input || typeof input !== 'object') throw new AppFailure('INVALID_INPUT', 'Missing game details.');
  const i = input as Record<string, unknown>;
  const fields: Record<string, string> = {};
  const nameErr = validateGameName(i.name);
  if (nameErr) fields.name = nameErr;
  if (!isGameType(i.gameType)) {
    fields.gameType = 'Choose a game type.';
  } else {
    for (const [k, v] of Object.entries(validateReels(i.gameType, i.reels))) if (v) fields[k] = v;
  }
  if (typeof i.themePresetId !== 'string' || !findThemePreset(i.themePresetId)) fields.theme = 'Choose a theme or the blank template.';
  if (Object.keys(fields).length) {
    throw new AppFailure('INVALID_INPUT', Object.values(fields)[0]!, fields);
  }
  return {
    name: (i.name as string).trim(),
    gameType: i.gameType as NewGameInput['gameType'],
    reels: i.reels as ReelConfig,
    themePresetId: i.themePresetId as string,
    parentDirectory: i.parentDirectory as string,
  };
}

async function exists(p: string): Promise<boolean> {
  return stat(p).then(
    () => true,
    () => false,
  );
}

function samePath(a: string, b: string): boolean {
  const n = (p: string) => resolve(p).replace(/[\\/]+$/, '');
  return process.platform === 'win32' ? n(a).toLowerCase() === n(b).toLowerCase() : n(a) === n(b);
}

function recency(p: ProjectSummary): string {
  return p.lastOpenedAt && p.lastOpenedAt > p.updatedAt ? p.lastOpenedAt : p.updatedAt;
}

function projectReadme(c: GameConfig): string {
  return `# ${c.name}

Created with Gremory Studio on ${c.createdAt.slice(0, 10)}.

- **Game type:** ${c.gameType}
- **Layout:** ${describeReels(c.reels)}
- **Theme:** ${c.theme.name}

This is a **draft project**: it holds the game configuration only and is not playable yet.
\`${CONFIG_FILE_NAME}\` is the source of truth. Edit it through Gremory Studio where possible.

| Folder | Purpose |
| --- | --- |
| assets/symbols | Symbol artwork |
| assets/backgrounds | Backgrounds and frames |
| assets/audio | Music and sound effects |
| assets/animations | Spine / sprite animation sources |
| exports | Build output (future) |
`;
}
