#!/usr/bin/env node
// `soul ship`: Stake Engine readiness + the upload folder. node soul/test/ship.mjs
// Builds a throwaway repo with a real (tiny) math output: index.json, CSV lookup tables and
// zstd-compressed books, then breaks them one way at a time.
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
if (typeof zlib.zstdCompressSync !== 'function') {
	console.log('SKIP  this Node has no zstd (needs 22.15+)\n\n0 passed, 0 failed');
	process.exit(0);
}

// base: 1x, 96% (half the rounds pay 1.92x). bonus: 100x cost, 96% (half pay 192x), max 300x.
const MODES = {
	base: { cost: 1, rows: [[1, 1, 0], [2, 1, 192]] },
	bonus: { cost: 100, rows: [[1, 1, 0], [2, 1, 19200]] },
};

function repo({ modes = MODES, extraMath = {}, index } = {}) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'soul-ship-'));
	const soul = path.join(root, 'soul');
	fs.cpSync(path.join(SOUL, '_template'), path.join(soul, '_template'), { recursive: true });
	fs.mkdirSync(path.join(soul, 'games'), { recursive: true });
	fs.writeFileSync(path.join(soul, 'games', 'demo.json'), JSON.stringify({
		extends: 'cluster', app: 'demo', gameName: 'Demo', gameID: 'demo', rtp: 0.96, wincap: 500,
		betModes: { bonus: { cost: 100, feature: false, buyBonus: true } },
	}));
	fs.mkdirSync(path.join(root, 'apps', 'demo', 'src', 'game'), { recursive: true });
	const pub = path.join(root, 'apps', 'demo', 'math-sdk', 'games', 'demo', 'library', 'publish_files');
	fs.mkdirSync(pub, { recursive: true });
	const entries = [];
	for (const [name, m] of Object.entries(modes)) {
		fs.writeFileSync(path.join(pub, `lookUpTable_${name}_0.csv`), m.rows.map((r) => r.join(',')).join('\n') + '\n');
		const books = (m.books || m.rows).map(([id, , pm]) => JSON.stringify({ id, events: [], payoutMultiplier: pm })).join('\n') + '\n';
		fs.writeFileSync(path.join(pub, `books_${name}.jsonl.zst`), zlib.zstdCompressSync(Buffer.from(books)));
		entries.push({ name, cost: m.indexCost ?? m.cost, events: `books_${name}.jsonl.zst`, weights: `lookUpTable_${name}_0.csv` });
	}
	fs.writeFileSync(path.join(pub, 'index.json'), JSON.stringify(index ?? { modes: entries }));
	for (const [f, c] of Object.entries(extraMath)) fs.writeFileSync(path.join(pub, f), c);
	const run = (...args) => {
		const r = spawnSync(process.execPath, [CLI, ...args], { env: { ...process.env, SOUL_ROOT: soul, NO_COLOR: '1' }, encoding: 'utf8' });
		return { code: r.status, out: r.stdout + r.stderr };
	};
	run('build', 'demo', '--install');
	const buildDir = path.join(root, 'apps', 'demo', 'build');
	const site = () => {
		fs.mkdirSync(path.join(buildDir, 'assets'), { recursive: true });
		fs.writeFileSync(path.join(buildDir, 'index.html'), '<!doctype html><title>demo</title>');
		fs.writeFileSync(path.join(buildDir, 'assets', 'a.js'), 'console.log(1)');
	};
	return { root, run, pub, site, ship: (...p) => path.join(root, 'ship', 'demo', ...p) };
}

