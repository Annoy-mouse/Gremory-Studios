import { createWriteStream, type WriteStream } from 'node:fs';
import { randomUUID } from 'node:crypto';
import type { ChildProcess } from 'node:child_process';
import type { JobKind, JobLogLine, JobState } from '../../shared/math.ts';
import { killTree, lineSplitter, spawnTracked } from './proc.ts';

/**
 * Runs one long job at a time (simulation, validation or environment setup)
 * and broadcasts its state and log lines to the renderer.
 */

export interface JobSpec {
  kind: JobKind;
  projectId: string | null;
  runId: string | null;
  file: string;
  args: string[];
  cwd: string;
  env: NodeJS.ProcessEnv;
  logFile?: string;
  threads?: number;
  firstStage: { id: string; label: string };
}

export interface JobOutcome {
  state: JobState;
  exitCode: number | null;
  markers: Record<string, unknown>[];
  /** Raw stdout lines that start with a result prefix (used by validation). */
  results: string[];
  tail: string[];
}

type Broadcast = (channel: 'job' | 'log', payload: JobState | JobLogLine[]) => void;

const MARK = '@@GS ';
const RESULT = '@@GS_RESULT ';
const MAX_BUFFER = 3000;

export class JobManager {
  private current: { state: JobState; child: ChildProcess; log: JobLogLine[]; cancelled: boolean } | null = null;
  private pending: JobLogLine[] = [];
  private flushTimer: NodeJS.Timeout | null = null;

  constructor(private readonly broadcast: Broadcast) {}

  get active(): JobState | null {
    return this.current?.state ?? null;
  }

  snapshot(): { state: JobState; log: JobLogLine[] } | null {
    return this.current ? { state: { ...this.current.state }, log: this.current.log.slice(-1500) } : null;
  }

  private emitState(): void {
    if (this.current) this.broadcast('job', { ...this.current.state });
  }

  private queueLog(line: JobLogLine): void {
    if (!this.current) return;
    this.current.log.push(line);
    if (this.current.log.length > MAX_BUFFER) this.current.log.splice(0, this.current.log.length - MAX_BUFFER);
    this.pending.push(line);
    // Batch log updates so a chatty SDK can't flood the renderer.
    if (!this.flushTimer) {
      this.flushTimer = setTimeout(() => {
        this.flushTimer = null;
        const batch = this.pending;
        this.pending = [];
        if (batch.length) this.broadcast('log', batch);
      }, 120);
    }
  }

  /** Adds a Studio-authored line to the current job's log. */
  note(text: string): void {
    if (this.current) this.queueLog({ jobId: this.current.state.id, stream: 'studio', text });
  }

