import { randomUUID } from 'node:crypto';
import { createServer } from 'node:net';
import type { ChildProcess } from 'node:child_process';
import type { StorybookState, StoryEntry } from '../../shared/engine.ts';
import { killTree, lineSplitter, spawnTracked } from '../math/proc.ts';

/**
 * Starts and stops Storybook dev servers for engine apps. Each server runs in
 * its own process tree on a free local port that Studio picks (the apps' own
 * scripts hard-code ports and POSIX env syntax, so Studio runs storybook
 * directly). Every process is stopped when Studio quits.
 */

interface Running {
  state: StorybookState;
  child: ChildProcess;
  log: string[];
  stopping: boolean;
}

const MAX_LOG = 3000;

export function portFree(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const srv = createServer();
    srv.once('error', () => resolve(false));
    srv.once('listening', () => srv.close(() => resolve(true)));
    srv.listen(port, '127.0.0.1');
  });
}

export async function findFreePort(start: number, used: Set<number>): Promise<number> {
  for (let p = start; p < start + 200; p++) {
    if (used.has(p)) continue;
    if (await portFree(p)) return p;
  }
  throw new Error('No free port found for Storybook.');
}

export async function fetchStories(url: string): Promise<StoryEntry[]> {
  const res = await fetch(new URL('index.json', url), { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Storybook answered ${res.status}.`);
  const j = (await res.json()) as { entries?: Record<string, { id: string; title: string; name: string; type: string }> };
  return Object.values(j.entries ?? {})
    .filter((e) => e.type === 'story')
    .map((e) => ({ id: e.id, title: e.title, name: e.name }));
}

type Emit = (e: { type: 'storybook'; state: StorybookState } | { type: 'storybooklog'; id: string; lines: string[] }) => void;

export class StorybookManager {
  private servers = new Map<string, Running>();

  constructor(private readonly emit: Emit) {}

  list(): StorybookState[] {
    return [...this.servers.values()].map((r) => ({ ...r.state }));
  }

  byApp(app: string): StorybookState | null {
    for (const r of this.servers.values()) if (r.state.app === app && r.state.status !== 'stopped') return { ...r.state };
    return null;
  }

  get(id: string): StorybookState | null {
    const r = this.servers.get(id);
    return r ? { ...r.state } : null;
  }

  logs(id: string): string[] {
    return this.servers.get(id)?.log.slice(-1500) ?? [];
  }

  async start(app: string, cmd: { file: string; args: (port: number) => string[]; cwd: string; env: NodeJS.ProcessEnv }): Promise<StorybookState> {
    const existing = this.byApp(app);
    if (existing) return existing;
    // Forget stopped entries for this app.
    for (const [k, r] of this.servers) if (r.state.app === app) this.servers.delete(k);
    const used = new Set([...this.servers.values()].map((r) => r.state.port).filter((p): p is number => p !== null));
    const port = await findFreePort(6101, used);
    const state: StorybookState = { id: randomUUID(), app, status: 'starting', port, url: null, startedAt: new Date().toISOString(), error: null };
    const child = spawnTracked(cmd.file, cmd.args(port), { cwd: cmd.cwd, env: cmd.env });
    const run: Running = { state, child, log: [], stopping: false };
    this.servers.set(state.id, run);
    let pending: string[] = [];
    let timer: NodeJS.Timeout | null = null;
    const onLine = (line: string) => {
      // eslint-disable-next-line no-control-regex
      const clean = line.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');
      run.log.push(clean);
      if (run.log.length > MAX_LOG) run.log.splice(0, run.log.length - MAX_LOG);
      pending.push(clean);
      if (!timer)
        timer = setTimeout(() => {
          timer = null;
          const b = pending;
          pending = [];
          this.emit({ type: 'storybooklog', id: state.id, lines: b });
        }, 150);
      // Storybook prints the address it actually bound to (it moves on if the port was taken).
      const m = /(?:Local|On your network):\s*(http:\/\/(?:localhost|127\.0\.0\.1):(\d+)\/?)/.exec(clean);
      if (m && /Local/.test(clean)) {
        state.port = Number(m[2]);
        // 127.0.0.1, not "localhost": on Windows localhost can resolve to ::1, where Storybook isn't listening.
        state.url = `http://127.0.0.1:${state.port}/`;
      }
    };
    const out = lineSplitter(onLine);
    const err = lineSplitter(onLine);
    child.stdout?.on('data', (d) => out.push(d));
    child.stderr?.on('data', (d) => err.push(d));
    child.on('error', (e) => {
      state.status = 'error';
      state.error = e.message;
      this.emit({ type: 'storybook', state: { ...state } });
    });
    child.on('close', (code) => {
      out.flush();
      err.flush();
      if (run.stopping || state.status === 'stopped') state.status = 'stopped';
      else {
        state.status = 'error';
        state.error = state.error ?? `Storybook exited (code ${code}). See the logs.`;
      }
      this.emit({ type: 'storybook', state: { ...state } });
    });
    this.emit({ type: 'storybook', state: { ...state } });

    // Ready when its story index answers. The first start compiles everything and can take a minute or two.
    void (async () => {
      const deadline = Date.now() + 6 * 60_000;
      while (Date.now() < deadline && state.status === 'starting') {
        await new Promise((r) => setTimeout(r, 2000));
        const url = state.url ?? `http://127.0.0.1:${state.port}/`;
        try {
          const stories = await fetchStories(url);
          if (stories.length) {
            state.url = url;
            state.status = 'running';
            this.emit({ type: 'storybook', state: { ...state } });
            return;
          }
        } catch {
          /* not up yet */
        }
      }
      if (state.status === 'starting') {
        state.status = 'error';
        state.error = 'Storybook didn’t become ready within 6 minutes. See the logs.';
        this.emit({ type: 'storybook', state: { ...state } });
        await this.stop(state.id);
        state.status = 'error';
      }
    })();
    return { ...state };
  }

  async stop(id: string): Promise<boolean> {
    const r = this.servers.get(id);
    if (!r) return false;
    r.stopping = true;
    await killTree(r.child);
    r.state.status = 'stopped';
    this.emit({ type: 'storybook', state: { ...r.state } });
    return true;
  }

  async shutdown(): Promise<void> {
    await Promise.all([...this.servers.keys()].map((id) => this.stop(id)));
  }
}
