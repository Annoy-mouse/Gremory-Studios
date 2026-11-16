import { contextBridge, ipcRenderer } from 'electron';
import { CHANNELS, MATH_EVENT_CHANNEL, type ChannelKey, type GremoryApi, type MathEvent } from '../shared/ipc.ts';

/**
 * Exposes a narrow, typed API as `window.gremory`. The renderer cannot reach
 * ipcRenderer itself, so it can only invoke the channels listed in CHANNELS.
 */
const call =
  (key: ChannelKey) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke(CHANNELS[key], ...args);

const api: GremoryApi = {
  app: { getInfo: call('app.getInfo') as GremoryApi['app']['getInfo'] },
  settings: {
    get: call('settings.get') as GremoryApi['settings']['get'],
    update: call('settings.update') as GremoryApi['settings']['update'],
  },
  projects: {
    list: call('projects.list') as GremoryApi['projects']['list'],
    get: call('projects.get') as GremoryApi['projects']['get'],
    create: call('projects.create') as GremoryApi['projects']['create'],
    rename: call('projects.rename') as GremoryApi['projects']['rename'],
    remove: call('projects.remove') as GremoryApi['projects']['remove'],
    markOpened: call('projects.markOpened') as GremoryApi['projects']['markOpened'],
    importExisting: call('projects.importExisting') as GremoryApi['projects']['importExisting'],
    checkLocation: call('projects.checkLocation') as GremoryApi['projects']['checkLocation'],
  },
  system: {
    chooseDirectory: call('system.chooseDirectory') as GremoryApi['system']['chooseDirectory'],
    revealProject: call('system.revealProject') as GremoryApi['system']['revealProject'],
    openDataFolder: call('system.openDataFolder') as GremoryApi['system']['openDataFolder'],
    openExternal: call('system.openExternal') as GremoryApi['system']['openExternal'],
  },
  integrations: {
    list: call('integrations.list') as GremoryApi['integrations']['list'],
    inspectEngine: call('integrations.inspectEngine') as GremoryApi['integrations']['inspectEngine'],
  },
  math: {
    ...(Object.fromEntries(
      (Object.keys(CHANNELS) as ChannelKey[]).filter((k) => k.startsWith('math.')).map((k) => [k.slice(5), call(k)]),
    ) as Omit<GremoryApi['math'], 'onEvent'>),
    onEvent(listener) {
      // Only this one channel is subscribable, and the IPC event object is never exposed.
      const handler = (_e: Electron.IpcRendererEvent, payload: MathEvent) => listener(payload);
      ipcRenderer.on(MATH_EVENT_CHANNEL, handler);
      return () => ipcRenderer.removeListener(MATH_EVENT_CHANNEL, handler);
    },
  },
};

contextBridge.exposeInMainWorld('gremory', Object.freeze(api));
