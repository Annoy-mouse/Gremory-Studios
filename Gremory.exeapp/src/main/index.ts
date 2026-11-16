import { app, BrowserWindow, dialog, session, shell, type IpcMainInvokeEvent } from 'electron';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { registerIpcHandlers } from './ipc/handlers.ts';
import { ProjectService } from './services/projects.ts';
import { SettingsService } from './services/settings.ts';
import { MATH_EVENT_CHANNEL, type AppInfo, type Settings } from '../shared/ipc.ts';
import { JobManager } from './math/jobs.ts';
import { MathService } from './math/service.ts';
import { scriptsDir } from './math/sdk.ts';
import { STUDIO_EVENT_CHANNEL, type StudioEvent } from '../shared/studio-events.ts';
import { TaskRunner } from './engine/tasks.ts';
import { StorybookManager } from './engine/storybook.ts';
import { EngineService } from './engine/service.ts';
import { PreviewView } from './engine/preview-view.ts';
import { GitService } from './git/service.ts';
import { AnimationService } from './animation/service.ts';

// ---------------------------------------------------------------------------
// Paths. GREMORY_STUDIO_USER_DATA lets automated tests use an isolated folder.
// ---------------------------------------------------------------------------
app.setName('Gremory Studio');
if (process.env.GREMORY_STUDIO_USER_DATA) app.setPath('userData', process.env.GREMORY_STUDIO_USER_DATA);
if (process.platform === 'win32') app.setAppUserModelId('com.gremorystudios.studio');

// One window only: a second launch focuses the existing one.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });
  void app.whenReady().then(start).catch((err) => {
    console.error('[gremory-studio] failed to start', err);
    dialog.showErrorBox('Gremory Studio could not start', String(err?.stack ?? err));
    app.quit();
  });
}

const devServerUrl = !app.isPackaged ? process.env.ELECTRON_RENDERER_URL : undefined;
const rendererFile = join(__dirname, '../renderer/index.html');
const rendererFileUrl = pathToFileURL(rendererFile).href;

