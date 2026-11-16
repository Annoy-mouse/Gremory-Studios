import type { ModuleId } from './modules.ts';

export type MathTab = 'dashboard' | 'builder' | 'simulation' | 'results' | 'history' | 'optimizer' | 'designer' | 'publishing';

export type ProjectTab = 'overview' | 'frontend' | 'preview' | 'git';

export type Route =
  | { page: Exclude<ModuleId, 'project' | 'create' | 'math' | 'animation' | 'testing'> }
  | { page: 'create'; themePresetId?: string }
  | { page: 'project'; id: string; tab?: ProjectTab }
  | { page: 'animation'; projectId?: string; animationId?: string }
  | { page: 'testing'; app?: string }
  | { page: 'math'; projectId?: string; tab?: MathTab; runId?: string };

/** Return false to block navigation (e.g. to ask the user first). */
type Guard = (to: Route) => boolean;

/**
 * Minimal in-memory router. The app has a handful of top-level pages, so a
 * full URL router would add weight without benefit.
 */
class Router {
  current = $state<Route>({ page: 'dashboard' });
  private guard: Guard | null = null;

  go(route: Route): void {
    if (this.guard && !this.guard(route)) return;
    this.guard = null;
    this.current = route;
  }

  /** Lets a page (e.g. the wizard) confirm before the user navigates away. */
  setGuard(guard: Guard | null): void {
    this.guard = guard;
  }

  /** Navigate without consulting the guard (after the user confirmed). */
  force(route: Route): void {
    this.guard = null;
    this.current = route;
  }
}

export const router = new Router();
