/**
 * Game configuration schema for Gremory Studio projects.
 *
 * This file is pure TypeScript (no Node or DOM imports) so the same rules are
 * enforced in the renderer (live wizard feedback) and the main process
 * (authoritative validation before anything touches disk).
 */

export const CONFIG_FILE_NAME = 'gremory.project.json';
export const CONFIG_SCHEMA_VERSION = 1;

export type GameType = 'ways' | 'lines' | 'cluster' | 'scatter';

export interface WaysReels {
  kind: 'ways';
  reels: number;
  rows: number;
}
export interface LinesReels {
  kind: 'lines';
  reels: number;
  rows: number;
  paylines: number;
}
export interface ClusterReels {
  kind: 'cluster';
  columns: number;
  rows: number;
  minClusterSize: number;
}
export interface ScatterReels {
  kind: 'scatter';
  columns: number;
  rows: number;
  minMatch: number;
}
export type ReelConfig = WaysReels | LinesReels | ClusterReels | ScatterReels;

export interface ThemeSelection {
  /** 'blank' or one of THEME_PRESETS ids */
  presetId: string;
  name: string;
  palette: { primary: string; secondary: string; accent: string; background: string };
  /** Placeholder symbol names. Art is not generated; these are labels to replace later. */
  symbols: string[];
}

export interface GameConfig {
  $schema: 'gremory-studio/game-config';
  schemaVersion: typeof CONFIG_SCHEMA_VERSION;
  id: string;
  name: string;
  slug: string;
  gameType: GameType;
  reels: ReelConfig;
  theme: ThemeSelection;
  /** Phase 1 projects are configuration only. */
  status: 'draft';
  createdAt: string;
  updatedAt: string;
  studio: { createdWith: string };
}

/** Wizard input: what the user chooses before the project is created. */
export interface NewGameInput {
  name: string;
  gameType: GameType;
  reels: ReelConfig;
  themePresetId: string;
  parentDirectory: string;
}

// ---------------------------------------------------------------------------
// Limits — one place to tune what the wizard allows per game type
// ---------------------------------------------------------------------------

export interface Range {
  min: number;
  max: number;
}

export const LIMITS = {
  name: { min: 2, max: 60 },
  ways: { reels: { min: 3, max: 7 }, rows: { min: 2, max: 8 } },
  lines: { reels: { min: 3, max: 7 }, rows: { min: 1, max: 6 }, paylines: { min: 1, max: 100 } },
  cluster: { columns: { min: 5, max: 10 }, rows: { min: 5, max: 10 }, minClusterSize: { min: 3, max: 10 } },
  scatter: { columns: { min: 4, max: 8 }, rows: { min: 3, max: 7 }, minMatch: { min: 4, max: 15 } },
} as const;

export const GAME_TYPES: { id: GameType; label: string; summary: string }[] = [
  {
    id: 'ways',
    label: 'Ways',
    summary: 'Wins pay for matching symbols on adjacent reels from left to right, in any row position.',
  },
  {
    id: 'lines',
    label: 'Lines',
    summary: 'Classic paylines. Wins pay when symbols line up along fixed lines across the reels.',
  },
  {
    id: 'cluster',
    label: 'Cluster',
    summary: 'Wins pay for groups of touching matching symbols on a grid, often with cascades.',
  },
  {
    id: 'scatter',
    label: 'Scatter',
    summary: 'Pay-anywhere. Wins pay when enough matching symbols land anywhere on the grid.',
  },
];

export interface ReelPreset {
  id: string;
  label: string;
  reels: ReelConfig;
}

