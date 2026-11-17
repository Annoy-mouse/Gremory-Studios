#!/usr/bin/env node
// `soul audio --generate` (ElevenLabs) against a local mock of the API. node soul/test/elevenlabs.mjs
// Needs ffmpeg (the mock answers with real MP3s so the takes can go into a sprite); skipped otherwise.
import fs from 'node:fs';
import os from 'node:os';
import http from 'node:http';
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
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${label}${!cond && detail ? `\n      ${detail}` : ''}`);
};
if (spawnSync('ffmpeg', ['-version']).error) {
	console.log('SKIP  ffmpeg not on PATH\n\n0 passed, 0 failed');
	process.exit(0);
}

const KEY = 'sk_test_DO_NOT_PRINT_0123456789';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'soul-11l-'));
const mp3 = (secs) => {
	const f = path.join(tmp, `tone${secs}.mp3`);
	if (!fs.existsSync(f)) spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 'lavfi', '-i', `sine=f=500:d=${secs}`, f]);
	return fs.readFileSync(f);
};

// --- the mock API -----------------------------------------------------------------------------------
const requests = [];
const server = http.createServer((req, res) => {
	let body = '';
	req.on('data', (c) => (body += c));
	req.on('end', () => {
		const url = new URL(req.url, 'http://x');
		const json = body ? JSON.parse(body) : {};
		requests.push({ method: req.method, path: url.pathname, query: Object.fromEntries(url.searchParams), key: req.headers['xi-api-key'], json });
		if (req.headers['xi-api-key'] !== KEY) {
			res.writeHead(401, { 'Content-Type': 'application/json' });
			return res.end(JSON.stringify({ detail: { status: 'invalid_api_key', message: 'Invalid API key' } }));
		}
		if (json.text === 'FAIL 422' || json.prompt === 'FAIL 422') {
			res.writeHead(422, { 'Content-Type': 'application/json' });
			return res.end(JSON.stringify({ detail: [{ msg: 'duration_seconds must be <= 30' }] }));
		}
		if (url.pathname === '/v1/sound-generation') {
			res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
			return res.end(mp3(json.duration_seconds ?? 1));
		}
		if (url.pathname === '/v1/music') {
			res.writeHead(200, { 'Content-Type': 'audio/mpeg' });
			return res.end(mp3((json.music_length_ms ?? 3000) / 1000));
		}
		res.writeHead(404);
		res.end();
	});
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const API = `http://127.0.0.1:${server.address().port}`;

function repo() {
	const root = fs.mkdtempSync(path.join(tmp, 'repo-'));
	const soul = path.join(root, 'soul');
	fs.cpSync(path.join(SOUL, '_template'), path.join(soul, '_template'), { recursive: true });
	fs.mkdirSync(path.join(soul, 'games'), { recursive: true });
	fs.writeFileSync(path.join(soul, 'games', 'demo.json'), JSON.stringify({ extends: 'cluster', app: 'demo', gameName: 'Demo', gameID: 'demo' }));
	const app = (...p) => path.join(root, 'apps', 'demo', ...p);
	fs.mkdirSync(app('src', 'game'), { recursive: true });
	fs.writeFileSync(app('src', 'game', 'sound.ts'), "export type MusicName = 'bgm_main';\nexport type SoundEffectName = 'sfx_coin' | 'sfx_win';\n");
	fs.mkdirSync(app('audio'), { recursive: true });
	const list = (sounds) => fs.writeFileSync(app('audio', 'soundlist.json'), JSON.stringify({ sounds }));
	// spawn (not spawnSync): the mock server runs in this process and must keep answering
	const run = (env, ...args) =>
		new Promise((resolve) => {
			const child = spawn(process.execPath, [CLI, ...args], { env: { ...process.env, SOUL_ROOT: soul, NO_COLOR: '1', ELEVENLABS_API_URL: API, ELEVENLABS_API_KEY: '', ...env } });
			let out = '';
			child.stdout.on('data', (d) => (out += d));
			child.stderr.on('data', (d) => (out += d));
			child.on('close', (code) => resolve({ code, out }));
		});
	return { root, app, list, run };
}
const GOOD = { ELEVENLABS_API_KEY: KEY };