console.log('\n# soul ship: ready');
{
	const r0 = repo({ extraMath: { 'lookUpTable_buy_3_scatter_0.csv': '1,1,0\n' } });
	r0.site();
	const r = r0.run('ship', 'demo');
	ok(r.code === 0 && /ready: ship\/demo\//.test(r.out), 'a consistent game ships (exit 0)', r.out);
	ok(/base: RTP 96\.000%, max win 1\.92x, 2 simulations/.test(r.out), 'real RTP and max win computed from the base table', r.out);
	ok(/bonus: RTP 96\.000%, max win 192x/.test(r.out), 'RTP of a 100x buy is per unit spent', r.out);
	ok(/W_SHIP_STALE[\s\S]*lookUpTable_buy_3_scatter_0\.csv/.test(r.out), 'files index.json does not name are flagged (stale mode names)');
	ok(fs.existsSync(r0.ship('frontend', 'index.html')) && fs.existsSync(r0.ship('frontend', 'assets', 'a.js')), 'frontend/ holds the build');
	ok(fs.existsSync(r0.ship('math', 'index.json')) && fs.existsSync(r0.ship('math', 'books_bonus.jsonl.zst')), 'math/ holds index.json and its files');
	ok(!fs.existsSync(r0.ship('math', 'lookUpTable_buy_3_scatter_0.csv')), 'stale files are left out of math/');
	ok(/Files\*\* page/.test(fs.readFileSync(r0.ship('SHIP.md'), 'utf8')), 'SHIP.md has the upload steps');
}

console.log('\n# soul ship: what Stake would reject');
{
	let r0 = repo();
	let r = r0.run('ship', 'demo');
	ok(r.code === 1 && /E_SHIP_NO_BUILD/.test(r.out) && fs.existsSync(r0.ship('SHIP.md')) && !fs.existsSync(r0.ship('math')), 'no build: exit 1, report written, nothing assembled', r.out);

	r0 = repo({ modes: { ...MODES, bonus: { ...MODES.bonus, books: [[1, 1, 0], [2, 1, 19300]] } } });
	r0.site();
	r = r0.run('ship', 'demo');
	ok(r.code === 1 && /E_SHIP_PAYOUT_MISMATCH[\s\S]*id 2: books 19300, table 19200/.test(r.out), 'a book whose payoutMultiplier differs from the table (the upload check)', r.out);
	r = r0.run('ship', 'demo', '--quick');
	ok(r.code === 0, '--quick skips the books comparison', r.out);

	r0 = repo({ modes: { base: MODES.base, bonus: { ...MODES.bonus, indexCost: 50 } } });
	r0.site();
	r = r0.run('ship', 'demo');
	ok(/E_SHIP_COST[\s\S]*cost 50 in the math, 100 in soul/.test(r.out), 'E_SHIP_COST: index.json cost differs from soul', r.out);

	r0 = repo({ modes: { base: MODES.base, super: MODES.bonus } });
	r0.site();
	r = r0.run('ship', 'demo');
	ok(/E_SHIP_MODES[\s\S]*"super"/.test(r.out) && /E_SHIP_MODES[\s\S]*"bonus" but the math doesn't/.test(r.out), 'E_SHIP_MODES both ways (renamed mode)', r.out);

	r0 = repo({ modes: { base: { cost: 1, rows: [[1, 1, 0], [2, 1, 200]] }, bonus: MODES.bonus } });
	r0.site();
	r = r0.run('ship', 'demo');
	ok(/E_SHIP_RTP[\s\S]*100\.000%/.test(r.out), 'E_SHIP_RTP: a table paying outside 96.0–96.7%', r.out);
	ok(/W_SHIP_RTP_DECLARED/.test(r.out), 'W_SHIP_RTP_DECLARED: real RTP differs from the declared one');

	r0 = repo({ modes: { base: MODES.base, bonus: { cost: 100, rows: [[1, 99, 0], [2, 1, 960000]] } } });
	r0.site();
	r = r0.run('ship', 'demo');
	ok(/E_SHIP_MAXWIN[\s\S]*9600x, above this mode's max_win 500x/.test(r.out), 'E_SHIP_MAXWIN: a table paying above max_win', r.out);

	r0 = repo({ index: { modes: [{ name: 'base', cost: 1, events: 'books_base.jsonl.zst', weights: 'nope.csv' }] } });
	r0.site();
	r = r0.run('ship', 'demo');
	ok(/E_SHIP_FILE[\s\S]*nope\.csv is listed but missing/.test(r.out), 'E_SHIP_FILE: index.json names a missing file', r.out);

	r0 = repo();
	r0.site();
	fs.rmSync(path.join(r0.pub, 'index.json'));
	r = r0.run('ship', 'demo');
	ok(/E_SHIP_INDEX/.test(r.out), 'E_SHIP_INDEX: no index.json', r.out);

	r0 = repo();
	r0.site();
	r = r0.run('ship', 'demo', '--math', path.join(r0.root, 'elsewhere'));
	ok(/E_SHIP_NO_MATH[\s\S]*elsewhere/.test(r.out), '--math to a folder that does not exist', r.out);

	r0 = repo();
	r0.site();
	fs.chmodSync(path.join(r0.root, 'apps', 'demo', 'src', 'game', 'config.ts'), 0o644);
	const cfg = path.join(r0.root, 'apps', 'demo', 'src', 'game', 'config.ts');
	fs.writeFileSync(cfg, fs.readFileSync(cfg, 'utf8').replace(/"Demo"|'Demo'/, "'Hand Edited'"));
	r = r0.run('ship', 'demo');
	ok(/E_SHIP_CONFIG[\s\S]*config\.ts/.test(r.out), 'E_SHIP_CONFIG: a hand-edited or stale config blocks shipping', r.out);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
