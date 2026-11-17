#!/usr/bin/env node
// SOUL.md, the master file, stays complete: every check code soul can raise and every command the CLI
// knows must appear in it. node soul/test/master.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SOUL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let passed = 0;
let failed = 0;
const ok = (cond, label, detail = '') => {
	if (cond) passed++;
	else failed++;
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${!cond && detail ? `\n      ${detail}` : ''}`);
};
const master = fs.readFileSync(path.join(SOUL, 'SOUL.md'), 'utf8');
const sources = ['cli.mjs', 'schema/validate.mjs', ...fs.readdirSync(path.join(SOUL, 'lib')).map((f) => `lib/${f}`)];
const codes = new Set();
for (const f of sources) for (const m of fs.readFileSync(path.join(SOUL, f), 'utf8').matchAll(/'([EW]_[A-Z0-9_]+)'/g)) codes.add(m[1]);
const missing = [...codes].filter((c) => !master.includes(`\`${c}\``)).sort();
ok(codes.size > 80 && !missing.length, `every check code (${codes.size}) is explained in SOUL.md`, `missing: ${missing.join(', ')}`);
const stale = [...master.matchAll(/`([EW]_[A-Z0-9_]+)`/g)].map((m) => m[1]).filter((c) => !codes.has(c) && !/_$/.test(c));
ok(!stale.length, 'SOUL.md names no code soul no longer raises', `stale: ${[...new Set(stale)].join(', ')}`);
const cli = fs.readFileSync(path.join(SOUL, 'cli.mjs'), 'utf8');
const commands = /const commands = \{([^}]+)\}/.exec(cli)[1].split(',').map((x) => x.split(':')[0].trim()).filter(Boolean);
const undocumented = commands.filter((c) => !new RegExp(`\\| \`${c}[ \`]`).test(master));
ok(commands.length >= 10 && !undocumented.length, `every command (${commands.length}) has a row in SOUL.md`, `missing: ${undocumented.join(', ')}`);
for (const a of master.matchAll(/\]\(#([a-z0-9-]+)\)/g)) {
	const want = a[1];
	const headings = [...master.matchAll(/^#{2,3} (.+)$/gm)].map((m) => m[1].toLowerCase().replace(/[^a-z0-9 -]/g, '').replace(/ /g, '-'));
	if (!headings.includes(want)) ok(false, `link #${want} goes to a heading`);
}
ok(true, 'every in-page link goes to a heading');
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
