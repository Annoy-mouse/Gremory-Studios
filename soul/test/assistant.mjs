#!/usr/bin/env node
// Claude in soul's UI (/api/claude) against a local mock of the Claude API. node soul/test/assistant.mjs
// The mock plays Claude's side from a script: read a game, propose a change that fails the checks, get
// the errors back, propose a valid one, then answer. Nothing reaches the real API.
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SOUL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = path.join(SOUL, 'ui', 'server.mjs');
const KEY = 'sk-ant-test-NEVER-PRINT-123';
let passed = 0;
let failed = 0;
const ok = (cond, label, detail = '') => {
	if (cond) passed++;
	else failed++;
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${!cond && detail ? `\n      ${String(detail).slice(0, 500)}` : ''}`);
};

// --- the mock Claude API: answers from `script`, records every request ------------------------------
const requests = [];
let script = [];
const api = http.createServer((req, res) => {
	let body = '';
	req.on('data', (c) => (body += c));
	req.on('end', () => {
		const json = JSON.parse(body || '{}');
		requests.push({ path: req.url, headers: req.headers, json });
		if (req.headers['x-api-key'] !== KEY) {
			res.writeHead(401, { 'content-type': 'application/json' });
			return res.end(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }));
		}
		const next = script.shift();
		const reply = typeof next === 'function' ? next(json) : next;
		res.writeHead(200, { 'content-type': 'application/json' });
		res.end(JSON.stringify({ id: `msg_${requests.length}`, type: 'message', role: 'assistant', model: json.model, ...reply }));
	});
});
await new Promise((r) => api.listen(0, '127.0.0.1', r));
const API = `http://127.0.0.1:${api.address().port}`;
const say = (text) => ({ content: [{ type: 'text', text }], stop_reason: 'end_turn' });
const use = (id, name, input) => ({ content: [{ type: 'tool_use', id, name, input }], stop_reason: 'tool_use' });

// --- a throwaway repo and soul's UI server on it --------------------------------------------------------
const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'soul-claude-'));
const root = path.join(repo, 'soul');
fs.mkdirSync(path.join(root, 'games'), { recursive: true });
for (const d of ['_template', 'schema']) fs.cpSync(path.join(SOUL, d), path.join(root, d), { recursive: true });
fs.copyFileSync(path.join(SOUL, 'SOUL.md'), path.join(root, 'SOUL.md'));
const gameFile = (n) => path.join(root, 'games', `${n}.json`);
const DEMO = { extends: 'cluster', gameName: 'Demo', gameID: 'demo' };
fs.writeFileSync(gameFile('demo'), JSON.stringify(DEMO, null, '\t'));

