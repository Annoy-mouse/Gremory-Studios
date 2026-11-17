// `soul ship`: get a game ready to upload to Stake Engine, and catch what would fail there first.
//
// Stake Engine takes uploads in its dashboard (Files page: the frontend build folder, and the math
// publish files), so soul doesn't upload. It checks and assembles:
//   ship/<game>/frontend/   the app's built site (apps/<app>/build), ready to drag into "frontend files"
//   ship/<game>/math/       index.json and only the files it names, ready to drag into "math files"
//   ship/<game>/SHIP.md     the report and the upload steps
//
// Math checks follow Stake's own upload verification (docs: "What format and files are required for
// math?"): index.json lists every mode with name, cost, events (.jsonl.zst) and weights (.csv); the
// payoutMultiplier of every simulation must match between the CSV and the books, or the upload fails.
// soul also computes each mode's real RTP and max win from the lookup table and holds them to the
// limits soul's validator applies to the declared values.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import readline from 'node:readline';
import { REPO_ROOT, rel } from './paths.mjs';
import { Refusal, checkStates } from './build.mjs';
import { toEngine } from './generate.mjs';
import { RTP_SPREAD, STUDIO_MAX_RTP, STUDIO_MIN_RTP } from './model.mjs';

export const shipDir = (game) => path.join(REPO_ROOT, 'ship', game.name);

export function mathCandidates(game) {
	const app = path.join(REPO_ROOT, 'apps', game.resolved.app);
	const id = game.resolved.gameID;
	return [path.join(app, 'math-sdk', 'games', id, 'library', 'publish_files'), path.join(app, 'math', id, 'library', 'publish_files')];
}

const walk = (dir) =>
	fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(dir, e.name)) : [path.join(dir, e.name)]));
const newest = (dir) => (fs.existsSync(dir) ? Math.max(0, ...walk(dir).map((f) => fs.statSync(f).mtimeMs)) : 0);
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** Read a lookup table: Map(id → payoutMultiplier), plus RTP and max win (as multiples of the bet). */
async function readTable(file, cost) {
	const payouts = new Map();
	let weight = 0n;
	let paid = 0n;
	let max = 0;
	let bad = 0;
	const rl = readline.createInterface({ input: fs.createReadStream(file), crlfDelay: Infinity });
	for await (const line of rl) {
		if (!line.trim()) continue;
		const parts = line.split(',');
		if (parts.length !== 3 || !parts.every((p) => /^\d+$/.test(p.trim()))) {
			bad++;
			continue;
		}
		const [id, w, pm] = parts.map((p) => BigInt(p.trim()));
		payouts.set(Number(id), Number(pm));
		weight += w;
		paid += w * pm;
		if (Number(pm) > max) max = Number(pm);
	}
	// payoutMultiplier is in hundredths of the base bet (1150 = 11.5x at cost 1); RTP is per unit spent
	const rtp = weight ? Number((paid * 1000000n) / weight) / 1e6 / 100 / cost : 0;
	return { payouts, rtp, maxWin: max / 100, bad, rows: payouts.size };
}

/** Stream the books and compare every payoutMultiplier with the table. */
async function checkBooks(file, payouts) {
	const input = fs.createReadStream(file).pipe(zlib.createZstdDecompress());
	const rl = readline.createInterface({ input, crlfDelay: Infinity });
	let lines = 0;
	const mismatches = [];
	let missing = 0;
	for await (const line of rl) {
		if (!line.trim()) continue;
		lines++;
		let book;
		try {
			book = JSON.parse(line);
		} catch {
			mismatches.push(`line ${lines}: not JSON`);
			continue;
		}
		const want = payouts.get(Number(book.id));
		if (want === undefined) missing++;
		else if (want !== book.payoutMultiplier && mismatches.length < 5) mismatches.push(`id ${book.id}: books ${book.payoutMultiplier}, table ${want}`);
	}
	return { lines, mismatches, missing };
}

/**
 * Check everything and plan the ship folder. Writes nothing.
 * Returns { errors, warnings, info: [lines], frontend, math, files: [{ from, to }] }
 */
