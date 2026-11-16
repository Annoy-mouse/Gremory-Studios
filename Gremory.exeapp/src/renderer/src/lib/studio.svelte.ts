import type { StorybookState } from '@shared/engine.ts';
import type { StudioTaskLine, StudioTaskState } from '@shared/studio-events.ts';
import { api, unwrap } from './api.ts';
import { toasts } from './toasts.svelte.ts';

/** Live state for engine tasks (install, generate, build), Storybook servers and GitHub sign-in. */
class StudioStore {
  task = $state<StudioTaskState | null>(null);
  lastTask = $state<StudioTaskState | null>(null);
  log = $state<StudioTaskLine[]>([]);
  storybooks = $state<StorybookState[]>([]);
  sbLogs = $state<Record<string, string[]>>({});
  /** Increments when any task finishes (pages reload their data). */
  tick = $state(0);
  githubTick = $state(0);
  private started = false;

  async init(): Promise<void> {
    if (this.started) return;
    this.started = true;
    api.studio.onEvent((e) => {
      if (e.type === 'task') {
        if (e.state.kind === 'github-login') {
          this.githubTick++;
          if (e.state.status === 'succeeded') toasts.success('Signed in to GitHub.');
          else toasts.error(`GitHub sign-in: ${e.state.error ?? 'didn’t finish'}`);
          return;
        }
        if (!this.task || this.task.id !== e.state.id) {
          if (e.state.status === 'running') this.log = [];
        }
        if (e.state.status === 'running') this.task = e.state;
        else {
          this.task = null;
          this.lastTask = e.state;
          this.tick++;
          if (e.state.status === 'succeeded') toasts.success(`${e.state.title}: done.`);
          else if (e.state.status === 'cancelled') toasts.show(`${e.state.title}: cancelled.`);
          else toasts.error(`${e.state.title}: ${e.state.error ?? 'failed'}`);
        }
      } else if (e.type === 'tasklog') {
        this.log.push(...e.lines);
        if (this.log.length > 3000) this.log.splice(0, this.log.length - 3000);
      } else if (e.type === 'storybook') {
        const i = this.storybooks.findIndex((s) => s.id === e.state.id);
        if (i >= 0) this.storybooks[i] = e.state;
        else this.storybooks.push(e.state);
      } else if (e.type === 'storybooklog') {
        const cur = this.sbLogs[e.id] ?? [];
        cur.push(...e.lines);
        if (cur.length > 2000) cur.splice(0, cur.length - 2000);
        this.sbLogs[e.id] = cur;
      }
    });
    const snap = await unwrap(api.tasks.current()).catch(() => null);
    if (snap) {
      if (snap.state.status === 'running') this.task = snap.state;
      else this.lastTask = snap.state;
      this.log = snap.log;
    }
    this.storybooks = await unwrap(api.storybook.list()).catch(() => []);
  }

  storybookFor(app: string | null | undefined): StorybookState | null {
    if (!app) return null;
    return [...this.storybooks].reverse().find((s) => s.app === app && s.status !== 'stopped') ?? null;
  }

  get busy(): boolean {
    return this.task !== null;
  }
}

export const studio = new StudioStore();

/** A small confirmation dialog anyone can open: `if (await confirm({...}))`. */
export interface ConfirmRequest {
  title: string;
  message: string;
  detail?: string;
  confirmLabel: string;
  danger?: boolean;
}
class ConfirmStore {
  current = $state<(ConfirmRequest & { resolve: (v: boolean) => void }) | null>(null);
  ask(req: ConfirmRequest): Promise<boolean> {
    this.current?.resolve(false);
    return new Promise((resolve) => (this.current = { ...req, resolve }));
  }
  answer(v: boolean): void {
    const c = this.current;
    this.current = null;
    c?.resolve(v);
  }
}
export const confirmer = new ConfirmStore();
export const confirm = (req: ConfirmRequest) => confirmer.ask(req);
