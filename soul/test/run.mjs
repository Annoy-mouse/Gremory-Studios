#!/usr/bin/env node
// soul's test suite: node soul/test/run.mjs
// Every test runs the real CLI against a throwaway soul folder (SOUL_ROOT), so the real games/ and
// build/ are never touched.
//   1. each file in test/broken/ is a deliberately broken config; the error codes it lists must fire
//   2. every template is valid as the base of a minimal game
//   3. the new → fill in → validate → build → rebuild → hand edit → stale flow
//   4. a reskin (game extends game) inherits everything except gameID / gameName / app
//   5. the real games in soul/games are valid and their generated files are up to date
//   6. test/hooks.mjs (lib/build.mjs, resolveGame layers), test/ui.mjs (the soul/ui server) and
//      test/art.mjs (soul art: Krita/PNG symbol art), test/claude.mjs (the Claude Code hooks),
//      test/pack.mjs (AssetPack), test/audio.mjs (ffmpeg sprites),
//      test/elevenlabs.mjs (generating takes, against a mock API), test/ship.mjs (Stake readiness),
//      test/master.mjs (SOUL.md lists every command and check code),
//      test/assistant.mjs (Claude in the UI, against a mock API),
//      test/remove.mjs (deleting and restoring games)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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

function sandbox(games = {}) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'soul-test-'));
	fs.cpSync(path.join(SOUL, '_template'), path.join(root, '_template'), { recursive: true });
	fs.mkdirSync(path.join(root, 'games'));
	for (const [name, data] of Object.entries(games))
		fs.writeFileSync(path.join(root, 'games', `${name}.json`), typeof data === 'string' && data.startsWith('RAW:') ? data.slice(4) : JSON.stringify(data, null, '\t'));
	const run = (...args) => {
		const r = spawnSync(process.execPath, [CLI, ...args], { env: { ...process.env, SOUL_ROOT: root, NO_COLOR: '1' }, encoding: 'utf8' });
		return { code: r.status, out: r.stdout + r.stderr };
	};
	const file = (...p) => path.join(root, ...p);
	return { root, run, file };
}

// --- 1. broken configs ----------------------------------------------------------------------------
console.log('\n# Broken configs: each must raise the listed codes');
const brokenDir = path.join(SOUL, 'test', 'broken');
for (const f of fs.readdirSync(brokenDir).filter((x) => x.endsWith('.json')).sort()) {
	const fx = JSON.parse(fs.readFileSync(path.join(brokenDir, f), 'utf8'));
	const sb = sandbox(fx.games);
	const r = sb.run('validate', '--json');
	let results;
	try {
		results = JSON.parse(r.out);
	} catch {
		ok(false, f, `validate did not return JSON: ${r.out.slice(0, 300)}`);
		continue;
	}
	const errors = results.flatMap((x) => x.errors.map((e) => e.code));
	const warnings = results.flatMap((x) => x.warnings.map((e) => e.code));
	const missing = fx.expect.filter((c) => !(c.startsWith('W_') ? warnings : errors).includes(c));
	// "absent": codes that must not fire (for a rule that has an off switch)
	missing.push(...(fx.absent || []).filter((c) => [...errors, ...warnings].includes(c)).map((c) => `${c} (should not fire)`));
	const warnOnly = fx.expect.every((c) => c.startsWith('W_'));
	const exitRight = warnOnly ? r.code === 0 && errors.length === 0 : r.code === 1;
	const first = results.flatMap((x) => [...x.errors, ...x.warnings]).find((e) => fx.expect.includes(e.code));
	ok(!missing.length && exitRight, `${f.padEnd(36)} ${fx.expect.join(', ')}`, missing.length ? `missing ${missing.join(', ')}; got errors [${errors}] warnings [${warnings}]` : `exit ${r.code}; errors [${errors}]`);
	if (first && !missing.length) console.log(`      → ${first.path || '(top)'}: ${first.message}`);
	fs.rmSync(sb.root, { recursive: true, force: true });
}

// --- 2. every template works as a base ------------------------------------------------------------
console.log('\n# Templates: a game with nothing but gameName/gameID must be valid');
for (const t of fs.readdirSync(path.join(SOUL, '_template')).map((x) => x.replace(/\.json$/, '')).filter((t) => t !== 'base')) {
	const sb = sandbox({ g: { extends: t, gameName: 'Test', gameID: 'test_game' } });
	const r = sb.run('validate', '--json');
	const [res] = JSON.parse(r.out);
	ok(r.code === 0, `template ${t}`, JSON.stringify(res.errors));
	if (res.warnings.length) console.log(`      note: ${res.warnings.map((w) => `${w.code} ${w.path}`).join('; ')}`);
	const b = sb.run('build', 'g');
	ok(b.code === 0 && fs.existsSync(sb.file('build', 'g', 'config.ts')), `template ${t} builds`, b.out);
	fs.rmSync(sb.root, { recursive: true, force: true });
}

