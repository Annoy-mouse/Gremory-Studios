/**
 * Types shared by the Math Studio main-process services and the renderer.
 * All numbers shown in the UI come from the SDK's files or from calculations
 * over them; the `source` fields say which.
 */

export const MATH_PROJECT_FILE = 'math.project.json';
export const MATH_SCHEMA_VERSION = 1;

// ---------------------------------------------------------------- SDK connection

export interface SdkGame {
  id: string;
  hasRunPy: boolean;
  hasGameConfig: boolean;
  description: string | null;
  official: boolean;
}

export interface SdkRevision {
  commit: string | null;
  shortCommit: string | null;
  branch: string | null;
  dirtyFiles: string[] | null;
  source: 'git' | 'git-files' | 'none';
}

export interface SdkInspection {
  path: string;
  valid: boolean;
  missing: string[];
  revision: SdkRevision;
  games: SdkGame[];
  optimiserBinary: string | null;
  pythonCandidates: string[];
}

export interface PythonPackage {
  required: boolean;
  installed: boolean;
  version: string | null;
  error: string | null;
}

export interface PythonProbe {
  python: {
    version: string;
    implementation: string;
    executable: string;
    prefix: string;
    basePrefix: string;
    isVenv: boolean;
    bits: number;
  };
  packages: Record<string, PythonPackage>;
  editableInstall: { installed: boolean; directUrl?: { url?: string; dir_info?: { editable?: boolean } } | null } | null;
  sdk: {
    root: string;
    importOk: boolean;
    resolvedRoot: string | null;
    modules: Record<string, string | null>;
    error: string | null;
  } | null;
}

export interface ToolStatus {
  found: boolean;
  version: string | null;
  path: string | null;
  error: string | null;
}

export interface SystemResources {
  cpuCount: number;
  cpuModel: string;
  totalMemoryGb: number;
  freeMemoryGb: number;
  platform: string;
}

export type HealthLevel = 'ok' | 'warning' | 'error' | 'unknown';

export interface HealthItem {
  id: string;
  label: string;
  level: HealthLevel;
  detail: string;
}

export interface SdkConnectionStatus {
  sdkPath: string;
  pythonPath: string;
  /** The interpreter Studio will actually use (override or detected). */
  resolvedPython: string;
  workspaceRoot: string;
  inspection: SdkInspection | null;
  probe: PythonProbe | null;
  probeError: string | null;
  cargo: ToolStatus;
  system: SystemResources;
  health: HealthItem[];
  overall: HealthLevel;
  checkedAt: string;
}

// ---------------------------------------------------------------- Game description (from GameConfig)

export interface DescribedDistribution {
  criteria: string;
  quota: number | null;
  fixedAmount: number | null;
  winCriteria: unknown;
  conditions: unknown;
}

export interface DescribedBetMode {
  name: string;
  cost: number;
  rtp: number;
  wincap: number;
  isFeature: boolean;
  isBuyBonus: boolean;
  autoCloseDisabled: boolean;
  distributions: DescribedDistribution[];
}

export interface GameDescription {
  gameId: string;
  workingName: string | null;
  providerName: string | null;
  rtp: number | null;
  wincap: number | null;
  numReels: number | null;
  numRows: unknown;
  winType: string | null;
  paytable: { kind: number | string; symbol: string; pay: unknown }[];
  specialSymbols: Record<string, string[]>;
  freespinTriggers: Record<string, Record<string, number>>;
  reelSets: string[];
  betModes: DescribedBetMode[];
  optimization: Record<string, unknown> | null;
  optimizationError?: string;
}

// ---------------------------------------------------------------- Math project (stored in the game folder)

export type MathSourceKind = 'sdk-example' | 'sdk-game' | 'folder';

export interface MathProject {
  $schema: 'gremory-studio/math-project';
  schemaVersion: typeof MATH_SCHEMA_VERSION;
  /** SDK game_id; also the folder name under math/game/. */
  gameId: string;
  source: { kind: MathSourceKind; name: string; sdkRevision: string | null; importedAt: string };
  /** SHA-256 over the game's Python source files at the time of the last change Studio made or saw. */
  sourceHash: string;
  targets: MathTargets;
  description: GameDescription | null;
  describedAt: string | null;
  simulationHistory: SimulationRecord[];
  validations: ValidationRecord[];
  exports: ExportRecord[];
  approvedRunId: string | null;
  createdAt: string;
  updatedAt: string;
}

/** User targets. These are wishes, kept separate from configured and measured values. */
export interface MathTargets {
  rtpByMode: Record<string, number | null>;
  maxWinX: number | null;
  hitRate: number | null;
  notes: string;
}

// ---------------------------------------------------------------- Simulation

export interface SimulationSettings {
  runner: 'studio' | 'official';
  modes: Record<string, number>;
  threads: number;
  batchingSize: number;
  compression: boolean;
  stages: { sims: boolean; optimization: boolean; analysis: boolean; formatChecks: boolean };
  rustThreads: number;
  debugOutput: boolean;
}

export type RunStatus = 'running' | 'succeeded' | 'failed' | 'cancelled' | 'interrupted';

export interface ModeResult {
  name: string;
  cost: number;
  /** From the SDK's stats_summary.json (format checks), when produced. */
  sdk: Record<string, number | string> | null;
  /** Calculated by Studio from the published lookup table. */
  weighted: WeightedStats | null;
  /** Unweighted average of the raw simulated lookup table (before optimisation). */
  raw: RawStats | null;
  /** Weighted share of outcomes containing each event type, measured from the books. */
  events?: EventFrequency[] | null;
  /**
   * Bonus/feature trigger frequency: weighted share of outcomes whose events
   * include an event type ending in "Trigger" (e.g. freeSpinTrigger). Null if none occur.
   */
  bonus?: { probability: number; eventTypes: string[] } | null;
}

