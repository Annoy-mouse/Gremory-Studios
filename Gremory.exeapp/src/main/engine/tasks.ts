import { randomUUID } from 'node:crypto';
import { createWriteStream, type WriteStream } from 'node:fs';
import type { ChildProcess } from 'node:child_process';
import type { StudioTaskLine, StudioTaskState } from '../../shared/studio-events.ts';
import { killTree, lineSplitter, spawnTracked } from '../math/proc.ts';

/**
 * Runs one engine task at a time (install dependencies, generate a frontend,
 * build, ...). A task is a list of steps; command steps spawn an explicit
 * executable with an argument array (never a shell). Logs are kept in a
 * bounded buffer and streamed to the renderer in batches.
 */

export interface CommandStep {
  label: string;
  file: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  /**
   * Some tools print "done" and then never exit (vite build in this engine
   * keeps a handle open). When this returns true for a line, the step is
   * treated as finished after `settleMs` if the process hasn't exited, and
   * the process tree is stopped. The caller must validate the output.
   */
  doneWhen?: (line: string) => boolean;
  settleMs?: number;
  timeoutMs?: number;
}

export interface TaskContext {
  log(text: string): void;
  run(step: CommandStep): Promise<{ code: number | null; forcedStop: boolean; tail: string[] }>;
  stage(label: string): void;
  cancelled(): boolean;
}

type Broadcast = (e: { type: 'task'; state: StudioTaskState } | { type: 'tasklog'; lines: StudioTaskLine[] }) => void;

const MAX_LINES = 4000;

export class TaskRunner {
  private current: { state: StudioTaskState; log: StudioTaskLine[]; child: ChildProcess | null; cancelled: boolean } | null = null;
  private last: { state: StudioTaskState; log: StudioTaskLine[] } | null = null;
  private pending: StudioTaskLine[] = [];
  private timer: NodeJS.Timeout | null = null;
  private waiters = new Map<string, ((s: StudioTaskState) => void)[]>();

  constructor(private readonly broadcast: Broadcast) {}

  get busy(): boolean {
    return this.current !== null;
  }

  snapshot(): { state: StudioTaskState; log: StudioTaskLine[] } | null {
    const c = this.current ?? this.last;
    return c ? { state: { ...c.state }, log: c.log.slice(-2000) } : null;
  }

  private push(stream: StudioTaskLine['stream'], text: string): void {
    const c = this.current;
    if (!c) return;
    const line = { taskId: c.state.id, stream, text: text.length > 4000 ? `${text.slice(0, 4000)}…` : text };
    c.log.push(line);
    if (c.log.length > MAX_LINES) c.log.splice(0, c.log.length - MAX_LINES);
    this.pending.push(line);
    if (!this.timer) {
      this.timer = setTimeout(() => {
        this.timer = null;
        const batch = this.pending;
        this.pending = [];
        if (batch.length) this.broadcast({ type: 'tasklog', lines: batch });
      }, 120);
    }
  }

  private emit(): void {
    if (this.current) this.broadcast({ type: 'task', state: { ...this.current.state } });
  }

