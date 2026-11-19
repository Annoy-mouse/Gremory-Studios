#!/usr/bin/env node
// `soul art`: Krita/PNG symbol art → checks → PixiJS assets. node soul/test/art.mjs
// Runs the real CLI against a throwaway repository (SOUL_ROOT=<tmp>/soul, so apps/ is <tmp>/apps).
// The .kra and PNG files are built here byte by byte, so the test needs no image library.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { cornerAlpha, kraMergedImage, pngInfo } from '../lib/art.mjs';

const SOUL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(SOUL, 'cli.mjs');
let passed = 0;
let failed = 0;
const ok = (cond, label, detail = '') => {
	if (cond) passed++;
	else failed++;
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${!cond && detail ? `\n      ${detail}` : ''}`);
};

// --- tiny PNG + zip writers -----------------------------------------------------------------------

function chunk(type, data) {
	const len = Buffer.alloc(4);
	len.writeUInt32BE(data.length);
	const body = Buffer.concat([Buffer.from(type, 'latin1'), data]);
	const crc = Buffer.alloc(4);
	crc.writeUInt32BE(zlib.crc32(body));
	return Buffer.concat([len, body, crc]);
}

/** pixel(x, y) → [r, g, b, a] (0..1). Rows cycle through all five PNG filter types. */
function png(w, h, pixel, { alpha = true, bitDepth = 8 } = {}) {
	const ch = alpha ? 4 : 3;
	const bpp = (ch * bitDepth) / 8;
	const stride = w * bpp;
	const max = bitDepth === 16 ? 65535 : 255;
	const rows = [];
	let prev = Buffer.alloc(stride);
	for (let y = 0; y < h; y++) {
		const line = Buffer.alloc(stride);
		for (let x = 0; x < w; x++) {
			const px = pixel(x, y).slice(0, ch);
			px.forEach((v, i) => {
				const o = x * bpp + (i * bitDepth) / 8;
				if (bitDepth === 16) line.writeUInt16BE(Math.round(v * max), o);
				else line[o] = Math.round(v * max);
			});
		}
		const f = y % 5;
		const out = Buffer.alloc(stride + 1);
		out[0] = f;
		for (let x = 0; x < stride; x++) {
			const a = x >= bpp ? line[x - bpp] : 0, b = prev[x], c = x >= bpp ? prev[x - bpp] : 0;
			const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
			const pred = [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f];
			out[x + 1] = (line[x] - pred) & 255;
		}
		rows.push(out);
		prev = line;
	}
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(w, 0);
	ihdr.writeUInt32BE(h, 4);
	ihdr[8] = bitDepth;
	ihdr[9] = alpha ? 6 : 2;
	return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.concat(rows))), chunk('IEND', Buffer.alloc(0))]);
}

/** A zip like Krita writes: mimetype stored first, the rest deflated. */
function zip(files) {
	const locals = [];
	const central = [];
	let offset = 0;
	for (const [name, data, store] of files) {
		const comp = store ? data : zlib.deflateRawSync(data);
		const n = Buffer.from(name);
		const h = Buffer.alloc(30);
		h.writeUInt32LE(0x04034b50, 0);
		h.writeUInt16LE(20, 4);
		h.writeUInt16LE(store ? 0 : 8, 8);
		h.writeUInt32LE(zlib.crc32(data), 14);
		h.writeUInt32LE(comp.length, 18);
		h.writeUInt32LE(data.length, 22);
		h.writeUInt16LE(n.length, 26);
		const c = Buffer.alloc(46);
		c.writeUInt32LE(0x02014b50, 0);
		c.writeUInt16LE(20, 4);
		c.writeUInt16LE(20, 6);
		c.writeUInt16LE(store ? 0 : 8, 10);
		c.writeUInt32LE(zlib.crc32(data), 16);
		c.writeUInt32LE(comp.length, 20);
		c.writeUInt32LE(data.length, 24);
		c.writeUInt16LE(n.length, 28);
		c.writeUInt32LE(offset, 42);
		locals.push(h, n, comp);
		central.push(c, n);
		offset += 30 + n.length + comp.length;
	}
	const cd = Buffer.concat(central);
	const e = Buffer.alloc(22);
	e.writeUInt32LE(0x06054b50, 0);
	e.writeUInt16LE(files.length, 8);
	e.writeUInt16LE(files.length, 10);
	e.writeUInt32LE(cd.length, 12);
	e.writeUInt32LE(offset, 16);
	return Buffer.concat([...locals, cd, e]);
}
const kra = (merged, extra = []) => zip([['mimetype', Buffer.from('application/x-krita'), true], ['maindoc.xml', Buffer.from('<DOC/>')], ...(merged ? [['mergedimage.png', merged]] : []), ...extra]);

// a symbol: transparent background, an opaque disc in the middle
const disc = (w, h) => (x, y) => (Math.hypot(x - w / 2, y - h / 2) < Math.min(w, h) / 3 ? [0.8, 0.1, 0.2, 1] : [0, 0, 0, 0]);
const solid = () => [0.2, 0.3, 0.9, 1];

// --- unit: the readers ----------------------------------------------------------------------------
console.log('\n# Readers');
{
	const p = png(300, 300, disc(300, 300));
	const info = pngInfo(p);
	ok(info.width === 300 && info.height === 300 && info.hasAlpha, 'pngInfo reads size and alpha');
	ok(cornerAlpha(info).every((a) => a === 0), 'cornerAlpha: transparent corners through all five filter types');
	ok(cornerAlpha(pngInfo(png(260, 260, solid))).every((a) => a === 1), 'cornerAlpha: painted corners');
	ok(cornerAlpha(pngInfo(png(256, 256, disc(256, 256), { bitDepth: 16 }))).every((a) => a === 0), 'cornerAlpha: 16-bit RGBA (Krita 16-bit export)');
	ok(cornerAlpha(pngInfo(png(256, 256, solid, { alpha: false }))) === null, 'cornerAlpha: no alpha channel → null');
	ok(kraMergedImage(kra(p)).equals(p), 'kraMergedImage pulls mergedimage.png out of a .kra');
	let msg = '';
	try {
		kraMergedImage(kra(null), 'X.kra');
	} catch (e) {
		msg = e.message;
	}
	ok(/no mergedimage\.png/.test(msg), '.kra without mergedimage.png: readable error', msg);
	try {
		kraMergedImage(Buffer.from('not a zip at all, just text padding padding'), 'Y.kra');
	} catch (e) {
		msg = e.message;
	}
	ok(/not a zip/.test(msg), 'a non-zip .kra: readable error', msg);
	try {
		kraMergedImage(zip([['mimetype', Buffer.from('application/vnd.oasis.opendocument.text'), true]]), 'Z.kra');
	} catch (e) {
		msg = e.message;
	}
	ok(/not a Krita document/.test(msg), 'another zip format (.odt): readable error', msg);
}

// --- CLI ------------------------------------------------------------------------------------------
function repo() {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'soul-art-'));
	const soul = path.join(root, 'soul');
	fs.cpSync(path.join(SOUL, '_template'), path.join(soul, '_template'), { recursive: true });
	fs.mkdirSync(path.join(soul, 'games'), { recursive: true });
	fs.writeFileSync(path.join(soul, 'games', 'demo.json'), JSON.stringify({ extends: 'cluster', app: 'demo', gameName: 'Demo', gameID: 'demo' }));
	fs.mkdirSync(path.join(root, 'apps', 'demo', 'src', 'game'), { recursive: true });
	const art = path.join(root, 'apps', 'demo', 'art', 'symbols');
	fs.mkdirSync(art, { recursive: true });
	const run = (...args) => {
		const r = spawnSync(process.execPath, [CLI, ...args], { env: { ...process.env, SOUL_ROOT: soul, NO_COLOR: '1' }, encoding: 'utf8' });
		return { code: r.status, out: r.stdout + r.stderr };
	};
	const put = (name, buf) => fs.writeFileSync(path.join(art, name), buf);
	const del = (name) => fs.rmSync(path.join(art, name));
	const app = (...p) => path.join(root, 'apps', 'demo', ...p);
	return { root, run, put, del, app };
}

console.log('\n# soul art: checks');
{
	const r0 = repo();
	let r = r0.run('art', 'demo');
	ok(r.code === 0 && /0 of 10 symbols painted/.test(r.out) && (r.out.match(/W_ART_MISSING/g) || []).length === 10, 'no art yet: every symbol listed as missing, exit 0', r.out);

	r0.put('H1.kra', kra(png(512, 512, disc(512, 512))));
	r0.put('H2.png', png(512, 400, disc(512, 400)));
	r0.put('L1.png', png(300, 300, solid, { alpha: false }));
	r0.put('L2.png', png(300, 300, solid));
	r0.put('L3.png', png(128, 128, disc(128, 128)));
	r0.put('h3.kra', kra(png(512, 512, disc(512, 512))));
	r0.put('H4.kra', kra(png(512, 512, disc(512, 512))));
	r0.put('H4.png', png(512, 512, disc(512, 512)));
	r0.put('Dragon.png', png(512, 512, disc(512, 512)));
	r0.put('W.kra', kra(null));
	r = r0.run('art', 'demo');
	ok(r.code === 1, 'art with errors exits 1', r.out);
	ok(/✓ H1\s+H1\.kra\s+512x512/.test(r.out), 'a clean .kra passes with its size', r.out);
	ok(/E_ART_NOT_SQUARE[\s\S]*512x400/.test(r.out), 'E_ART_NOT_SQUARE');
	ok(/E_ART_NO_ALPHA/.test(r.out), 'E_ART_NO_ALPHA (RGB without transparency)');
	ok(/W_ART_OPAQUE_CORNERS/.test(r.out), 'W_ART_OPAQUE_CORNERS (background layer left on)');
	ok(/W_ART_SMALL/.test(r.out), 'W_ART_SMALL');
	ok(/W_ART_NAME_CASE[\s\S]*rename the file to H3\.kra/.test(r.out), 'W_ART_NAME_CASE: h3.kra still used for H3, with a rename hint');
	ok(/W_ART_BOTH/.test(r.out), 'W_ART_BOTH: .kra wins over a stale .png export');
	ok(/W_ART_ORPHAN[\s\S]*Dragon\.png/.test(r.out), 'W_ART_ORPHAN for a file that is not a symbol');
	ok(/E_ART_READ[\s\S]*mergedimage/.test(r.out), 'E_ART_READ for a broken .kra');
	r = r0.run('art', 'demo', '--install');
	ok(r.code === 1 && !fs.existsSync(r0.app('src', 'game', 'symbolArt.ts')) && !fs.existsSync(r0.app('src', 'assets', 'symbols')), 'errors: --install writes nothing');

	console.log('\n# soul art --install');
	for (const f of ['H2.png', 'L1.png', 'W.kra']) r0.del(f);
	r = r0.run('art', 'demo');
	ok(r.code === 0 && /check only/.test(r.out) && !fs.existsSync(r0.app('src', 'game', 'symbolArt.ts')), 'without --install: checks only, writes nothing', r.out);
	r = r0.run('art', 'demo', '--install');
	const manifest = r0.app('src', 'game', 'symbolArt.ts');
	ok(r.code === 0 && fs.existsSync(manifest), '--install writes symbolArt.ts', r.out);
	const text = fs.existsSync(manifest) ? fs.readFileSync(manifest, 'utf8') : '';
	ok(/^\/\/ GENERATED by soul/.test(text) && /soul-body-sha256: [0-9a-f]{64}/.test(text), 'symbolArt.ts has the GENERATED header and body hash');
	ok(/'symbol\.H1': \{ type: 'sprite', src: new URL\('\.\.\/assets\/symbols\/H1\.png', import\.meta\.url\)\.href \}/.test(text), 'asset entries use the pixi-svelte sprite shape');
	ok(/symbolsWithoutArt: readonly string\[\] = \["H2","L1","L4","S","W"\]/.test(text), 'symbolsWithoutArt lists what still needs painting', text.match(/symbolsWithoutArt.*/)?.[0]);
	ok(!/Dragon/.test(text), 'orphans are not installed');
	const h1 = r0.app('src', 'assets', 'symbols', 'H1.png');
	ok(fs.existsSync(h1) && pngInfo(fs.readFileSync(h1)).width === 512, 'the .kra merged image is installed as H1.png');
	ok(fs.existsSync(r0.app('src', 'assets', 'symbols', 'H3.png')), 'h3.kra installs under the symbol name H3.png');
	ok(cornerAlpha(pngInfo(fs.readFileSync(r0.app('src', 'assets', 'symbols', 'H4.png')))).every((a) => a === 0), 'H4 comes from the .kra, not the .png');
	ok((fs.statSync(manifest).mode & 0o222) === 0 || process.platform === 'win32', 'generated files are read-only');

	r = r0.run('art', 'demo', '--install');
	ok(r.code === 0 && !/created|updated/.test(r.out) && /unchanged/.test(r.out), 'rerun with no change: everything unchanged', r.out);

	r0.put('H1.kra', kra(png(512, 512, (x, y) => (x + y < 300 ? [0, 1, 0, 1] : [0, 0, 0, 0]))));
	r = r0.run('art', 'demo', '--install');
	ok(/updated\s+apps\/demo\/src\/assets\/symbols\/H1\.png/.test(r.out) && /unchanged\s+apps\/demo\/src\/game\/symbolArt\.ts/.test(r.out), 'repainting one symbol updates only its PNG', r.out);

	fs.chmodSync(manifest, 0o644);
	fs.appendFileSync(manifest, "export const sneaky = 1;\n");
	r0.put('L1.png', png(512, 512, disc(512, 512)));
	r = r0.run('art', 'demo', '--install');
	ok(r.code === 2 && /edited by hand/.test(r.out), 'hand-edited symbolArt.ts is refused (exit 2)', r.out);
	r = r0.run('art', 'demo', '--install', '--force');
	ok(r.code === 0 && !/sneaky/.test(fs.readFileSync(manifest, 'utf8')) && /symbol\.L1/.test(fs.readFileSync(manifest, 'utf8')), '--force discards the hand edit and adds the new symbol', r.out);

	fs.chmodSync(manifest, 0o644);
	fs.writeFileSync(manifest, 'export default {};\n');
	r = r0.run('art', 'demo', '--install');
	ok(r.code === 2 && /not written by soul/.test(r.out), 'a symbolArt.ts soul did not write is refused', r.out);
	fs.rmSync(r0.root, { recursive: true, force: true });
}

console.log('\n# soul art: refusals');
{
	const r0 = repo();
	fs.writeFileSync(path.join(r0.root, 'soul', 'games', 'noapp.json'), JSON.stringify({ extends: 'cluster', gameName: 'No App', gameID: 'noapp' }));
	let r = r0.run('art', 'noapp');
	ok(r.code === 2 && /needs "app"/.test(r.out), 'a game without "app": refused (exit 2)', r.out);
	fs.writeFileSync(path.join(r0.root, 'soul', 'games', 'elsewhere.json'), JSON.stringify({ extends: 'cluster', app: 'elsewhere', gameName: 'Elsewhere', gameID: 'elsewhere' }));
	r = r0.run('art', 'elsewhere');
	ok(r.code === 2 && /not on this branch/.test(r.out), 'an app on another branch: refused with a hint', r.out);
	fs.writeFileSync(path.join(r0.root, 'soul', 'games', 'demo.json'), JSON.stringify({ extends: 'cluster', app: 'demo', gameName: 'Demo', gameID: '<fill in>' }));
	r = r0.run('art', 'demo');
	ok(r.code === 1 && /fix the game file first/.test(r.out), 'an invalid game file is fixed before art is checked', r.out);
	r = r0.run('art');
	ok(r.code === 2 && /usage: art/.test(r.out), 'no game named: usage (exit 2)');
	fs.rmSync(r0.root, { recursive: true, force: true });
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
