// `soul audio`: a game's sound list → one Howler audio sprite, in the format the engine already loads
// (static/assets/audio/sounds.{ogg,m4a,mp3,ac3} + sounds.json { sprite, src, config }).
//
//   apps/<app>/audio/soundlist.json   what the sound designer edits (committed):
//     {
//       "keepCurrent": true,
//       "sounds": {
//         "sfx_btn_spin": { "file": "SFX/click_#2.mp3" },
//         "bgm_main":     { "file": "Songs/main.mp3", "loop": true, "volume": 0.7, "start": 0.35, "end": 120 }
//       }
//     }
//   apps/<app>/audio/current/         the sprite as it was before soul first built it (copied once)
//   apps/<app>/audio/generated/       takes made by ElevenLabs (`--generate`): <name>_#1.mp3 … and
//                                     <name>.json, the prompt and settings each take came from
//
// A sound can carry "generate": { "prompt": "…", "kind": "sfx" | "music", "duration": s, "takes": n,
// "influence": 0–1 (sfx), "instrumental": true (music), "model": "music_v2" (music) }. `--generate`
// makes the takes; listen, then point "file" at the one you want (generated/<name>_#2.mp3).
//
// Every sound the game code names (src/game/sound.ts) must end up in the sprite. With "keepCurrent",
// any it doesn't list is cut from audio/current/, so a game can swap sounds a few at a time. Cuts
// always come from that original copy, so rebuilding never re-encodes an already-encoded sound twice.
// Needs ffmpeg and ffprobe on PATH.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { REPO_ROOT, rel } from './paths.mjs';
import { Refusal } from './build.mjs';
import { inspectGenerated, planBinary, planGenerated, renderJson } from './generated.mjs';
import { MUSIC_LIMITS, MUSIC_MODELS, SFX_LIMITS, generateMusic, generateSfx } from './elevenlabs.mjs';

const RATE = 44100;
const CHANNELS = 2;
const BYTES = 2 * CHANNELS; // s16le frames
const GAP_MS = 1000; // silence between sounds, and every start is on a whole second (like the samples)
// what the engine's sounds.json lists, in Howler's order of preference
export const FORMATS = [
	{ ext: 'ogg', args: ['-c:a', 'libvorbis', '-q:a', '5'] },
	{ ext: 'm4a', args: ['-c:a', 'aac', '-b:a', '160k'] },
	{ ext: 'mp3', args: ['-c:a', 'libmp3lame', '-b:a', '160k'] },
	{ ext: 'ac3', args: ['-c:a', 'ac3', '-b:a', '192k'] },
];

export const audioPaths = (app) => {
	const root = path.join(REPO_ROOT, 'apps', app);
	return {
		app: root,
		dir: path.join(root, 'audio'),
		list: path.join(root, 'audio', 'soundlist.json'),
		current: path.join(root, 'audio', 'current'),
		out: path.join(root, 'static', 'assets', 'audio'),
		json: path.join(root, 'static', 'assets', 'audio', 'sounds.json'),
		code: path.join(root, 'src', 'game', 'sound.ts'),
	};
};

const tool = (name) => {
	const r = spawnSync(name, ['-version'], { encoding: 'utf8' });
	return !r.error && r.status === 0;
};
export const ffmpegReady = () => tool('ffmpeg') && tool('ffprobe');
const FFMPEG_HINT = 'ffmpeg (and ffprobe) must be on PATH. Windows: winget install Gyan.FFmpeg · macOS: brew install ffmpeg · Linux: apt install ffmpeg';

/** The sound names the game code plays: every quoted name in the SoundName types of src/game/sound.ts. */
export function codeSoundNames(paths) {
	if (!fs.existsSync(paths.code)) return null;
	const text = fs.readFileSync(paths.code, 'utf8');
	const names = new Set();
	for (const m of text.matchAll(/export type \w*Name\s*=([^;]+);/g)) for (const q of m[1].matchAll(/'([^']+)'|"([^"]+)"/g)) names.add(q[1] ?? q[2]);
	return names.size ? names : null;
}

