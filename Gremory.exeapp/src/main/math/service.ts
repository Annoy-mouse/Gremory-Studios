import { randomUUID } from 'node:crypto';
import { copyFile, mkdir, readFile, rename, stat, writeFile, readdir } from 'node:fs/promises';
import { basename, isAbsolute, join, resolve } from 'node:path';
import {
  MATH_PROJECT_FILE,
  MATH_SCHEMA_VERSION,
  checkSimSplit,
  type ExportRecord,
  type GameDescription,
  type JobState,
  type MathProject,
  type MathTargets,
  type OutcomeRecord,
  type SdkConnectionStatus,
  type SimulationRecord,
  type SimulationSettings,
  type ValidationRecord,
  type PublishStatus,
} from '../../shared/math.ts';
import { AppFailure } from '../errors.ts';
import { Mutex, readJson, writeJsonAtomic } from '../services/json-store.ts';
import { collectResults, findOutcome, notableOutcomes } from './analytics.ts';
import { copyTree, dirSize, hashTree, removeDir, sha256File } from './files.ts';
import { JobManager } from './jobs.ts';
import { validatePublishFolder } from './publish.ts';
import { connectionStatus, detectSdks, inspectSdk, pythonEnv, venvPython } from './sdk.ts';
import { runCapture } from './proc.ts';
import { verifyZip, writeZip } from './zip.ts';

export interface MathSettings {
  sdkPath: string;
  pythonPath: string;
  workspaceRoot: string;
}

export interface MathDeps {
  getSettings: () => Promise<MathSettings>;
  /** Extra folders Detect SDK searches (e.g. the Gremory Engine repository). */
  extraSearchRoots: () => Promise<string[]>;
  updateSettings: (patch: Partial<MathSettings>) => Promise<void>;
  /** Folder of a Studio game project (throws if unknown). */
  projectPath: (projectId: string) => Promise<string>;
  scriptsDir: string;
  jobs: JobManager;
  chooseFolder: (title: string, defaultPath?: string) => Promise<string | null>;
  chooseSaveFile: (title: string, defaultPath: string, ext: string) => Promise<string | null>;
  chooseFile: (title: string, filters: { name: string; extensions: string[] }[]) => Promise<string | null>;
  openPath: (p: string) => Promise<void>;
  appVersion: string;
}

const SDK_RUNTIME_DIRS = ['src', 'utils', 'optimization_program'];

/** Thrown for user-facing problems. */
const fail = (msg: string, code: ConstructorParameters<typeof AppFailure>[0] = 'INVALID_INPUT') => new AppFailure(code, msg);

export class MathService {
  private status: SdkConnectionStatus | null = null;
  private readonly locks = new Map<string, Mutex>();

  constructor(private readonly d: MathDeps) {}

  private lock(projectId: string): Mutex {
    let m = this.locks.get(projectId);
    if (!m) this.locks.set(projectId, (m = new Mutex()));
    return m;
  }

  // ======================================================================= Connection

  private async paths(): Promise<MathSettings & { studioEnv: string }> {
    const s = await this.d.getSettings();
    return { ...s, studioEnv: join(s.workspaceRoot, 'python-env') };
  }

  async connection(refresh = false): Promise<SdkConnectionStatus> {
    if (this.status && !refresh) return this.status;
    const p = await this.paths();
    this.status = await connectionStatus({ ...p, scripts: this.d.scriptsDir });
    return this.status;
  }

  async detect(): Promise<string[]> {
    return detectSdks(await this.d.extraSearchRoots());
  }

  async setSdkPath(path: string): Promise<SdkConnectionStatus> {
    if (typeof path !== 'string' || !isAbsolute(path)) throw fail('Choose a folder.');
    const p = await this.paths();
    const ins = await inspectSdk(path, p.studioEnv);
    if (!ins.valid) throw fail(`That folder is not a Stake Engine Math SDK. Missing: ${ins.missing.join(', ')}`);
    await this.d.updateSettings({ sdkPath: ins.path });
    return this.connection(true);
  }

  async browseSdk(): Promise<SdkConnectionStatus | null> {
    const dir = await this.d.chooseFolder('Select the Stake Engine Math SDK folder');
    return dir ? this.setSdkPath(dir) : null;
  }

  async setPython(path: string): Promise<SdkConnectionStatus> {
    if (typeof path !== 'string' || (path !== '' && !isAbsolute(path))) throw fail('Choose a Python executable.');
    if (path) {
      const r = await runCapture(path, ['-c', 'import sys; print(sys.version)'], { timeoutMs: 30_000 });
      if (r.code !== 0) throw fail(`That file did not run as Python: ${(r.stderr || r.stdout).trim().slice(0, 300)}`);
    }
    await this.d.updateSettings({ pythonPath: path });
    return this.connection(true);
  }

  async browsePython(): Promise<SdkConnectionStatus | null> {
    const f = await this.d.chooseFile('Select python.exe', process.platform === 'win32' ? [{ name: 'Python', extensions: ['exe'] }] : [{ name: 'All files', extensions: ['*'] }]);
    return f ? this.setPython(f) : null;
  }

  async setWorkspaceRoot(): Promise<SdkConnectionStatus | null> {
    const p = await this.paths();
    const dir = await this.d.chooseFolder('Choose where Studio keeps simulation output', p.workspaceRoot);
    if (!dir) return null;
    await this.d.updateSettings({ workspaceRoot: dir });
    return this.connection(true);
  }

  async openSdkFolder(): Promise<void> {
    const p = await this.paths();
    if (!p.sdkPath) throw fail('No SDK selected.');
    await this.d.openPath(p.sdkPath);
  }

