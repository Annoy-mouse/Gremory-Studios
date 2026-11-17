#!/usr/bin/env node
// Tests for the local UI server (soul/ui/server.mjs): every endpoint, against a throwaway repository
// (SOUL_ROOT = <tmp>/soul, so REPO_ROOT = <tmp>), with the real server process on a random port.
// node soul/test/ui.mjs (run.mjs runs it too).
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SOUL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = path.join(SOUL, 'ui', 'server.mjs');

let passed = 0;
let failed = 0;
const ok = (cond, label, detail = '') => {
	if (cond) passed++;
	else failed++;
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${!cond && detail ? `\n      ${String(detail).slice(0, 400)}` : ''}`);
};

// --- sandbox repository --------------------------------------------------------------------------------
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'soul-ui-'));
const root = path.join(repo, 'soul');
const games = path.join(root, 'games');
fs.mkdirSync(games, { recursive: true });
fs.cpSync(path.join(SOUL, '_template'), path.join(root, '_template'), { recursive: true });
fs.cpSync(path.join(SOUL, 'schema'), path.join(root, 'schema'), { recursive: true });
fs.mkdirSync(path.join(repo, 'apps', 'demo-app', 'src', 'game'), { recursive: true });
const writeGame = (name, data) => fs.writeFileSync(path.join(games, `${name}.json`), JSON.stringify(data, null, '\t'));
const demoPadding = { basegame: { weights: { H1: 2, H2: 3, L1: 5, L2: 5, W: 1 } }, freegame: { weights: { H1: 2, H2: 3, L1: 5, L2: 5, W: 1 }, seed: 2 } };
writeGame('demo', { extends: 'ways', app: 'demo-app', gameName: 'Demo', gameID: 'demo', wincap: 5000, paytable: { H1: { 3: 0.5, '4-5': 2 } }, paddingReels: demoPadding });
writeGame('live', { extends: 'lines', gameName: 'Live', gameID: 'live', released: true });
fs.writeFileSync(path.join(repo, 'outside.json'), '{}');

// --- server ------------------------------------------------------------------------------------------------
const child = spawn(process.execPath, [SERVER, '--port', '0'], { env: { ...process.env, SOUL_ROOT: root, NO_COLOR: '1' } });
let log = '';
const port = await new Promise((resolve, reject) => {
	const t = setTimeout(() => reject(new Error(`server did not start:\n${log}`)), 10000);
	child.stdout.on('data', (d) => {
		log += d;
		const m = /http:\/\/127\.0\.0\.1:(\d+)\//.exec(log);
		if (m) {
			clearTimeout(t);
			resolve(Number(m[1]));
		}
	});
	child.stderr.on('data', (d) => (log += d));
	child.on('exit', (c) => reject(new Error(`server exited ${c}:\n${log}`)));
});
const base = `http://127.0.0.1:${port}`;

async function call(method, url, body, headers = {}) {
	const res = await fetch(base + url, {
		method,
		headers: { ...(body === undefined ? {} : { 'Content-Type': 'application/json' }), ...headers },
		body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
	});
	const text = await res.text();
	let json;
	try {
		json = JSON.parse(text);
	} catch {}
	return { status: res.status, json, text, headers: res.headers };
}
const readGame = (name) => fs.readFileSync(path.join(games, `${name}.json`), 'utf8');

try {
	console.log('\n# UI server: pages and safety');
	{
		const r = await call('GET', '/');
		ok(r.status === 200 && r.text.includes('<main id="view"') && /script-src 'self'/.test(r.headers.get('content-security-policy')), 'GET / serves the page with a strict CSP');
		ok((await call('GET', '/app.js')).status === 200 && (await call('GET', '/style.css')).status === 200, 'serves app.js and style.css');
		const units = await call('GET', '/units.js');
		ok(units.status === 200 && /javascript/.test(units.headers.get('content-type')) && units.text === fs.readFileSync(path.join(SOUL, 'lib', 'units.mjs'), 'utf8'), 'serves soul\'s own lib/units.mjs as /units.js (page and validator share one format)');
		ok((await call('GET', '/../server.mjs')).status === 404 && (await call('GET', '/%2e%2e/server.mjs')).status === 404, 'no files outside soul/ui/public');
		const hostStatus = await new Promise((resolve) => http.get({ host: '127.0.0.1', port, path: '/api/games', headers: { Host: 'evil.example' } }, (res) => (res.resume(), resolve(res.statusCode))).on('error', () => resolve(0)));
		ok(hostStatus === 403, 'a request for another Host is refused (DNS rebinding)', hostStatus);
		ok((await call('PUT', '/api/games/demo', { data: {} }, { Origin: 'http://evil.example' })).status === 403, 'a write from another origin is refused');
		ok((await call('PUT', '/api/games/demo', JSON.stringify({ data: {} }), { 'Content-Type': 'text/plain' })).status === 415, 'a write that is not JSON is refused (no cross-site simple POSTs)');
		ok(readGame('demo').includes('"wincap": 5000'), 'refused writes left the game file alone');
		ok((await call('GET', '/api/nope')).status === 404 && (await call('DELETE', '/api/games/demo', {})).status === 405, 'unknown endpoints and methods are refused');
	}

	console.log('\n# UI server: games, schema, templates');
	{
		const r = await call('GET', '/api/games');
		const demo = r.json?.find((g) => g.name === 'demo');
		ok(r.status === 200 && demo && demo.extends === 'ways' && demo.chain.join(',') === 'ways,base' && demo.app === 'demo-app', 'GET /api/games: template chain and app', r.text);
		ok(demo && demo.check.ok === false && demo.check.files.every((f) => f.state === 'missing: run the build'), 'GET /api/games: check status per file (not built yet)', JSON.stringify(demo?.check));
		ok(r.json?.find((g) => g.name === 'live')?.released === true, 'GET /api/games: released flag');
		const sum = demo?.summary;
		ok(sum && sum.numReels === 5 && sum.winType === 'ways' && sum.symbols.length > 0 && sum.modes.some((m) => m.name === 'base' && m.cost === 1 && m.maxWin === sum.wincap && m.rtp === sum.rtp), 'GET /api/games: summary for the overview (grid, symbols, modes with defaults applied)', JSON.stringify(sum));
		ok(sum && (sum.art === null || (sum.art.painted === 0 && sum.art.total === sum.symbols.length)), 'GET /api/games: art status (nothing painted yet)', JSON.stringify(sum?.art));
		const s = await call('GET', '/api/schema');
		ok(s.status === 200 && s.json.properties?.betModes, 'GET /api/schema returns game.schema.json');
		const t = await call('GET', '/api/templates');
		ok(t.json.templates.some((x) => x.name === 'ways' && x.comment) && t.json.games.includes('demo'), 'GET /api/templates lists templates (with notes) and games');
	}

	console.log('\n# UI server: editor (inheritance, live validation, save)');
	{
		const g = await call('GET', '/api/games/demo');
		ok(g.json.origins.wincap === 'games/demo' && g.json.origins.winType === 'ways' && g.json.origins.rtp === 'base', 'GET /api/games/:name: where each value comes from', JSON.stringify(g.json.origins));
		ok(g.json.origins['betModes.base'] && g.json.parent.winType === 'ways' && g.json.own.wincap === 5000, 'GET /api/games/:name: own and inherited values');
		ok(JSON.stringify(g.json.paytableExpanded.H1) === JSON.stringify([[3, 0.5], [4, 2], [5, 2]]), 'paytable ranges like "4-5" come back expanded', JSON.stringify(g.json.paytableExpanded.H1));
		const bad = await call('POST', '/api/games/demo/validate', { data: { ...g.json.raw, gameID: '<fill in: id>', paytable: { H1: { 3: 1, '3-4': 2 } } } });
		const codes = bad.json.errors.map((e) => e.code);
		ok(bad.status === 200 && codes.includes('E_PLACEHOLDER') && codes.includes('E_PAYTABLE_COUNT'), 'POST validate: errors for unsaved edits, with their paths', codes.join(','));
		ok(bad.json.errors.find((e) => e.code === 'E_PAYTABLE_COUNT')?.path.startsWith('paytable.H1'), 'POST validate: the paytable error points at its row');
		ok(readGame('demo').includes('"wincap": 5000'), 'validating does not write the file');
		const dup = await call('POST', '/api/games/demo/validate', { data: { ...g.json.raw, gameID: 'live' } });
		ok(dup.json.errors.some((e) => e.code === 'E_DUPLICATE_GAMEID'), 'POST validate: cross-game checks (duplicate gameID) run too');
		const band = await call('POST', '/api/games/demo/validate', { data: { ...g.json.raw, rtp: 0.95, betModes: { base: { rtp: 0.95 } } } });
		const bandMsg = band.json.errors.find((e) => e.code === 'E_RTP_BAND')?.message || '';
		ok(/95\.0%/.test(bandMsg) && /96\.0%–96\.7%/.test(bandMsg) && !/0\.95/.test(bandMsg), 'POST validate: findings show RTP as a percent (95.0%), not 0.95', bandMsg);
		ok(g.json.resolved.rtp === 0.967 && typeof g.json.resolved.rtp === 'number', 'the API still carries the stored fraction (the page converts for display)');
		const put = await call('PUT', '/api/games/demo', { data: { ...g.json.raw, wincap: 8000, paytable: { H1: { 3: 0.5, '4-5': 2 }, H2: { '8-10': 1 } } } });
		const text = readGame('demo');
		ok(put.status === 200 && text.includes('"wincap": 8000') && text.includes('"8-10": 1') && text.startsWith('{\n\t"extends"'), 'PUT saves the game file in soul\'s JSON format', text);
		ok(!fs.existsSync(path.join(root, 'build')) && !fs.existsSync(path.join(repo, 'apps', 'demo-app', 'src', 'game', 'config.ts')), 'saving writes no generated file');
		ok((await call('PUT', '/api/games/..%2Fx', { data: {} })).status === 404 && (await call('PUT', '/api/games/Bad_Name', { data: {} })).status === 404, 'bad game names never reach the disk');
		ok((await call('PUT', '/api/games/missing', { data: {} })).status === 404, 'PUT does not create games (use New game)');
		ok((await call('PUT', '/api/games/demo', { data: [1] })).status === 400, 'PUT needs an object');
	}

	console.log('\n# UI server: build preview and confirm');
	{
		const p = await call('GET', '/api/games/demo/build?install=1');
		ok(p.status === 200 && p.json.steps.length === 3 && p.json.steps.every((s) => s.action === 'create'), 'GET build: preview lists every file and what would happen', p.text);
		ok(!fs.existsSync(path.join(root, 'build')), 'the preview writes nothing');
		ok((await call('POST', '/api/games/demo/build', { install: true })).status === 400, 'POST build without confirm is refused');
		const b = await call('POST', '/api/games/demo/build', { install: true, confirm: true });
		const installed = path.join(repo, 'apps', 'demo-app', 'src', 'game', 'config.ts');
		ok(b.status === 200 && b.json.code === 0 && b.json.command === 'node soul/cli.mjs build demo --install', 'POST build runs soul\'s own CLI', b.text);
		ok(fs.existsSync(installed) && fs.readFileSync(installed, 'utf8').startsWith('// GENERATED by soul'), 'the CLI wrote the generated files (soul\'s header)');
		ok(b.json.check.ok, 'after the build, check is ok');
		ok((await call('GET', '/api/games/demo/build?install=1')).json.steps.every((s) => s.action === 'unchanged'), 'a second preview: unchanged');

		ok((await call('POST', '/api/games/live/build', { confirm: true })).json.code === 0, 'a released game builds the first time');
		writeGame('live', { extends: 'lines', gameName: 'Live', gameID: 'live', released: true, wincap: 7000 });
		const lp = await call('GET', '/api/games/live/build');
		ok(lp.json.ok === false && lp.json.needsReleasedConfirm && lp.json.steps.every((s) => s.frozen), 'a changed released game: preview shows it frozen', lp.text);
		const f1 = await call('POST', '/api/games/live/build', { force: true, confirm: true });
		ok(f1.status === 409, '--force on a released game needs its own confirm');
		const f2 = await call('POST', '/api/games/live/build', { force: true, confirm: true, confirmReleased: true });
		ok(f2.status === 200 && f2.json.code === 0 && fs.readFileSync(path.join(root, 'build', 'live', 'config.ts'), 'utf8').includes('7000'), 'with both confirms, --force rebuilds it', f2.text);
		const noapp = await call('GET', '/api/games/live/build?install=1');
		ok(noapp.json.ok === false && noapp.json.errors[0]?.code === 'REFUSED', 'install without "app": refused in the preview');
	}

	console.log('\n# UI server: diff');
	{
		const a = await call('GET', '/api/games/demo/diff?against=app');
		ok(a.status === 200 && a.json.differences.length === 0, 'diff against the app config.ts: no differences after install', a.text);
		const fe = JSON.parse(fs.readFileSync(path.join(root, 'build', 'demo', 'config_fe_demo.json'), 'utf8'));
		delete fe['//'];
		fe.paddingReels.basegame = fe.paddingReels.basegame.map((strip) => [...strip].reverse());
		fe.numReels = 6;
		const mathDir = path.join(repo, 'apps', 'demo-app', 'math', 'demo', 'library', 'configs');
		fs.mkdirSync(mathDir, { recursive: true });
		fs.writeFileSync(path.join(mathDir, 'config_fe_demo.json'), JSON.stringify(fe));
		const list = await call('GET', '/api/math-configs');
		ok(list.json.includes('apps/demo-app/math/demo/library/configs/config_fe_demo.json'), 'GET math-configs finds the math SDK output', list.text);
		const d = await call('GET', `/api/games/demo/diff?file=${encodeURIComponent('apps/demo-app/math/demo/library/configs/config_fe_demo.json')}`);
		ok(d.json.differences.some((x) => x.path === 'numReels') && !d.json.differences.some((x) => x.path.startsWith('paddingReels')), 'diff vs math output: real differences listed', d.text);
		ok(d.json.expected.some((x) => x.path.startsWith('paddingReels.basegame')), 'diff vs math output: padding shown separately, as expected', JSON.stringify(d.json.expected));
		ok((await call('GET', `/api/games/demo/diff?file=${encodeURIComponent('../outside.json')}`)).status === 400, 'diff refuses files outside the repository');
		ok((await call('GET', `/api/games/demo/diff?file=${encodeURIComponent('soul/games/missing.json')}`)).status === 404, 'diff: a missing file is a 404');
	}

	console.log('\n# UI server: new game');
	{
		const n = await call('POST', '/api/new', { name: 'fresh', from: 'cluster', app: 'fresh-app' });
		ok(n.status === 200 && n.json.command === 'node soul/cli.mjs new fresh --from cluster --app fresh-app' && fs.existsSync(path.join(games, 'fresh.json')), 'POST new runs soul new', n.text);
		ok(JSON.stringify(n.json.placeholders) === JSON.stringify(['gameName', 'gameID']), 'POST new: lists only the placeholders to fill in', JSON.stringify(n.json.placeholders));
		ok(n.json.errors.every((e) => e.code === 'E_PLACEHOLDER'), 'the untouched scaffold fails only on its placeholders');
		const filled = { ...n.json.raw, gameName: 'Fresh', gameID: 'fresh' };
		const s = await call('PUT', '/api/games/fresh', { data: filled });
		ok(s.status === 200 && s.json.errors.length === 0, 'filling the placeholders gives a valid game', JSON.stringify(s.json.errors));
		ok((await call('POST', '/api/new', { name: 'fresh', from: 'cluster' })).status === 409, 'POST new will not overwrite a game');
		ok((await call('POST', '/api/new', { name: 'other', from: 'nope' })).status === 400, 'POST new: unknown template refused');
		ok((await call('POST', '/api/new', { name: 'reskin', from: 'demo' })).json.chain?.[0] === 'games/demo', 'POST new can start from a game (reskin)');
	}

	console.log('\n# UI server: check');
	{
		const c = await call('GET', '/api/games/demo/check');
		ok(c.status === 200 && c.json.ok && c.json.files.length === 3, 'GET check: per-file states');
	}
} catch (e) {
	ok(false, 'tests ran to the end', e.stack);
} finally {
	child.kill();
	fs.rmSync(repo, { recursive: true, force: true });
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