/** Decode [start, end) seconds of a file to raw s16le stereo 44.1 kHz. */
function decode(file, start, end) {
	const args = ['-v', 'error', ...(start ? ['-ss', String(start)] : []), ...(end != null ? ['-to', String(end)] : []), '-i', file, '-f', 's16le', '-ac', String(CHANNELS), '-ar', String(RATE), '-'];
	// -ss/-to before -i are input positions (fast, sample-accurate on decode for these formats)
	const r = spawnSync('ffmpeg', args, { maxBuffer: 1024 * 1024 * 1024 });
	if (r.status !== 0) throw new Error(`ffmpeg could not read ${rel(file)}: ${String(r.stderr).trim().split('\n').pop()}`);
	return r.stdout;
}

const sha = (...parts) => {
	const h = crypto.createHash('sha256');
	for (const p of parts) h.update(p);
	return h.digest('hex');
};

/**
 * Read the list and work out the sprite. Writes nothing.
 * Returns { paths, sounds: [{ name, file, start, end, loop, volume, kept }], errors, warnings, inputHash }
 */
export function inspectAudio(game) {
	const app = game.resolved.app;
	if (!app) throw new Refusal(`${game.name}: "audio" needs "app" in games/${game.name}.json (the folder under apps/)`);
	const paths = audioPaths(app);
	if (!fs.existsSync(paths.app)) throw new Refusal(`${game.name}: ${rel(paths.app)} is not on this branch (each game's app lives on its own branch)`);
	if (!fs.existsSync(paths.list))
		throw new Refusal(`${game.name}: no ${rel(paths.list)} yet. Start one with:\n  node soul/cli.mjs audio ${game.name} --init`);
	const errors = [];
	const warnings = [];
	const err = (code, p, message) => errors.push({ code, path: p, message });
	const warn = (code, p, message) => warnings.push({ code, path: p, message });
	let list;
	try {
		list = JSON.parse(fs.readFileSync(paths.list, 'utf8'));
	} catch (e) {
		err('E_AUDIO_JSON', 'audio/soundlist.json', e.message);
		return { paths, sounds: [], errors, warnings };
	}
	const code = codeSoundNames(paths);
	if (!code) warn('W_AUDIO_NO_CODE', 'src/game/sound.ts', 'could not read the sound names the game plays; only the list itself is checked');

	// the original sprite: audio/current/ once copied, else what's live (when soul didn't write it)
	let current = null;
	const curJson = path.join(paths.current, 'sounds.json');
	const live = inspectGenerated(paths.json);
	const origin = fs.existsSync(curJson) ? paths.current : live.exists && !live.generated ? paths.out : null;
	if (origin) {
		const data = JSON.parse(fs.readFileSync(path.join(origin, 'sounds.json'), 'utf8'));
		const media = ['ogg', 'm4a', 'mp3', 'wav'].map((e) => path.join(origin, `sounds.${e}`)).find((f) => fs.existsSync(f));
		if (media) current = { dir: origin, sprite: data.sprite || {}, config: data.config || {}, media };
	}

	const sounds = [];
	for (const [name, s] of Object.entries(list.sounds || {})) {
		const p = `audio/soundlist.json › ${name}`;
		if (!/^[A-Za-z0-9_]+$/.test(name)) err('E_AUDIO_NAME', p, 'sound names are letters, digits and _');
		if (s?.generate !== undefined) for (const f of checkGenerate(s.generate, s.loop)) err(f.code, `${p}.generate`, f.message);
		if (!s || typeof s.file !== 'string') {
			if (s?.generate) {
				const takes = listTakes(paths, name);
				err('E_AUDIO_PICK', p, takes.length
					? `pick a take: set "file" to one of ${takes.map((t) => `generated/${t}`).join(', ')}`
					: `no "file" yet: make takes with \`node soul/cli.mjs audio <game> --generate\`, then set "file" to the one you want`);
			} else err('E_AUDIO_FILE', p, '"file" is required (a path under audio/), or add "generate" to make it with ElevenLabs');
			continue;
		}
		const file = path.resolve(paths.dir, s.file);
		if (!file.startsWith(paths.dir + path.sep)) {
			err('E_AUDIO_FILE', p, `"${s.file}" is outside audio/`);
			continue;
		}
		if (!fs.existsSync(file)) {
			err('E_AUDIO_FILE', p, `audio/${s.file} does not exist`);
			continue;
		}
		for (const k of Object.keys(s)) if (!['file', 'loop', 'volume', 'start', 'end', 'generate', '$comment'].includes(k)) err('E_AUDIO_KEY', p, `unknown key "${k}" (file, loop, volume, start, end, generate)`);
		if (s.volume != null && !(typeof s.volume === 'number' && s.volume >= 0 && s.volume <= 1)) err('E_AUDIO_VOLUME', p, 'volume is 0 to 1');
		if ((s.start != null && !(s.start >= 0)) || (s.end != null && !(s.end > (s.start || 0)))) err('E_AUDIO_TRIM', p, 'start ≥ 0 and end > start, in seconds');
		if (code && !code.has(name)) warn('W_AUDIO_UNUSED', p, 'the game code never plays this name (src/game/sound.ts); it will sit in the sprite unused');
		sounds.push({ name, file, start: s.start, end: s.end, loop: Boolean(s.loop), volume: s.volume ?? 1, kept: false });
	}
	const listed = new Set(sounds.map((s) => s.name));
	for (const name of code ? [...code].sort() : []) {
		if (listed.has(name)) continue;
		if (list.keepCurrent && current?.sprite[name]) {
			const [startMs, durMs, loop] = current.sprite[name];
			sounds.push({ name, file: current.media, start: startMs / 1000, end: (startMs + durMs) / 1000, loop: Boolean(loop), volume: current.config[name]?.volume ?? 1, kept: true });
		} else
			err('E_AUDIO_MISSING', `audio/soundlist.json › ${name}`, list.keepCurrent ? 'the game plays this sound, it is not in the list, and the current sprite has none to keep' : 'the game plays this sound and the list does not have it (add it, or set "keepCurrent": true)');
	}
	sounds.sort((a, b) => a.name.localeCompare(b.name));
	const inputHash = sha(JSON.stringify(sounds.map((s) => [s.name, path.relative(paths.app, s.file), s.start, s.end, s.loop, s.volume])), ...[...new Set(sounds.map((s) => s.file))].sort().map((f) => fs.readFileSync(f)));
	return { paths, sounds, errors, warnings, current, origin, inputHash };
}

