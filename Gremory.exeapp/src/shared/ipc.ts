/**
 * The complete contract between the renderer and the main process.
 *
 * The renderer never gets Node or Electron access. It can only call the
 * functions declared in `GremoryApi`, which the preload script maps 1:1 to the
 * channels below. Every main-process handler validates its arguments and
 * returns a `Result`, so errors arrive as data instead of rejected promises.
 */

import type { GameConfig, NewGameInput } from './game-config.ts';
import type { IntegrationDescriptor } from './integrations.ts';

export type ErrorCode =
  | 'INVALID_INPUT'
  | 'NOT_FOUND'
  | 'ALREADY_EXISTS'
  | 'IO_ERROR'
  | 'FORBIDDEN'
  | 'INVALID_PROJECT'
  | 'INTERNAL';

export interface AppError {
  code: ErrorCode;
  message: string;
  /** Field-level problems, keyed by field name (wizard validation). */
  fields?: Record<string, string>;
}

export type Result<T> = { ok: true; data: T } | { ok: false; error: AppError };

export interface AppInfo {
  name: string;
  version: string;
  platform: string;
  versions: { electron: string; chrome: string; node: string };
  paths: { userData: string; registry: string; settings: string; defaultProjects: string };
}

export interface Settings {
  defaultProjectsDirectory: string;
  sidebarCollapsed: boolean;
  reduceMotion: boolean;
  /** Read-only reference to the Gremory Engine repository. Never written to. */
  engineRepositoryPath: string;
}

export type ProjectHealth = 'ok' | 'missing' | 'invalid';

export interface ProjectSummary {
  id: string;
  name: string;
  path: string;
  gameType: GameConfig['gameType'] | null;
  reelsSummary: string | null;
  themeName: string | null;
  accent: string | null;
  createdAt: string;
  updatedAt: string;
  lastOpenedAt: string | null;
  health: ProjectHealth;
  problem?: string;
}

export interface ProjectDetail {
  summary: ProjectSummary;
  config: GameConfig | null;
  configPath: string;
}

export interface RemoveProjectOptions {
  /** true: move the project folder to the Recycle Bin. false: only forget it. */
  deleteFiles: boolean;
}

export interface EngineInspection {
  path: string;
  found: boolean;
  packageName?: string;
  packageManager?: string;
  nodeEngine?: string;
  gameApps: string[];
  packages: string[];
  versions: Record<string, string>;
  message?: string;
}

export interface GremoryApi {
  app: {
    getInfo(): Promise<Result<AppInfo>>;
  };
  settings: {
    get(): Promise<Result<Settings>>;
    update(patch: Partial<Settings>): Promise<Result<Settings>>;
  };
  projects: {
    list(): Promise<Result<ProjectSummary[]>>;
    get(id: string): Promise<Result<ProjectDetail>>;
    create(input: NewGameInput): Promise<Result<ProjectSummary>>;
    rename(id: string, name: string): Promise<Result<ProjectSummary>>;
    remove(id: string, options: RemoveProjectOptions): Promise<Result<{ removed: true; trashed: boolean }>>;
    markOpened(id: string): Promise<Result<ProjectSummary>>;
    /** Adds an existing project folder (containing gremory.project.json) via a folder picker. */
    importExisting(): Promise<Result<ProjectSummary | null>>;
    checkLocation(parentDirectory: string, name: string): Promise<Result<{ targetPath: string }>>;
  };
  system: {
    chooseDirectory(defaultPath?: string): Promise<Result<string | null>>;
    revealProject(id: string): Promise<Result<void>>;
    openDataFolder(): Promise<Result<void>>;
    openExternal(url: string): Promise<Result<void>>;
  };
  integrations: {
    list(): Promise<Result<IntegrationDescriptor[]>>;
    inspectEngine(path?: string): Promise<Result<EngineInspection>>;
  };
}

/** Every IPC channel. Preload and main both derive from this table. */
export const CHANNELS = {
  'app.getInfo': 'gs:app:getInfo',
  'settings.get': 'gs:settings:get',
  'settings.update': 'gs:settings:update',
  'projects.list': 'gs:projects:list',
  'projects.get': 'gs:projects:get',
  'projects.create': 'gs:projects:create',
  'projects.rename': 'gs:projects:rename',
  'projects.remove': 'gs:projects:remove',
  'projects.markOpened': 'gs:projects:markOpened',
  'projects.importExisting': 'gs:projects:importExisting',
  'projects.checkLocation': 'gs:projects:checkLocation',
  'system.chooseDirectory': 'gs:system:chooseDirectory',
  'system.revealProject': 'gs:system:revealProject',
  'system.openDataFolder': 'gs:system:openDataFolder',
  'system.openExternal': 'gs:system:openExternal',
  'integrations.list': 'gs:integrations:list',
  'integrations.inspectEngine': 'gs:integrations:inspectEngine',
} as const;

export type ChannelKey = keyof typeof CHANNELS;

/** Links that the renderer may open in the user's browser. */
export const EXTERNAL_URL_ALLOWLIST = [
  'https://github.com/',
  'https://www.electronjs.org/',
  'https://svelte.dev/',
  'https://pixijs.com/',
  'https://gsap.com/',
];
