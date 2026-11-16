import { BrowserWindow, WebContentsView, session } from 'electron';

/**
 * The embedded Storybook preview. It runs in its own WebContentsView with its
 * own session: no preload, no Node, sandboxed, no permissions, and it may only
 * navigate within the local Storybook origin it was opened on. It has no way
 * to call Studio's IPC (that requires our preload and our page's URL).
 */

import { validBounds, type Bounds } from './bounds.ts';

export { validBounds, type Bounds };

const PARTITION = 'gremory-preview';
let hardened = false;

function hardenPreviewSession(): void {
  if (hardened) return;
  hardened = true;
  const s = session.fromPartition(PARTITION);
  s.setPermissionRequestHandler((_wc, _p, cb) => cb(false));
  s.setPermissionCheckHandler(() => false);
  s.setDevicePermissionHandler(() => false);
  // Only localhost traffic: the preview must never reach the internet with Studio's process.
  s.webRequest.onBeforeRequest((details, cb) => {
    try {
      const u = new URL(details.url);
      const local = u.hostname === 'localhost' || u.hostname === '127.0.0.1';
      cb({ cancel: !(local || u.protocol === 'data:' || u.protocol === 'blob:' || u.protocol === 'devtools:') });
    } catch {
      cb({ cancel: true });
    }
  });
  s.on('will-download', (e) => e.preventDefault());
}

export class PreviewView {
  private view: WebContentsView | null = null;
  private origin: string | null = null;
  private host: BrowserWindow | null = null;

  show(win: BrowserWindow, baseUrl: string, storyId: string | null, bounds: Bounds): string {
    const base = new URL(baseUrl);
    if (!['localhost', '127.0.0.1'].includes(base.hostname)) throw new Error('Only a local Storybook can be shown.');
    hardenPreviewSession();
    if (!this.view || this.view.webContents.isDestroyed() || this.host !== win) {
      this.destroy();
      const view = new WebContentsView({
        webPreferences: { partition: PARTITION, contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, spellcheck: false, devTools: true },
      });
      view.setBackgroundColor('#0d0e13');
      const wc = view.webContents;
      wc.setWindowOpenHandler(() => ({ action: 'deny' }));
      const guard = (e: Electron.Event, url: string) => {
        try {
          if (new URL(url).origin !== this.origin) e.preventDefault();
        } catch {
          e.preventDefault();
        }
      };
      wc.on('will-navigate', guard);
      wc.on('will-redirect', guard);
      wc.on('will-attach-webview', (e) => e.preventDefault());
      win.contentView.addChildView(view);
      this.view = view;
      this.host = win;
      win.once('closed', () => this.destroy());
    }
    this.origin = base.origin;
    // A single story in isolation (iframe.html) when one is chosen; otherwise the full Storybook UI.
    const url = storyId ? new URL(`iframe.html?id=${encodeURIComponent(storyId)}&viewMode=story`, base).toString() : base.toString();
    this.view.setBounds(bounds);
    this.view.setVisible(true);
    void this.view.webContents.loadURL(url);
    return url;
  }

  setBounds(bounds: Bounds): void {
    this.view?.setBounds(bounds);
  }

  hide(): void {
    this.view?.setVisible(false);
  }

  reload(): void {
    this.view?.webContents.reload();
  }

  destroy(): void {
    if (this.view) {
      try {
        this.host?.contentView.removeChildView(this.view);
      } catch {
        /* window gone */
      }
      if (!this.view.webContents.isDestroyed()) this.view.webContents.close();
    }
    this.view = null;
    this.host = null;
    this.origin = null;
  }

  /** For tests: the URL currently shown. */
  currentUrl(): string | null {
    return this.view && !this.view.webContents.isDestroyed() ? this.view.webContents.getURL() : null;
  }
}