/** Compares file URLs regardless of percent-encoding, slashes and (on Windows) letter case. */
function normaliseFileUrl(url: string): string {
  let u = url.split(/[?#]/)[0];
  try {
    u = decodeURIComponent(u);
  } catch {
    /* keep as-is */
  }
  u = u.replace(/\\/g, '/');
  return process.platform === 'win32' ? u.toLowerCase() : u;
}
const trustedRendererUrl = normaliseFileUrl(rendererFileUrl);

/** Only our own bundled page (or the local dev server) may call IPC. */
function isTrustedUrl(url: string | undefined): boolean {
  if (!url) return false;
  if (devServerUrl && url.startsWith(devServerUrl)) return true;
  return url.startsWith('file:') && normaliseFileUrl(url) === trustedRendererUrl;
}

function isTrustedSender(event: IpcMainInvokeEvent): boolean {
  return isTrustedUrl(event.senderFrame?.url);
}

async function start(): Promise<void> {
  const userData = app.getPath('userData');
  const defaultProjects = join(app.getPath('documents'), 'Gremory Studio Projects');
  const settingsFile = join(userData, 'settings.json');
  const registryFile = join(userData, 'projects.json');

  const defaults: Settings = {
    defaultProjectsDirectory: defaultProjects,
    sidebarCollapsed: false,
    reduceMotion: false,
    engineRepositoryPath: join(app.getPath('home'), 'gremory-engine'),
    mathSdkPath: '',
    mathPythonPath: '',
    mathWorkspaceRoot: join(process.env.LOCALAPPDATA || userData, 'Gremory Studio', 'Math'),
    mathAdvanced: false,
    engineNodePath: '',
    enginePnpmPath: '',
  };
  const settings = new SettingsService(settingsFile, defaults);
  const projects = new ProjectService({
    registryFile,
    defaultProjectsDirectory: async () => (await settings.get()).defaultProjectsDirectory,
    trash: (p) => shell.trashItem(p),
    appVersion: app.getVersion(),
  });

  const appInfo = (): AppInfo => ({
    name: app.getName(),
    version: app.getVersion(),
    platform: process.platform,
    versions: { electron: process.versions.electron, chrome: process.versions.chrome, node: process.versions.node },
    paths: { userData, registry: registryFile, settings: settingsFile, defaultProjects },
  });

  const jobs = new JobManager((channel, payload) => {
    const event = channel === 'job' ? { type: 'job', state: payload } : { type: 'log', lines: payload };
    for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send(MATH_EVENT_CHANNEL, event);
  });
  const focused = () => BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0];
  // Automated tests can't click native dialogs. In development builds only, a test may
  // provide answers through a queue file; packaged builds ignore this completely.
  const testDialogs = !app.isPackaged ? process.env.GREMORY_STUDIO_E2E_DIALOGS : undefined;
  const nextTestAnswer = async (): Promise<string | null | undefined> => {
    if (!testDialogs) return undefined;
    const { readFile, writeFile } = await import('node:fs/promises');
    const queue = JSON.parse(await readFile(testDialogs, 'utf8').catch(() => '[]')) as (string | null)[];
    const answer = queue.length ? queue.shift()! : null;
    await writeFile(testDialogs, JSON.stringify(queue));
    return answer;
  };
  const math = new MathService({
    getSettings: async () => {
      const s = await settings.get();
      return { sdkPath: s.mathSdkPath, pythonPath: s.mathPythonPath, workspaceRoot: s.mathWorkspaceRoot };
    },
    extraSearchRoots: async () => {
      const s = await settings.get();
      return s.engineRepositoryPath ? [s.engineRepositoryPath] : [];
    },
    updateSettings: async (patch) => {
      const map: Partial<Settings> = {};
      if (patch.sdkPath !== undefined) map.mathSdkPath = patch.sdkPath;
      if (patch.pythonPath !== undefined) map.mathPythonPath = patch.pythonPath;
      if (patch.workspaceRoot !== undefined) map.mathWorkspaceRoot = patch.workspaceRoot;
      await settings.update(map);
    },
    projectPath: (id) => projects.pathOf(id),
    scriptsDir: scriptsDir(__dirname),
    jobs,
    chooseFolder: async (title, defaultPath) => {
      const t = await nextTestAnswer();
      if (t !== undefined) return t;
      const res = await dialog.showOpenDialog(focused(), { title, defaultPath, properties: ['openDirectory', 'createDirectory'] });
      return res.canceled || !res.filePaths[0] ? null : res.filePaths[0];
    },
    chooseFile: async (title, filters) => {
      const t = await nextTestAnswer();
      if (t !== undefined) return t;
      const res = await dialog.showOpenDialog(focused(), { title, filters, properties: ['openFile'] });
      return res.canceled || !res.filePaths[0] ? null : res.filePaths[0];
    },
    chooseSaveFile: async (title, defaultPath, ext) => {
      const t = await nextTestAnswer();
      if (t !== undefined) return t;
      const res = await dialog.showSaveDialog(focused(), { title, defaultPath, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
      return res.canceled || !res.filePath ? null : res.filePath;
    },
    openPath: async (p) => {
      if (testDialogs) return;
      const err = await shell.openPath(p);
      if (err) throw new Error(err);
    },
    appVersion: app.getVersion(),
  });
  const sendStudio = (e: StudioEvent) => {
    for (const w of BrowserWindow.getAllWindows()) if (!w.isDestroyed()) w.webContents.send(STUDIO_EVENT_CHANNEL, e);
  };
  const tasks = new TaskRunner(sendStudio);
  const storybooks = new StorybookManager(sendStudio);
  const preview = new PreviewView();
  const openUrl = async (url: string) => {
    // Only web pages and the local Storybook servers Studio started.
    if (!/^https:\/\//.test(url) && !/^http:\/\/(localhost|127\.0\.0\.1):\d+\//.test(url)) throw new Error('That link is not allowed.');
    if (testDialogs) return;
    await shell.openExternal(url);
  };
  const logDir = join(userData, 'logs');
  await import('node:fs/promises').then((fs) => fs.mkdir(logDir, { recursive: true }));
  const chooseFolder = async (title: string, defaultPath?: string) => {
    const t = await nextTestAnswer();
    if (t !== undefined) return t;
    const res = await dialog.showOpenDialog(focused(), { title, defaultPath, properties: ['openDirectory', 'createDirectory'] });
    return res.canceled || !res.filePaths[0] ? null : res.filePaths[0];
  };
  const chooseFile = async (title: string, filters: { name: string; extensions: string[] }[]) => {
    const t = await nextTestAnswer();
    if (t !== undefined) return t;
    const res = await dialog.showOpenDialog(focused(), { title, filters, properties: ['openFile'] });
    return res.canceled || !res.filePaths[0] ? null : res.filePaths[0];
  };
  const chooseSaveFile = async (title: string, defaultPath: string, ext: string) => {
    const t = await nextTestAnswer();
    if (t !== undefined) return t;
    const res = await dialog.showSaveDialog(focused(), { title, defaultPath, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] });
    return res.canceled || !res.filePath ? null : res.filePath;
  };
  const openPath = async (p: string) => {
    if (testDialogs) return;
    const err = await shell.openPath(p);
    if (err) throw new Error(err);
  };
  const engine = new EngineService({
    getSettings: async () => {
      const s = await settings.get();
      return { enginePath: s.engineRepositoryPath, nodePath: s.engineNodePath, pnpmPath: s.enginePnpmPath };
    },
    updateSettings: async (p) => {
      const map: Partial<Settings> = {};
      if (p.enginePath !== undefined) map.engineRepositoryPath = p.enginePath;
      if (p.nodePath !== undefined) map.engineNodePath = p.nodePath;
      if (p.pnpmPath !== undefined) map.enginePnpmPath = p.pnpmPath;
      await settings.update(map);
    },
    projectPath: (id) => projects.pathOf(id),
    projectConfig: async (id) => (await projects.get(id)).config,
    mathProject: async (id) => (await math.getProject(id)).project,
    runPublishDir: async (id, runId) => {
      const r = await math.runPaths(id, runId);
      return r.available ? join(r.outputDir, 'publish_files') : null;
    },
    tasks,
    storybooks,
    chooseFolder,
    chooseFile,
    openPath,
    openUrl,
    appVersion: app.getVersion(),
    logDir,
  });
  const git = new GitService({
    projectPath: (id) => projects.pathOf(id),
    enginePath: async () => (await settings.get()).engineRepositoryPath,
    frontendApp: async (id) => (await engine.links(id)).frontend?.app ?? null,
    saveGithubLink: async (id, link) => {
      await engine.saveLinks(id, { github: link ? { ...link, linkedAt: new Date().toISOString() } : undefined });
    },
    chooseFolder: (title) => chooseFolder(title),
    openUrl,
    importProject: async (dir) => {
      try {
        await projects.importExisting(dir);
        return true;
      } catch {
        return false;
      }
    },
  });
  const animation = new AnimationService({
    projectPath: (id) => projects.pathOf(id),
    frontendDir: async (id) => {
      const f = await engine.frontend(id);
      return f && !(f as { missing?: boolean }).missing ? { app: f.app, dir: f.dir } : null;
    },
    chooseFile,
    chooseSaveFile,
    onAdded: async (id, animId) => {
      const l = await engine.links(id);
      await engine.saveLinks(id, { animations: [...new Set([...(l.animations ?? []), animId])] });
    },
  });

  // Never leave Python workers, pnpm/vite builds or Storybook servers behind.
  let quitting = false;
  app.on('before-quit', (e) => {
    if (quitting) return;
    e.preventDefault();
    quitting = true;
    preview.destroy();
    void Promise.allSettled([jobs.shutdown(), tasks.shutdown(), storybooks.shutdown()]).then(() => app.quit());
  });

  registerIpcHandlers({ projects, settings, appInfo, isTrustedSender, math, jobs, engine, tasks, storybooks, preview, git, animation, sendStudio });
  hardenSession();
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
}

function hardenSession(): void {
  // The app needs no camera, microphone, notifications, geolocation, etc.
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);

  // Content Security Policy for the packaged app (the dev server needs inline HMR).
  if (!devServerUrl) {
    session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
      callback({
        responseHeaders: {
          ...details.responseHeaders,
          'Content-Security-Policy': [
            "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
          ],
        },
      });
    });
  }
}

