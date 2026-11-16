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

export interface HandlerDeps {
  projects: ProjectService;
  settings: SettingsService;
  appInfo: () => AppInfo;
  isTrustedSender: (event: IpcMainInvokeEvent) => boolean;
  math: MathService;
  jobs: JobManager;
}

type Handler = (event: IpcMainInvokeEvent, ...args: unknown[]) => Promise<unknown> | unknown;

/**
 * Registers every channel in CHANNELS. Each call is checked to come from our
 * own window, and every result is wrapped so the renderer receives a Result.
 */
export function registerIpcHandlers(deps: HandlerDeps): void {
  const { projects, settings, math, jobs } = deps;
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
