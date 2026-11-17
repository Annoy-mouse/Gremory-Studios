#!/usr/bin/env node
// `soul pack` (AssetPack) and `soul art` feeding it. node soul/test/pack.mjs
// Needs AssetPack installed once: pnpm --dir soul/pack install --ignore-workspace (skipped otherwise).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SOUL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(SOUL, 'cli.mjs');
let passed = 0;
let failed = 0;
const ok = (cond, label, detail = '') => {
	if (cond) passed++;
	else failed++;
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${!cond && detail ? `\n      ${detail}` : ''}`);
};

// a w×h RGBA PNG: a filled disc on transparency (no image library needed)
function png(w, h) {
	const chunk = (type, data) => {
		const len = Buffer.alloc(4);
		len.writeUInt32BE(data.length);
		const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
		const crc = Buffer.alloc(4);
		crc.writeUInt32BE(zlib.crc32(body));
		return Buffer.concat([len, body, crc]);
	};
	const rows = [];
	for (let y = 0; y < h; y++) {
		const row = Buffer.alloc(1 + w * 4);
		for (let x = 0; x < w; x++) if (Math.hypot(x - w / 2, y - h / 2) < w / 3) row.set([200, 40, 90, 255], 1 + x * 4);
		rows.push(row);
	}
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(w, 0);
	ihdr.writeUInt32BE(h, 4);
	ihdr[8] = 8;
	ihdr[9] = 6;
	return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

function repo({ raw = true, packDir } = {}) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'soul-pack-'));
	const soul = path.join(root, 'soul');
	fs.cpSync(path.join(SOUL, '_template'), path.join(soul, '_template'), { recursive: true });
	fs.mkdirSync(path.join(soul, 'games'), { recursive: true });
	fs.writeFileSync(path.join(soul, 'games', 'demo.json'), JSON.stringify({ extends: 'cluster', app: 'demo', gameName: 'Demo', gameID: 'demo' }));
	const app = (...p) => path.join(root, 'apps', 'demo', ...p);
	fs.mkdirSync(app('src', 'game'), { recursive: true });
	fs.mkdirSync(app('art', 'symbols'), { recursive: true });
	if (raw) fs.mkdirSync(app('raw-assets'), { recursive: true });
	const put = (rel, buf) => {
		fs.mkdirSync(path.dirname(app(rel)), { recursive: true });
		fs.writeFileSync(app(rel), buf);
	};
	const run = (...args) => {
		const env = { ...process.env, SOUL_ROOT: soul, NO_COLOR: '1' };
		if (packDir) env.SOUL_PACK_DIR = packDir;
		const r = spawnSync(process.execPath, [CLI, ...args], { env, encoding: 'utf8' });
		return { code: r.status, out: r.stdout + r.stderr };
	};
	return { root, app, put, run };
}

console.log('\n# soul pack: setup');
{
	const r0 = repo({ packDir: path.join(os.tmpdir(), 'no-assetpack-here') });
	r0.put('raw-assets/fx{tps}/spark.png', png(64, 64));
	let r = r0.run('pack', 'demo');
	ok(r.code === 2 && /pnpm --dir soul\/pack install --ignore-workspace/.test(r.out), 'AssetPack missing: refused with the install command', r.out);
	r0.put('art/symbols/H1.png', png(256, 256));
	r = r0.run('art', 'demo', '--install');
	ok(r.code === 0 && /AssetPack isn't installed/.test(r.out) && fs.existsSync(r0.app('raw-assets', 'symbols{tps}', 'H1.png')), 'art --install still places the art, and says to install AssetPack', r.out);
	const r1 = repo({ raw: false });
	r = r1.run('pack', 'demo');
	ok(r.code === 2 && /no apps\/demo\/raw-assets\/ yet/.test(r.out), 'no raw-assets/: refused with how to start', r.out);
}

if (!fs.existsSync(path.join(SOUL, 'pack', 'node_modules', '@assetpack', 'core'))) {
	console.log('SKIP  AssetPack not installed (pnpm --dir soul/pack install --ignore-workspace)');
} else {
	console.log('\n# soul pack');
	const r0 = repo();
	r0.put('raw-assets/fx{tps}/spark.png', png(64, 64));
	r0.put('raw-assets/fx{tps}/glow.png', png(96, 96));
	r0.put('raw-assets/bg/backdrop.png', png(320, 200));
	r0.put('raw-assets/sfx/ding.mp3', Buffer.from('ID3'));
	r0.put('raw-assets/README.md', '# notes');
	let r = r0.run('pack', 'demo');
	const ts = r0.app('src', 'game', 'packedAssets.ts');
	const text = fs.existsSync(ts) ? fs.readFileSync(ts, 'utf8') : '';
	ok(r.code === 0 && fs.existsSync(ts), 'pack writes packedAssets.ts', r.out);
	ok(/"fx": \{ type: 'sprites', src: new URL\('\.\.\/\.\.\/assets\/packed\/fx-[\w-]+\.webp\.json', import\.meta\.url\)\.href \}/.test(text), 'a {tps} folder becomes one WebP sprite sheet (type sprites)', text);
	ok(/"bg\/backdrop": \{ type: 'sprite', src: new URL\('\.\.\/\.\.\/assets\/packed\/bg\/backdrop-[\w-]+\.webp'/.test(text), 'a loose image stays a single texture, keyed by its path', text);
	ok(/packedAssetsLow[\s\S]*@0\.5x/.test(text), 'half-size variants listed in packedAssetsLow');
	ok(/"fx": \["glow\.png","spark\.png"\]/.test(text), 'packedFrames lists every frame name');
	ok(/W_PACK_AUDIO[\s\S]*soul audio/.test(r.out), 'audio in raw-assets: pointed at soul audio');
	ok(!/README/.test(r.out) && !fs.existsSync(r0.app('static', 'assets', 'packed', 'README.md')), 'a README in raw-assets/ is neither flagged nor packed', r.out);
	const packed = fs.readdirSync(r0.app('static', 'assets', 'packed'));
	ok(packed.some((f) => /^fx-.*\.webp$/.test(f)) && packed.some((f) => /^fx-.*\.png$/.test(f)), 'WebP and PNG both written', packed.join(' '));
	const before = fs.readFileSync(ts, 'utf8');
	r = r0.run('pack', 'demo');
	ok(r.code === 0 && /unchanged\s+apps\/demo\/src\/game\/packedAssets\.ts/.test(r.out) && fs.readFileSync(ts, 'utf8') === before, 'repacking the same input: identical output (hash-named files are stable)', r.out);

	fs.chmodSync(ts, 0o644);
	fs.appendFileSync(ts, 'export const x = 1;\n');
	r = r0.run('pack', 'demo');
	ok(r.code === 2 && /edited by hand/.test(r.out), 'hand-edited packedAssets.ts is refused', r.out);
	r = r0.run('pack', 'demo', '--force');
	ok(r.code === 0 && !/export const x/.test(fs.readFileSync(ts, 'utf8')), '--force discards the edit');

	r0.put('raw-assets/ui{tps}/spark.png', png(32, 32));
	r = r0.run('pack', 'demo');
	ok(r.code === 1 && /E_PACK_FRAME_CLASH[\s\S]*spark\.png/.test(r.out), 'E_PACK_FRAME_CLASH: the same frame name in two sheets', r.out);
	fs.rmSync(r0.app('raw-assets', 'ui{tps}'), { recursive: true });

	console.log('\n# soul art → pack');
	r0.put('art/symbols/H1.png', png(256, 256));
	r0.put('art/symbols/S.png', png(256, 256));
	r = r0.run('art', 'demo', '--install');
	const art = fs.readFileSync(r0.app('src', 'game', 'symbolArt.ts'), 'utf8');
	ok(r.code === 0 && fs.existsSync(r0.app('raw-assets', 'symbols{tps}', 'H1.png')) && !fs.existsSync(r0.app('src', 'assets', 'symbols')), 'with raw-assets/, art goes into raw-assets/symbols{tps}/', r.out);
	ok(/packing raw-assets/.test(r.out) && /"symbols": \["H1\.png","S\.png"\]/.test(fs.readFileSync(ts, 'utf8')), 'art --install runs the pack: one "symbols" sheet', r.out);
	ok(/export const symbolArt = \{\n\} as const;/.test(art) && /`\$\{symbol\}\.png`/.test(art), 'symbolArt.ts names the frames instead of loading files itself', art);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
