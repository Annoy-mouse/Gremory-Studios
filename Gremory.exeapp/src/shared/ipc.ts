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
import type {
  JobLogLine,
  JobState,
  MathProject,
  MathTargets,
  OutcomeRecord,
  SdkConnectionStatus,
  SimulationSettings,
} from './math.ts';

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
  /** Stake Engine Math SDK checkout (read-only; Studio copies what it needs). */
  mathSdkPath: string;
  /** Python interpreter override. Empty = use the SDK's own environment. */
  mathPythonPath: string;
  /** Machine-local folder for workspaces and simulation output. */
  mathWorkspaceRoot: string;
  /** Show Python paths, logs and raw data in Math Studio. */
  mathAdvanced: boolean;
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
  math: {
    connection(refresh?: boolean): Promise<Result<SdkConnectionStatus>>;
    detectSdk(): Promise<Result<string[]>>;
    setSdkPath(path: string): Promise<Result<SdkConnectionStatus>>;
    browseSdk(): Promise<Result<SdkConnectionStatus | null>>;
    setPython(path: string): Promise<Result<SdkConnectionStatus>>;
    browsePython(): Promise<Result<SdkConnectionStatus | null>>;
    setWorkspaceRoot(): Promise<Result<SdkConnectionStatus | null>>;
    installEnvironment(): Promise<Result<JobState>>;
    openSdkFolder(): Promise<Result<void>>;
    getProject(projectId: string): Promise<Result<{ project: MathProject | null; localRuns: string[] }>>;
    createFromSdkGame(projectId: string, sdkGameId: string): Promise<Result<MathProject>>;
    createFromFolder(projectId: string): Promise<Result<MathProject | null>>;
    describe(projectId: string): Promise<Result<MathProject>>;
    setTargets(projectId: string, targets: MathTargets): Promise<Result<MathProject>>;
    openSource(projectId: string): Promise<Result<void>>;
    startSimulation(projectId: string, settings: SimulationSettings, label?: string): Promise<Result<JobState>>;
    cancel(jobId: string): Promise<Result<boolean>>;
    currentJob(): Promise<Result<{ state: JobState; log: JobLogLine[] } | null>>;
    readLog(projectId: string, runId: string): Promise<Result<string>>;
    openRunFolder(projectId: string, runId: string): Promise<Result<void>>;
    inspectOutcome(projectId: string, runId: string, mode: string, id: number): Promise<Result<OutcomeRecord>>;
    notableOutcomes(projectId: string, runId: string, mode: string): Promise<Result<{ id: number; payoutX: number; probability: number }[]>>;
    approveRun(projectId: string, runId: string, approve: boolean): Promise<Result<MathProject>>;
    deleteRun(projectId: string, runId: string, deleteOutput: boolean): Promise<Result<MathProject>>;
    runPaths(projectId: string, runId: string): Promise<Result<{ outputDir: string; logFile: string; available: boolean }>>;
    exportReport(projectId: string, runId: string, format: 'csv' | 'json'): Promise<Result<string | null>>;
    validateRun(projectId: string, runId: string): Promise<Result<JobState>>;
    savePublishFiles(projectId: string, runId: string): Promise<Result<{ path: string; files: number; bytes: number } | null>>;
    exportZip(projectId: string, runId: string): Promise<Result<{ path: string; files: number; bytes: number } | null>>;
    revealExport(path: string): Promise<Result<void>>;
    claudeBrief(projectId: string, request: string): Promise<Result<string>>;
    claudeCli(): Promise<Result<{ found: boolean; version: string | null }>>;
    /** Subscribe to live job state and log lines. Returns an unsubscribe function. */
    onEvent(listener: (e: MathEvent) => void): () => void;
  };
}

export type MathEvent = { type: 'job'; state: JobState } | { type: 'log'; lines: JobLogLine[] };

/** The single push channel from main to renderer. */
export const MATH_EVENT_CHANNEL = 'gs:math:event';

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
  'math.connection': 'gs:math:connection',
  'math.detectSdk': 'gs:math:detectSdk',
  'math.setSdkPath': 'gs:math:setSdkPath',
  'math.browseSdk': 'gs:math:browseSdk',
  'math.setPython': 'gs:math:setPython',
  'math.browsePython': 'gs:math:browsePython',
  'math.setWorkspaceRoot': 'gs:math:setWorkspaceRoot',
  'math.installEnvironment': 'gs:math:installEnvironment',
  'math.openSdkFolder': 'gs:math:openSdkFolder',
  'math.getProject': 'gs:math:getProject',
  'math.createFromSdkGame': 'gs:math:createFromSdkGame',
  'math.createFromFolder': 'gs:math:createFromFolder',
  'math.describe': 'gs:math:describe',
  'math.setTargets': 'gs:math:setTargets',
  'math.openSource': 'gs:math:openSource',
  'math.startSimulation': 'gs:math:startSimulation',
  'math.cancel': 'gs:math:cancel',
  'math.currentJob': 'gs:math:currentJob',
  'math.readLog': 'gs:math:readLog',
  'math.openRunFolder': 'gs:math:openRunFolder',
  'math.inspectOutcome': 'gs:math:inspectOutcome',
  'math.notableOutcomes': 'gs:math:notableOutcomes',
  'math.approveRun': 'gs:math:approveRun',
  'math.deleteRun': 'gs:math:deleteRun',
  'math.runPaths': 'gs:math:runPaths',
  'math.exportReport': 'gs:math:exportReport',
  'math.validateRun': 'gs:math:validateRun',
  'math.savePublishFiles': 'gs:math:savePublishFiles',
  'math.exportZip': 'gs:math:exportZip',
  'math.revealExport': 'gs:math:revealExport',
  'math.claudeBrief': 'gs:math:claudeBrief',
  'math.claudeCli': 'gs:math:claudeCli',
} as const;

export type ChannelKey = keyof typeof CHANNELS;

/** Links that the renderer may open in the user's browser. */
export const EXTERNAL_URL_ALLOWLIST = [
  'https://github.com/',
  'https://www.electronjs.org/',
  'https://svelte.dev/',
  'https://pixijs.com/',
  'https://gsap.com/',
  'https://engineio.github.io/math-sdk/',
  'https://engine.stake.com/',
  'https://rustup.rs/',
  'https://www.python.org/downloads/',
  'https://claude.com/',
  'https://docs.claude.com/',
];
