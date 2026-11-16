/**
 * Real integration test against a Gremory Engine checkout (no mocks):
 * inspect → generate a game from a template → pnpm install → build →
 * Storybook start → story index → stop.
 *
 *   GREMORY_ENGINE_PATH=/path/to/engine MECHANICS=ways,lines node --experimental-transform-types tests/integration/engine.int.ts
 *
 * It creates apps/gs-test-<mechanic> folders and removes them (and re-runs
 * pnpm install) at the end unless KEEP=1.
 */
import { mkdtemp, rm, stat, writeFile, mkdir, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { EngineService } from '../../src/main/engine/service.ts';
import { TaskRunner } from '../../src/main/engine/tasks.ts';
import { StorybookManager, fetchStories } from '../../src/main/engine/storybook.ts';
import type { StudioTaskState } from '../../src/shared/studio-events.ts';
import type { Mechanic } from '../../src/shared/engine.ts';

const engine = process.env.GREMORY_ENGINE_PATH;
if (!engine) throw new Error('Set GREMORY_ENGINE_PATH');
const mechanics = (process.env.MECHANICS ?? 'ways').split(',') as Mechanic[];
const runId = process.env.RUN_ID ?? null;
const publishDir = process.env.PUBLISH_DIR ?? null;
const log = (...a: unknown[]) => console.log('[int]', ...a);

const tmp = await mkdtemp(join(tmpdir(), 'gs-int-'));
const projects: Record<string, string> = {};
const settings = { enginePath: engine, nodePath: '', pnpmPath: '' };
const tasks = new TaskRunner((e) => {
  if (e.type === 'tasklog') for (const l of e.lines) if (process.env.VERBOSE || l.stream === 'studio') console.log('   ', l.text);
});
const storybooks = new StorybookManager(() => {});
const svc = new EngineService({
  getSettings: async () => settings,
  updateSettings: async (p) => Object.assign(settings, p),
  projectPath: async (id) => projects[id],
  projectConfig: async (id) => ({ name: `GS Test ${id}`, slug: id, gameType: id.split('-').pop() } as never),
  mathProject: async () => (runId ? ({ gameId: '0_0_ways', approvedRunId: null, simulationHistory: [{ id: runId, status: 'succeeded', startedAt: new Date().toISOString(), label: 'fixture', results: null }] } as never) : null),
  runPublishDir: async () => publishDir,
  tasks,
  storybooks,
  chooseFolder: async () => join(tmp, 'export'),
  chooseFile: async () => null,
  openPath: async () => {},
  openUrl: async () => {},
  appVersion: 'test',
  logDir: tmp,
});

const wait = async (s: StudioTaskState) => {
  const d = await tasks.done(s.id);
  if (d.status !== 'succeeded') throw new Error(`${d.title}: ${d.error}`);
  return d;
};

const st = await svc.status(true);
log('state', st.state, st.checks.map((c) => `${c.id}:${c.state}`).join(' '));
log('templates', st.templates.map((t) => `${t.mechanic} ${t.numReels}x${t.numRows?.join('/')}`).join(', '), 'hud', st.hud);
if (st.state !== 'ready') throw new Error('engine not ready');

const results: Record<string, unknown> = {};
const created: string[] = [];
try {
  for (const m of mechanics) {
    const id = `gs-test-${m}`;
    projects[id] = join(tmp, id);
    await mkdir(projects[id], { recursive: true });
    const t0 = Date.now();
    log(`== ${m}: generate`);
    await wait(await svc.generate(id, { app: id, mechanic: m, hud: process.env.HUD !== '0', runId: m === 'ways' ? runId : null, install: true }));
    created.push(id);
    const fe = await svc.frontend(id);
    log('frontend', fe);
    log(`== ${m}: build`);
    const b = await wait(await svc.build(id));
    log('build', b.result);
    const exp = await svc.exportBuild(id);
    log('export', exp);
    if (!exp || !(await stat(join(exp.path, 'build', 'index.html')).catch(() => null))) throw new Error('export missing');
    log(`== ${m}: storybook`);
    const sb = await svc.startStorybook({ projectId: id });
    let state = sb;
    for (let i = 0; i < 240 && state.status === 'starting'; i++) {
      await new Promise((r) => setTimeout(r, 1000));
      state = storybooks.get(sb.id)!;
    }
    if (state.status !== 'running') throw new Error(`storybook ${state.status}: ${state.error}\n${storybooks.logs(sb.id).slice(-20).join('\n')}`);
    const stories = await fetchStories(state.url!);
    log('storybook', state.url, stories.length, 'stories', stories.slice(0, 4).map((s) => s.id).join(', '));
    const iframe = await fetch(new URL(`iframe.html?id=${stories.find((s) => s.id.startsWith('mode-base-book'))?.id}&viewMode=story`, state.url!));
    log('iframe', iframe.status);
    if (process.env.SHOT) await writeFile(join(tmp, `${m}.url`), `${state.url}iframe.html?id=mode-base-book--random&viewMode=story`);
    if (process.env.HOLD) {
      log('HOLD: storybook running at', state.url);
      await new Promise((r) => setTimeout(r, Number(process.env.HOLD) * 1000));
    }
    await storybooks.stop(sb.id);
    results[m] = { ok: true, seconds: Math.round((Date.now() - t0) / 1000), build: b.result, stories: stories.length };
  }
} finally {
  await storybooks.shutdown();
  if (!process.env.KEEP && created.length) {
    for (const id of created) await rm(join(engine, 'apps', id), { recursive: true, force: true });
    log('cleanup: removed', created.join(', '), '; restoring lockfile with pnpm install');
    const r = await svc.install();
    await tasks.done(r.id);
  }
}
log('RESULTS', JSON.stringify(results, null, 1));
void readFile;