  /** Creates a Studio-managed virtual environment and installs the SDK's requirements into it. */
  async installEnvironment(): Promise<JobState> {
    const p = await this.paths();
    const st = await this.connection(true);
    if (!st.inspection?.valid) throw fail('Select a valid SDK first.');
    const base = st.probe?.python.basePrefix
      ? process.platform === 'win32'
        ? join(st.probe.python.basePrefix, 'python.exe')
        : join(st.probe.python.basePrefix, 'bin', 'python3')
      : process.platform === 'win32'
        ? 'py'
        : 'python3';
    // requirements.txt contains an editable Git install of the SDK itself; Studio doesn't need it.
    const req = await readFile(join(st.inspection.path, 'requirements.txt'), 'utf8');
    const filtered = req
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter((l) => l && !l.startsWith('#') && !l.startsWith('-e'))
      .join('\n');
    await mkdir(p.workspaceRoot, { recursive: true });
    const reqFile = join(p.workspaceRoot, 'studio-requirements.txt');
    await writeFile(reqFile, filtered + '\n', 'utf8');
    const script = [
      'import subprocess, sys, venv, os',
      `env_dir = ${JSON.stringify(p.studioEnv)}`,
      'print("Creating virtual environment in", env_dir, flush=True)',
      'venv.EnvBuilder(with_pip=True, clear=False).create(env_dir)',
      `py = ${JSON.stringify(venvPython(p.studioEnv))}`,
      'print("Upgrading pip", flush=True)',
      'subprocess.check_call([py, "-m", "pip", "install", "--upgrade", "pip"])',
      `print("Installing SDK requirements", flush=True)`,
      `subprocess.check_call([py, "-m", "pip", "install", "-r", ${JSON.stringify(reqFile)}])`,
      'print("Environment ready", flush=True)',
    ].join('\n');
    const args = base === 'py' ? ['-3', '-c', script] : ['-c', script];
    return this.d.jobs.start(
      {
        kind: 'environment',
        projectId: null,
        runId: null,
        file: base,
        args,
        cwd: p.workspaceRoot,
        env: pythonEnv(),
        firstStage: { id: 'environment', label: 'Installing Python environment' },
      },
      async (o) => {
        if (o.state.status === 'succeeded') {
          await this.d.updateSettings({ pythonPath: venvPython(p.studioEnv) });
          await this.connection(true);
        }
      },
    );
  }

  // ======================================================================= Math projects

  private async mathDir(projectId: string): Promise<string> {
    return join(await this.d.projectPath(projectId), 'math');
  }

  private async localDir(projectId: string): Promise<string> {
    const p = await this.paths();
    if (!/^[0-9a-f-]{36}$/i.test(projectId)) throw fail('Invalid project id.');
    return join(p.workspaceRoot, 'projects', projectId);
  }

  async load(projectId: string): Promise<MathProject | null> {
    const file = join(await this.mathDir(projectId), MATH_PROJECT_FILE);
    const raw = (await readJson(file)) as MathProject | undefined;
    if (!raw) return null;
    if (raw.$schema !== 'gremory-studio/math-project' || raw.schemaVersion !== MATH_SCHEMA_VERSION) {
      throw fail(`${MATH_PROJECT_FILE} has an unsupported format.`, 'INVALID_PROJECT');
    }
    // A run that was in progress when Studio closed can't be resumed.
    const active = this.d.jobs.active;
    let changed = false;
    for (const r of raw.simulationHistory) {
      if (r.status === 'running' && active?.runId !== r.id) {
        r.status = 'interrupted';
        r.error = r.error ?? 'Studio closed before this run finished.';
        changed = true;
      }
    }
    if (changed) await this.save(projectId, raw);
    return raw;
  }

  private async save(projectId: string, mp: MathProject): Promise<void> {
    mp.updatedAt = new Date().toISOString();
    await writeJsonAtomic(join(await this.mathDir(projectId), MATH_PROJECT_FILE), mp);
  }

  private async mutate<T>(projectId: string, fn: (mp: MathProject) => T | Promise<T>): Promise<T> {
    return this.lock(projectId).run(async () => {
      const mp = await this.load(projectId);
      if (!mp) throw fail('This game has no maths project yet.', 'NOT_FOUND');
      const r = await fn(mp);
      await this.save(projectId, mp);
      return r;
    });
  }

  async getProject(projectId: string): Promise<{ project: MathProject | null; localRuns: string[] }> {
    const project = await this.load(projectId);
    const localRuns: string[] = [];
    if (project) {
      const runsDir = join(await this.localDir(projectId), 'runs');
      for (const r of project.simulationHistory) {
        if (await stat(join(runsDir, r.id, 'library')).then(() => true, () => false)) localRuns.push(r.id);
      }
    }
    return { project, localRuns };
  }

  /** Copy a game from the SDK (official example or one of the team's games) into this project. */
  async createFromSdkGame(projectId: string, sdkGameId: string): Promise<MathProject> {
    const st = await this.connection();
    if (!st.inspection?.valid) throw fail('Connect the Math SDK in Settings first.');
    const game = st.inspection.games.find((g) => g.id === sdkGameId);
    if (!game) throw fail(`Game “${sdkGameId}” was not found in the SDK.`);
    return this.adopt(projectId, join(st.inspection.path, 'games', game.id), game.official ? 'sdk-example' : 'sdk-game', game.id, st.inspection.revision.shortCommit);
  }

  async createFromFolder(projectId: string): Promise<MathProject | null> {
    const dir = await this.d.chooseFolder('Select a Math SDK game folder (contains game_config.py)');
    if (!dir) return null;
    if (!(await stat(join(dir, 'game_config.py')).then(() => true, () => false))) throw fail('That folder has no game_config.py.');
    return this.adopt(projectId, dir, 'folder', basename(dir), null);
  }

  /** Structural check of a Math SDK game folder before it is linked to a Studio game. */
  private async checkGameFolder(dir: string): Promise<void> {
    const required = ['game_config.py', 'gamestate.py'];
    const missing: string[] = [];
    for (const f of required) if (!(await stat(join(dir, f)).then((x) => x.isFile(), () => false))) missing.push(f);
    if (missing.length) throw fail(`That folder isn’t a Math SDK game: ${missing.join(' and ')} not found.`);
  }

