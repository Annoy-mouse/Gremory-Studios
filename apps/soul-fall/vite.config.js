// @ts-ignore
import config from 'config-vite';

// Soul Fall's pictures ship as their own files next to index.html, not inlined into the script as text.
// The shared config inlines every asset (assetsInlineLimit: Infinity), which made the game's script and
// index.html 63 MB each (Jessica, 2026-12-15). Stake Engine takes the whole build folder (index.html,
// _app/, assets/: the web-sdk README's "Build a game"), and the sounds and Spine files already ship that
// way, so only files under 4 KB are inlined now. Soul Fall only: the other games keep the shared setting.
const base = config();

export default {
	...base,
	build: { ...base.build, assetsInlineLimit: 4096 },
	experimental: {
		...base.experimental,
		// The script is inlined into index.html, so it has no address of its own and Vite's usual
		// "relative to the script" URLs resolve against the page: they'd miss the _app/immutable/ folder.
		// Point each asset at its full path from the page instead.
		/** @param {string} filename @param {{ hostType: 'js' | 'css' | 'html' }} where */
		renderBuiltUrl(filename, { hostType }) {
			if (hostType === 'js') return { runtime: `new URL(${JSON.stringify('./' + filename)}, document.baseURI).href` };
			return { relative: true };
		},
	},
};
