import type { AppInfo, ProjectSummary, Settings } from '@shared/ipc.ts';
import { api, errorMessage, unwrap } from './api.ts';

class ProjectsStore {
  items = $state<ProjectSummary[]>([]);
  loaded = $state(false);
  error = $state<string | null>(null);

  async refresh(): Promise<void> {
    try {
      this.items = await unwrap(api.projects.list());
      this.error = null;
    } catch (err) {
      this.error = errorMessage(err);
    } finally {
      this.loaded = true;
    }
  }

  /** Replace or insert one project after a change. */
  upsert(p: ProjectSummary): void {
    const i = this.items.findIndex((x) => x.id === p.id);
    if (i >= 0) this.items[i] = p;
    else this.items.unshift(p);
  }

  drop(id: string): void {
    this.items = this.items.filter((p) => p.id !== id);
  }
}

class SettingsStore {
  value = $state<Settings | null>(null);

  async load(): Promise<void> {
    this.value = await unwrap(api.settings.get());
    applyDocumentSettings(this.value);
  }

  async update(patch: Partial<Settings>): Promise<void> {
    this.value = await unwrap(api.settings.update(patch));
    applyDocumentSettings(this.value);
  }
}

class AppInfoStore {
  value = $state<AppInfo | null>(null);
  async load(): Promise<void> {
    this.value = await unwrap(api.app.getInfo());
  }
}

function applyDocumentSettings(s: Settings): void {
  document.documentElement.classList.toggle('reduce-motion', s.reduceMotion);
}

export const projects = new ProjectsStore();
export const settings = new SettingsStore();
export const appInfo = new AppInfoStore();