  private async adopt(projectId: string, sourceDir: string, kind: MathProject['source']['kind'], name: string, rev: string | null): Promise<MathProject> {
    return this.lock(projectId).run(async () => {
      if (await this.load(projectId)) throw fail('This game already has a maths project.', 'ALREADY_EXISTS');
      await this.checkGameFolder(sourceDir);
      const mathDir = await this.mathDir(projectId);
      const mathDirExisted = await stat(mathDir).then(() => true, () => false);
      const gameId = basename(sourceDir);
      if (!/^[A-Za-z0-9_\-]+$/.test(gameId)) throw fail('The game folder name may only contain letters, numbers, - and _.');
      const target = join(mathDir, 'game', gameId);
      if (await stat(target).then(() => true, () => false)) throw fail(`math/game/${gameId} already exists in this project.`, 'ALREADY_EXISTS');
      await copyTree(sourceDir, target);
      await writeFile(
        join(mathDir, '.gitignore'),
        '# Generated SDK output is large and lives in the local output folder.\nlibrary/\n__pycache__/\n*.pyc\n',
        'utf8',
      );
      const now = new Date().toISOString();
      const mp: MathProject = {
        $schema: 'gremory-studio/math-project',
        schemaVersion: MATH_SCHEMA_VERSION,
        gameId,
        source: { kind, name, sdkRevision: rev, importedAt: now },
        sourceHash: await hashTree(target),
        targets: { rtpByMode: {}, maxWinX: null, hitRate: null, notes: '' },
        description: null,
        describedAt: null,
        simulationHistory: [],
        validations: [],
        exports: [],
        approvedRunId: null,
        createdAt: now,
        updatedAt: now,
      };
      await this.save(projectId, mp);
      // Validate before linking: the SDK must be able to load the game's configuration.
      try {
        mp.description = await this.describeInternal(projectId, mp);
        mp.describedAt = new Date().toISOString();
        for (const bm of mp.description.betModes) mp.targets.rtpByMode[bm.name] = null;
        await this.save(projectId, mp);
      } catch (err) {
        // Roll back only what this call created.
        if (mathDirExisted) {
          await removeDir(target);
          await removeDir(join(mathDir, MATH_PROJECT_FILE));
        } else {
          await removeDir(mathDir);
        }
        throw fail(`The SDK could not load this game, so it was not linked.\n${(err as Error).message}`);
      }
      return mp;
    });
  }

  /** Copies the SDK runtime and the game's source into the project's private workspace. */
  private async prepareWorkspace(projectId: string, mp: MathProject): Promise<{ ws: string; python: string; sdkRev: string | null; sdkDirty: boolean | null }> {
    const st = await this.connection(true);
    if (!st.inspection?.valid) throw fail('The Math SDK is not connected. Open Settings → Math SDK Connection.');
    if (!st.resolvedPython || !st.probe) throw fail(`Python is not ready: ${st.probeError ?? 'not configured'}`);
    const missing = Object.entries(st.probe.packages).filter(([, p]) => p.required && !p.installed);
    if (missing.length) throw fail(`Python is missing required packages: ${missing.map(([n]) => n).join(', ')}.`);

    const ws = join(await this.localDir(projectId), 'workspace');
    await mkdir(join(ws, 'games'), { recursive: true });
    for (const d of SDK_RUNTIME_DIRS) {
      await removeDir(join(ws, d));
      await copyTree(join(st.inspection.path, d), join(ws, d));
    }
    await copyFile(join(st.inspection.path, 'games', '__init__.py'), join(ws, 'games', '__init__.py')).catch(() => writeFile(join(ws, 'games', '__init__.py'), ''));
    const src = join(await this.mathDir(projectId), 'game', mp.gameId);
    const dst = join(ws, 'games', mp.gameId);
    await removeDir(dst);
    await copyTree(src, dst);
    await writeJsonAtomic(join(ws, '.gremory-workspace.json'), {
      sdkPath: st.inspection.path,
      sdkRevision: st.inspection.revision.commit,
      gameId: mp.gameId,
      preparedAt: new Date().toISOString(),
    });
    return { ws, python: st.resolvedPython, sdkRev: st.inspection.revision.commit, sdkDirty: st.inspection.revision.dirtyFiles ? st.inspection.revision.dirtyFiles.length > 0 : null };
  }

  private async describeInternal(projectId: string, mp: MathProject): Promise<GameDescription> {
    const { ws, python } = await this.prepareWorkspace(projectId, mp);
    const r = await runCapture(python, [join(this.d.scriptsDir, 'gs_describe.py'), ws, mp.gameId], {
      cwd: ws,
      env: pythonEnv([ws, join(ws, 'games', mp.gameId)]),
      timeoutMs: 180_000,
    });
    if (r.code !== 0) throw fail(`Could not load the game configuration:\n${(r.stderr || r.stdout).trim().split(/\r?\n/).slice(-8).join('\n')}`);
    const desc = JSON.parse(r.stdout.trim().split(/\r?\n/).pop() ?? '{}') as GameDescription;
    if (desc.gameId !== mp.gameId) {
      throw fail(`game_config.py sets game_id = "${desc.gameId}", but the folder is named "${mp.gameId}". The SDK requires these to match.`);
    }
    return desc;
  }

  async describe(projectId: string): Promise<MathProject> {
    const mp = await this.load(projectId);
    if (!mp) throw fail('This game has no maths project yet.', 'NOT_FOUND');
    const desc = await this.describeInternal(projectId, mp);
    const hash = await hashTree(join(await this.mathDir(projectId), 'game', mp.gameId));
    return this.mutate(projectId, (m) => {
      m.description = desc;
      m.describedAt = new Date().toISOString();
      m.sourceHash = hash;
      for (const bm of desc.betModes) if (!(bm.name in m.targets.rtpByMode)) m.targets.rtpByMode[bm.name] = null;
      return m;
    });
  }