export const REEL_PRESETS: Record<GameType, ReelPreset[]> = {
  ways: [
    { id: 'ways-5x3', label: '5 × 3 · 243 ways', reels: { kind: 'ways', reels: 5, rows: 3 } },
    { id: 'ways-5x4', label: '5 × 4 · 1,024 ways', reels: { kind: 'ways', reels: 5, rows: 4 } },
    { id: 'ways-6x4', label: '6 × 4 · 4,096 ways', reels: { kind: 'ways', reels: 6, rows: 4 } },
    { id: 'ways-6x5', label: '6 × 5 · 15,625 ways', reels: { kind: 'ways', reels: 6, rows: 5 } },
  ],
  lines: [
    { id: 'lines-5x3-10', label: '5 × 3 · 10 lines', reels: { kind: 'lines', reels: 5, rows: 3, paylines: 10 } },
    { id: 'lines-5x3-20', label: '5 × 3 · 20 lines', reels: { kind: 'lines', reels: 5, rows: 3, paylines: 20 } },
    { id: 'lines-5x4-40', label: '5 × 4 · 40 lines', reels: { kind: 'lines', reels: 5, rows: 4, paylines: 40 } },
    { id: 'lines-3x3-5', label: '3 × 3 · 5 lines', reels: { kind: 'lines', reels: 3, rows: 3, paylines: 5 } },
  ],
  cluster: [
    { id: 'cluster-7x7', label: '7 × 7 · clusters of 5', reels: { kind: 'cluster', columns: 7, rows: 7, minClusterSize: 5 } },
    { id: 'cluster-6x6', label: '6 × 6 · clusters of 5', reels: { kind: 'cluster', columns: 6, rows: 6, minClusterSize: 5 } },
    { id: 'cluster-8x8', label: '8 × 8 · clusters of 5', reels: { kind: 'cluster', columns: 8, rows: 8, minClusterSize: 5 } },
  ],
  scatter: [
    { id: 'scatter-6x5', label: '6 × 5 · 8+ anywhere', reels: { kind: 'scatter', columns: 6, rows: 5, minMatch: 8 } },
    { id: 'scatter-5x5', label: '5 × 5 · 8+ anywhere', reels: { kind: 'scatter', columns: 5, rows: 5, minMatch: 8 } },
    { id: 'scatter-7x7', label: '7 × 7 · 12+ anywhere', reels: { kind: 'scatter', columns: 7, rows: 7, minMatch: 12 } },
  ],
};

export function defaultReels(type: GameType): ReelConfig {
  return structuredClone(REEL_PRESETS[type][0].reels);
}

/** Human summary of a reel configuration, e.g. "5 × 3 · 243 ways". */
export function describeReels(r: ReelConfig): string {
  switch (r.kind) {
    case 'ways':
      return `${r.reels} × ${r.rows} · ${(r.rows ** r.reels).toLocaleString('en-GB')} ways`;
    case 'lines':
      return `${r.reels} × ${r.rows} · ${r.paylines} ${r.paylines === 1 ? 'line' : 'lines'}`;
    case 'cluster':
      return `${r.columns} × ${r.rows} grid · clusters of ${r.minClusterSize}+`;
    case 'scatter':
      return `${r.columns} × ${r.rows} grid · ${r.minMatch}+ anywhere`;
  }
}

/** Grid size as [columns, rows] for previews. */
export function gridSize(r: ReelConfig): [number, number] {
  return r.kind === 'ways' || r.kind === 'lines' ? [r.reels, r.rows] : [r.columns, r.rows];
}

// ---------------------------------------------------------------------------
// Validation
// ---------------------------------------------------------------------------

export type FieldErrors = Partial<Record<string, string>>;

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function checkInt(errors: FieldErrors, key: string, label: string, v: unknown, range: Range): void {
  if (typeof v !== 'number' || !Number.isInteger(v)) {
    errors[key] = `${label} must be a whole number.`;
  } else if (v < range.min || v > range.max) {
    errors[key] = `${label} must be between ${range.min} and ${range.max}.`;
  }
}