  start(spec: JobSpec, onExit: (o: JobOutcome) => Promise<void> | void): JobState {
    if (this.current) throw new Error('Another task is already running. Wait for it to finish or cancel it.');
    const now = new Date().toISOString();
    const state: JobState = {
      id: randomUUID(),
      kind: spec.kind,
      projectId: spec.projectId,
      runId: spec.runId,
      status: 'running',
      startedAt: now,
      stage: spec.firstStage.id,
      stageLabel: spec.firstStage.label,
      stageStartedAt: now,
      stagesSeen: [spec.firstStage.id],
      progress: null,
      error: null,
    };
    const child = spawnTracked(spec.file, spec.args, { cwd: spec.cwd, env: spec.env });
    this.current = { state, child, log: [], cancelled: false };
    const logStream: WriteStream | null = spec.logFile ? createWriteStream(spec.logFile, { flags: 'a' }) : null;
    const markers: Record<string, unknown>[] = [];
    const results: string[] = [];
    const tail: string[] = [];
    let threadsDone = 0;
    let threadsStarted = 0;

    const handle = (stream: 'out' | 'err') => (line: string) => {
      logStream?.write(`${stream === 'err' ? '[err] ' : ''}${line}\n`);
      if (line.startsWith(RESULT)) {
        results.push(line.slice(RESULT.length));
        return;
      }
      if (line.startsWith(MARK)) {
        try {
          const m = JSON.parse(line.slice(MARK.length)) as Record<string, unknown>;
          markers.push(m);
          if (m.kind === 'stage') {
            state.stage = String(m.stage);
            state.stageLabel = String(m.label ?? m.stage);
            state.stageStartedAt = new Date().toISOString();
            if (!state.stagesSeen.includes(state.stage)) state.stagesSeen.push(state.stage);
            state.progress = null;
            this.emitState();
          } else if (m.kind === 'error') {
            state.error = String(m.message);
          }
        } catch {
          /* not ours after all */
        }
        return;
      }
      tail.push(line);
      if (tail.length > 60) tail.shift();
      // Genuine progress reported by the SDK while building books (src/state/run_sims.py).
      let mm: RegExpExecArray | null;
      if ((mm = /^Creating books for (\S+) in (\S+)/.exec(line))) {
        threadsDone = 0;
        threadsStarted = 0;
        state.progress = { done: 0, total: spec.threads ?? 0, label: `Mode “${mm[2]}”` };
        this.emitState();
      } else if ((mm = /^Batch (\d+) of (\d+)/.exec(line)) && state.progress) {
        threadsDone = 0;
        threadsStarted = 0;
        state.progress = { ...state.progress, done: 0, label: `${state.progress.label.split(' · ')[0]} · batch ${mm[1]} of ${mm[2]}` };
        this.emitState();
      } else if (/^Started thread \d+/.test(line) && state.progress) {
        threadsStarted++;
        state.progress = { ...state.progress, total: Math.max(state.progress.total, threadsStarted) };
      } else if (/^Thread \d+ finished/.test(line) && state.progress) {
        threadsDone++;
        state.progress = { ...state.progress, done: threadsDone };
        this.emitState();
      } else if (/^Saving books for/.test(line) && state.progress) {
        state.progress = { ...state.progress, label: `${state.progress.label.split(' · ')[0]} · writing files` };
        this.emitState();
      }
      this.queueLog({ jobId: state.id, stream, text: line });
    };
    const out = lineSplitter(handle('out'));
    const err = lineSplitter(handle('err'));
    child.stdout?.on('data', (d) => out.push(d));
    child.stderr?.on('data', (d) => err.push(d));

    const finish = async (code: number | null, spawnError?: Error) => {
      out.flush();
      err.flush();
      logStream?.end();
      const cur = this.current;
      if (!cur || cur.state.id !== state.id) return;
      if (spawnError) state.error = `Could not start ${spec.file}: ${spawnError.message}`;
      state.status = cur.cancelled ? 'cancelled' : code === 0 && !spawnError ? 'succeeded' : 'failed';
      if (state.status === 'failed' && !state.error) {
        const lastErr = [...tail].reverse().find((l) => /error|exception|traceback/i.test(l)) ?? tail[tail.length - 1];
        state.error = `The process exited with code ${code}.${lastErr ? ` Last output: ${lastErr}` : ''}`;
      }
      state.progress = null;
      try {
        await onExit({ state, exitCode: code, markers, results, tail });
      } catch (e) {
        state.status = 'failed';
        state.error = `Studio could not process the results: ${(e as Error).message}`;
      }
      this.emitState();
      if (this.flushTimer) clearTimeout(this.flushTimer);
      this.flushTimer = null;
      if (this.pending.length) this.broadcast('log', this.pending);
      this.pending = [];
      this.current = null;
    };
    child.once('error', (e) => void finish(null, e));
    child.once('close', (code) => void finish(code));
    this.emitState();
    return { ...state };
  }

  async cancel(jobId: string): Promise<boolean> {
    if (!this.current || this.current.state.id !== jobId) return false;
    this.current.cancelled = true;
    this.note('Cancelling: stopping Python and all worker processes…');
    await killTree(this.current.child);
    return true;
  }

  /** Stop everything (app quitting). */
  async shutdown(): Promise<void> {
    if (this.current) {
      this.current.cancelled = true;
      await killTree(this.current.child);
    }
  }
}
