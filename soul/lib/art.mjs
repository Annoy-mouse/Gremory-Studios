// Symbol art: Krita (.kra) or PNG files painted per symbol → checked → installed for PixiJS.
//
//   apps/<app>/art/symbols/<SYMBOL>.kra | .png     what the artist saves (source, committed)
//   apps/<app>/src/assets/symbols/<SYMBOL>.png      what the game loads (written by `soul art --install`)
//   apps/<app>/src/game/symbolArt.ts               GENERATED asset map the app spreads into assets.ts
//
// The symbol names come from the game file, so art and config can't drift apart: a symbol with no
// art is listed, and a painted file with no matching symbol is flagged. No dependencies: a .kra is a
// zip with a full-size `mergedimage.png` inside, and PNG headers and pixels are read with node:zlib.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { REPO_ROOT, rel } from './paths.mjs';
import { sha256 } from './emit.mjs';
import { Refusal } from './build.mjs';

/** Limits, in pixels. Cells are square; 512 covers ~2x DPR at the engine's cell sizes. */
export const ART = { minSide: 256, maxSide: 2048, idealSide: 512 };

export const artPaths = (app) => {
	const root = path.join(REPO_ROOT, 'apps', app);
	return {
		app: root,
		source: path.join(root, 'art', 'symbols'),
		out: path.join(root, 'src', 'assets', 'symbols'),
		manifest: path.join(root, 'src', 'game', 'symbolArt.ts'),
	};
};

// --- .kra (zip) --------------------------------------------------------------------------------

/** The full-resolution flattened image Krita stores in every .kra. Throws with a readable message. */
export function kraMergedImage(buf, label = 'file') {
	const entries = zipEntries(buf, label);
	const mime = entries.get('mimetype');
	if (mime && zipRead(buf, mime, label).toString('latin1').trim() !== 'application/x-krita')
		throw new Error(`${label} is a zip but not a Krita document`);
	const merged = entries.get('mergedimage.png');
	if (!merged) throw new Error(`${label} has no mergedimage.png; re-save it from Krita (File > Save)`);
	return zipRead(buf, merged, label);
}

function zipEntries(buf, label) {
	// End of central directory: last 22..65557 bytes
	let eocd = -1;
	for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--)
		if (buf.readUInt32LE(i) === 0x06054b50) {
			eocd = i;
			break;
		}
	if (eocd < 0) throw new Error(`${label} is not a Krita file (not a zip archive)`);
	const count = buf.readUInt16LE(eocd + 10);
	let p = buf.readUInt32LE(eocd + 16);
	const out = new Map();
	for (let n = 0; n < count; n++) {
		if (buf.readUInt32LE(p) !== 0x02014b50) throw new Error(`${label}: damaged zip directory`);
		const method = buf.readUInt16LE(p + 10);
		const csize = buf.readUInt32LE(p + 20);
		const nameLen = buf.readUInt16LE(p + 28);
		const extraLen = buf.readUInt16LE(p + 30);
		const commentLen = buf.readUInt16LE(p + 32);
		const local = buf.readUInt32LE(p + 42);
		const name = buf.toString('utf8', p + 46, p + 46 + nameLen);
		out.set(name, { method, csize, local });
		p += 46 + nameLen + extraLen + commentLen;
	}
	return out;
}

function zipRead(buf, e, label) {
	if (buf.readUInt32LE(e.local) !== 0x04034b50) throw new Error(`${label}: damaged zip entry`);
	const start = e.local + 30 + buf.readUInt16LE(e.local + 26) + buf.readUInt16LE(e.local + 28);
	const data = buf.subarray(start, start + e.csize);
	if (e.method === 0) return Buffer.from(data);
	if (e.method === 8) return zlib.inflateRawSync(data);
	throw new Error(`${label}: unsupported zip compression (${e.method})`);
}

// --- PNG ---------------------------------------------------------------------------------------

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

/** { width, height, bitDepth, colorType, interlace, hasAlpha, chunks } or throws. */
export function pngInfo(buf, label = 'file') {
	if (buf.length < 33 || !buf.subarray(0, 8).equals(PNG_SIG)) throw new Error(`${label} is not a PNG`);
	const chunks = [];
	for (let p = 8; p + 8 <= buf.length; ) {
		const len = buf.readUInt32BE(p);
		const type = buf.toString('latin1', p + 4, p + 8);
		chunks.push({ type, data: buf.subarray(p + 8, p + 8 + len) });
		p += 12 + len;
		if (type === 'IEND') break;
	}
	const ihdr = chunks[0]?.type === 'IHDR' ? chunks[0].data : null;
	if (!ihdr) throw new Error(`${label}: PNG has no IHDR`);
	const colorType = ihdr[9];
	return {
		width: ihdr.readUInt32BE(0),
		height: ihdr.readUInt32BE(4),
		bitDepth: ihdr[8],
		colorType,
		interlace: ihdr[12],
		hasAlpha: colorType === 4 || colorType === 6 || chunks.some((c) => c.type === 'tRNS'),
		chunks,
	};
}

