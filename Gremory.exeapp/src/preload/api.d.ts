import type { GremoryApi } from '../shared/ipc.ts';

declare global {
  interface Window {
    gremory: GremoryApi;
  }
}

export {};
