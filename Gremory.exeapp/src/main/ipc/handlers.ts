import { app, dialog, ipcMain, shell, BrowserWindow, type IpcMainInvokeEvent } from 'electron';
import { isAbsolute } from 'node:path';
import { CHANNELS, EXTERNAL_URL_ALLOWLIST, type AppInfo, type ChannelKey, type Result } from '../../shared/ipc.ts';
import { INTEGRATIONS } from '../../shared/integrations.ts';
import { AppFailure, ok, toFailure } from '../errors.ts';
import type { ProjectService } from '../services/projects.ts';
import type { SettingsService } from '../services/settings.ts';
import { inspectEngine } from '../services/engine.ts';
import type { MathService } from '../math/service.ts';
import type { JobManager } from '../math/jobs.ts';
import type { EngineService } from '../engine/service.ts';
import type { TaskRunner } from '../engine/tasks.ts';
import type { StorybookManager } from '../engine/storybook.ts';
import { validBounds, type PreviewView } from '../engine/preview-view.ts';
import type { GitService } from '../git/service.ts';
import type { AnimationService } from '../animation/service.ts';
import type { StudioEvent } from '../../shared/studio-events.ts';

export interface HandlerDeps {
  projects: ProjectService;
  settings: SettingsService;
  appInfo: () => AppInfo;
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean;
  math: MathService;
  jobs: JobManager;
  engine: EngineService;
  tasks: TaskRunner;
  storybooks: StorybookManager;
  preview: PreviewView;
  git: GitService;
  animation: AnimationService;
  sendStudio: (e: StudioEvent) => void;
}

type Handler = (event: IpcMainInvokeEvent, ...args: unknown[]) => Promise<unknown> | unknown;

/**
 * Registers every channel in CHANNELS. Each call is checked to come from our
 * own window, and every result is wrapped so the renderer receives a Result.
 */