  async setTargets(projectId: string, targets: unknown): Promise<MathProject> {
    const t = targets as Partial<MathTargets>;
    if (!t || typeof t !== 'object') throw fail('Invalid targets.');
    const num = (v: unknown, lo: number, hi: number, label: string) => {
      if (v === null || v === undefined || v === '') return null;
      const n = Number(v);
      if (!Number.isFinite(n) || n < lo || n > hi) throw fail(`${label} must be between ${lo} and ${hi}.`);
      return n;
    };
    return this.mutate(projectId, (m) => {
      const rtp: Record<string, number | null> = {};
      for (const [k, v] of Object.entries(t.rtpByMode ?? {})) rtp[k] = num(v, 0.5, 1, `Target RTP for ${k}`);
      m.targets = {
        rtpByMode: rtp,
        maxWinX: num(t.maxWinX, 1, 10_000_000, 'Maximum win'),
        hitRate: num(t.hitRate, 1, 10_000, 'Hit rate (1 in N)'),
        notes: typeof t.notes === 'string' ? t.notes.slice(0, 4000) : '',
      };
      return m;
    });
  }

  async openSource(projectId: string): Promise<void> {
    const mp = await this.load(projectId);
    if (!mp) throw fail('No maths project.', 'NOT_FOUND');
    await this.d.openPath(join(await this.mathDir(projectId), 'game', mp.gameId));
  }

  // ======================================================================= Simulation

  private validateSettings(s: unknown, mp: MathProject, cpuCount: number, cargoFound: boolean): SimulationSettings {
    const x = s as SimulationSettings;
    if (!x || typeof x !== 'object') throw fail('Missing simulation settings.');
    const runner = x.runner === 'official' ? 'official' : 'studio';
    const modeNames = new Set(mp.description?.betModes.map((b) => b.name) ?? []);
    const modes: Record<string, number> = {};
    for (const [k, v] of Object.entries(x.modes ?? {})) {
      if (modeNames.size && !modeNames.has(k)) throw fail(`Unknown bet mode “${k}”.`);
      const n = Number(v);
      if (!Number.isInteger(n) || n < 10 || n > 100_000_000) throw fail(`Simulations for “${k}” must be a whole number from 10 to 100,000,000.`);
      modes[k] = n;
    }
    if (runner === 'studio' && Object.keys(modes).length === 0) throw fail('Choose at least one bet mode.');
    const threads = Number(x.threads);
    if (!Number.isInteger(threads) || threads < 1 || threads > Math.max(64, cpuCount)) throw fail('Threads must be a whole number from 1 to the number of CPU cores.');
    const batchingSize = Number(x.batchingSize);
    if (!Number.isInteger(batchingSize) || batchingSize < 100 || batchingSize > 1_000_000) throw fail('Batch size must be between 100 and 1,000,000.');
    if (runner === 'studio') {
      for (const [k, n] of Object.entries(modes)) {
        const split = checkSimSplit(n, threads, batchingSize);
        if (!split.ok) throw fail(`${n.toLocaleString('en-GB')} simulations for “${k}” can't be split evenly across ${threads} thread(s), so the SDK would only produce ${split.actual.toLocaleString('en-GB')}. Try ${split.suggestion.toLocaleString('en-GB')}.`);
      }
    }
    const stages = { sims: true, optimization: !!x.stages?.optimization, analysis: !!x.stages?.analysis, formatChecks: !!x.stages?.formatChecks };
    if (runner === 'studio' && stages.optimization && !cargoFound) throw fail('Optimisation needs Rust (cargo), which was not found. Install it from rustup.rs or turn optimisation off.');
    const rustThreads = Number(x.rustThreads ?? threads);
    return {
      runner,
      // The official run.py uses its own counts; don't record the form's values as if they were used.
      modes: runner === 'official' ? {} : modes,
      threads,
      batchingSize,
      compression: x.compression !== false,
      stages,
      rustThreads: Number.isInteger(rustThreads) && rustThreads > 0 ? Math.min(rustThreads, 256) : threads,
      debugOutput: !!x.debugOutput,
    };
  }

