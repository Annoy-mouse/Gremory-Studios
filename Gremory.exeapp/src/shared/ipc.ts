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
import type { EngineStatus, FrontendInfo, Mechanic, StorybookState, StoryEntry } from './engine.ts';
import type { StudioEvent, StudioTaskLine, StudioTaskState } from './studio-events.ts';
import { GIT_CHANNELS, type GitApi } from './git.ts';
import { ANIMATION_CHANNELS, type AnimationApi } from './animation.ts';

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
  /** Node.js executable override for the engine. Empty = detect (PATH, fnm, nvm, installer). */
  engineNodePath: string;
  /** pnpm override (pnpm.exe or pnpm.cjs). Empty = detect. */
  enginePnpmPath: string;
}

export interface GenerateFrontendInput {
  app: string;
  mechanic: Mechanic;
  hud: boolean;
  /** Math run whose recorded outcomes drive the development preview; null = the template's samples. */
  runId: string | null;
  install?: boolean;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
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
  engine: {
    status(refresh?: boolean): Promise<Result<EngineStatus>>;
    detect(): Promise<Result<string[]>>;
    connect(path: string): Promise<Result<EngineStatus>>;
    browse(): Promise<Result<EngineStatus | null>>;
    openFolder(): Promise<Result<void>>;
    setTool(kind: 'node' | 'pnpm', path: string): Promise<Result<EngineStatus>>;
    browseTool(kind: 'node' | 'pnpm'): Promise<Result<EngineStatus | null>>;
    install(): Promise<Result<StudioTaskState>>;
  };
  tasks: {
    current(): Promise<Result<{ state: StudioTaskState; log: StudioTaskLine[] } | null>>;
    cancel(taskId: string): Promise<Result<boolean>>;
  };
  frontend: {
    get(projectId: string): Promise<Result<FrontendInfo | null>>;
    options(projectId: string): Promise<Result<{ mechanic: Mechanic | null; suggestedName: string; runs: { id: string; label: string; approved: boolean }[]; hud: boolean; templates: Mechanic[] }>>;
    generate(projectId: string, input: GenerateFrontendInput): Promise<Result<StudioTaskState>>;
    build(projectId: string): Promise<Result<StudioTaskState>>;
    buildLog(projectId: string): Promise<Result<string>>;
    exportBuild(projectId: string): Promise<Result<{ path: string; files: number; bytes: number } | null>>;
    openFolder(projectId: string): Promise<Result<void>>;
    linkExisting(projectId: string, app: string): Promise<Result<FrontendInfo | null>>;
    unlink(projectId: string): Promise<Result<unknown>>;
    revealExport(path: string): Promise<Result<void>>;
  };
  storybook: {
    list(): Promise<Result<StorybookState[]>>;
    start(target: { projectId?: string; app?: string }): Promise<Result<StorybookState>>;
    stop(id: string): Promise<Result<boolean>>;
    restart(id: string): Promise<Result<StorybookState>>;
    logs(id: string): Promise<Result<string[]>>;
    stories(id: string): Promise<Result<StoryEntry[]>>;
    openInBrowser(id: string, storyId?: string): Promise<Result<void>>;
    showView(id: string, storyId: string | null, bounds: Rect): Promise<Result<string>>;
    setViewBounds(bounds: Rect): Promise<Result<void>>;
    hideView(): Promise<Result<void>>;
    reloadView(): Promise<Result<void>>;
  };
  git: GitApi;
  animation: AnimationApi;
  studio: {
    onEvent(listener: (e: StudioEvent) => void): () => void;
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
  'engine.status': 'gs:engine:status',
  'engine.detect': 'gs:engine:detect',
  'engine.connect': 'gs:engine:connect',
  'engine.browse': 'gs:engine:browse',
  'engine.openFolder': 'gs:engine:openFolder',
  'engine.setTool': 'gs:engine:setTool',
  'engine.browseTool': 'gs:engine:browseTool',
  'engine.install': 'gs:engine:install',
  'tasks.current': 'gs:tasks:current',
  'tasks.cancel': 'gs:tasks:cancel',
  'frontend.get': 'gs:frontend:get',
  'frontend.options': 'gs:frontend:options',
  'frontend.generate': 'gs:frontend:generate',
  'frontend.build': 'gs:frontend:build',
  'frontend.buildLog': 'gs:frontend:buildLog',
  'frontend.exportBuild': 'gs:frontend:exportBuild',
  'frontend.openFolder': 'gs:frontend:openFolder',
  'frontend.linkExisting': 'gs:frontend:linkExisting',
  'frontend.unlink': 'gs:frontend:unlink',
  'frontend.revealExport': 'gs:frontend:revealExport',
  'storybook.list': 'gs:storybook:list',
  'storybook.start': 'gs:storybook:start',
  'storybook.stop': 'gs:storybook:stop',
  'storybook.restart': 'gs:storybook:restart',
  'storybook.logs': 'gs:storybook:logs',
  'storybook.stories': 'gs:storybook:stories',
  'storybook.openInBrowser': 'gs:storybook:openInBrowser',
  'storybook.showView': 'gs:storybook:showView',
  'storybook.setViewBounds': 'gs:storybook:setViewBounds',
  'storybook.hideView': 'gs:storybook:hideView',
  'storybook.reloadView': 'gs:storybook:reloadView',
  ...GIT_CHANNELS,
  ...ANIMATION_CHANNELS,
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