/** The sounds.json the engine loads, plus the hash of everything it was built from. */
function spriteJson(game, au, layout) {
	const data = {
		sprite: Object.fromEntries(layout.map((l) => [l.name, l.loop ? [l.startMs, l.durMs, true] : [l.startMs, l.durMs]])),
		src: FORMATS.map((f) => `./assets/audio/sounds.${f.ext}`),
		config: Object.fromEntries(layout.map((l) => [l.name, { volume: l.volume }])),
		soulInputs: au.inputHash,
	};
	return renderJson({ from: `apps/${path.basename(au.paths.app)}/audio/soundlist.json`, rebuild: `Change the list or the sounds, then: node soul/cli.mjs audio ${game.name} --install`, data });
}

/**
 * Build the sprite (decodes and encodes with ffmpeg; nothing is written to the app).
 * Returns { steps, layout, unchanged } — when the inputs are the same as the last build, no encoding happens.
 */
export function buildAudio(game, au, { force = false } = {}) {
	if (!ffmpegReady()) throw new Refusal(FFMPEG_HINT);
	const live = inspectGenerated(au.paths.json);
	if (live.generated && !live.handEdited && !force) {
		const prev = JSON.parse(live.text);
		const files = FORMATS.map((f) => path.join(au.paths.out, `sounds.${f.ext}`));
		if (prev.soulInputs === au.inputHash && files.every((f) => fs.existsSync(f)))
			return { unchanged: true, steps: [{ file: au.paths.json, action: 'unchanged' }, ...files.map((file) => ({ file, action: 'unchanged' }))] };
	}
	const chunks = [];
	const layout = [];
	let at = 0; // frames
	for (const s of au.sounds) {
		const pcm = decode(s.file, s.start, s.end);
		const frames = Math.floor(pcm.length / BYTES);
		if (!frames) throw new Error(`${s.name}: ${rel(s.file)} decoded to silence (check start/end)`);
		const startMs = Math.ceil(at / RATE) * 1000;
		const pad = Math.round((startMs / 1000) * RATE) - at;
		if (pad > 0) chunks.push(Buffer.alloc(pad * BYTES));
		chunks.push(pcm.subarray(0, frames * BYTES));
		at += pad + frames;
		layout.push({ name: s.name, startMs, durMs: Math.round((frames / RATE) * 1e6) / 1000, loop: s.loop, volume: s.volume });
		const gap = Math.round((GAP_MS / 1000) * RATE);
		chunks.push(Buffer.alloc(gap * BYTES));
		at += gap;
	}
	const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'soul-audio-'));
	try {
		const raw = path.join(tmp, 'sprite.raw');
		fs.writeFileSync(raw, Buffer.concat(chunks));
		const steps = [];
		for (const f of FORMATS) {
			const out = path.join(tmp, `sounds.${f.ext}`);
			const r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-f', 's16le', '-ar', String(RATE), '-ac', String(CHANNELS), '-i', raw, ...f.args, '-map_metadata', '-1', '-fflags', '+bitexact', '-flags:a', '+bitexact', out], { encoding: 'utf8' });
			if (r.status !== 0) throw new Error(`ffmpeg could not encode ${f.ext}: ${r.stderr.trim().split('\n').pop()}`);
			steps.push(planBinary(path.join(au.paths.out, `sounds.${f.ext}`), fs.readFileSync(out)));
		}
		const json = planGenerated(au.paths.json, spriteJson(game, au, layout), { force, rebuildHint: 'change audio/soundlist.json and rerun' });
		// a hand-made sprite is replaced only once audio/current/ holds an exact copy of it
		const saved = path.join(au.paths.current, 'sounds.json');
		if (json.action === 'refuse' && !live.generated && fs.existsSync(saved) && fs.readFileSync(saved).equals(fs.readFileSync(au.paths.json))) json.action = 'replace';
		steps.unshift(json);
		return { steps, layout, unchanged: false };
	} finally {
		fs.rmSync(tmp, { recursive: true, force: true });
	}
}

