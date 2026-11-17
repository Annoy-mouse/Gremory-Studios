#!/usr/bin/env node
// `soul audio`: sound list → Howler sprite. node soul/test/audio.mjs (needs ffmpeg + ffprobe; skipped otherwise)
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
const has = (t) => !spawnSync(t, ['-version']).error;
if (!has('ffmpeg') || !has('ffprobe')) {
	console.log('SKIP  ffmpeg/ffprobe not on PATH\n\n0 passed, 0 failed');
	process.exit(0);
}
const ff = (...args) => {
	const r = spawnSync('ffmpeg', ['-v', 'error', '-y', ...args], { encoding: 'utf8' });
	if (r.status !== 0) throw new Error(r.stderr);
};
const tone = (file, hz, secs) => ff('-f', 'lavfi', '-i', `sine=f=${hz}:d=${secs}`, file);
const duration = (file) => Number(spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file], { encoding: 'utf8' }).stdout);

function repo({ original = true } = {}) {
	const root = fs.mkdtempSync(path.join(os.tmpdir(), 'soul-audio-'));
	const soul = path.join(root, 'soul');
	fs.cpSync(path.join(SOUL, '_template'), path.join(soul, '_template'), { recursive: true });
	fs.mkdirSync(path.join(soul, 'games'), { recursive: true });
	fs.writeFileSync(path.join(soul, 'games', 'demo.json'), JSON.stringify({ extends: 'cluster', app: 'demo', gameName: 'Demo', gameID: 'demo' }));
	const app = (...p) => path.join(root, 'apps', 'demo', ...p);
	fs.mkdirSync(app('src', 'game'), { recursive: true });
	fs.writeFileSync(app('src', 'game', 'sound.ts'), "export type MusicName = 'bgm_main';\nexport type SoundEffectName =\n\t| 'sfx_click'\n\t| 'sfx_win';\nexport type SoundName = MusicName | SoundEffectName;\n");
	fs.mkdirSync(app('audio', 'SFX'), { recursive: true });
	if (original) {
		// a hand-made sprite like the samples': bgm 0–2 s (loop), click 3–3.5 s, win 4–4.7 s
		fs.mkdirSync(app('static', 'assets', 'audio'), { recursive: true });
		ff('-f', 'lavfi', '-i', 'sine=f=220:d=8', '-ac', '2', app('static', 'assets', 'audio', 'sounds.ogg'));
		fs.writeFileSync(app('static', 'assets', 'audio', 'sounds.json'), JSON.stringify({
			sprite: { bgm_main: [0, 2000, true], sfx_click: [3000, 500], sfx_win: [4000, 700] },
			src: ['./assets/audio/sounds.ogg'],
			config: { bgm_main: { volume: 0.5 }, sfx_click: { volume: 1 }, sfx_win: { volume: 1 } },
		}));
	}
	const run = (...args) => {
		const r = spawnSync(process.execPath, [CLI, ...args], { env: { ...process.env, SOUL_ROOT: soul, NO_COLOR: '1' }, encoding: 'utf8' });
		return { code: r.status, out: r.stdout + r.stderr };
	};
	const list = (data) => fs.writeFileSync(app('audio', 'soundlist.json'), JSON.stringify(data));
	const sprite = () => JSON.parse(fs.readFileSync(app('static', 'assets', 'audio', 'sounds.json'), 'utf8'));
	return { root, app, run, list, sprite };
}

