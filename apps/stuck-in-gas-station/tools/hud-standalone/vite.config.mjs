import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
export default defineConfig({
	plugins: [svelte({ compilerOptions: { css: 'injected' } })],
	build: {
		outDir: 'dist', emptyOutDir: true, assetsInlineLimit: 100000000, cssCodeSplit: false, minify: true,
		lib: { entry: 'mount.svelte.ts', formats: ['es'], fileName: () => 'gremory-hud.js' },
	},
});