  async startSimulation(projectId: string, settings: unknown, label?: unknown): Promise<JobState> {
    if (this.d.jobs.active) throw fail('Another task is already running.');
    const mp = await this.load(projectId);
    if (!mp) throw fail('This game has no maths project yet.', 'NOT_FOUND');
    const st = await this.connection(true);
    const s = this.validateSettings(settings, mp, st.system.cpuCount, st.cargo.found);
    const { ws, python, sdkRev, sdkDirty } = await this.prepareWorkspace(projectId, mp);
    const sourceHash = await hashTree(join(await this.mathDir(projectId), 'game', mp.gameId));

    const runId = `${new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, '').replace('T', '-')}-${randomUUID().slice(0, 6)}`;
    const runDir = join(await this.localDir(projectId), 'runs', runId);
    await mkdir(runDir, { recursive: true });
    const library = join(ws, 'games', mp.gameId, 'library');
    // Start clean so results from different runs can never mix.
    await removeDir(library);

    const record: SimulationRecord = {
      id: runId,
      status: 'running',
      startedAt: new Date().toISOString(),
      finishedAt: null,
      durationMs: null,
      settings: s,
      sdkRevision: sdkRev,
      sdkDirty,
      sourceHash,
      python: st.probe ? `${st.probe.python.implementation} ${st.probe.python.version}` : null,
      seeds: 'SDK default: deterministic per-simulation seeds (simulation index), random.seed(0) for criteria assignment',
      stagesCompleted: [],
      error: null,
      results: null,
      publishStatus: 'not-generated',
      label: typeof label === 'string' ? label.slice(0, 120) : '',
    };
    await this.mutate(projectId, (m) => {
      m.simulationHistory.unshift(record);
      m.sourceHash = sourceHash;
    });

    let file = python;
    let args: string[];
    if (s.runner === 'official') {
      args = ['-u', join('games', mp.gameId, 'run.py')];
    } else {
      const job = {
        workspace: ws,
        gameId: mp.gameId,
        modes: s.modes,
        threads: s.threads,
        batchingSize: s.batchingSize,
        compression: s.compression,
        rustThreads: s.rustThreads,
        stages: s.stages,
      };
      const jobFile = join(runDir, 'job.json');
      await writeJsonAtomic(jobFile, job);
      args = ['-u', join(this.d.scriptsDir, 'gs_run.py'), jobFile];
    }
    const cargoTarget = join((await this.paths()).workspaceRoot, 'cargo-target');
    const env: NodeJS.ProcessEnv = { ...pythonEnv([ws, join(ws, 'games', mp.gameId)]), CARGO_TARGET_DIR: cargoTarget };
    if (s.debugOutput) env.PYTHONWARNINGS = 'default';

    const state = this.d.jobs.start(
      {
        kind: 'simulation',
        projectId,
        runId,
        file,
        args,
        cwd: ws,
        env,
        logFile: join(runDir, 'run.log'),
        threads: s.runner === 'studio' ? s.threads : undefined,
        firstStage: { id: 'setup', label: s.runner === 'official' ? 'Running the game’s own run.py' : 'Preparing' },
      },
      async (o) => {
        // Move whatever was produced (complete or partial) into the run folder.
        const moved = await rename(library, join(runDir, 'library')).then(
          () => true,
          async () => {
            // Different volume or locked files: copy instead.
            try {
              await copyTree(library, join(runDir, 'library'), new Set());
              return true;
            } catch {
              return false;
            }
          },
        );
        const stages = o.markers.filter((m) => m.kind === 'stage').map((m) => String(m.stage));
        const doneMarker = o.markers.find((m) => m.kind === 'done');
        let results = null;
        let publishStatus: PublishStatus = 'not-generated';
        let error = o.state.error;
        if (o.state.status === 'succeeded' && moved) {
          try {
            results = await collectResults(join(runDir, 'library'));
            if (results.length && results.every((r) => r.weighted)) publishStatus = 'generated';
          } catch (e) {
            error = `Run finished but its output could not be read: ${(e as Error).message}`;
          }
        }
        if (o.state.status === 'succeeded' && s.runner === 'studio' && !doneMarker) {
          o.state.status = 'failed';
          error = error ?? 'The runner stopped before reporting completion.';
        }
        if (o.state.status === 'succeeded' && !results?.length) {
          error = error ?? 'The run finished but produced no publish files (index.json).';
        }
        await this.mutate(projectId, (m) => {
          const r = m.simulationHistory.find((x) => x.id === runId);
          if (!r) return;
          r.status = o.state.status === 'running' ? 'failed' : o.state.status;
          r.finishedAt = new Date().toISOString();
          r.durationMs = Date.parse(r.finishedAt) - Date.parse(r.startedAt);
          r.stagesCompleted = stages;
          r.error = r.status === 'succeeded' ? (results?.length ? null : error) : error ?? (r.status === 'cancelled' ? 'Cancelled by user.' : null);
          r.results = results;
          r.publishStatus = publishStatus;
        });
        o.state.error = o.state.status === 'succeeded' ? null : error;
      },
    );
    this.d.jobs.note(`Workspace: ${ws}`);
    this.d.jobs.note(`Python: ${python}`);
    this.d.jobs.note(`Command: ${[file, ...args].map((a) => (a.includes(' ') ? `"${a}"` : a)).join(' ')}`);
    return state;
  }

  async cancel(jobId: unknown): Promise<boolean> {
    if (typeof jobId !== 'string') throw fail('Missing job id.');
    return this.d.jobs.cancel(jobId);
  }

  // ======================================================================= Results

  private async runDir(projectId: string, runId: unknown): Promise<string> {
    if (typeof runId !== 'string' || !/^[0-9A-Za-z-]+$/.test(runId)) throw fail('Invalid run id.');
    const dir = join(await this.localDir(projectId), 'runs', runId);
    if (!(await stat(join(dir, 'library')).then(() => true, () => false))) {
      throw fail('The output of this run is not on this computer (it may have been created elsewhere or deleted).', 'NOT_FOUND');
    }
    return dir;
  }

  async openRunFolder(projectId: string, runId: unknown): Promise<void> {
    await this.d.openPath(join(await this.runDir(projectId, runId), 'library'));
  }

  async readLog(projectId: string, runId: unknown): Promise<string> {
    const dir = join(await this.localDir(projectId), 'runs', String(runId));
    const txt = await readFile(join(dir, 'run.log'), 'utf8').catch(() => '');
    return txt.length > 400_000 ? txt.slice(-400_000) : txt;
  }

  async inspectOutcome(projectId: string, runId: unknown, mode: unknown, id: unknown): Promise<OutcomeRecord> {
    const dir = await this.runDir(projectId, runId);
    const n = Number(id);
    if (typeof mode !== 'string' || !Number.isInteger(n) || n < 0) throw fail('Enter a valid outcome id.');
    const rec = await findOutcome(join(dir, 'library', 'publish_files'), mode, n);
    if (!rec) throw fail(`Outcome ${n} was not found in mode “${mode}”.`, 'NOT_FOUND');
    return rec;
  }

  async notable(projectId: string, runId: unknown, mode: unknown): Promise<{ id: number; payoutX: number; probability: number }[]> {
    const dir = await this.runDir(projectId, runId);
    if (typeof mode !== 'string') throw fail('Missing mode.');
    return notableOutcomes(join(dir, 'library', 'publish_files'), mode);
  }

  /** Removes a run record (and optionally its local output). Approved runs and exported packages are never deleted. */
  async deleteRun(projectId: string, runId: unknown, deleteOutput: unknown): Promise<MathProject> {
    if (typeof runId !== 'string' || !/^[0-9A-Za-z-]+$/.test(runId)) throw fail('Invalid run id.');
    if (this.d.jobs.active?.runId === runId) throw fail('This run is still in progress. Cancel it first.');
    const mp = await this.mutate(projectId, (m) => {
      const r = m.simulationHistory.find((x) => x.id === runId);
      if (!r) throw fail('Run not found.', 'NOT_FOUND');
      if (m.approvedRunId === runId) throw fail('This run is approved. Remove the approval before deleting it.');
      m.simulationHistory = m.simulationHistory.filter((x) => x.id !== runId);
      m.validations = m.validations.filter((v) => v.runId !== runId);
      // Export records stay: they document packages saved outside Studio, which are never touched.
      return m;
    });
    if (deleteOutput === true) await removeDir(join(await this.localDir(projectId), 'runs', runId));
    return mp;
  }

