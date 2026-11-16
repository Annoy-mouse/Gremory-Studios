import { contextBridge, ipcRenderer } from 'electron';
import { CHANNELS, MATH_EVENT_CHANNEL, type ChannelKey, type GremoryApi, type MathEvent } from '../shared/ipc.ts';
import { STUDIO_EVENT_CHANNEL, type StudioEvent } from '../shared/studio-events.ts';

/**
 * Exposes a narrow, typed API as `window.gremory`. The renderer cannot reach
 * ipcRenderer itself, so it can only invoke the channels listed in CHANNELS
 * and subscribe to the two push channels below.
 */
const call =
  (key: ChannelKey) =>
  (...args: unknown[]) =>
    ipcRenderer.invoke(CHANNELS[key], ...args);

const api: Record<string, Record<string, unknown>> = {};
for (const key of Object.keys(CHANNELS) as ChannelKey[]) {
  const [ns, fn] = key.split('.') as [string, string];
  (api[ns] ??= {})[fn] = call(key);
}

function subscribe<T>(channel: string, listener: (e: T) => void): () => void {
  // The IPC event object is never exposed to the page.
  const handler = (_e: Electron.IpcRendererEvent, payload: T) => listener(payload);
  ipcRenderer.on(channel, handler);
  return () => ipcRenderer.removeListener(channel, handler);
}

api.math.onEvent = (listener: (e: MathEvent) => void) => subscribe(MATH_EVENT_CHANNEL, listener);
api.studio = { onEvent: (listener: (e: StudioEvent) => void) => subscribe(STUDIO_EVENT_CHANNEL, listener) };

for (const ns of Object.values(api)) Object.freeze(ns);
contextBridge.exposeInMainWorld('gremory', Object.freeze(api) as unknown as GremoryApi);