/** Copy the live sprite to audio/current/ the first time soul builds over it. Returns the files copied. */
export function preserveCurrent(au) {
	if (au.origin !== au.paths.out) return [];
	fs.mkdirSync(au.paths.current, { recursive: true });
	const copied = [];
	for (const f of fs.readdirSync(au.paths.out)) {
		if (!/^sounds\./.test(f)) continue;
		fs.copyFileSync(path.join(au.paths.out, f), path.join(au.paths.current, f));
		copied.push(path.join(au.paths.current, f));
	}
	return copied;
}

/** A starting soundlist.json: keep everything current, with the game's names listed as a guide. */
export function initList(game) {
	const paths = audioPaths(game.resolved.app);
	if (fs.existsSync(paths.list)) throw new Refusal(`${rel(paths.list)} already exists`);
	const names = [...(codeSoundNames(paths) || [])].sort();
	const data = {
		$comment: `Sounds for ${game.resolved.gameName}. Add "<name>": { "file": "<path under audio/>" } for each sound you replace; everything else is kept from the current sprite. Names the game plays: ${names.join(', ')}`,
		keepCurrent: true,
		sounds: {},
	};
	fs.mkdirSync(paths.dir, { recursive: true });
	fs.writeFileSync(paths.list, `${JSON.stringify(data, null, '\t')}\n`);
	return paths.list;
}

// --- ElevenLabs takes ------------------------------------------------------------------------------

const GEN_KEYS = ['prompt', 'kind', 'duration', 'takes', 'influence', 'instrumental', 'model', '$comment'];

