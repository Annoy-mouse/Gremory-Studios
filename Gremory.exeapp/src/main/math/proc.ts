import { spawn, execFile, type ChildProcess, type SpawnOptions } from 'node:child_process';
import { homedir } from 'node:os';
import { delimiter, join } from 'node:path';

/**
 * Process helpers. Every command is an executable path plus an argument
 * array (never a shell string), and every value comes from the main process,
 * so renderer input can't inject commands.
 */

export interface RunResult {
  code: number | null;
  stdout: string;
  stderr: string;
  timedOut: boolean;
}

/** PATH with the user's Cargo bin folder appended, as the SDK's optimiser launcher does. */
export function envWithCargo(base: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv {
  const cargoBin = join(homedir(), '.cargo', 'bin');
  const key = Object.keys(base).find((k) => k.toLowerCase() === 'path') ?? 'PATH';
  return { ...base, [key]: [base[key] ?? '', cargoBin].filter(Boolean).join(delimiter) };
}

/** Run to completion and capture output (for short probes). */
export function runCapture(
  file: string,
  args: string[],
  opts: { cwd?: string; env?: NodeJS.ProcessEnv; timeoutMs?: number; maxBuffer?: number } = {},
): Promise<RunResult> {
  return new Promise((resolve) => {
    execFile(
      file,
      args,
      {
        cwd: opts.cwd,
        env: opts.env ?? process.env,
        timeout: opts.timeoutMs ?? 60_000,
        maxBuffer: opts.maxBuffer ?? 32 * 1024 * 1024,
        windowsHide: true,
        encoding: 'utf8',
      },
      (err, stdout, stderr) => {
        const e = err as (NodeJS.ErrnoException & { killed?: boolean; code?: number | string }) | null;
        if (e && typeof e.code === 'string') {
          // Spawn failure (e.g. ENOENT: program not found).
          resolve({ code: null, stdout: stdout ?? '', stderr: `${e.code}: ${e.message}`, timedOut: false });
          return;
        }
        resolve({
          code: e ? (typeof e.code === 'number' ? e.code : 1) : 0,
          stdout: stdout ?? '',
          stderr: stderr ?? '',
          timedOut: !!e?.killed,
        });
      },
    );
  });
}

/** Start a long-running process in its own process group so the whole tree can be stopped. */
export function spawnTracked(file: string, args: string[], opts: SpawnOptions): ChildProcess {
  return spawn(file, args, {
    ...opts,
    shell: false,
    windowsHide: true,
    detached: process.platform !== 'win32',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
}

/** Stop a process and all its children (Python multiprocessing workers, cargo, the optimiser). */
export async function killTree(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.pid === undefined) return;
  const pid = child.pid;
  if (process.platform === 'win32') {
    await runCapture('taskkill', ['/PID', String(pid), '/T', '/F'], { timeoutMs: 15_000 });
  } else {
    try {
      process.kill(-pid, 'SIGTERM');
    } catch {
      /* already gone */
    }
    await new Promise((r) => setTimeout(r, 1500));
    try {
      process.kill(-pid, 'SIGKILL');
    } catch {
      /* already gone */
    }
  }
}

/** Splits a stream into lines, keeping a partial last line until more data arrives. */
export function lineSplitter(onLine: (line: string) => void): { push(chunk: Buffer | string): void; flush(): void } {
  let buf = '';
  return {
    push(chunk) {
      buf += chunk.toString();
      let i: number;
      while ((i = buf.search(/\r?\n|\r(?!\n)/)) >= 0) {
        const line = buf.slice(0, i);
        const nl = buf[i] === '\r' && buf[i + 1] === '\n' ? 2 : 1;
        buf = buf.slice(i + nl);
        onLine(line);
      }
      if (buf.length > 64 * 1024) {
        onLine(buf);
        buf = '';
      }
    },
    flush() {
      if (buf) onLine(buf);
      buf = '';
    },
  };
}