console.log('\n# soul audio: the list');
{
	const r0 = repo();
	let r = r0.run('audio', 'demo');
	ok(r.code === 2 && /audio demo --init/.test(r.out), 'no list yet: refused, pointing at --init', r.out);
	r = r0.run('audio', 'demo', '--init');
	const init = JSON.parse(fs.readFileSync(r0.app('audio', 'soundlist.json'), 'utf8'));
	ok(r.code === 0 && init.keepCurrent === true && /bgm_main, sfx_click, sfx_win/.test(init.$comment), '--init: keep everything, the game\'s sound names listed as a guide', r.out);
	r = r0.run('audio', 'demo');
	ok(r.code === 0 && /0 from the list, 3 kept/.test(r.out) && /check only/.test(r.out), 'check only: nothing written', r.out);

	tone(r0.app('audio', 'SFX', 'click_#2.mp3'), 880, 0.4);
	r0.list({ sounds: { sfx_click: { file: 'SFX/click_#2.mp3' } } });
	r = r0.run('audio', 'demo');
	ok(r.code === 1 && (r.out.match(/E_AUDIO_MISSING/g) || []).length === 2, 'without keepCurrent, every sound the game plays must be listed', r.out);
	r0.list({ keepCurrent: true, sounds: { sfx_click: { file: 'SFX/nope.mp3' }, 'bad name': { file: 'SFX/click_#2.mp3' }, sfx_win: { file: '../../x.mp3' } } });
	r = r0.run('audio', 'demo');
	ok(/E_AUDIO_FILE[\s\S]*nope\.mp3 does not exist/.test(r.out) && /E_AUDIO_NAME/.test(r.out) && /outside audio\//.test(r.out), 'missing file, bad name, path outside audio/', r.out);
	r0.list({ keepCurrent: true, sounds: { sfx_click: { file: 'SFX/click_#2.mp3', volume: 3, pitch: 2 } } });
	r = r0.run('audio', 'demo');
	ok(/E_AUDIO_VOLUME/.test(r.out) && /E_AUDIO_KEY[\s\S]*pitch/.test(r.out), 'volume out of range, unknown key', r.out);
}

console.log('\n# soul audio --install');
{
	const r0 = repo();
	tone(r0.app('audio', 'SFX', 'click_#2.mp3'), 880, 0.4);
	tone(r0.app('audio', 'SFX', 'fanfare.wav'), 660, 3);
	r0.list({ keepCurrent: true, sounds: { sfx_click: { file: 'SFX/click_#2.mp3', volume: 0.8 }, sfx_win: { file: 'SFX/fanfare.wav', start: 0.5, end: 2.0 }, sfx_unused: { file: 'SFX/click_#2.mp3' } } });
	let r = r0.run('audio', 'demo', '--install');
	ok(r.code === 0, 'install builds the sprite', r.out);
	ok(/W_AUDIO_UNUSED[\s\S]*sfx_unused/.test(r.out), 'W_AUDIO_UNUSED for a name the code never plays');
	ok(/kept\s+apps\/demo\/audio\/current\/sounds\.json/.test(r.out) && fs.existsSync(r0.app('audio', 'current', 'sounds.ogg')), 'the hand-made sprite is kept in audio/current/ before being replaced', r.out);
	ok(/replaced\s+apps\/demo\/static\/assets\/audio\/sounds\.json/.test(r.out), 'then replaced (only because the copy exists)');
	const s = r0.sprite();
	ok(/GENERATED by soul/.test(s['//'][0]), 'sounds.json carries the GENERATED header');
	ok(JSON.stringify(s.sprite.bgm_main) === '[0,2000,true]' && s.config.bgm_main.volume === 0.5, 'a kept sound keeps its length, loop flag and volume', JSON.stringify(s.sprite));
	ok(Math.abs(s.sprite.sfx_click[1] - 400) < 2 && s.config.sfx_click.volume === 0.8, 'a replaced sound gets the new file\'s length and its volume', JSON.stringify(s.sprite.sfx_click));
	ok(Math.abs(s.sprite.sfx_win[1] - 1500) < 2, 'start/end trim the source (0.5–2.0 s → 1500 ms)', JSON.stringify(s.sprite.sfx_win));
	const starts = Object.values(s.sprite).map((v) => v[0]);
	ok(starts.every((t) => t % 1000 === 0) && Object.values(s.sprite).every(([t, d], i, a) => i === 0 || t >= a[i - 1][0] + a[i - 1][1] + 1000 - 1), 'every sound starts on a whole second, at least 1 s after the previous one ends', JSON.stringify(s.sprite));
	ok(JSON.stringify(s.src) === JSON.stringify(['./assets/audio/sounds.ogg', './assets/audio/sounds.m4a', './assets/audio/sounds.mp3', './assets/audio/sounds.ac3']), 'src lists the four formats the engine loads');
	const end = Math.max(...Object.values(s.sprite).map(([t, d]) => t + d)) / 1000;
	ok(['ogg', 'm4a', 'mp3', 'ac3'].every((e) => duration(r0.app('static', 'assets', 'audio', `sounds.${e}`)) >= end), 'every encoded file is long enough for the whole sprite');

	r = r0.run('audio', 'demo', '--install');
	ok(r.code === 0 && !/created|updated|replaced/.test(r.out) && (r.out.match(/unchanged/g) || []).length === 5, 'rerun with nothing changed: no re-encode, all unchanged', r.out);

	tone(r0.app('audio', 'SFX', 'click_#2.mp3'), 990, 0.3);
	r = r0.run('audio', 'demo', '--install');
	ok(/updated\s+apps\/demo\/static\/assets\/audio\/sounds\.json/.test(r.out) && Math.abs(r0.sprite().sprite.sfx_click[1] - 300) < 2, 'changing a source file rebuilds', r.out);
	ok(JSON.stringify(r0.sprite().sprite.bgm_main) === '[0,2000,true]', 'kept sounds still come from audio/current/ (no generation loss)');

	const json = r0.app('static', 'assets', 'audio', 'sounds.json');
	fs.chmodSync(json, 0o644);
	fs.writeFileSync(json, fs.readFileSync(json, 'utf8').replace('"volume": 0.8', '"volume": 0.1'));
	r = r0.run('audio', 'demo', '--install');
	ok(r.code === 2 && /edited by hand/.test(r.out), 'a hand-edited sounds.json is refused', r.out);
}

console.log('\n# soul audio: a fresh game (no sprite yet)');
{
	const r0 = repo({ original: false });
	tone(r0.app('audio', 'SFX', 'a.mp3'), 440, 0.5);
	r0.list({ keepCurrent: true, sounds: { bgm_main: { file: 'SFX/a.mp3', loop: true }, sfx_click: { file: 'SFX/a.mp3' } } });
	let r = r0.run('audio', 'demo');
	ok(r.code === 1 && /E_AUDIO_MISSING[\s\S]*sfx_win[\s\S]*none to keep/.test(r.out), 'keepCurrent with no current sprite: missing names are errors', r.out);
	r0.list({ sounds: { bgm_main: { file: 'SFX/a.mp3', loop: true }, sfx_click: { file: 'SFX/a.mp3' }, sfx_win: { file: 'SFX/a.mp3' } } });
	r = r0.run('audio', 'demo', '--install');
	ok(r.code === 0 && /created\s+apps\/demo\/static\/assets\/audio\/sounds\.json/.test(r.out) && !fs.existsSync(r0.app('audio', 'current')), 'a full list builds from nothing; no audio/current/', r.out);
	ok(r0.sprite().sprite.bgm_main[2] === true, 'loop flag written');
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