export interface EventFrequency {
  type: string;
  probability: number;
  outcomes: number;
}

export interface WeightedStats {
  outcomes: number;
  totalWeight: string;
  rtp: number;
  averageWinX: number;
  hitFrequency: number;
  stdDev: number;
  variance: number;
  maxWinX: number;
  minNonZeroWinX: number | null;
  bands: PayoutBand[];
  criteria: { name: string; probability: number; rtp: number }[];
  gametypeRtp: { basegame: number; freegame: number } | null;
}

export interface RawStats {
  outcomes: number;
  averageWinX: number;
  rtp: number;
  hitFrequency: number;
  maxWinX: number;
}

export interface PayoutBand {
  label: string;
  minX: number;
  maxX: number | null;
  probability: number;
  rtpContribution: number;
  count: number;
}

export interface SimulationRecord {
  id: string;
  status: RunStatus;
  startedAt: string;
  finishedAt: string | null;
  durationMs: number | null;
  settings: SimulationSettings;
  sdkRevision: string | null;
  sdkDirty: boolean | null;
  sourceHash: string;
  python: string | null;
  seeds: string;
  stagesCompleted: string[];
  error: string | null;
  results: ModeResult[] | null;
  publishStatus: PublishStatus;
  label: string;
}

export type PublishStatus = 'not-generated' | 'generated' | 'validation-failed' | 'validated' | 'exported';

// ---------------------------------------------------------------- Validation & export

export type CheckLevel = 'pass' | 'warning' | 'fail';

export interface ValidationCheck {
  id: string;
  label: string;
  level: CheckLevel;
  detail: string;
  mode?: string;
}

export interface ModeValidation {
  name: string;
  cost: number;
  events: string;
  weights: string;
  outcomes: number;
  totalWeight: string;
  rtp: number | null;
  maxWinX: number | null;
  wincapX: number | null;
  eventTypes: { type: string; probability: number; outcomes: number }[];
  sdk: { ok: boolean; error: string | null; stats: Record<string, number> | null; riskFailures: Record<string, { measure: string; value: number; limit: number }[]> } | null;
}

export interface ValidationRecord {
  id: string;
  runId: string;
  at: string;
  passed: boolean;
  checks: ValidationCheck[];
  modes: ModeValidation[];
  submissionIssues: string[];
  durationMs: number;
}

export interface ExportRecord {
  id: string;
  runId: string;
  validationId: string;
  at: string;
  kind: 'folder' | 'zip';
  /** Only the final folder or file name. Full paths are machine-specific and stay out of the project file. */
  name: string;
  files: number;
  bytes: number;
}

export interface PublishFileInfo {
  name: string;
  bytes: number;
}

// ---------------------------------------------------------------- Live job events (main -> renderer)

export type JobKind = 'simulation' | 'validation' | 'environment';

export interface JobState {
  id: string;
  kind: JobKind;
  projectId: string | null;
  runId: string | null;
  status: 'running' | 'succeeded' | 'failed' | 'cancelled';
  startedAt: string;
  stage: string;
  stageLabel: string;
  stageStartedAt: string;
  stagesSeen: string[];
  /** Real progress, when the SDK reports it (threads finished in the current batch). */
  progress: { done: number; total: number; label: string } | null;
  error: string | null;
}

export interface JobLogLine {
  jobId: string;
  stream: 'out' | 'err' | 'studio';
  text: string;
}

// ---------------------------------------------------------------- Outcome inspector

export interface OutcomeRecord {
  id: number;
  mode: string;
  payoutMultiplier: number;
  payoutX: number;
  weight: string | null;
  probability: number | null;
  criteria: string | null;
  baseGameWins: number | null;
  freeGameWins: number | null;
  events: unknown[];
  eventTypes: string[];
}

export const SIMULATION_SIZES = [
  { value: 100, label: 'Debug' },
  { value: 1_000, label: 'Quick test' },
  { value: 10_000, label: 'Development' },
  { value: 100_000, label: 'Detailed' },
  { value: 1_000_000, label: 'Large run' },
];

/**
 * The SDK splits simulations into threads × repeats of equal size
 * (src/state/run_sims.py: run_multi_process_sims). Counts that do not divide
 * evenly would silently lose outcomes, so Studio checks the same arithmetic.
 */
export function checkSimSplit(numSims: number, threads: number, batch: number): { ok: boolean; actual: number; suggestion: number } {
  const ratio = numSims / threads / batch;
  // Python's round() rounds halves to even.
  const r = Math.floor(ratio);
  const frac = ratio - r;
  const rounded = frac > 0.5 || (frac === 0.5 && r % 2 === 1) ? r + 1 : r;
  const repeats = Math.max(rounded, 1);
  const perThread = Math.floor(numSims / threads / repeats);
  const actual = perThread * threads * repeats;
  const unit = threads * repeats;
  const suggestion = Math.max(unit, Math.round(numSims / unit) * unit);
  return { ok: actual === numSims, actual, suggestion };
}

export const PUBLISH_STATUS_LABEL: Record<PublishStatus, string> = {
  'not-generated': 'Not generated',
  generated: 'Generated — unvalidated',
  'validation-failed': 'Validation failed',
  validated: 'Locally validated',
  exported: 'Exported',
};