  async runPaths(projectId: string, runId: unknown): Promise<{ outputDir: string; logFile: string; available: boolean }> {
    if (typeof runId !== 'string' || !/^[0-9A-Za-z-]+$/.test(runId)) throw fail('Invalid run id.');
    const dir = join(await this.localDir(projectId), 'runs', runId);
    return { outputDir: join(dir, 'library'), logFile: join(dir, 'run.log'), available: await stat(join(dir, 'library')).then(() => true, () => false) };
  }

  async approveRun(projectId: string, runId: unknown, approve: unknown): Promise<MathProject> {
    return this.mutate(projectId, (m) => {
      const r = m.simulationHistory.find((x) => x.id === runId);
      if (!r) throw fail('Run not found.', 'NOT_FOUND');
      if (approve && r.status !== 'succeeded') throw fail('Only successful runs can be approved.');
      m.approvedRunId = approve ? r.id : m.approvedRunId === r.id ? null : m.approvedRunId;
      return m;
    });
  }

  async exportReport(projectId: string, runId: unknown, format: unknown): Promise<string | null> {
    const mp = await this.load(projectId);
    const r = mp?.simulationHistory.find((x) => x.id === runId);
    if (!mp || !r || !r.results) throw fail('No results to export for this run.');
    const fmt = format === 'csv' ? 'csv' : 'json';
    const target = await this.d.chooseSaveFile('Export analysis report', `${mp.gameId}-${r.id}-report.${fmt}`, fmt);
    if (!target) return null;
    const meta = {
      game: mp.gameId,
      run: r.id,
      generatedBy: `Gremory Studio ${this.d.appVersion}`,
      exportedAt: new Date().toISOString(),
      sdkRevision: r.sdkRevision,
      sourceHash: r.sourceHash,
      settings: r.settings,
      seeds: r.seeds,
      sources: {
        weighted: 'Calculated by Studio from publish_files/lookUpTable_<mode>_0.csv',
        raw: 'Unweighted average of lookup_tables/lookUpTable_<mode>.csv (before optimisation)',
        sdk: 'library/stats_summary.json written by the SDK (utils/rgs_verification.py)',
      },
    };
    if (fmt === 'json') {
      await writeFile(target, JSON.stringify({ ...meta, results: r.results }, null, 2), 'utf8');
    } else {
      const rows = [['mode', 'source', 'metric', 'value']];
      for (const m of r.results) {
        if (m.weighted) {
          for (const [k, v] of Object.entries(m.weighted)) if (typeof v === 'number' || typeof v === 'string') rows.push([m.name, 'studio-weighted', k, String(v)]);
          for (const b of m.weighted.bands) rows.push([m.name, 'studio-weighted', `band ${b.label} probability`, String(b.probability)]);
        }
        if (m.raw) for (const [k, v] of Object.entries(m.raw)) rows.push([m.name, 'raw-simulation', k, String(v)]);
        if (m.sdk) for (const [k, v] of Object.entries(m.sdk)) rows.push([m.name, 'sdk-stats_summary', k, String(v)]);
      }
      const esc = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
      const header = `# ${meta.generatedBy} · game ${meta.game} · run ${meta.run} · SDK ${meta.sdkRevision ?? 'unknown'}\n`;
      await writeFile(target, header + rows.map((row) => row.map(esc).join(',')).join('\n') + '\n', 'utf8');
    }
    return target;
  }

  // ======================================================================= Validation & publishing