/** Problems with a "generate" block: [{ code, message }] */
export function checkGenerate(g) {
	const out = [];
	const bad = (message) => out.push({ code: 'E_AUDIO_GENERATE', message });
	if (!g || typeof g !== 'object') return bad('"generate" is an object: { "prompt": "…", … }'), out;
	for (const k of Object.keys(g)) if (!GEN_KEYS.includes(k)) bad(`unknown key "${k}" (${GEN_KEYS.slice(0, -1).join(', ')})`);
	if (typeof g.prompt !== 'string' || !g.prompt.trim()) bad('"prompt" describes the sound, e.g. "short bright coin chime, casino slot win"');
	const kind = g.kind ?? 'sfx';
	if (!['sfx', 'music'].includes(kind)) bad('"kind" is "sfx" (sound effects, up to 30 s) or "music"');
	const lim = kind === 'music' ? MUSIC_LIMITS : SFX_LIMITS;
	if (g.duration != null && !(typeof g.duration === 'number' && g.duration >= lim.minDuration && g.duration <= lim.maxDuration))
		bad(`"duration" for ${kind} is ${lim.minDuration}–${lim.maxDuration} seconds (or leave it out and the model picks)`);
	if (g.takes != null && !(Number.isInteger(g.takes) && g.takes >= 1 && g.takes <= 8)) bad('"takes" is 1 to 8');
	if (g.influence != null && (kind !== 'sfx' || !(g.influence >= 0 && g.influence <= 1))) bad('"influence" (0–1, how literally to follow the prompt) is for sfx only');
	if (g.instrumental != null && (kind !== 'music' || typeof g.instrumental !== 'boolean')) bad('"instrumental" (true/false) is for music only');
	if (g.model != null && (kind !== 'music' || !MUSIC_MODELS.includes(g.model))) bad(`"model" is for music only: ${MUSIC_MODELS.join(', ')}`);
	return out;
}

const genDir = (paths) => path.join(paths.dir, 'generated');
/** Existing takes for a sound, in order: ['<name>_#1.mp3', …] */
export function listTakes(paths, name) {
	const dir = genDir(paths);
	if (!fs.existsSync(dir)) return [];
	const re = new RegExp(`^${name}_#(\\d+)\\.mp3$`);
	return fs.readdirSync(dir).filter((f) => re.test(f)).sort((a, b) => Number(re.exec(a)[1]) - Number(re.exec(b)[1]));
}

/**
 * What --generate would request: [{ name, kind, settings, takes: n, first: k }]. A sound whose takes
 * already exist for the same prompt and settings is skipped unless `again` (which adds more takes).
 */
export function planGeneration(au, list, { only, again = false } = {}) {
	const plan = [];
	for (const [name, s] of Object.entries(list.sounds || {})) {
		if (!s?.generate || checkGenerate(s.generate, s.loop).length) continue;
		if (only && !only.includes(name)) continue;
		const kind = s.generate.kind ?? 'sfx';
		const settings = {
			kind,
			prompt: s.generate.prompt.trim(),
			duration: s.generate.duration ?? null,
			...(kind === 'sfx' ? { influence: s.generate.influence ?? null, loop: Boolean(s.loop) } : { instrumental: s.generate.instrumental ?? true, model: s.generate.model ?? null }),
		};
		const takes = s.generate.takes ?? (kind === 'music' ? 1 : 4);
		const existing = listTakes(au.paths, name);
		const logFile = path.join(genDir(au.paths), `${name}.json`);
		const log = fs.existsSync(logFile) ? JSON.parse(fs.readFileSync(logFile, 'utf8')) : { takes: [] };
		const sameSettings = log.takes.filter((t) => JSON.stringify(t.settings) === JSON.stringify(settings)).length;
		if (!again && sameSettings >= takes) continue;
		const n = again ? takes : takes - sameSettings;
		const last = existing.length ? Number(/_#(\d+)\.mp3$/.exec(existing.at(-1))[1]) : 0;
		plan.push({ name, kind, settings, takes: n, first: last + 1, logFile, log });
	}
	return plan;
}

/** Make the takes (calls ElevenLabs; uses credits). Writes audio/generated/. Returns [{ name, files }]. */
export async function runGeneration(au, plan, { onTake } = {}) {
	fs.mkdirSync(genDir(au.paths), { recursive: true });
	const done = [];
	for (const job of plan) {
		const files = [];
		for (let i = 0; i < job.takes; i++) {
			const audio = job.kind === 'music' ? await generateMusic(job.settings) : await generateSfx(job.settings);
			const file = path.join(genDir(au.paths), `${job.name}_#${job.first + i}.mp3`);
			fs.writeFileSync(file, audio);
			files.push(file);
			job.log.takes.push({ file: path.basename(file), settings: job.settings, made: new Date().toISOString().slice(0, 10) });
			fs.writeFileSync(job.logFile, `${JSON.stringify(job.log, null, '\t')}\n`);
			onTake?.(job, file);
		}
		done.push({ name: job.name, files });
	}
	return done;
}