console.log('\n# soul audio --generate: setup');
{
	const r0 = repo();
	r0.list({ sfx_coin: { generate: { prompt: 'bright coin chime' } } });
	let r = await r0.run({}, 'audio', 'demo', '--generate');
	ok(r.code === 2 && /ELEVENLABS_API_KEY=<your key> to \.env/.test(r.out), 'no key: refused, says where to put it', r.out);
	fs.writeFileSync(path.join(r0.root, '.env'), `OTHER=1\nELEVENLABS_API_KEY="${KEY}"\n`);
	r = await r0.run({}, 'audio', 'demo', '--generate', '--only', 'sfx_coin');
	ok(r.code === 0 && requests.at(-1).key === KEY, 'the key is read from the repo\'s .env', r.out);
	r = await r0.run({ ELEVENLABS_API_KEY: 'wrong' }, 'audio', 'demo', '--generate', '--again', '--only', 'sfx_coin');
	ok(r.code === 1 && /the API key was rejected \(Invalid API key\)/.test(r.out), '401: a readable error', r.out);
	ok(!r.out.includes('wrong') && !r.out.includes(KEY), 'the key never appears in the output');
	r0.list({ sfx_coin: { generate: { prompt: '', kind: 'speech', duration: 99, takes: 20, influence: 2, voice: 'x' } } });
	r = await r0.run(GOOD, 'audio', 'demo', '--generate');
	ok(r.code === 1 && (r.out.match(/E_AUDIO_GENERATE/g) || []).length >= 5, 'a bad "generate" block: each problem listed, nothing requested', r.out);
}