async function server(env) {
	const child = spawn(process.execPath, [SERVER, '--port', '0'], { env: { ...process.env, SOUL_ROOT: root, NO_COLOR: '1', ANTHROPIC_BASE_URL: API, ANTHROPIC_API_KEY: '', ...env } });
	let log = '';
	const port = await new Promise((resolve, reject) => {
		child.stdout.on('data', (d) => {
			log += d;
			const m = /http:\/\/127\.0\.0\.1:(\d+)\//.exec(log);
			if (m) resolve(Number(m[1]));
		});
		child.stderr.on('data', (d) => (log += d));
		child.on('exit', (c) => reject(new Error(`server exited ${c}: ${log}`)));
	});
	const call = async (method, url, body) => {
		const res = await fetch(`http://127.0.0.1:${port}${url}`, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
		const text = await res.text();
		let json;
		try {
			json = JSON.parse(text);
		} catch {}
		return { status: res.status, json, text };
	};
	return { call, stop: () => child.kill(), log: () => log };
}

console.log('\n# no key');
{
	const s = await server({});
	let r = await s.call('GET', '/api/claude');
	ok(r.json?.ready === false && r.json.model === 'claude-sonnet-5-5', 'GET /api/claude: not ready without a key, default model claude-sonnet-5-5', r.text);
	r = await s.call('POST', '/api/claude', { messages: [{ role: 'user', content: 'hi' }] });
	ok(r.status === 502 && /ANTHROPIC_API_KEY=<key> to \.env/.test(r.json?.error), 'asking without a key: says where the key goes', r.text);
	s.stop();
}

console.log('\n# a conversation that proposes a change');
const s = await server({ ANTHROPIC_API_KEY: KEY });
{
	let r = await s.call('GET', '/api/claude');
	ok(r.json?.ready === true && !r.text.includes(KEY), 'ready with a key; the key is never sent to the page');
	const BONUS = { ...DEMO, betModes: { bonus: { cost: 30, feature: false, buyBonus: true } } };
	script = [
		use('t1', 'show_game', { name: 'demo' }),
		use('t2', 'propose_change', { name: 'demo', data: { ...BONUS, rtp: 0.9 }, summary: 'too low' }),
		(req) => {
			const last = req.messages.at(-1).content[0];
			return last.is_error && /E_RTP_BAND/.test(last.content) ? use('t3', 'propose_change', { name: 'demo', data: BONUS, summary: 'Add a 30x bonus buy' }) : say('the error never came back');
		},
		say('I proposed a **30x** bonus buy for `Demo`. The math needs a matching mode.'),
	];
	const before = requests.length;
	r = await s.call('POST', '/api/claude', { messages: [{ role: 'user', content: 'Add a 30x bonus buy to Demo' }] });
	const reqs = requests.slice(before);
	ok(r.status === 200 && reqs.length === 4, 'four calls: read, rejected proposal, fixed proposal, answer', r.text);
	const first = reqs[0];
	ok(first.path === '/v1/messages' && first.headers['anthropic-version'] === '2023-06-01' && first.headers['x-api-key'] === KEY, 'POST /v1/messages with x-api-key and anthropic-version');
	ok(first.json.model === 'claude-sonnet-5-5' && first.json.max_tokens > 0 && first.json.temperature === undefined, 'model and max_tokens sent; sampling left at defaults');
	ok(/soul's master file/.test(first.json.system) && /Never say a change was saved/.test(first.json.system), 'system prompt carries the rules and SOUL.md');
	ok(['list_games', 'show_game', 'check_change', 'propose_change', 'propose_delete'].every((n) => first.json.tools.some((t) => t.name === n && t.input_schema)), 'the five tools are offered with input schemas');
	const shown = JSON.parse(reqs[1].json.messages.at(-1).content[0].content);
	ok(shown.name === 'demo' && shown.resolved?.numReels === 7 && Array.isArray(shown.warnings), 'show_game returns the file, what it resolves to, and its findings', JSON.stringify(shown).slice(0, 200));
	ok(r.json?.steps?.length === 3 && r.json.steps[1].error && !r.json.steps[2].error, 'steps reported: the rejected proposal is marked', JSON.stringify(r.json?.steps));
	const p = r.json?.proposals?.[0];
	ok(r.json?.proposals?.length === 1 && p.name === 'demo' && !p.create && p.changes.length === 1 && p.changes[0].key === 'betModes.bonus' && p.changes[0].before === null && /"cost":30/.test(p.changes[0].after), 'one proposal, with what changes', JSON.stringify(r.json?.proposals));
	ok(/30x/.test(r.json?.text), 'Claude\'s answer comes back');
	ok(JSON.stringify(JSON.parse(fs.readFileSync(gameFile('demo'), 'utf8'))) === JSON.stringify(DEMO), 'nothing is written until the person applies it');
	ok(r.json.messages.length === 8 && r.json.messages.at(-1).role === 'assistant', 'the whole conversation (with tool turns) comes back for the next message');

	r = await s.call('POST', '/api/claude/apply', { id: p.id });
	ok(r.status === 200 && JSON.parse(fs.readFileSync(gameFile('demo'), 'utf8')).betModes.bonus.cost === 30, 'Apply writes the proposed game file', r.text);
	r = await s.call('POST', '/api/claude/apply', { id: p.id });
	ok(r.status === 404, 'a proposal applies once');
	r = await s.call('POST', '/api/claude/apply', { id: 'p999' });
	ok(r.status === 404 && /ask Claude again/.test(r.json?.error), 'an unknown proposal: 404 with what to do');

	script = [use('n1', 'propose_change', { name: 'frost-paws', data: { extends: 'ways', gameName: 'Frost Paws', gameID: 'frost_paws' }, summary: 'New ways game' }), say('Proposed Frost Paws.')];
	r = await s.call('POST', '/api/claude', { messages: [{ role: 'user', content: 'Start Frost Paws from ways' }] });
	const np = r.json?.proposals?.[0];
	ok(np?.create === true && !fs.existsSync(gameFile('frost-paws')), 'a new game is a proposal too (create), not a file yet');
	r = await s.call('POST', '/api/claude/apply', { id: np?.id });
	ok(r.status === 200 && r.json?.created === true && fs.existsSync(gameFile('frost-paws')), 'Apply creates it');

	script = [use('d1', 'propose_delete', { name: 'frost-paws', summary: 'Not needed any more' }), say('Proposed deleting it.')];
	r = await s.call('POST', '/api/claude', { messages: [{ role: 'user', content: 'Delete Frost Paws' }] });
	const dp = r.json?.proposals?.[0];
	ok(dp?.remove === true && fs.existsSync(gameFile('frost-paws')), 'deleting is a proposal too: nothing removed until confirmed', JSON.stringify(r.json?.proposals));
	r = await s.call('POST', '/api/claude/apply', { id: dp?.id });
	ok(r.status === 200 && r.json?.deleted === 'frost-paws' && !fs.existsSync(gameFile('frost-paws')) && fs.readdirSync(path.join(root, '.trash')).some((d) => d.endsWith('-frost-paws')), 'confirming moves it to soul/.trash', JSON.stringify(r.json));

	script = [use('x1', 'propose_change', { name: '../evil', data: {}, summary: 'x' }), (req) => say(req.messages.at(-1).content[0].is_error ? 'refused' : 'accepted')];
	r = await s.call('POST', '/api/claude', { messages: [{ role: 'user', content: 'x' }] });
	ok(r.json?.text === 'refused' && !r.json.proposals.length, 'a bad file name is refused back to Claude');

	r = await s.call('POST', '/api/claude', { messages: [{ role: 'assistant', content: 'x' }] });
	ok(r.status === 400, 'a conversation must end with the person\'s message');
	ok(!s.log().includes(KEY), 'the key never appears in the server log');
}
s.stop();

console.log('\n# API errors');
{
	const bad = await server({ ANTHROPIC_API_KEY: 'wrong-key' });
	const r = await bad.call('POST', '/api/claude', { messages: [{ role: 'user', content: 'hi' }] });
	ok(r.status === 502 && /the API key was rejected \(invalid x-api-key\)/.test(r.json?.error) && !r.text.includes('wrong-key'), '401: a readable error, key not echoed', r.text);
	bad.stop();
}

api.close();
fs.rmSync(repo, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