  /**
   * Starts a task and returns its initial state immediately. `body` does the
   * work; its return value becomes `state.result`. Throwing marks it failed.
   */
  start(kind: string, title: string, scope: { projectId?: string | null; app?: string | null }, body: (ctx: TaskContext) => Promise<unknown>, logFile?: string): StudioTaskState {
    if (this.current) throw new Error(`“${this.current.state.title}” is still running. Wait for it to finish or cancel it.`);
    const state: StudioTaskState = {
      id: randomUUID(),
      kind,
      title,
      projectId: scope.projectId ?? null,
      app: scope.app ?? null,
      status: 'running',
      stage: 'Starting',
      startedAt: new Date().toISOString(),
      finishedAt: null,
      error: null,
      result: null,
    };
    const cur = { state, log: [] as StudioTaskLine[], child: null as ChildProcess | null, cancelled: false };
    this.current = cur;
    const file: WriteStream | null = logFile ? createWriteStream(logFile, { flags: 'a' }) : null;
    file?.write(`\n=== ${title} · ${state.startedAt} ===\n`);

    const ctx: TaskContext = {
      log: (t) => {
        file?.write(`${t}\n`);
        this.push('studio', t);
      },
      stage: (label) => {
        state.stage = label;
        file?.write(`--- ${label}\n`);
        this.push('studio', `▶ ${label}`);
        this.emit();
      },
      cancelled: () => cur.cancelled,
      run: (step) =>
        new Promise((resolve, reject) => {
          if (cur.cancelled) return reject(new Error('Cancelled.'));
          this.push('studio', `$ ${[step.file, ...step.args].map((a) => (/\s/.test(a) ? `"${a}"` : a)).join(' ')}`);
          let child: ChildProcess;
          try {
            child = spawnTracked(step.file, step.args, { cwd: step.cwd, env: step.env });
          } catch (e) {
            return reject(e);
          }
          cur.child = child;
          const tail: string[] = [];
          let forcedStop = false;
          let settle: NodeJS.Timeout | null = null;
          let timeout: NodeJS.Timeout | null = null;
          const onLine = (stream: 'out' | 'err') => (line: string) => {
            // eslint-disable-next-line no-control-regex
            const clean = line.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
            file?.write(`${stream === 'err' ? '[err] ' : ''}${clean}\n`);
            this.push(stream, clean);
            tail.push(clean);
            if (tail.length > 80) tail.shift();
            if (step.doneWhen && !settle && step.doneWhen(clean)) {
              settle = setTimeout(() => {
                if (child.exitCode === null) {
                  forcedStop = true;
                  this.push('studio', 'The tool reported it finished but didn’t exit; stopping it. The output is checked next.');
                  void killTree(child);
                }
              }, step.settleMs ?? 8000);
            }
          };
          const out = lineSplitter(onLine('out'));
          const err = lineSplitter(onLine('err'));
          child.stdout?.on('data', (d) => out.push(d));
          child.stderr?.on('data', (d) => err.push(d));
          if (step.timeoutMs) {
            timeout = setTimeout(() => {
              this.push('studio', `Timed out after ${Math.round(step.timeoutMs! / 1000)} s; stopping.`);
              void killTree(child);
            }, step.timeoutMs);
          }
          child.on('error', (e) => {
            if (settle) clearTimeout(settle);
            if (timeout) clearTimeout(timeout);
            cur.child = null;
            reject(e);
          });
          child.on('close', (code) => {
            out.flush();
            err.flush();
            if (settle) clearTimeout(settle);
            if (timeout) clearTimeout(timeout);
            cur.child = null;
            if (cur.cancelled) return reject(new Error('Cancelled.'));
            resolve({ code, forcedStop, tail });
          });
        }),
    };

    this.emit();
    void (async () => {
      try {
        state.result = ((await body(ctx)) ?? null) as StudioTaskState['result'];
        state.status = 'succeeded';
        state.stage = 'Finished';
      } catch (e) {
        state.status = cur.cancelled ? 'cancelled' : 'failed';
        state.error = cur.cancelled ? 'Cancelled.' : e instanceof Error ? e.message : String(e);
        this.push('studio', `✖ ${state.error}`);
      } finally {
        state.finishedAt = new Date().toISOString();
        file?.write(`=== ${state.status} ===\n`);
        file?.end();
        if (this.timer) {
          clearTimeout(this.timer);
          this.timer = null;
        }
        const batch = this.pending;
        this.pending = [];
        if (batch.length) this.broadcast({ type: 'tasklog', lines: batch });
        this.last = { state, log: cur.log };
        this.current = null;
        this.broadcast({ type: 'task', state: { ...state } });
        for (const w of this.waiters.get(state.id) ?? []) w({ ...state });
        this.waiters.delete(state.id);
      }
    })();
    return { ...state };
  }

  /** Resolves when the task finishes (whatever the outcome). */
  done(id: string): Promise<StudioTaskState> {
    const last = this.last?.state;
    if (last?.id === id) return Promise.resolve({ ...last });
    return new Promise((r) => this.waiters.set(id, [...(this.waiters.get(id) ?? []), r]));
  }

  async cancel(id: string): Promise<boolean> {
    const c = this.current;
    if (!c || c.state.id !== id) return false;
    c.cancelled = true;
    if (c.child) await killTree(c.child);
    return true;
  }

  async shutdown(): Promise<void> {
    if (this.current) {
      this.current.cancelled = true;
      if (this.current.child) await killTree(this.current.child);
    }
  }
}