function createWindow(): void {
  const win = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 980,
    minHeight: 640,
    show: false,
    backgroundColor: '#0d0e13',
    title: 'Gremory Studio',
    autoHideMenuBar: true,
    icon: join(__dirname, '../../resources/icon.png'),
    webPreferences: {
      preload: join(__dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });
  win.setMenuBarVisibility(false);

  win.once('ready-to-show', () => win.show());

  // Never open new windows; send allowed https links to the default browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://')) void shell.openExternal(url);
    return { action: 'deny' };
  });
  // Never navigate the app window away from our page.
  win.webContents.on('will-navigate', (event, url) => {
    if (!isTrustedUrl(url)) event.preventDefault();
  });
  win.webContents.on('will-attach-webview', (event) => event.preventDefault());

  win.webContents.on('render-process-gone', (_e, details) => {
    console.error('[gremory-studio] renderer exited', details);
    if (details.reason !== 'clean-exit') {
      void dialog
        .showMessageBox(win, {
          type: 'error',
          title: 'Gremory Studio',
          message: 'The interface stopped unexpectedly.',
          detail: 'Your projects are saved on disk. Reload to continue.',
          buttons: ['Reload', 'Close'],
        })
        .then(({ response }) => (response === 0 ? win.reload() : win.close()));
    }
  });

  if (devServerUrl) void win.loadURL(devServerUrl);
  else void win.loadFile(rendererFile);
}

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

process.on('unhandledRejection', (reason) => console.error('[gremory-studio] unhandled rejection', reason));
