// `soul pack`: AssetPack (PixiJS's asset pipeline) for a game's raw art → packed, compressed assets
// and a generated pixi-svelte asset map.
//
//   apps/<app>/raw-assets/            what artists drop in (committed). A folder named `<name>{tps}`
//                                     becomes one sprite sheet; any other image stays a single texture.
//   apps/<app>/static/assets/packed/  AssetPack's output: WebP + PNG, full and half size (generated)
//   apps/<app>/src/game/packedAssets.ts  GENERATED: { key: { type: 'sprite' | 'sprites', src } }
//
// AssetPack lives in soul/pack/ with its own lockfile, outside the pnpm workspace, so adding it never
// moves the games' dependencies. soul itself stays dependency-free: it runs soul/pack/run.mjs.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { REPO_ROOT, rel } from './paths.mjs';
import { Refusal } from './build.mjs';
import { planGenerated, renderTs } from './generated.mjs';

// next to this file (not SOUL_ROOT), so the test suite's throwaway soul folders still find AssetPack
export const PACK_DIR = process.env.SOUL_PACK_DIR ? path.resolve(process.env.SOUL_PACK_DIR) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'pack');
export const packInstalled = () => fs.existsSync(path.join(PACK_DIR, 'node_modules', '@assetpack', 'core'));
export const PACK_INSTALL = 'pnpm --dir soul/pack install --ignore-workspace';

export const packPaths = (app) => {
	const root = path.join(REPO_ROOT, 'apps', app);
	return {
		app: root,
		raw: path.join(root, 'raw-assets'),
		out: path.join(root, 'static', 'assets', 'packed'),
		manifest: path.join(root, 'src', 'game', 'packedAssets.ts'),
	};
};

const IMAGE = /\.(png|jpe?g|webp|avif)$/i;
const AUDIO = /\.(mp3|ogg|wav|m4a|aac|flac)$/i;

/** Things in raw-assets soul won't pack: [{ code, path, message }] */
export function rawFindings(paths) {
	const out = [];
	const walk = (dir) => {
		for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
			const p = path.join(dir, e.name);
			const r = path.relative(paths.raw, p).split(path.sep).join('/');
			if (e.name === '.gitkeep' || /\.md$/i.test(e.name)) continue; // notes for people (AssetPack skips them too)
			if (e.isDirectory()) walk(p);
			else if (AUDIO.test(e.name)) out.push({ code: 'W_PACK_AUDIO', path: `raw-assets/${r}`, message: 'audio is not packed here: list it in audio/soundlist.json and run `soul audio`' });
			else if (!IMAGE.test(e.name)) out.push({ code: 'W_PACK_SKIPPED', path: `raw-assets/${r}`, message: 'not an image; AssetPack copies it but packedAssets.ts does not list it' });
		}
	};
	walk(paths.raw);
	return out;
}

/** Run AssetPack. Throws Refusal on setup problems, Error on AssetPack failures. */
export function runPack(paths) {
	if (!packInstalled()) throw new Refusal(`AssetPack is not installed. Once per clone, run:\n  ${PACK_INSTALL}`);
	const r = spawnSync(process.execPath, [path.join(PACK_DIR, 'run.mjs'), paths.raw, paths.out], { cwd: PACK_DIR, encoding: 'utf8' });
	if (r.status !== 0 || !/\bok\s*$/.test(r.stdout)) throw new Error(`AssetPack failed:\n${(r.stdout + r.stderr).trim().slice(-3000)}`);
	return (r.stdout + r.stderr).replace(/\bok\s*$/, '').trim();
}

/**
 * Turn AssetPack's manifest into pixi-svelte entries.
 * Returns { entries: [{ key, type, src, low, frames? }], errors }
 *  - a sprite sheet ({tps}): type 'sprites' (pixi-svelte adds each frame as its own asset key)
 *  - a single image: type 'sprite', keyed by its path without extension (`bg/backdrop`)
 * The default-resolution WebP is used; `low` is the half-size WebP.
 */
