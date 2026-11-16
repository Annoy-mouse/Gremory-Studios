#!/usr/bin/env node
// Tests for the two library hooks the UI (soul/ui) relies on:
//   - lib/build.mjs: planBuild / checkStates, the CLI's build and check logic without the printing
//   - lib/load.mjs:  resolveGame(name, { data }) and the `layers` it returns
// Runs against a throwaway soul folder: node soul/test/hooks.mjs (run.mjs runs it too).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SOUL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

if (!process.env.SOUL_HOOKS_CHILD) {
	// re-run this file with SOUL_ROOT pointing at a sandbox, so lib/paths.mjs picks it up at import
	const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'soul-hooks-'));
	const root = path.join(repo, 'soul');
	fs.mkdirSync(path.join(root, 'games'), { recursive: true });
	fs.cpSync(path.join(SOUL, '_template'), path.join(root, '_template'), { recursive: true });
	fs.mkdirSync(path.join(repo, 'apps', 'demo-app', 'src', 'game'), { recursive: true });
	fs.writeFileSync(path.join(root, 'games', 'demo.json'), JSON.stringify({ extends: 'ways', app: 'demo-app', gameName: 'Demo', gameID: 'demo', wincap: 5000 }, null, '\t'));
	const r = spawnSync(process.execPath, [fileURLToPath(import.meta.url)], { env: { ...process.env, SOUL_ROOT: root, SOUL_HOOKS_CHILD: '1', NO_COLOR: '1' }, encoding: 'utf8' });
	process.stdout.write(r.stdout + r.stderr);
	fs.rmSync(repo, { recursive: true, force: true });
	process.exit(r.status ?? 1);
}

const { resolveGame } = await import('../lib/load.mjs');
const { planBuild, checkStates } = await import('../lib/build.mjs');
const { dirs } = await import('../lib/paths.mjs');
const CLI = path.join(SOUL, 'cli.mjs');
const cli = (...a) => spawnSync(process.execPath, [CLI, ...a], { env: process.env, encoding: 'utf8' });

let passed = 0;
let failed = 0;
const ok = (cond, label, detail = '') => {
	if (cond) passed++;
	else failed++;
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${!cond && detail ? `\n      ${detail}` : ''}`);
};

console.log('\n# Hooks: resolveGame layers and unsaved data');
const file = path.join(dirs.games, 'demo.json');
const before = fs.readFileSync(file, 'utf8');
{
	const g = resolveGame('demo');
	ok(JSON.stringify(g.layers.map((l) => l.label)) === JSON.stringify(['games/demo', 'ways', 'base']), 'layers list the game, then each file it inherits from', JSON.stringify(g.layers.map((l) => l.label)));
	ok(g.layers[0].data.wincap === 5000 && g.layers[1].data.winType === 'ways' && g.layers[1].data.gameID === undefined, 'layer data is what each file adds (own-only keys only on the game)');
	const u = resolveGame('demo', { data: { extends: 'ways', app: 'demo-app', gameName: 'Demo', gameID: 'demo', wincap: 7000 } });
	ok(u.resolved.wincap === 7000 && fs.readFileSync(file, 'utf8') === before, 'unsaved data replaces the file contents without touching the file');
	const fresh = resolveGame('not-saved-yet', { data: { extends: 'lines', gameName: 'X', gameID: 'x' } });
	ok(fresh.resolved.winType === 'lines', 'unsaved data works for a game with no file yet');
	let threw = false;
	try {
		resolveGame('not-saved-yet');
	} catch (e) {
		threw = e.code === 'E_FILE';
	}
	ok(threw, 'without data, a missing game file is still E_FILE');
}

console.log('\n# Hooks: planBuild and checkStates match the CLI');
{
	const g = resolveGame('demo');
	let steps = planBuild(g, { install: true });
	ok(steps.length === 3 && steps.every((s) => s.action === 'create'), 'planBuild before any build: three files to create', steps.map((s) => s.action).join(','));
	ok(!fs.existsSync(path.join(dirs.build, 'demo')), 'planBuild writes nothing');
	ok(checkStates(g).files.every((f) => f.state === 'missing: run the build'), 'checkStates: missing before the build');
	ok(cli('build', 'demo', '--install').status === 0, 'the CLI builds what planBuild described');
	steps = planBuild(g, { install: true });
	ok(steps.every((s) => s.action === 'unchanged'), 'after the build, planBuild says unchanged', steps.map((s) => s.action).join(','));
	const st = checkStates(g);
	ok(st.files.length === 3 && st.files.every((f) => f.state === 'ok'), 'checkStates: ok for both builds and the installed app config');
	fs.writeFileSync(file, before.replace('5000', '6000'));
	const changed = resolveGame('demo');
	ok(checkStates(changed).files.every((f) => f.state.startsWith('stale')), 'checkStates: stale after the game file changes (same words as check)');
	ok(planBuild(changed, { install: true }).every((s) => s.action === 'update'), 'planBuild: update after the change');
	fs.writeFileSync(file, before.replace('"wincap"', '"released": true,\n\t"wincap"').replace('5000', '6000'));
	const rel = resolveGame('demo');
	const frozen = planBuild(rel, {});
	ok(frozen.every((s) => s.action === 'refuse' && s.frozen), 'planBuild: a released game is frozen (refuse, marked frozen)');
	ok(planBuild(rel, { force: true }).every((s) => s.action === 'update'), 'planBuild: --force lets the released game change');
	ok(cli('check', 'demo').status === 1, 'the CLI check still fails on the stale build');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
