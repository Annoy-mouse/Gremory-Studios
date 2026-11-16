import { contextBridge, ipcRenderer } from 'electron';
import { CHANNELS, type ChannelKey, type GremoryApi } from '../shared/ipc.ts';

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
};

contextBridge.exposeInMainWorld('gremory', Object.freeze(api));