// --- 3. the authoring flow ------------------------------------------------------------------------
console.log('\n# Flow: new → fill in → validate → build → rebuild → hand edit → source change');
{
	const sb = sandbox();
	let r = sb.run('new', 'demo', '--from', 'lines');
	ok(r.code === 0 && fs.existsSync(sb.file('games', 'demo.json')), 'new scaffolds games/demo.json');
	ok(sb.run('new', 'demo', '--from', 'lines').code === 2, 'new refuses to overwrite an existing game');
	r = sb.run('validate', 'demo', '--json');
	ok(r.code === 1 && JSON.parse(r.out)[0].errors.every((e) => e.code === 'E_PLACEHOLDER'), 'untouched scaffold fails only on placeholders');
	const g = JSON.parse(fs.readFileSync(sb.file('games', 'demo.json'), 'utf8'));
	Object.assign(g, { gameName: 'Demo', gameID: 'demo', wincap: 10000, paytable: { H1: { 3: 10, 4: 25, 5: 50 } } });
	fs.writeFileSync(sb.file('games', 'demo.json'), JSON.stringify(g, null, '\t'));
	r = sb.run('validate', 'demo', '--strict');
	ok(r.code === 0, 'filled-in game validates (strict)', r.out);
	ok(sb.run('build', 'demo').code === 0, 'build writes the outputs');
	const ts = sb.file('build', 'demo', 'config.ts');
	const first = fs.readFileSync(ts, 'utf8');
	ok(first.startsWith('// GENERATED by soul. DO NOT EDIT THIS FILE.'), 'config.ts carries the generated header');
	ok(/"\/\/": \[\s+"GENERATED by soul/.test(fs.readFileSync(sb.file('build', 'demo', 'config_fe_demo.json'), 'utf8')), 'config_fe JSON carries the generated header');
	ok((fs.statSync(ts).mode & 0o222) === 0, 'generated files are read-only');
	r = sb.run('build', 'demo');
	ok(r.code === 0 && /unchanged.*config\.ts/.test(r.out) && fs.readFileSync(ts, 'utf8') === first, 'rebuilding is a no-op (byte-identical)');
	ok(first.includes("max_win: 10000") && first.includes("H1: { paytable: [{ '3': 10 }, { '4': 25 }, { '5': 50 }]"), 'values from the game file reach config.ts');
	ok(sb.run('check').code === 0, 'check passes on a fresh build');

	fs.chmodSync(ts, 0o644);
	fs.writeFileSync(ts, first.replace(/\n/g, '\r\n'));
	r = sb.run('check');
	ok(r.code === 0, 'CRLF line endings (git on Windows) are not an edit', r.out);
	ok(/unchanged.*config\.ts/.test(sb.run('build', 'demo').out), 'build leaves a CRLF copy alone');
	fs.writeFileSync(ts, first.replace(/\t/g, '  ').replace(/\{ '3': 10 \}/, "{ '3': 10.0 }"));
	ok(sb.run('check').code === 0, 'reformatting (spaces, 10 vs 10.0) is not an edit');
	fs.writeFileSync(ts, first.replace('max_win: 10000', 'max_win: 20000'));
	r = sb.run('check');
	ok(r.code === 1 && r.out.includes('HAND-EDITED'), 'check flags a hand edit');
	r = sb.run('build', 'demo');
	ok(r.code === 2 && fs.readFileSync(ts, 'utf8').includes('max_win: 20000'), 'build refuses to overwrite a hand edit and leaves it in place');
	ok(sb.run('build', 'demo', '--force').code === 0 && fs.readFileSync(ts, 'utf8') === first, 'build --force restores the generated file');

	g.wincap = 12000;
	fs.writeFileSync(sb.file('games', 'demo.json'), JSON.stringify(g, null, '\t'));
	r = sb.run('check');
	ok(r.code === 1 && r.out.includes('stale'), 'check flags a stale build after the game file changes');
	r = sb.run('build');
	ok(r.code === 0 && fs.readFileSync(ts, 'utf8').includes('max_win: 12000'), 'build picks up the change');

	r = sb.run('diff', 'demo', sb.file('build', 'demo', 'config_fe_demo.json'), '--strict');
	ok(r.code === 0 && r.out.includes('no differences'), 'diff: config_fe JSON parses back identical (strict, padding included)', r.out);
	r = sb.run('diff', 'demo', ts, '--strict');
	ok(r.code === 0 && r.out.includes('no differences'), 'diff: config.ts parses back identical (strict, padding included)', r.out);

	fs.writeFileSync(sb.file('games', 'demo.json'), JSON.stringify({ ...g, wincap: 15000 }, null, '\t'));
	r = sb.run('diff', 'demo', ts);
	ok(r.code === 1 && r.out.includes('betModes.base.max_win'), 'diff names the changed fields', r.out);

	fs.writeFileSync(sb.file('games', 'demo.json'), JSON.stringify({ ...g, paytable: { ZZ: { 3: 1 } } }, null, '\t'));
	const before = fs.readFileSync(ts, 'utf8');
	r = sb.run('build');
	ok(r.code === 1 && fs.readFileSync(ts, 'utf8') === before, 'build with errors writes nothing');
	fs.rmSync(sb.root, { recursive: true, force: true });
}

// --- 4. reskins ------------------------------------------------------------------------------------
console.log('\n# Reskin: a game extending a game');
{
	const sb = sandbox({
		parent: { extends: 'ways', app: 'parent-app', gameName: 'Parent', gameID: 'parent', wincap: 20000 },
		child: { extends: 'parent', gameName: 'Child', gameID: 'child' },
	});
	const r = sb.run('show', 'child');
	const resolved = JSON.parse(r.out.split('\n').slice(1).join('\n'));
	ok(resolved.wincap === 20000 && resolved.app === undefined && resolved.gameID === 'child', 'child inherits wincap but not app or gameID');
	ok(sb.run('validate', '--strict').code === 0, 'both games valid');
	fs.rmSync(sb.root, { recursive: true, force: true });
}

// --- 4b. released games ----------------------------------------------------------------------------
console.log('\n# Released: a live game is frozen, a reskin of it is not');
{
	const game = { extends: 'ways', gameName: 'Test', gameID: 'test_game', released: true };
	const sb = sandbox({ g: game, child: { extends: 'g', gameName: 'Child', gameID: 'child' } });
	ok(sb.run('build', 'g').code === 0, 'a released game builds the first time');
	ok(sb.run('build', 'g').code === 0, 'an unchanged rebuild is allowed');
	fs.writeFileSync(sb.file('games', 'g.json'), JSON.stringify({ ...game, wincap: 6000 }, null, '\t'));
	const r = sb.run('build', 'g');
	ok(r.code === 2 && /released/.test(r.out), 'a change to a released game is refused', r.out);
	ok(sb.run('build', 'g', '--force').code === 0, '--force rebuilds it');
	const shown = JSON.parse(sb.run('show', 'child').out.split('\n').slice(1).join('\n'));
	ok(shown.released === undefined, 'a reskin does not inherit released');
	fs.rmSync(sb.root, { recursive: true, force: true });
}

// --- 5. the real games ----------------------------------------------------------------------------
console.log('\n# The real games in soul/games');
{
	const run = (...args) => spawnSync(process.execPath, [CLI, ...args], { env: { ...process.env, NO_COLOR: '1' }, encoding: 'utf8' });
	// Warnings each real game is known to have, with the reason. Anything else fails, so a new
	// warning is noticed; when a game is fixed, take its line out.
	const KNOWN = {
		'soul-collector': ['W_BETMODE_MAXWIN_EXPOSURE'], // 250,000x max win, above the 100,000x non-critical limit
	};
	const v = run('validate', '--json');
	let res = [];
	try {
		res = JSON.parse(v.stdout);
	} catch {}
	ok(res.length > 0 && res.every((g) => g.errors.length === 0), 'every game in soul/games is valid', v.stdout.slice(0, 600));
	const unknown = res.flatMap((g) => g.warnings.filter((w) => !(KNOWN[g.game] || []).includes(w.code)).map((w) => `${g.game} ${w.code} ${w.path}`));
	ok(unknown.length === 0, 'the real games have no warnings beyond the known ones', unknown.join('\n      '));
	const c = run('check');
	ok(c.status === 0, 'every generated file matches its game file (check)', c.stdout);
}

// --- 6. units, the library hooks and the local UI server (their own files; counted here too) ------
for (const suite of ['units.mjs', 'hooks.mjs', 'ui.mjs', 'art.mjs', 'claude.mjs', 'pack.mjs', 'audio.mjs', 'elevenlabs.mjs', 'ship.mjs', 'master.mjs', 'assistant.mjs', 'remove.mjs']) {
	const r = spawnSync(process.execPath, [path.join(SOUL, 'test', suite)], { env: { ...process.env, NO_COLOR: '1' }, encoding: 'utf8' });
	const out = (r.stdout + r.stderr).replace(/\n\d+ passed, \d+ failed\s*$/, '');
	process.stdout.write(out.endsWith('\n') ? out : `${out}\n`);
	const m = /(\d+) passed, (\d+) failed\s*$/.exec(r.stdout);
	if (m) {
		passed += Number(m[1]);
		failed += Number(m[2]);
	}
	if (!m || (r.status !== 0 && Number(m?.[2]) === 0)) ok(false, `test/${suite} ran to the end`, `exit ${r.status}`);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
