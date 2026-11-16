import type { ProjectSummary } from '@shared/ipc.ts';

export type ProjectDialog = { kind: 'rename'; project: ProjectSummary } | { kind: 'delete'; project: ProjectSummary } | null;

/** One place to open the rename / delete dialogs from any page. */
class DialogStore {
  current = $state<ProjectDialog>(null);
  rename(project: ProjectSummary): void {
    this.current = { kind: 'rename', project };
  }
  remove(project: ProjectSummary): void {
    this.current = { kind: 'delete', project };
  }
  close(): void {
    this.current = null;
  }
}

export const dialogs = new DialogStore();
