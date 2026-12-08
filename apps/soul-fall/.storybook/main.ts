// https://github.com/storybookjs/storybook/issues/29567
import { main } from 'config-storybook';

// Storybook 9.0's svelte-vite preset always adds `storybook:svelte-docgen-plugin`,
// which builds a full TypeScript program for every .svelte file (~2s each, blocking
// the event loop). With this game's component tree, the preview iframe stalls for
// minutes (white screen / endless spinner). The game stories don't use autodocs,
// so drop the plugin for this app only.
const DOCGEN_PLUGIN = 'storybook:svelte-docgen-plugin';

type PluginList = unknown[];
const withoutDocgen = (plugins: PluginList): PluginList =>
	plugins
		.filter((p) => !(p && typeof p === 'object' && (p as { name?: string }).name === DOCGEN_PLUGIN))
		.map((p) => (Array.isArray(p) ? withoutDocgen(p) : p));

export default {
	...main,
	async viteFinal(config: { plugins?: PluginList }) {
		return { ...config, plugins: withoutDocgen(config.plugins ?? []) };
	},
};