  async validateRun(projectId: string, runId: unknown): Promise<JobState> {
    if (this.d.jobs.active) throw fail('Another task is already running.');
    const mp = await this.load(projectId);
    if (!mp) throw fail('No maths project.', 'NOT_FOUND');
    const run = mp.simulationHistory.find((r) => r.id === runId);
    if (!run || run.status !== 'succeeded') throw fail('Only successful runs can be validated.');
    const dir = await this.runDir(projectId, runId);
    const library = join(dir, 'library');
    const publishDir = join(library, 'publish_files');
    const { ws, python } = await this.prepareWorkspace(projectId, mp);
    const started = Date.now();
    // The SDK's verification runs as a child process; Studio's own streaming checks run alongside it.
    const nodeCheck = validatePublishFolder(publishDir, library);
    return this.d.jobs.start(
      {
        kind: 'validation',
        projectId,
        runId: run.id,
        file: python,
        args: ['-u', join(this.d.scriptsDir, 'gs_validate.py'), ws, publishDir],
        cwd: ws,
        env: pythonEnv([ws]),
        logFile: join(dir, 'validation.log'),
        firstStage: { id: 'validation', label: 'Validating publish files' },
      },
      async (o) => {
        const node = await nodeCheck;
        const checks = [...node.checks];
        let submissionIssues: string[] = [];
        const sdkRaw = o.results[0] ? (JSON.parse(o.results[0]) as { modes: { name: string; ok: boolean; error: string | null; stats: Record<string, number>; riskFailures: Record<string, { measure: string; value: number; limit: number }[]> }[]; submissionIssues: string[] }) : null;
        if (!sdkRaw) {
          checks.push({ id: 'sdk', label: 'SDK verification', level: 'fail', detail: o.state.error ?? 'The SDK verification script produced no result.' });
        } else {
          submissionIssues = sdkRaw.submissionIssues;
          for (const sm of sdkRaw.modes) {
            const mv = node.modes.find((m) => m.name === sm.name);
            if (mv) mv.sdk = sm;
            if (!sm.ok) checks.push({ id: `sdk-${sm.name}`, label: `SDK verification “${sm.name}”`, level: 'fail', detail: sm.error ?? 'failed', mode: sm.name });
            else {
              checks.push({ id: `sdk-${sm.name}`, label: `SDK verification “${sm.name}”`, level: 'pass', detail: `verify_lookup_format, verify_books_and_payout_mults and compare_payout_values passed. RTP ${(sm.stats.rtp * 100).toFixed(2)}%`, mode: sm.name });
              const studioRtp = mv?.rtp;
              if (studioRtp !== null && studioRtp !== undefined && Math.abs(studioRtp - sm.stats.rtp) > 0.0006) {
                checks.push({ id: `rtp-agree-${sm.name}`, label: `RTP cross-check “${sm.name}”`, level: 'fail', detail: `Studio ${(studioRtp * 100).toFixed(3)}% vs SDK ${(sm.stats.rtp * 100).toFixed(3)}%` , mode: sm.name });
              } else {
                checks.push({ id: `rtp-agree-${sm.name}`, label: `RTP cross-check “${sm.name}”`, level: 'pass', detail: 'Studio’s independent calculation agrees with the SDK', mode: sm.name });
              }
              for (const [check, items] of Object.entries(sm.riskFailures)) {
                for (const it of items) checks.push({ id: `risk-${sm.name}-${check}-${it.measure}`, label: `Risk check “${sm.name}”: ${check}`, level: 'warning', detail: `${it.measure}: ${it.value.toLocaleString('en-GB', { maximumSignificantDigits: 6 })} (limit ${it.limit.toLocaleString('en-GB')}). Lowers the bet template limits.`, mode: sm.name });
              }
            }
          }
          for (const issue of submissionIssues) checks.push({ id: `submission-${issue}`, label: 'Submission limit', level: 'fail', detail: issue });
        }
        const passed = checks.every((c) => c.level !== 'fail') && o.state.status === 'succeeded';
        const record: ValidationRecord = {
          id: randomUUID(),
          runId: run.id,
          at: new Date().toISOString(),
          passed,
          checks,
          modes: node.modes,
          submissionIssues,
          durationMs: Date.now() - started,
        };
        await writeJsonAtomic(join(dir, 'validation.json'), { ...record, files: node.files });
        await this.mutate(projectId, (m) => {
          m.validations.unshift(record);
          m.validations = m.validations.slice(0, 50);
          const r = m.simulationHistory.find((x) => x.id === run.id);
          if (r && r.publishStatus !== 'exported') r.publishStatus = passed ? 'validated' : 'validation-failed';
          if (r && r.publishStatus === 'exported' && !passed) r.publishStatus = 'validation-failed';
        });
        if (o.state.status === 'succeeded' && !passed) o.state.error = null;
      },
    );
  }

  private async validatedPayload(projectId: string, runId: unknown): Promise<{ mp: MathProject; run: SimulationRecord; validation: ValidationRecord; publishDir: string; files: { name: string; bytes: number; sha256: string }[]; dir: string }> {
    const mp = await this.load(projectId);
    if (!mp) throw fail('No maths project.', 'NOT_FOUND');
    const run = mp.simulationHistory.find((r) => r.id === runId);
    if (!run) throw fail('Run not found.', 'NOT_FOUND');
    const dir = await this.runDir(projectId, runId);
    const validation = mp.validations.find((v) => v.runId === run.id);
    if (!validation) throw fail('Validate this run before saving its publish files.');
    if (!validation.passed) throw fail('The latest validation of this run failed. Fix the problems and validate again.');
    const saved = (await readJson(join(dir, 'validation.json'))) as { id: string; files: { name: string; bytes: number; sha256: string }[] } | undefined;
    if (!saved || saved.id !== validation.id) throw fail('Validation details are missing on this computer. Validate again.');
    const publishDir = join(dir, 'library', 'publish_files');
    // The payload must be exactly what was validated.
    for (const f of saved.files) {
      const actual = await sha256File(join(publishDir, f.name)).catch(() => null);
      if (actual !== f.sha256) throw fail(`${f.name} changed after validation. Validate again before exporting.`);
    }
    return { mp, run, validation, publishDir, files: saved.files, dir };
  }

  private manifest(p: Awaited<ReturnType<MathService['validatedPayload']>>, kind: 'folder' | 'zip', name: string): Record<string, unknown> {
    return {
      $schema: 'gremory-studio/publish-manifest',
      createdBy: `Gremory Studio ${this.d.appVersion}`,
      createdAt: new Date().toISOString(),
      status: 'Locally validated (not uploaded, not approved by Stake)',
      game: p.mp.gameId,
      run: { id: p.run.id, startedAt: p.run.startedAt, settings: p.run.settings, seeds: p.run.seeds },
      sdkRevision: p.run.sdkRevision,
      sdkModified: p.run.sdkDirty,
      configurationRevision: p.run.sourceHash,
      validation: { id: p.validation.id, at: p.validation.at, passed: p.validation.passed, warnings: p.validation.checks.filter((c) => c.level === 'warning').map((c) => `${c.label}: ${c.detail}`) },
      package: { kind, name },
      files: p.files,
    };
  }

  private async recordExport(projectId: string, rec: ExportRecord): Promise<void> {
    await this.mutate(projectId, (m) => {
      m.exports.unshift(rec);
      const r = m.simulationHistory.find((x) => x.id === rec.runId);
      if (r) r.publishStatus = 'exported';
    });
  }

