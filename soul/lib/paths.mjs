// Where soul's folders are. soul/ sits at the root of the gremory-engine repository.
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// SOUL_ROOT can be overridden by the test suite, which runs the CLI against throwaway folders.
export const SOUL_ROOT = process.env.SOUL_ROOT
	? path.resolve(process.env.SOUL_ROOT)
	: path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPO_ROOT = path.resolve(SOUL_ROOT, '..');

export const dirs = {
	games: path.join(SOUL_ROOT, 'games'),
	templates: path.join(SOUL_ROOT, '_template'),
	build: path.join(SOUL_ROOT, 'build'),
	schema: path.join(SOUL_ROOT, 'schema'),
};

/** Path shown to people: relative to the repository root, with forward slashes. */
export const rel = (p) => path.relative(REPO_ROOT, p).split(path.sep).join('/');

/** apps/<app>/src/game/config.ts — the file every Gremory game imports as `./config`. */
export const appConfigPath = (app) => path.join(REPO_ROOT, 'apps', app, 'src', 'game', 'config.ts');
