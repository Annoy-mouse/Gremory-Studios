import type { StorybookState } from './engine.ts';

/** A background engine task (install, generate, build, git, ...). */
export interface StudioTaskState {
  id: string;
  kind: string;
  title: string;
  projectId: string | null;
  app: string | null;
  status: 'running' | 'succeeded' | 'failed' | 'cancelled';
  stage: string;
  startedAt: string;
  finishedAt: string | null;
  error: string | null;
  result: Record<string, unknown> | null;
}

export interface StudioTaskLine {
  taskId: string;
  stream: 'out' | 'err' | 'studio';
  text: string;
}

export type StudioEvent =
  | { type: 'task'; state: StudioTaskState }
  | { type: 'tasklog'; lines: StudioTaskLine[] }
  | { type: 'storybook'; state: StorybookState }
  | { type: 'storybooklog'; id: string; lines: string[] };

/** Push channel for engine, Storybook and GitHub events. */
export const STUDIO_EVENT_CHANNEL = 'gs:studio:event';