/**
 * Alpha of the four corner pixels (0..1), or null when the format isn't one we decode
 * (palette, interlaced, no alpha channel). Krita exports 8- or 16-bit RGBA / gray+alpha.
 */
export function cornerAlpha(info) {
	const { width: w, height: h, bitDepth, colorType, interlace, chunks } = info;
	if (interlace || ![4, 6].includes(colorType) || ![8, 16].includes(bitDepth)) return null;
	const channels = colorType === 6 ? 4 : 2;
	const bpp = (channels * bitDepth) / 8;
	const stride = w * bpp;
	const raw = zlib.inflateSync(Buffer.concat(chunks.filter((c) => c.type === 'IDAT').map((c) => c.data)));
	const rows = [0, h - 1];
	const need = new Map(); // decode rows 0..h-1 only as far as needed: unfiltering is sequential
	let prev = Buffer.alloc(stride);
	for (let y = 0; y < h; y++) {
		const f = raw[y * (stride + 1)];
		const line = Buffer.from(raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)));
		for (let x = 0; x < stride; x++) {
			const a = x >= bpp ? line[x - bpp] : 0;
			const b = prev[x];
			const c = x >= bpp ? prev[x - bpp] : 0;
			if (f === 1) line[x] = (line[x] + a) & 255;
			else if (f === 2) line[x] = (line[x] + b) & 255;
			else if (f === 3) line[x] = (line[x] + ((a + b) >> 1)) & 255;
			else if (f === 4) {
				const pa = Math.abs(b - c), pb = Math.abs(a - c), pc = Math.abs(a + b - 2 * c);
				line[x] = (line[x] + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
			}
		}
		if (rows.includes(y)) need.set(y, line);
		prev = line;
	}
	const max = bitDepth === 16 ? 65535 : 255;
	const alphaAt = (x, y) => {
		const line = need.get(y);
		const o = x * bpp + (channels - 1) * (bitDepth / 8);
		return (bitDepth === 16 ? line.readUInt16BE(o) : line[o]) / max;
	};
	return [alphaAt(0, 0), alphaAt(w - 1, 0), alphaAt(0, h - 1), alphaAt(w - 1, h - 1)];
}

// --- planning ----------------------------------------------------------------------------------

/**
 * Look at one game's symbol art. Writes nothing.
 * Returns { app, paths, symbols: [{ symbol, source, png, info, errors, warnings }], missing, orphans, findings }
 */
export function inspectArt(game) {
	const app = game.resolved.app;
	if (!app) throw new Refusal(`${game.name}: "art" needs "app" in games/${game.name}.json (the folder under apps/)`);
	const paths = artPaths(app);
	if (!fs.existsSync(paths.app)) throw new Refusal(`${game.name}: ${rel(paths.app)} is not on this branch (each game's app lives on its own branch)`);
	const symbols = Object.keys(game.resolved.symbols || {});
	const files = fs.existsSync(paths.source) ? fs.readdirSync(paths.source).filter((f) => /\.(kra|png)$/i.test(f)) : [];
	const byStem = new Map();
	for (const f of files) {
		const stem = f.replace(/\.(kra|png)$/i, '');
		(byStem.get(stem) || byStem.set(stem, []).get(stem)).push(f);
	}
	const out = { app, paths, symbols: [], missing: [], orphans: [], errors: [], warnings: [] };
	const used = new Set();
	for (const symbol of symbols) {
		let stem = byStem.has(symbol) ? symbol : [...byStem.keys()].find((s) => s.toLowerCase() === symbol.toLowerCase());
		if (!stem) {
			out.missing.push(symbol);
			continue;
		}
		used.add(stem);
		const entry = { symbol, errors: [], warnings: [] };
		const add = (list, code, message) => list.push({ code, path: `art/symbols/${entry.source ?? symbol}`, message });
		const choices = byStem.get(stem);
		const kra = choices.find((f) => /\.kra$/i.test(f));
		entry.source = kra || choices[0];
		if (stem !== symbol) add(entry.warnings, 'W_ART_NAME_CASE', `named "${stem}" but the symbol is "${symbol}"; rename the file to ${symbol}${path.extname(entry.source)}`);
		if (kra && choices.length > 1) add(entry.warnings, 'W_ART_BOTH', `both ${choices.join(' and ')} exist; using the .kra (delete the .png export to silence this)`);
		try {
			const buf = fs.readFileSync(path.join(paths.source, entry.source));
			entry.png = kra ? kraMergedImage(buf, entry.source) : buf;
			entry.info = pngInfo(entry.png, entry.source);
		} catch (e) {
			add(entry.errors, 'E_ART_READ', e.message);
			out.symbols.push(entry);
			continue;
		}
		const { width: w, height: h } = entry.info;
		if (w !== h) add(entry.errors, 'E_ART_NOT_SQUARE', `${w}x${h}: symbol canvases must be square so every symbol sits in its cell the same way (Image > Resize Canvas in Krita)`);
		if (!entry.info.hasAlpha) add(entry.errors, 'E_ART_NO_ALPHA', 'no transparency: the background must be transparent (in Krita, hide or delete the background layer and save again)');
		else {
			let corners = null;
			try {
				corners = cornerAlpha(entry.info);
			} catch (e) {
				add(entry.warnings, 'W_ART_UNREADABLE', `could not decode pixels to check the background (${e.message})`);
			}
			if (corners && corners.every((a) => a > 0.5)) add(entry.warnings, 'W_ART_OPAQUE_CORNERS', 'all four corners are painted: is the background layer still visible? Symbols should sit on transparency');
		}
		if (Math.max(w, h) < ART.minSide) add(entry.warnings, 'W_ART_SMALL', `${w}x${h} is under ${ART.minSide}px and will look soft on high-DPI screens; paint at ${ART.idealSide}px or more`);
		if (Math.max(w, h) > ART.maxSide) add(entry.warnings, 'W_ART_LARGE', `${w}x${h} is over ${ART.maxSide}px: costly texture memory on phones; ${ART.idealSide}–1024px is plenty for a cell`);
		out.symbols.push(entry);
	}
	for (const [stem, fs_] of byStem) if (!used.has(stem)) out.orphans.push(...fs_);
	out.errors = out.symbols.flatMap((s) => s.errors);
	out.warnings = [
		...out.symbols.flatMap((s) => s.warnings),
		...out.missing.map((s) => ({ code: 'W_ART_MISSING', path: `art/symbols/${s}.kra`, message: `no art for symbol ${s} yet; the app keeps its placeholder` })),
		...out.orphans.map((f) => ({ code: 'W_ART_ORPHAN', path: `art/symbols/${f}`, message: `not a symbol of ${game.name} (symbols: ${symbols.join(', ')})` })),
	];
	return out;
}