export async function inspectShip(game, { mathDir, quick = false } = {}) {
	const app = game.resolved.app;
	if (!app) throw new Refusal(`${game.name}: "ship" needs "app" in games/${game.name}.json (the folder under apps/)`);
	const appDir = path.join(REPO_ROOT, 'apps', app);
	if (!fs.existsSync(appDir)) throw new Refusal(`${game.name}: ${rel(appDir)} is not on this branch (each game's app lives on its own branch)`);
	const errors = [];
	const warnings = [];
	const info = [];
	const err = (code, p, message) => errors.push({ code, path: p, message });
	const warn = (code, p, message) => warnings.push({ code, path: p, message });
	const files = [];
	const out = shipDir(game);

	// config: generated files current
	for (const { file, state } of checkStates(game).files) if (state !== 'ok') err('E_SHIP_CONFIG', rel(file), state);

	// frontend
	const build = path.join(appDir, 'build');
	const index = path.join(build, 'index.html');
	if (!fs.existsSync(index)) err('E_SHIP_NO_BUILD', rel(build), `no build yet: pnpm --filter ${app} build`);
	else {
		const built = fs.statSync(index).mtimeMs;
		const changed = Math.max(newest(path.join(appDir, 'src')), newest(path.join(appDir, 'static')));
		if (changed > built) warn('W_SHIP_BUILD_STALE', rel(build), `src/ or static/ changed after the last build; rebuild: pnpm --filter ${app} build`);
		const all = walk(build);
		const size = all.reduce((n, f) => n + fs.statSync(f).size, 0);
		info.push(`frontend: ${all.length} files, ${mb(size)} (${rel(build)})`);
		for (const f of all) files.push({ from: f, to: path.join(out, 'frontend', path.relative(build, f)) });
	}

	// math
	const dir = mathDir ? path.resolve(mathDir) : mathCandidates(game).find((d) => fs.existsSync(d));
	if (!dir || !fs.existsSync(dir)) {
		err('E_SHIP_NO_MATH', rel(mathCandidates(game)[0]), `no math publish_files found${mathDir ? ` at ${mathDir}` : ''}; run the math (and link it into the SDK), or pass --math <dir>`);
		return { errors, warnings, info, files, out };
	}
	const idxFile = path.join(dir, 'index.json');
	if (!fs.existsSync(idxFile)) {
		err('E_SHIP_INDEX', rel(idxFile), 'index.json is missing: Stake needs it to find the modes');
		return { errors, warnings, info, files, out };
	}
	let idx;
	try {
		idx = JSON.parse(fs.readFileSync(idxFile, 'utf8'));
	} catch (e) {
		err('E_SHIP_INDEX', rel(idxFile), e.message);
		return { errors, warnings, info, files, out };
	}
	const modes = Array.isArray(idx.modes) ? idx.modes : [];
	if (!modes.length) err('E_SHIP_INDEX', rel(idxFile), 'no "modes" array');
	files.push({ from: idxFile, to: path.join(out, 'math', 'index.json') });
	const engine = toEngine(game.resolved);
	const soulModes = engine.betModes || {};
	const named = new Set(['index.json']);
	const rtps = {};
	for (const m of modes) {
		const p = `index.json › ${m.name}`;
		for (const k of ['name', 'cost', 'events', 'weights']) if (m[k] == null) err('E_SHIP_INDEX', p, `"${k}" is missing`);
		const soul = soulModes[m.name];
		if (!soul) err('E_SHIP_MODES', p, `the math has mode "${m.name}" but soul's game file doesn't (bet mode names must match in the game, the replay window and the math)`);
		else if (Number(m.cost) !== Number(soul.cost)) err('E_SHIP_COST', p, `cost ${m.cost} in the math, ${soul.cost} in soul`);
		for (const k of ['events', 'weights']) {
			if (!m[k]) continue;
			named.add(m[k]);
			const f = path.join(dir, m[k]);
			if (!fs.existsSync(f)) err('E_SHIP_FILE', p, `${m[k]} is listed but missing`);
			else files.push({ from: f, to: path.join(out, 'math', m[k]) });
		}
		const weights = m.weights && path.join(dir, m.weights);
		if (!weights || !fs.existsSync(weights)) continue;
		const table = await readTable(weights, Number(m.cost) || 1);
		if (table.bad) err('E_SHIP_TABLE', `${m.weights}`, `${table.bad} row(s) aren't three unsigned integers (id, weight, payoutMultiplier)`);
		rtps[m.name] = table.rtp;
		info.push(`${m.name}: RTP ${(table.rtp * 100).toFixed(3)}%, max win ${table.maxWin.toLocaleString('en-US')}x, ${table.rows.toLocaleString('en-US')} simulations`);
		if (table.rtp < STUDIO_MIN_RTP || table.rtp > STUDIO_MAX_RTP) err('E_SHIP_RTP', m.weights, `the lookup table pays ${(table.rtp * 100).toFixed(3)}%: outside ${STUDIO_MIN_RTP * 100}–${STUDIO_MAX_RTP * 100}% (blocks approval)`);
		if (soul && Math.abs(table.rtp - (soul.rtp ?? engine.rtp)) > 0.0005)
			warn('W_SHIP_RTP_DECLARED', m.weights, `pays ${(table.rtp * 100).toFixed(3)}% but soul declares ${((soul.rtp ?? engine.rtp) * 100).toFixed(2)}%`);
		if (soul?.max_win != null && table.maxWin > soul.max_win) err('E_SHIP_MAXWIN', m.weights, `pays up to ${table.maxWin}x, above this mode's max_win ${soul.max_win}x`);
		const events = m.events && path.join(dir, m.events);
		if (quick || !events || !fs.existsSync(events)) continue;
		if (typeof zlib.createZstdDecompress !== 'function') {
			warn('W_SHIP_NO_ZSTD', m.events, 'this Node has no zstd support; books not compared with the table (Node 22.15+ has it)');
			continue;
		}
		try {
			const b = await checkBooks(events, table.payouts);
			if (b.mismatches.length) err('E_SHIP_PAYOUT_MISMATCH', m.events, `payoutMultiplier differs from ${m.weights} (Stake's upload check fails): ${b.mismatches.join('; ')}`);
			if (b.missing) err('E_SHIP_PAYOUT_MISMATCH', m.events, `${b.missing} book id(s) aren't in ${m.weights}`);
			if (b.lines !== table.rows) err('E_SHIP_PAYOUT_MISMATCH', m.events, `${b.lines} books but ${table.rows} table rows`);
		} catch (e) {
			err('E_SHIP_BOOKS', m.events, `could not read: ${e.message}`);
		}
	}
	for (const name of Object.keys(soulModes)) if (!modes.some((m) => m.name === name)) err('E_SHIP_MODES', `index.json`, `soul has mode "${name}" but the math doesn't`);
	const base = rtps.base;
	if (base != null) for (const [name, r] of Object.entries(rtps)) if (Math.abs(r - base) > RTP_SPREAD) err('E_SHIP_RTP_SPREAD', name, `RTP ${(r * 100).toFixed(3)}% is more than ${RTP_SPREAD * 100}% from base (${(base * 100).toFixed(3)}%)`);
	for (const f of fs.readdirSync(dir)) if (!named.has(f)) warn('W_SHIP_STALE', path.join(rel(dir), f), 'not named in index.json; left out of ship/ (delete it from publish_files so it never gets uploaded by mistake)');
	info.push(`math: ${modes.length} mode(s) from ${rel(dir)}`);
	return { errors, warnings, info, files, out };
}