export function registerIpcHandlers(deps: HandlerDeps): void {
  const { projects, settings, math, jobs, engine, tasks, storybooks, preview, git, animation } = deps;
  const sbId = (id: unknown): string => {
    if (typeof id !== 'string' || !storybooks.get(id)) throw new AppFailure('NOT_FOUND', 'That Storybook isn’t running.');
    return id;
  };
  const bounds = (b: unknown) => {
    const v = validBounds(b);
    if (!v) throw new AppFailure('INVALID_INPUT', 'Invalid preview area.');
    return v;
  };
  const pid = async (id: unknown): Promise<string> => {
    if (typeof id !== 'string') throw new AppFailure('INVALID_INPUT', 'Missing project id.');
    await projects.pathOf(id); // must be a registered project
    return id;
  };

  const handlers: Record<ChannelKey, Handler> = {
    'app.getInfo': () => deps.appInfo(),

    'settings.get': () => settings.get(),
    'settings.update': (_e, patch) => settings.update(patch),

    'projects.list': () => projects.list(),
    'projects.get': (_e, id) => projects.get(id),
    'projects.create': (_e, input) => projects.create(input),
    'projects.rename': (_e, id, name) => projects.rename(id, name),
    'projects.remove': (_e, id, opts) => projects.remove(id, opts),
    'projects.markOpened': (_e, id) => projects.markOpened(id),
    'projects.checkLocation': (_e, parent, name) => projects.checkLocation(parent, name),
    'projects.importExisting': async (e) => {
      const win = BrowserWindow.fromWebContents(e.sender);
      const opts = { title: 'Open an existing Gremory Studio project', properties: ['openDirectory' as const] };
      const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
      if (res.canceled || res.filePaths.length === 0) return null;
      return projects.importExisting(res.filePaths[0]);
    },

    'system.chooseDirectory': async (e, defaultPath) => {
      const win = BrowserWindow.fromWebContents(e.sender);
      const opts = {
        title: 'Choose a folder',
        defaultPath: typeof defaultPath === 'string' && isAbsolute(defaultPath) ? defaultPath : undefined,
        properties: ['openDirectory' as const, 'createDirectory' as const],
      };
      const res = win ? await dialog.showOpenDialog(win, opts) : await dialog.showOpenDialog(opts);
      return res.canceled || res.filePaths.length === 0 ? null : res.filePaths[0];
    },
    'system.revealProject': async (_e, id) => {
      const path = await projects.pathOf(id);
      const err = await shell.openPath(path);
      if (err) throw new AppFailure('IO_ERROR', `Couldn’t open the folder: ${err}`);
    },
    'system.openDataFolder': async () => {
      const err = await shell.openPath(app.getPath('userData'));
      if (err) throw new AppFailure('IO_ERROR', `Couldn’t open the folder: ${err}`);
    },
    'system.openExternal': async (_e, url) => {
      if (typeof url !== 'string' || !EXTERNAL_URL_ALLOWLIST.some((prefix) => url.startsWith(prefix))) {
        throw new AppFailure('FORBIDDEN', 'That link is not allowed.');
      }
      await shell.openExternal(url);
    },

    'integrations.list': () => INTEGRATIONS,
    'integrations.inspectEngine': async (_e, path) => {
      const p = typeof path === 'string' && path ? path : (await settings.get()).engineRepositoryPath;
      return inspectEngine(p);
    },

    'engine.status': (_e, refresh) => engine.status(refresh === true),
    'engine.detect': () => engine.detect(),
    'engine.connect': (_e, p) => engine.connect(p),
    'engine.browse': () => engine.browse(),
    'engine.openFolder': () => engine.openFolder(),
    'engine.setTool': (_e, kind, p) => engine.setTool(kind, p),
    'engine.browseTool': (_e, kind) => engine.browseTool(kind),
    'engine.install': () => engine.install(),
    'tasks.current': () => tasks.snapshot(),
    'tasks.cancel': (_e, id) => (typeof id === 'string' ? tasks.cancel(id) : false),
    'frontend.get': async (_e, id) => engine.frontend(await pid(id)),
    'frontend.options': async (_e, id) => engine.generationOptions(await pid(id)),
    'frontend.generate': async (_e, id, input) => engine.generate(await pid(id), input),
    'frontend.build': async (_e, id) => engine.build(await pid(id)),
    'frontend.buildLog': async (_e, id) => engine.buildLog(await pid(id)),
    'frontend.exportBuild': async (_e, id) => engine.exportBuild(await pid(id)),
    'frontend.openFolder': async (_e, id) => engine.openAppFolder(await pid(id)),
    'frontend.linkExisting': async (_e, id, appName) => engine.linkExisting(await pid(id), appName),
    'frontend.unlink': async (_e, id) => engine.unlinkFrontend(await pid(id)),
    'frontend.revealExport': async (_e, p) => {
      if (typeof p !== 'string' || !isAbsolute(p)) throw new AppFailure('INVALID_INPUT', 'Invalid path.');
      const err = await shell.openPath(p);
      if (err) throw new AppFailure('IO_ERROR', err);
    },
    'storybook.list': () => storybooks.list(),
    'storybook.start': async (_e, target) => {
      const t = (target ?? {}) as { projectId?: unknown; app?: unknown };
      if (typeof t.projectId === 'string') await pid(t.projectId);
      return engine.startStorybook(t);
    },
    'storybook.stop': async (_e, id) => {
      preview.hide();
      return storybooks.stop(sbId(id));
    },
    'storybook.restart': async (_e, id) => {
      const s = storybooks.get(sbId(id))!;
      preview.hide();
      await storybooks.stop(s.id);
      return engine.startStorybook({ app: s.app });
    },
    'storybook.logs': (_e, id) => storybooks.logs(sbId(id)),
    'storybook.stories': (_e, id) => engine.stories(sbId(id)),
    'storybook.openInBrowser': (_e, id, storyId) => engine.openStorybookInBrowser(sbId(id), storyId),
    'storybook.showView': (e, id, storyId, b) => {
      const s = storybooks.get(sbId(id))!;
      if (s.status !== 'running' || !s.url) throw new AppFailure('INVALID_INPUT', 'Storybook isn’t ready yet.');
      if (storyId !== null && (typeof storyId !== 'string' || !/^[a-z0-9-_]+$/i.test(storyId))) throw new AppFailure('INVALID_INPUT', 'Invalid story.');
      const win = BrowserWindow.fromWebContents(e.sender);
      if (!win) throw new AppFailure('INTERNAL', 'No window.');
      return preview.show(win, s.url, storyId as string | null, bounds(b));
    },
    'storybook.setViewBounds': (_e, b) => preview.setBounds(bounds(b)),
    'storybook.hideView': () => preview.hide(),
    'storybook.reloadView': () => preview.reload(),

    'git.account': () => git.account(),
    'git.login': () =>
      git.login((okk, detail) => {
        deps.sendStudio({ type: 'task', state: { id: 'github-login', kind: 'github-login', title: 'GitHub sign-in', projectId: null, app: null, status: okk ? 'succeeded' : 'failed', stage: detail, startedAt: new Date().toISOString(), finishedAt: new Date().toISOString(), error: okk ? null : detail, result: null } });
      }),
    'git.logout': () => git.logout(),
    'git.repos': () => git.repos(),
    'git.clone': (_e, n) => git.clone(n),
    'git.status': async (_e, id, t, f) => git.status(await pid(id), t, f === true),
    'git.init': async (_e, id) => git.init(await pid(id)),
    'git.createRepo': async (_e, id, n, d) => git.createRepo(await pid(id), n, d),
    'git.linkRepo': async (_e, id, n) => git.linkRepo(await pid(id), n),
    'git.branches': async (_e, id, t) => git.branches(await pid(id), t),
    'git.switchBranch': async (_e, id, t, b, c) => git.switchBranch(await pid(id), t, b, c),
    'git.checkCommit': async (_e, id, t, f) => git.checkCommit(await pid(id), t, f),
    'git.commit': async (_e, id, t, f, m, a) => git.commit(await pid(id), t, f, m, a),
    'git.push': async (_e, id, t) => git.push(await pid(id), t),
    'git.pull': async (_e, id, t) => git.pull(await pid(id), t),
    'git.log': async (_e, id, t) => git.log(await pid(id), t),
    'git.openOnGitHub': async (_e, id, t) => git.openOnGitHub(await pid(id), t),

    'animation.list': async (_e, id) => animation.list(await pid(id)),
    'animation.load': async (_e, id, a) => animation.load(await pid(id), a),
    'animation.save': async (_e, id, doc) => animation.save(await pid(id), doc),
    'animation.duplicate': async (_e, id, a) => animation.duplicate(await pid(id), a),
    'animation.remove': async (_e, id, a) => animation.remove(await pid(id), a),
    'animation.importAsset': async (_e, id) => animation.importAsset(await pid(id)),
    'animation.importAssetBytes': async (_e, id, n, b) => animation.importAssetBytes(await pid(id), n, b),
    'animation.assets': async (_e, id) => animation.assets(await pid(id)),
    'animation.readAsset': async (_e, id, f) => animation.readAsset(await pid(id), f),
    'animation.exportConfig': async (_e, id, a) => animation.exportConfig(await pid(id), a),
    'animation.bakeSpriteSheet': async (_e, id, a, b) => animation.bakeSpriteSheet(await pid(id), a, b),
    'animation.addToGame': async (_e, id, a) => animation.addToGame(await pid(id), a),

    'math.connection': (_e, refresh) => math.connection(refresh === true),
    'math.detectSdk': () => math.detect(),
    'math.setSdkPath': (_e, p) => math.setSdkPath(p as string),
    'math.browseSdk': () => math.browseSdk(),
    'math.setPython': (_e, p) => math.setPython(p as string),
    'math.browsePython': () => math.browsePython(),
    'math.setWorkspaceRoot': () => math.setWorkspaceRoot(),
    'math.installEnvironment': () => math.installEnvironment(),
    'math.openSdkFolder': () => math.openSdkFolder(),
    'math.getProject': async (_e, id) => math.getProject(await pid(id)),
    'math.createFromSdkGame': async (_e, id, g) => {
      if (typeof g !== 'string') throw new AppFailure('INVALID_INPUT', 'Choose a game.');
      return math.createFromSdkGame(await pid(id), g);
    },
    'math.createFromFolder': async (_e, id) => math.createFromFolder(await pid(id)),
    'math.describe': async (_e, id) => math.describe(await pid(id)),
    'math.setTargets': async (_e, id, t) => math.setTargets(await pid(id), t),
    'math.openSource': async (_e, id) => math.openSource(await pid(id)),
    'math.startSimulation': async (_e, id, s, label) => math.startSimulation(await pid(id), s, label),
    'math.cancel': (_e, jobId) => math.cancel(jobId),
    'math.currentJob': () => jobs.snapshot(),
    'math.readLog': async (_e, id, run) => math.readLog(await pid(id), run),
    'math.openRunFolder': async (_e, id, run) => math.openRunFolder(await pid(id), run),
    'math.inspectOutcome': async (_e, id, run, mode, oid) => math.inspectOutcome(await pid(id), run, mode, oid),
    'math.notableOutcomes': async (_e, id, run, mode) => math.notable(await pid(id), run, mode),
    'math.approveRun': async (_e, id, run, approve) => math.approveRun(await pid(id), run, approve),
    'math.deleteRun': async (_e, id, run, del) => math.deleteRun(await pid(id), run, del),
    'math.runPaths': async (_e, id, run) => math.runPaths(await pid(id), run),
    'math.exportReport': async (_e, id, run, fmt) => math.exportReport(await pid(id), run, fmt),
    'math.validateRun': async (_e, id, run) => math.validateRun(await pid(id), run),
    'math.savePublishFiles': async (_e, id, run) => math.savePublishFiles(await pid(id), run),
    'math.exportZip': async (_e, id, run) => math.exportZip(await pid(id), run),
    'math.revealExport': (_e, p) => math.revealExport(p),
    'math.claudeBrief': async (_e, id, req) => math.claudeBrief(await pid(id), req),
    'math.claudeCli': () => math.claudeCli(),
  };

  for (const key of Object.keys(CHANNELS) as ChannelKey[]) {
    const channel = CHANNELS[key];
    const handler = handlers[key];
    ipcMain.handle(channel, async (event, ...args): Promise<Result<unknown>> => {
      if (!deps.isTrustedSender(event)) {
        console.warn(`[gremory-studio] blocked IPC "${channel}" from untrusted sender`, event.senderFrame?.url);
        return { ok: false, error: { code: 'FORBIDDEN', message: 'Request blocked.' } };
      }
      try {
        const data = await handler(event, ...args);
        return ok(data === undefined ? null : data);
      } catch (err) {
        return toFailure(err, channel);
      }
    });
  }
}