const MANIFEST_RE = /soul-body-sha256: ([0-9a-f]{64})/;

export function renderManifest(game, art) {
	const ready = art.symbols.filter((s) => s.png && !s.errors.length).map((s) => s.symbol);
	const body = [
		`/** PixiJS assets for each symbol's painted art. Spread into the app's assets.ts: { ...symbolArt, ... } */`,
		'export const symbolArt = {',
		...ready.map((s) => `\t'symbol.${s}': { type: 'sprite', src: new URL('../assets/symbols/${s}.png', import.meta.url).href },`),
		'} as const;',
		'',
		'/** Symbols with no art yet: draw the placeholder for these. */',
		`export const symbolsWithoutArt: readonly string[] = ${JSON.stringify(Object.keys(game.resolved.symbols || {}).filter((s) => !ready.includes(s)))};`,
		'',
		'/** The asset key for a symbol, or undefined if it has no art yet. */',
		'export const symbolArtKey = (symbol: string) =>',
		'\t(`symbol.${symbol}` in symbolArt ? (`symbol.${symbol}` as keyof typeof symbolArt) : undefined);',
		'',
		'export default symbolArt;',
		'',
	].join('\n');
	return [
		`// GENERATED by soul from apps/${art.app}/art/symbols and soul/games/${game.name}.json. DO NOT EDIT THIS FILE.`,
		`// Repaint in Krita, then: node soul/cli.mjs art ${game.name} --install`,
		`// soul-body-sha256: ${sha256(body)}`,
		body,
	].join('\n');
}

/** Every write `art --install` would make: [{ file, content, action, why? }]. Writes nothing. */
export function planArt(game, art, { force = false } = {}) {
	const steps = [];
	for (const s of art.symbols) {
		if (!s.png || s.errors.length) continue;
		const file = path.join(art.paths.out, `${s.symbol}.png`);
		const same = fs.existsSync(file) && fs.readFileSync(file).equals(s.png);
		steps.push({ file, content: s.png, action: same ? 'unchanged' : fs.existsSync(file) ? 'update' : 'create' });
	}
	const content = renderManifest(game, art);
	const file = art.paths.manifest;
	if (!fs.existsSync(file)) steps.push({ file, content, action: 'create' });
	else {
		const text = fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
		const m = MANIFEST_RE.exec(text);
		const bodyNow = m ? text.slice(text.indexOf('\n', m.index) + 1) : null;
		if (text === content) steps.push({ file, content, action: 'unchanged' });
		else if (!m || !text.includes('GENERATED by soul')) steps.push({ file, content, action: force ? 'overwrite' : 'refuse', why: `${rel(file)} was not written by soul; remove it or use --force` });
		else if (sha256(bodyNow) !== m[1] && !force) steps.push({ file, content, action: 'refuse', why: `${rel(file)} was edited by hand; repaint or rename the art instead, then rerun (or --force to discard the edit)` });
		else steps.push({ file, content, action: 'update' });
	}
	return steps;
}