  async savePublishFiles(projectId: string, runId: unknown): Promise<{ path: string; files: number; bytes: number } | null> {
    const p = await this.validatedPayload(projectId, runId);
    const parent = await this.d.chooseFolder('Choose where to save the publish files');
    if (!parent) return null;
    // Never overwrite: pick a new folder name.
    const base = `${p.mp.gameId}-publish-${p.run.id}`;
    let name = base;
    for (let i = 2; await stat(join(parent, name)).then(() => true, () => false); i++) name = `${base}-${i}`;
    const target = join(parent, name);
    const staging = join(parent, `.${name}.partial-${randomUUID().slice(0, 6)}`);
    await mkdir(staging);
    try {
      for (const f of p.files) await copyFile(join(p.publishDir, f.name), join(staging, f.name));
      for (const f of p.files) {
        const h = await sha256File(join(staging, f.name));
        if (h !== f.sha256) throw fail(`Copy verification failed for ${f.name}.`, 'IO_ERROR');
      }
      await rename(staging, target);
    } catch (e) {
      await removeDir(staging);
      throw e;
    }
    // Manifest and diagnostics live beside the payload, not inside it.
    await writeFile(join(parent, `${name}.manifest.json`), JSON.stringify(this.manifest(p, 'folder', name), null, 2), 'utf8');
    await copyFile(join(p.dir, 'validation.json'), join(parent, `${name}.validation-report.json`)).catch(() => undefined);
    const size = await dirSize(target);
    const listed = (await readdir(target)).length;
    if (listed !== p.files.length) throw fail('The saved folder does not contain every file.', 'IO_ERROR');
    await this.recordExport(projectId, { id: randomUUID(), runId: p.run.id, validationId: p.validation.id, at: new Date().toISOString(), kind: 'folder', name, files: size.files, bytes: size.bytes });
    return { path: target, ...size };
  }

  async exportZip(projectId: string, runId: unknown): Promise<{ path: string; files: number; bytes: number } | null> {
    const p = await this.validatedPayload(projectId, runId);
    const target = await this.d.chooseSaveFile('Export publish ZIP', `${p.mp.gameId}-publish-${p.run.id}.zip`, 'zip');
    if (!target) return null;
    if (await stat(target).then(() => true, () => false)) throw fail('A file with that name already exists. Studio never overwrites a publish package; choose a new name.', 'ALREADY_EXISTS');
    const partial = `${target}.partial`;
    try {
      const { bytes } = await writeZip(
        partial,
        p.files.map((f) => ({ name: f.name, path: join(p.publishDir, f.name) })),
      );
      const entries = await verifyZip(partial);
      if (entries.length !== p.files.length) throw fail('ZIP verification failed: entry count differs.', 'IO_ERROR');
      await rename(partial, target);
      await writeFile(`${target}.manifest.json`, JSON.stringify(this.manifest(p, 'zip', basename(target)), null, 2), 'utf8');
      await this.recordExport(projectId, { id: randomUUID(), runId: p.run.id, validationId: p.validation.id, at: new Date().toISOString(), kind: 'zip', name: basename(target), files: entries.length, bytes });
      return { path: target, files: entries.length, bytes };
    } catch (e) {
      await removeDir(partial);
      throw e;
    }
  }

  async revealExport(path: unknown): Promise<void> {
    if (typeof path !== 'string' || !isAbsolute(path)) throw fail('Invalid path.');
    await this.d.openPath(resolve(path, '..'));
  }

  // ======================================================================= Claude handoff

  async claudeBrief(projectId: string, request: unknown): Promise<string> {
    const mp = await this.load(projectId);
    if (!mp) throw fail('No maths project.', 'NOT_FOUND');
    const latest = mp.simulationHistory.find((r) => r.status === 'succeeded' && r.results);
    const lines = [
      `# Gremory Studio maths brief: ${mp.gameId}`,
      '',
      'You are helping design maths for a Stake Engine game built on the official Stake Math SDK (https://github.com/StakeEngine/math-sdk).',
      'Rules: never invent RTP figures, probabilities or simulation results. Only state numbers given below, or label them clearly as estimates to be verified by running the SDK. Propose changes as edits to the game files listed, which live in an isolated Studio project folder (not the SDK).',
      '',
      `## Request`,
      typeof request === 'string' && request.trim() ? request.trim().slice(0, 4000) : '(describe what you want to change)',
      '',
      '## Current configuration (from game_config.py, loaded by the SDK)',
      '```json',
      JSON.stringify(mp.description ? { ...mp.description, optimization: mp.description.optimization ? '(see game_optimization.py)' : null } : null, null, 2).slice(0, 12_000),
      '```',
      '',
      '## User targets (wishes, not measured)',
      '```json',
      JSON.stringify(mp.targets, null, 2),
      '```',
      '',
      '## Latest measured results',
    ];
    if (latest?.results) {
      lines.push(`Run ${latest.id} (SDK ${latest.sdkRevision?.slice(0, 7) ?? '?'}, ${JSON.stringify(latest.settings.modes)} simulations, optimisation ${latest.settings.stages.optimization ? 'on' : 'off'}):`);
      for (const m of latest.results) {
        if (m.weighted) lines.push(`- ${m.name} (cost ${m.cost}×): weighted RTP ${(m.weighted.rtp * 100).toFixed(3)}%, hit frequency ${(m.weighted.hitFrequency * 100).toFixed(2)}%, std dev ${m.weighted.stdDev.toFixed(3)}, max win ${m.weighted.maxWinX}×, ${m.weighted.outcomes} outcomes`);
      }
    } else {
      lines.push('No successful simulation yet.');
    }
    lines.push('', `Game files: math/game/${mp.gameId}/ (game_config.py, gamestate.py, game_calculations.py, game_executables.py, game_override.py, game_optimization.py, reels/*.csv)`);
    return lines.join('\n');
  }

  async claudeCli(): Promise<{ found: boolean; version: string | null }> {
    if (process.platform === 'win32') {
      // npm installs claude as a .cmd shim, which can't be executed without a shell; locate it instead.
      const w = await runCapture('where', ['claude'], { timeoutMs: 20_000 });
      const exe = w.code === 0 ? w.stdout.split(/\r?\n/).map((l) => l.trim()).find((l) => /\.exe$/i.test(l)) : undefined;
      if (exe) {
        const r = await runCapture(exe, ['--version'], { timeoutMs: 20_000 });
        if (r.code === 0) return { found: true, version: r.stdout.trim() };
      }
      return w.code === 0 ? { found: true, version: 'installed' } : { found: false, version: null };
    }
    const r = await runCapture('claude', ['--version'], { timeoutMs: 20_000 });
    return r.code === 0 ? { found: true, version: r.stdout.trim() } : { found: false, version: null };
  }
}