console.log('\n# soul audio --generate: sound effects');
{
	const r0 = repo();
	r0.list({ sfx_coin: { volume: 0.8, generate: { prompt: 'bright coin chime, casino slot', duration: 1.5, influence: 0.6 } }, sfx_win: { loop: true, generate: { prompt: 'sparkly win loop', takes: 2 } } });
	const before = requests.length;
	let r = await r0.run(GOOD, 'audio', 'demo', '--generate');
	const reqs = requests.slice(before);
	ok(r.code === 0 && reqs.length === 6, 'default 4 takes for sfx_coin + 2 for sfx_win = 6 requests', r.out);
	const coin = reqs[0];
	ok(coin.method === 'POST' && coin.path === '/v1/sound-generation' && coin.query.output_format === 'mp3_44100_128', 'POST /v1/sound-generation?output_format=mp3_44100_128');
	ok(JSON.stringify(coin.json) === JSON.stringify({ text: 'bright coin chime, casino slot', model_id: 'eleven_text_to_sound_v2', duration_seconds: 1.5, prompt_influence: 0.6 }), 'request body: text, model, duration_seconds, prompt_influence', JSON.stringify(coin.json));
	ok(reqs[4].json.loop === true && reqs[4].json.duration_seconds === undefined, 'a looping sound asks for a seamless loop; no duration = the model picks', JSON.stringify(reqs[4].json));
	const gen = fs.readdirSync(r0.app('audio', 'generated')).sort();
	ok(JSON.stringify(gen) === JSON.stringify(['sfx_coin.json', 'sfx_coin_#1.mp3', 'sfx_coin_#2.mp3', 'sfx_coin_#3.mp3', 'sfx_coin_#4.mp3', 'sfx_win.json', 'sfx_win_#1.mp3', 'sfx_win_#2.mp3']), 'takes saved as audio/generated/<name>_#N.mp3 with a log', gen.join(' '));
	const log = JSON.parse(fs.readFileSync(r0.app('audio', 'generated', 'sfx_coin.json'), 'utf8'));
	ok(log.takes.length === 4 && log.takes[0].settings.prompt === 'bright coin chime, casino slot', 'the log records each take\'s prompt and settings');

	r = await r0.run(GOOD, 'audio', 'demo', '--generate');
	ok(r.code === 0 && /nothing to generate/.test(r.out) && requests.length === before + 6, 'rerun: takes exist for these settings, no new requests (no credits spent)', r.out);
	r = await r0.run(GOOD, 'audio', 'demo', '--generate', '--again', '--only', 'sfx_win');
	ok(r.code === 0 && fs.existsSync(r0.app('audio', 'generated', 'sfx_win_#4.mp3')) && !fs.existsSync(r0.app('audio', 'generated', 'sfx_coin_#5.mp3')), '--again --only: more takes for one sound, numbered on', r.out);
	r0.list({ sfx_coin: { volume: 0.8, generate: { prompt: 'deeper coin clink', duration: 1.5, influence: 0.6, takes: 1 } }, sfx_win: { loop: true, generate: { prompt: 'sparkly win loop', takes: 2 } } });
	r = await r0.run(GOOD, 'audio', 'demo', '--generate');
	ok(r.code === 0 && fs.existsSync(r0.app('audio', 'generated', 'sfx_coin_#5.mp3')) && !fs.existsSync(r0.app('audio', 'generated', 'sfx_win_#5.mp3')), 'a changed prompt makes new takes for that sound only', r.out);

	r = await r0.run(GOOD, 'audio', 'demo');
	ok(r.code === 1 && /E_AUDIO_PICK[\s\S]*generated\/sfx_coin_#1\.mp3[\s\S]*sfx_coin_#5\.mp3/.test(r.out), 'no "file" yet: E_AUDIO_PICK lists the takes to choose from', r.out);
	r0.list({
		bgm_main: { file: 'generated/sfx_win_#1.mp3', loop: true },
		sfx_coin: { file: 'generated/sfx_coin_#3.mp3', volume: 0.8, generate: { prompt: 'deeper coin clink', duration: 1.5, influence: 0.6, takes: 1 } },
		sfx_win: { file: 'generated/sfx_win_#2.mp3', loop: true, generate: { prompt: 'sparkly win loop', takes: 2 } },
	});
	r = await r0.run(GOOD, 'audio', 'demo', '--install');
	const sprite = JSON.parse(fs.readFileSync(r0.app('static', 'assets', 'audio', 'sounds.json'), 'utf8'));
	ok(r.code === 0 && Math.abs(sprite.sprite.sfx_coin[1] - 1500) < 60 && sprite.config.sfx_coin.volume === 0.8, 'picked takes go into the sprite like any other sound', r.out + JSON.stringify(sprite.sprite));
}

console.log('\n# soul audio --generate: music and limits');
{
	const r0 = repo();
	r0.list({ bgm_main: { loop: true, generate: { kind: 'music', prompt: 'dark gothic organ, slow, slot game base game', duration: 45, model: 'music_v2' } } });
	const before = requests.length;
	let r = await r0.run(GOOD, 'audio', 'demo', '--generate');
	const req = requests[before];
	ok(r.code === 0 && req?.path === '/v1/music' && requests.length === before + 1, 'music: one take by default, POST /v1/music', r.out);
	ok(JSON.stringify(req?.json) === JSON.stringify({ prompt: 'dark gothic organ, slow, slot game base game', music_length_ms: 45000, force_instrumental: true, model_id: 'music_v2' }), 'music body: prompt, music_length_ms, force_instrumental (default), model_id', JSON.stringify(req?.json));
	r0.list({ sfx_coin: { generate: { prompt: 'a', takes: 6 } }, sfx_win: { generate: { prompt: 'b', takes: 6 } } });
	const n = requests.length;
	r = await r0.run(GOOD, 'audio', 'demo', '--generate');
	ok(r.code === 2 && /12 takes would use ElevenLabs credits[\s\S]*--yes/.test(r.out) && requests.length === n, 'more than 10 takes: nothing requested without --yes', r.out);
	r0.list({ sfx_coin: { generate: { prompt: 'FAIL 422', takes: 1 } } });
	r = await r0.run(GOOD, 'audio', 'demo', '--generate');
	ok(r.code === 1 && /ElevenLabs rejected the request \(duration_seconds must be <= 30\)/.test(r.out), '422: the API\'s own reason is shown', r.out);
	r = await r0.run(GOOD, 'audio', 'demo', '--generate', '--only', 'sfx_win');
	ok(r.code === 2 && /"sfx_win" has no "generate" block/.test(r.out), '--only with a name that has nothing to generate', r.out);
}

server.close();
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
