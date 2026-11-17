// ElevenLabs for `soul audio --generate`: sound effects (POST /v1/sound-generation) and music
// (POST /v1/music) from a text prompt. No dependencies: Node's own fetch.
//
// The API key comes from the ELEVENLABS_API_KEY environment variable or a line
// `ELEVENLABS_API_KEY=…` in the repository's .env (git-ignored). It is never printed or written
// anywhere else. ELEVENLABS_API_URL overrides the server (the US or EU endpoints, or the tests' mock).
import fs from 'node:fs';
import path from 'node:path';
import { REPO_ROOT } from './paths.mjs';
import { Refusal } from './build.mjs';

export const SFX_LIMITS = { minDuration: 0.5, maxDuration: 30 };
export const MUSIC_LIMITS = { minDuration: 3, maxDuration: 600 };
export const MUSIC_MODELS = ['music_v1', 'music_v2', 'music_v2_5'];
const FORMAT = 'mp3_44100_128';

export function apiKey() {
	if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim();
	const env = path.join(REPO_ROOT, '.env');
	if (fs.existsSync(env))
		for (const line of fs.readFileSync(env, 'utf8').split(/\r?\n/)) {
			const m = /^\s*(?:export\s+)?ELEVENLABS_API_KEY\s*=\s*["']?([^"'\s#]+)/.exec(line);
			if (m) return m[1];
		}
	return null;
}

const base = () => (process.env.ELEVENLABS_API_URL || 'https://api.elevenlabs.io').replace(/\/+$/, '');

async function post(route, body) {
	const key = apiKey();
	if (!key)
		throw new Refusal('No ElevenLabs API key. Add a line ELEVENLABS_API_KEY=<your key> to .env at the repository root (git-ignored), or set the environment variable. Keys: elevenlabs.io > Settings > API Keys.');
	let res;
	try {
		res = await fetch(`${base()}${route}?output_format=${FORMAT}`, {
			method: 'POST',
			headers: { 'xi-api-key': key, 'Content-Type': 'application/json', Accept: 'audio/mpeg' },
			body: JSON.stringify(body),
		});
	} catch (e) {
		throw new Error(`could not reach ElevenLabs (${e.cause?.code || e.message})`);
	}
	if (!res.ok) {
		let detail = '';
		try {
			const j = await res.json();
			detail = typeof j.detail === 'string' ? j.detail : j.detail?.message || (Array.isArray(j.detail) ? j.detail.map((d) => d.msg).join('; ') : JSON.stringify(j.detail ?? j));
		} catch {
			/* not JSON */
		}
		const why = { 401: 'the API key was rejected', 402: 'not enough credits or the plan does not include this', 422: 'ElevenLabs rejected the request', 429: 'rate limited or out of quota: wait and try again' }[res.status] || `HTTP ${res.status}`;
		throw new Error(`ElevenLabs: ${why}${detail ? ` (${detail})` : ''}`);
	}
	const buf = Buffer.from(await res.arrayBuffer());
	if (buf.length < 64) throw new Error('ElevenLabs returned no audio');
	return buf;
}

/** A sound effect: prompt, duration (s, 0.5–30, or null = the model picks), influence (0–1), loop. */
export const generateSfx = ({ prompt, duration, influence, loop }) =>
	post('/v1/sound-generation', {
		text: prompt,
		model_id: 'eleven_text_to_sound_v2',
		...(duration != null ? { duration_seconds: duration } : {}),
		...(influence != null ? { prompt_influence: influence } : {}),
		...(loop ? { loop: true } : {}),
	});

/** Music: prompt, duration (s, 3–600, or null = the model picks), instrumental (default true), model. */
export const generateMusic = ({ prompt, duration, instrumental = true, model }) =>
	post('/v1/music', {
		prompt,
		...(duration != null ? { music_length_ms: Math.round(duration * 1000) } : {}),
		force_instrumental: instrumental,
		...(model ? { model_id: model } : {}),
	});
