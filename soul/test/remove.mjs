#!/usr/bin/env node
// Deleting games, undoably: `soul delete` / `soul restore` and the UI's DELETE /api/games/<game>.
// node soul/test/remove.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SOUL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CLI = path.join(SOUL, 'cli.mjs');
let passed = 0;
let failed = 0;
const ok = (cond, label, detail = '') => {
	if (cond) passed++;
	else failed++;
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${!cond && detail ? `\n      ${String(detail).slice(0, 400)}` : ''}`);
};

function repo() {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'soul-rm-'));
	const soul = path.join(root, 'soul');
	for (const d of ['_template', 'schema']) fs.cpSync(path.join(SOUL, d), path.join(soul, d), { recursive: true });
	fs.mkdirSync(path.join(soul, 'games'));
	const put = (n, d) => fs.writeFileSync(path.join(soul, 'games', `${n}.json`), JSON.stringify(d));
	put('test', { extends: 'cluster', gameName: 'Test', gameID: 'test' });
	put('parent', { extends: 'ways', gameName: 'Parent', gameID: 'parent' });
	put('child', { extends: 'parent', gameName: 'Child', gameID: 'child' });
	put('live', { extends: 'cluster', gameName: 'Live', gameID: 'live', released: true });
	const run = (...args) => {
		const r = spawnSync(process.execPath, [CLI, ...args], { env: { ...process.env, SOUL_ROOT: soul, NO_COLOR: '1' }, encoding: 'utf8' });
		return { code: r.status, out: r.stdout + r.stderr };
	};
	const game = (n) => path.join(soul, 'games', `${n}.json`);
	return { root, soul, run, game };
}

console.log('\n# soul delete / restore');
{
	const r0 = repo();
	r0.run('build', 'test');
	let r = r0.run('delete', 'test');
	const trash = path.join(r0.soul, '.trash');
	const id = fs.existsSync(trash) ? fs.readdirSync(trash)[0] : '';
	ok(r.code === 0 && !fs.existsSync(r0.game('test')) && !fs.existsSync(path.join(r0.soul, 'build', 'test')), 'delete moves the game file and its build output away', r.out);
	ok(/^\d{8}T\d{6}-test$/.test(id) && fs.existsSync(path.join(trash, id, 'test.json')) && fs.existsSync(path.join(trash, id, 'build', 'config.ts')), 'into soul/.trash/<stamp>-test/', id);
	ok(/restore test/.test(r.out), 'says how to undo');
	r = r0.run('restore');
	ok(r.code === 0 && /test\s+\d{8}T/.test(r.out), 'restore with no name lists the trash', r.out);
	r = r0.run('restore', 'test');
	ok(r.code === 0 && fs.existsSync(r0.game('test')) && fs.existsSync(path.join(r0.soul, 'build', 'test', 'config.ts')) && !fs.readdirSync(trash).length, 'restore puts the file and build back and empties its trash entry', r.out);
	r = r0.run('check', 'test');
	ok(r.code === 0, 'the restored game checks clean', r.out);

	r = r0.run('delete', 'parent');
	ok(r.code === 2 && /child extends parent/.test(r.out) && fs.existsSync(r0.game('parent')), 'refused while another game extends it', r.out);
	r = r0.run('delete', 'live');
	ok(r.code === 2 && /released/.test(r.out) && fs.existsSync(r0.game('live')), 'a released game needs --force', r.out);
	r = r0.run('delete', 'live', '--force');
	ok(r.code === 0 && !fs.existsSync(r0.game('live')), '--force deletes a released game');
	r = r0.run('delete', 'nope');
	ok(r.code === 2 && /no game called "nope"/.test(r.out), 'an unknown game: refused');
	r = r0.run('restore', 'nope');
	ok(r.code === 2 && /nothing called "nope"/.test(r.out), 'restoring something not in the trash: refused');
	fs.writeFileSync(r0.game('live'), '{}');
	r = r0.run('restore', 'live');
	ok(r.code === 2 && /exists again/.test(r.out), 'restore never overwrites a game made since', r.out);
}

console.log('\n# the UI server');
{
	const r0 = repo();
	const child = spawn(process.execPath, [path.join(SOUL, 'ui', 'server.mjs'), '--port', '0'], { env: { ...process.env, SOUL_ROOT: r0.soul, NO_COLOR: '1' } });
	let log = '';
	const port = await new Promise((resolve, reject) => {
		child.stdout.on('data', (d) => {
			log += d;
			const m = /http:\/\/127\.0\.0\.1:(\d+)\//.exec(log);
			if (m) resolve(Number(m[1]));
		});
		child.on('exit', (c) => reject(new Error(`exited ${c}: ${log}`)));
	});
	const call = async (method, url, body, headers = {}) => {
		const res = await fetch(`http://127.0.0.1:${port}${url}`, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers }, body: body ? JSON.stringify(body) : undefined });
		return { status: res.status, json: await res.json().catch(() => null) };
	};
	let r = await call('DELETE', '/api/games/test', {});
	ok(r.status === 200 && r.json?.id && !fs.existsSync(r0.game('test')), 'DELETE /api/games/<game> moves it to the trash', JSON.stringify(r.json));
	r = await call('GET', '/api/trash');
	ok(r.json?.length === 1 && r.json[0].name === 'test', 'GET /api/trash lists it');
	r = await call('POST', '/api/trash/restore', { id: r.json[0].id });
	ok(r.status === 200 && fs.existsSync(r0.game('test')), 'POST /api/trash/restore brings it back');
	r = await call('DELETE', '/api/games/parent', {});
	ok(r.status === 409 && /child extends parent/.test(r.json?.error), 'refused while extended: 409 with the reason');
	r = await call('DELETE', '/api/games/live', {});
	ok(r.status === 409 && /released/.test(r.json?.error), 'released without force: 409');
	r = await call('DELETE', '/api/games/live', { force: true });
	ok(r.status === 200, 'released with force: deleted');
	r = await call('DELETE', '/api/games/test', {}, { Origin: 'http://evil.example' });
	ok(r.status === 403 && fs.existsSync(r0.game('test')), 'a delete from another site is refused');
	child.kill();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