export function renderReport(game, s) {
	const lines = [
		`# Ship: ${game.resolved.gameName} (${game.resolved.gameID})`,
		'',
		`Generated by \`node soul/cli.mjs ship ${game.name}\`. ${s.errors.length ? `**Not ready: ${s.errors.length} error(s).**` : 'All checks passed.'}`,
		'',
		...s.info.map((l) => `- ${l}`),
		'',
	];
	if (s.errors.length || s.warnings.length) {
		lines.push('| | Code | Where | What |', '|---|---|---|---|');
		for (const e of s.errors) lines.push(`| error | ${e.code} | ${e.path} | ${e.message.replace(/\|/g, '\\|')} |`);
		for (const w of s.warnings) lines.push(`| warning | ${w.code} | ${w.path} | ${w.message.replace(/\|/g, '\\|')} |`);
		lines.push('');
	}
	lines.push(
		'## Upload (Stake Engine dashboard)',
		'',
		'1. Open the game in Stake Engine and go to its **Files** page.',
		'2. Math: import everything in `math/` (index.json and the files it names).',
		'3. Frontend: import the whole `frontend/` folder.',
		'4. **Publish Game**, choosing what changed (math and/or front end).',
		'5. **Developer** page: Start game session, then Launch in New Tab, and play every bet mode once.',
		'',
	);
	return lines.join('\n');
}
