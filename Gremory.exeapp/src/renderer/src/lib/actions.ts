import { api, errorMessage, unwrap } from './api.ts';
import { projects } from './stores.svelte.ts';
import { router } from './router.svelte.ts';
import { toasts } from './toasts.svelte.ts';

/** Shows a folder picker and adds an existing project to the list. */
export async function importExisting(): Promise<void> {
  try {
    const p = await unwrap(api.projects.importExisting());
    if (!p) return;
    projects.upsert(p);
    toasts.success(`Added “${p.name}”.`);
    router.go({ page: 'project', id: p.id });
  } catch (err) {
    toasts.error(errorMessage(err));
  }
}