// Characters Windows forbids in file names, plus control characters.
// eslint-disable-next-line no-control-regex
const FORBIDDEN_NAME_CHARS = /[<>:"/\\|?*\u0000-\u001f]/;

export function validateGameName(name: unknown): string | undefined {
  if (typeof name !== 'string') return 'Enter a game name.';
  const trimmed = name.trim();
  if (trimmed.length === 0) return 'Enter a game name.';
  if (trimmed.length < LIMITS.name.min) return `Use at least ${LIMITS.name.min} characters.`;
  if (trimmed.length > LIMITS.name.max) return `Use ${LIMITS.name.max} characters or fewer.`;
  if (FORBIDDEN_NAME_CHARS.test(trimmed)) return 'Avoid these characters: < > : " / \\ | ? *';
  if (!/[a-z0-9]/i.test(trimmed)) return 'Include at least one letter or number.';
  return undefined;
}

export function validateReels(gameType: GameType, r: unknown): FieldErrors {
  const errors: FieldErrors = {};
  if (!isObj(r) || r.kind !== gameType) {
    errors.reels = 'Reel configuration does not match the game type.';
    return errors;
  }
  switch (gameType) {
    case 'ways':
      checkInt(errors, 'reels', 'Reels', r.reels, LIMITS.ways.reels);
      checkInt(errors, 'rows', 'Rows', r.rows, LIMITS.ways.rows);
      break;
    case 'lines':
      checkInt(errors, 'reels', 'Reels', r.reels, LIMITS.lines.reels);
      checkInt(errors, 'rows', 'Rows', r.rows, LIMITS.lines.rows);
      checkInt(errors, 'paylines', 'Paylines', r.paylines, LIMITS.lines.paylines);
      break;
    case 'cluster':
      checkInt(errors, 'columns', 'Columns', r.columns, LIMITS.cluster.columns);
      checkInt(errors, 'rows', 'Rows', r.rows, LIMITS.cluster.rows);
      checkInt(errors, 'minClusterSize', 'Minimum cluster size', r.minClusterSize, LIMITS.cluster.minClusterSize);
      if (!errors.columns && !errors.rows && !errors.minClusterSize) {
        if ((r.minClusterSize as number) > (r.columns as number) * (r.rows as number)) {
          errors.minClusterSize = 'Minimum cluster size cannot exceed the grid size.';
        }
      }
      break;
    case 'scatter':
      checkInt(errors, 'columns', 'Columns', r.columns, LIMITS.scatter.columns);
      checkInt(errors, 'rows', 'Rows', r.rows, LIMITS.scatter.rows);
      checkInt(errors, 'minMatch', 'Minimum matching symbols', r.minMatch, LIMITS.scatter.minMatch);
      if (!errors.columns && !errors.rows && !errors.minMatch) {
        if ((r.minMatch as number) > (r.columns as number) * (r.rows as number)) {
          errors.minMatch = 'Minimum matching symbols cannot exceed the grid size.';
        }
      }
      break;
  }
  return errors;
}

export function isGameType(v: unknown): v is GameType {
  return v === 'ways' || v === 'lines' || v === 'cluster' || v === 'scatter';
}

/** Strips unknown keys so only the fields of the schema are written. */
export function normaliseReels(r: ReelConfig): ReelConfig {
  switch (r.kind) {
    case 'ways':
      return { kind: 'ways', reels: r.reels, rows: r.rows };
    case 'lines':
      return { kind: 'lines', reels: r.reels, rows: r.rows, paylines: r.paylines };
    case 'cluster':
      return { kind: 'cluster', columns: r.columns, rows: r.rows, minClusterSize: r.minClusterSize };
    case 'scatter':
      return { kind: 'scatter', columns: r.columns, rows: r.rows, minMatch: r.minMatch };
  }
}

const HEX = /^#[0-9a-f]{6}$/i;

/** Validates a full config as read from disk. Returns a list of problems (empty = valid). */
export function validateGameConfig(c: unknown): string[] {
  const problems: string[] = [];
  if (!isObj(c)) return ['File is not a JSON object.'];
  if (c.$schema !== 'gremory-studio/game-config') problems.push('Missing or wrong $schema.');
  if (c.schemaVersion !== CONFIG_SCHEMA_VERSION) problems.push(`Unsupported schemaVersion ${String(c.schemaVersion)}.`);
  if (typeof c.id !== 'string' || !/^[0-9a-f-]{36}$/i.test(c.id)) problems.push('Invalid id.');
  const nameErr = validateGameName(c.name);
  if (nameErr) problems.push(`name: ${nameErr}`);
  if (typeof c.slug !== 'string' || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(c.slug)) problems.push('Invalid slug.');
  if (!isGameType(c.gameType)) {
    problems.push('Invalid gameType.');
  } else {
    for (const [k, v] of Object.entries(validateReels(c.gameType, c.reels))) problems.push(`reels.${k}: ${v}`);
  }
  const t = c.theme;
  if (!isObj(t) || typeof t.presetId !== 'string' || typeof t.name !== 'string') {
    problems.push('Invalid theme.');
  } else {
    const p = t.palette;
    if (!isObj(p) || !['primary', 'secondary', 'accent', 'background'].every((k) => typeof p[k] === 'string' && HEX.test(p[k] as string))) {
      problems.push('Invalid theme palette.');
    }
    if (!Array.isArray(t.symbols) || !t.symbols.every((s) => typeof s === 'string')) problems.push('Invalid theme symbols.');
  }
  if (c.status !== 'draft') problems.push('Invalid status.');
  for (const k of ['createdAt', 'updatedAt'] as const) {
    if (typeof c[k] !== 'string' || Number.isNaN(Date.parse(c[k] as string))) problems.push(`Invalid ${k}.`);
  }
  return problems;
}

/** Folder-safe slug from a game name, e.g. "Santa Paws!" -> "santa-paws". */
export function slugify(name: string): string {
  const s = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/g, '');
  return s || 'game';
}