export function readManifest(paths) {
	const file = path.join(paths.out, 'manifest.json');
	if (!fs.existsSync(file)) throw new Error(`AssetPack wrote no ${rel(file)}`);
	const manifest = JSON.parse(fs.readFileSync(file, 'utf8'));
	const entries = [];
	const errors = [];
	const frameOwner = new Map();
	for (const bundle of manifest.bundles || [])
		for (const a of bundle.assets || []) {
			const srcs = [].concat(a.src);
			const sheet = Boolean(a.data?.tags?.tps);
			const pick = (low) => srcs.find((s) => (sheet ? /\.webp\.json$/ : /\.webp$/).test(s) && /@0\.5x/.test(s) === low) || srcs.find((s) => /@0\.5x/.test(s) === low);
			const key = [].concat(a.alias)[0].replace(sheet ? /$/ : /\.[^./]+$/, '');
			if (!sheet && !IMAGE.test(srcs[0] || '')) continue; // copied files (json, fonts): not ours to list
			const entry = { key, type: sheet ? 'sprites' : 'sprite', src: pick(false), low: pick(true) };
			if (sheet) {
				entry.frames = [...(a.data?.frameNames || [])].sort();
				for (const f of entry.frames) {
					if (frameOwner.has(f)) errors.push({ code: 'E_PACK_FRAME_CLASH', path: `raw-assets/${key}{tps}/${f}`, message: `frame "${f}" is also in sheet "${frameOwner.get(f)}"; every frame becomes one asset key, so rename one of them` });
					frameOwner.set(f, key);
				}
			}
			entries.push(entry);
		}
	entries.sort((a, b) => a.key.localeCompare(b.key));
	return { entries, errors };
}

export function renderPackedAssets(game, paths, entries) {
	const url = (f) => `new URL('../../assets/packed/${f}', import.meta.url).href`;
	const body = [
		'/** Packed by AssetPack from raw-assets/. Spread into the app\'s assets.ts: { ...packedAssets, ... } */',
		'export const packedAssets = {',
		...entries.map((e) => `\t${JSON.stringify(e.key)}: { type: '${e.type}', src: ${url(e.src)} },`),
		'} as const;',
		'',
		'/** The same assets at half size, for phones and low-power devices: same keys, swap the map. */',
		'export const packedAssetsLow = {',
		...entries.filter((e) => e.low).map((e) => `\t${JSON.stringify(e.key)}: { type: '${e.type}', src: ${url(e.low)} },`),
		'} as const;',
		'',
		'/** Frame names in each sprite sheet. Each frame is its own asset key once the sheet is loaded. */',
		'export const packedFrames = {',
		...entries.filter((e) => e.frames).map((e) => `\t${JSON.stringify(e.key)}: ${JSON.stringify(e.frames)},`),
		'} as const;',
		'',
		'export default packedAssets;',
		'',
	].join('\n');
	return renderTs({ from: `apps/${path.basename(paths.app)}/raw-assets`, rebuild: `Change the files in raw-assets/, then: node soul/cli.mjs pack ${game.name}`, body });
}

/** Everything `pack` does for one game. Runs AssetPack (writes static/assets/packed/), plans packedAssets.ts. */
export function pack(game, { force = false } = {}) {
	const app = game.resolved.app;
	if (!app) throw new Refusal(`${game.name}: "pack" needs "app" in games/${game.name}.json (the folder under apps/)`);
	const paths = packPaths(app);
	if (!fs.existsSync(paths.app)) throw new Refusal(`${game.name}: ${rel(paths.app)} is not on this branch (each game's app lives on its own branch)`);
	if (!fs.existsSync(paths.raw)) throw new Refusal(`${game.name}: no ${rel(paths.raw)}/ yet. Create it and drop images in; a folder named <name>{tps} becomes one sprite sheet.`);
	const warnings = rawFindings(paths);
	const log = runPack(paths);
	const { entries, errors } = readManifest(paths);
	const step = planGenerated(paths.manifest, renderPackedAssets(game, paths, entries), { force, rebuildHint: 'change raw-assets/ and rerun pack' });
	return { paths, entries, errors, warnings, step, log };
}
