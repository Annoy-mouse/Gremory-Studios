// @ts-nocheck: a Node config file, not app code (svelte-check has no Node types here)
// ESLint 9 reads only this flat config; the old .eslintrc.cjs (extends 'custom') is ignored by it, so
// `pnpm run lint` could not run. This is Soul Fall's own config. It loads the TypeScript and Svelte
// plugins from the shared eslint-config-custom package (they are its dependencies, not the app's),
// so nothing new is installed. It replaces the old eslint-plugin-svelte3 processor, which no longer
// exists, with eslint-plugin-svelte's flat config.
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const shared = createRequire(fileURLToPath(new URL('../../packages/eslint-config-custom/package.json', import.meta.url)));
const tsPlugin = shared('@typescript-eslint/eslint-plugin');
const tsParser = shared('@typescript-eslint/parser');
const svelte = shared('eslint-plugin-svelte');
const prettier = shared('eslint-config-prettier');
const app = createRequire(import.meta.url);
const js = createRequire(app.resolve('eslint'))('@eslint/js'); // ships with eslint itself
const globals = createRequire(shared.resolve('eslint-plugin-svelte'))('globals');

export default [
	{ ignores: ['build/', '.svelte-kit/', 'node_modules/', 'static/', '**/*.cjs'] },
	js.configs.recommended,
	...tsPlugin.configs['flat/recommended'],
	...svelte.configs['flat/recommended'],
	{
		languageOptions: {
			ecmaVersion: 2022,
			sourceType: 'module',
			globals: { ...globals.browser, ...globals.node },
		},
	},
	{
		files: ['**/*.svelte', '**/*.svelte.ts'],
		languageOptions: { parserOptions: { parser: tsParser, extraFileExtensions: ['.svelte'] } },
	},
	prettier,
];
