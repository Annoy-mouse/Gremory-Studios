/** Types for the Gremory Engine (Stake Web SDK monorepo) integration. */

export type Mechanic = 'ways' | 'lines' | 'cluster' | 'scatter';
export const MECHANICS: Mechanic[] = ['ways', 'lines', 'cluster', 'scatter'];

export type CheckState = 'ok' | 'warning' | 'error';

export interface EngineCheck {
  id: string;
  label: string;
  state: CheckState;
  detail: string;
}

export interface EngineTemplate {
  mechanic: Mechanic;
  app: string;
  numReels: number | null;
  numRows: number[] | null;
  gameId: string | null;
  hasStories: boolean;
  hasBookData: boolean;
}

export interface EngineApp {
  name: string;
  dir: string;
  scripts: Record<string, string>;
  /** Created by Gremory Studio (has gremory.game.json). */
  studioGame: { id: string; name: string; mechanic: Mechanic } | null;
  installed: boolean;
}

export type IntegrationState = 'not-configured' | 'configuration-required' | 'connected' | 'ready' | 'running' | 'error';

export interface EngineStatus {
  path: string;
  state: IntegrationState;
  checks: EngineCheck[];
  packageName: string | null;
  packageManager: string | null;
  nodeRange: string | null;
  node: { path: string; version: string; source: string } | null;
  pnpm: { path: string; version: string; source: string; kind: 'exe' | 'script' } | null;
  git: { version: string; branch: string | null; changes: number | null } | null;
  templates: EngineTemplate[];
  apps: EngineApp[];
  packages: string[];
  versions: Record<string, string>;
  hud: boolean;
  animationsPackage: boolean;
  checkedAt: string;
}

export interface FrontendInfo {
  app: string;
  dir: string;
  mechanic: Mechanic;
  template: string;
  createdAt: string;
  hud: boolean;
  booksSource: string | null;
  lastBuild: { at: string; ok: boolean; files: number; bytes: number } | null;
}

export interface StorybookState {
  id: string;
  app: string;
  status: 'starting' | 'running' | 'stopped' | 'error';
  port: number | null;
  url: string | null;
  startedAt: string;
  error: string | null;
}

export interface StoryEntry {
  id: string;
  title: string;
  name: string;
}

/** A game id used for folders and package names: lowercase letters, digits and dashes. */
export function isSafeAppName(s: string): boolean {
  return /^[a-z0-9]+(-[a-z0-9]+)*$/.test(s) && s.length >= 2 && s.length <= 48;
}
