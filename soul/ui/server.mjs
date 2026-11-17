#!/usr/bin/env node
// soul ui: a local web page for editing soul's game files.  node soul/ui/server.mjs [--port 4747]
//
// soul stays the source of truth. The page only ever writes soul/games/<game>.json (in soul's own
// JSON format); validation, diffs and build previews come from soul's modules, and builds run
// soul's own CLI (`node soul/cli.mjs build`), so every generated file is written by soul itself.
//
// Listens on 127.0.0.1 only, answers only requests addressed to 127.0.0.1/localhost, and refuses
// writes from other web pages (Origin check, JSON bodies only), so a site open in the same browser
// can't drive it.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { REPO_ROOT, SOUL_ROOT, dirs, rel, appConfigPath } from '../lib/paths.mjs';
import { SoulError, listGames, listTemplates, readJson, resolveGame } from '../lib/load.mjs';
import { validate, validateAcross } from '../schema/validate.mjs';
import { toEngine } from '../lib/generate.mjs';
import { parseConfigFile } from '../lib/emit.mjs';
import { diffConfigs } from '../lib/diff.mjs';
import { formatJson } from '../lib/json.mjs';
import { isPlaceholder, expandPays } from '../lib/model.mjs';
import { isPlainObject } from '../lib/merge.mjs';
import { Refusal, checkStates, planBuild } from '../lib/build.mjs';
import { artPaths, inspectArt } from '../lib/art.mjs';
import { audioPaths } from '../lib/audio.mjs';
import { ClaudeError, claudeKey, claudeModel, runAgent } from '../lib/claude.mjs';
import { dependents, removeGame, restoreGame, trashed } from '../lib/remove.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC = path.join(HERE, 'public');
const CLI = path.join(HERE, '..', 'cli.mjs');
const UNITS = path.join(HERE, '..', 'lib', 'units.mjs');
const HOST = '127.0.0.1';
const NAME_RE = /^[a-z0-9][a-z0-9-]*$/;
const MAX_BODY = 4 << 20; // a Claude conversation (with its tool turns) is the largest body

class HttpError extends Error {
	constructor(status, message, extra = {}) {
		super(message);
		this.status = status;
		this.extra = extra;
	}
}

// --- soul helpers ---------------------------------------------------------------------------------

const gameFile = (name) => path.join(dirs.games, `${name}.json`);

function checkName(name) {
	if (!NAME_RE.test(name || '')) throw new HttpError(400, `game name "${name}" must be lowercase letters, digits and - (it becomes games/<name>.json)`);
	return name;
}

function existingGame(name) {
	checkName(name);
	if (!fs.existsSync(gameFile(name))) throw new HttpError(404, `no game file games/${name}.json`);
	return name;
}

/** resolve + validate one game the way the CLI does, cross-game checks included. data = unsaved edits. */
function evaluate(name, data) {
	let game;
	try {
		game = resolveGame(name, data === undefined ? {} : { data });
	} catch (e) {
		if (!(e instanceof SoulError)) throw e;
		return { game: null, errors: [{ code: e.code, path: '', message: e.message }], warnings: [] };
	}
	const result = validate(game);
	const everyone = listGames()
		.filter((n) => n !== name)
		.map((n) => {
			try {
				return resolveGame(n);
			} catch {
				return null;
			}
		})
		.filter(Boolean);
	for (const err of validateAcross([...everyone, game])) if (err.game === name) result.errors.push(err);
	return { game, ...result };
}

/**
 * Where each value of the resolved game comes from: path → layer label ("games/x" for the game
 * itself, or the template / parent it inherits from). Paths go one level into the keyed sections
 * (betModes.base, symbols.H1, paytable.H1, paddingReels.basegame), which is where games override.
 */
const KEYED = ['betModes', 'symbols', 'paytable', 'paddingReels', 'paylines'];
function origins(game) {
	const out = {};
	const own = game.layers[0];
	for (const [k, v] of Object.entries(game.resolved)) {
		const from = game.layers.find((l) => l.data[k] !== undefined);
		out[k] = from ? from.label : own.label;
		if (KEYED.includes(k) && isPlainObject(v))
			for (const sub of Object.keys(v)) {
				const l = game.layers.find((x) => isPlainObject(x.data[k]) && x.data[k][sub] !== undefined);
				out[`${k}.${sub}`] = l ? l.label : out[k];
			}
	}
	return out;
}

/** Paytable rows expanded the way the generator reads them: { H1: [[3, 0.5], ...] } or { H1: "error" } */
function expandedPaytable(resolved) {
	const out = {};
	for (const [sym, pays] of Object.entries(resolved.paytable || {})) {
		if (!isPlainObject(pays)) continue;
		try {
			out[sym] = expandPays(pays);
		} catch (msg) {
			out[sym] = String(msg);
		}
	}
	return out;
}

function placeholders(data) {
	return Object.entries(data || {}).filter(([, v]) => isPlaceholder(v)).map(([k]) => k);
}

function checkSummary(game) {
	try {
		const { files, notes } = checkStates(game);
		return { ok: files.every((f) => f.state === 'ok'), files: files.map((f) => ({ file: rel(f.file), state: f.state })), notes };
	} catch (e) {
		if (e instanceof Refusal || e instanceof SoulError) return { ok: false, files: [], notes: [e.message] };
		throw e;
	}
}

function describeGame(name, data) {
	const ev = evaluate(name, data);
	const raw = data ?? readJson(gameFile(name));
	if (!ev.game) return { name, raw, errors: ev.errors, warnings: ev.warnings, placeholders: placeholders(raw) };
	const g = ev.game;
	return {
		name,
		raw,
		extends: raw.extends ?? null,
		chain: g.chain,
		layers: g.layers.map((l) => ({ kind: l.kind, name: l.name, label: l.label })),
		own: g.own,
		parent: g.parent,
		resolved: g.resolved,
		notInherited: g.notInherited,
		origins: origins(g),
		paytableExpanded: expandedPaytable(g.resolved),
		errors: ev.errors,
		warnings: ev.warnings,
		placeholders: placeholders(raw),
	};
}

/** Run soul's own CLI; it does every write to a generated file. */
function runCli(args) {
	return new Promise((resolve) => {
		const child = spawn(process.execPath, [CLI, ...args], { cwd: REPO_ROOT, env: { ...process.env, NO_COLOR: '1' } });
		let output = '';
		child.stdout.on('data', (d) => (output += d));
		child.stderr.on('data', (d) => (output += d));
		child.on('close', (code) => resolve({ code, output }));
	});
}

/** A file the diff may read: inside the repository, a config.ts / config_fe JSON, existing. */
function repoFile(p) {
	if (typeof p !== 'string' || !p) throw new HttpError(400, 'file is required');
	const abs = path.resolve(REPO_ROOT, p);
	const inside = path.relative(REPO_ROOT, abs);
	if (inside.startsWith('..') || path.isAbsolute(inside)) throw new HttpError(400, 'file must be inside the repository');
	if (!/\.(ts|json)$/.test(abs)) throw new HttpError(400, 'file must be a config.ts or a config_fe_*.json');
	if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) throw new HttpError(404, `no file ${rel(abs)}`);
	return abs;
}

/** config_fe_*.json files under apps/<app>/math (the math SDK's output), for the diff picker. */
function mathConfigs() {
	const found = [];
	const walk = (dir, depth) => {
		if (depth > 8) return;
		let entries;
		try {
			entries = fs.readdirSync(dir, { withFileTypes: true });
		} catch {
			return;
		}
		for (const e of entries) {
			if (e.isSymbolicLink() || ['node_modules', 'math-sdk', '.git', 'env', 'books', 'publish_files'].includes(e.name)) continue;
			const p = path.join(dir, e.name);
			if (e.isDirectory()) walk(p, depth + 1);
			else if (/^config_fe_.*\.json$/.test(e.name)) found.push(rel(p));
		}
	};
	const apps = path.join(REPO_ROOT, 'apps');
	if (fs.existsSync(apps)) for (const a of fs.readdirSync(apps)) walk(path.join(apps, a, 'math'), 0);
	return found.sort();
}

// --- API ------------------------------------------------------------------------------------------

const routes = [];
const route = (method, pattern, fn) => routes.push({ method, re: new RegExp(`^${pattern}$`), fn });

route('GET', '/api/schema', () => readJson(path.join(dirs.schema, 'game.schema.json')));

route('GET', '/api/templates', () => ({
	templates: listTemplates().map((t) => ({ name: t, comment: readJson(path.join(dirs.templates, `${t}.json`)).$comment || '' })),
	games: listGames(),
}));

/** What the studio overview draws for one valid game: grid, symbols, every bet mode with its defaults applied. */
function summary(g) {
	const r = g.resolved;
	const e = toEngine(r);
	const top = (pays) => (pays && typeof pays === 'object' ? Math.max(0, ...Object.values(pays).filter((v) => typeof v === 'number')) : 0);
	let art = null;
	if (r.app && fs.existsSync(path.join(REPO_ROOT, 'apps', r.app))) {
		try {
			const a = inspectArt(g);
			art = { painted: a.symbols.filter((x) => x.png && !x.errors.length).length, total: Object.keys(r.symbols || {}).length, errors: a.errors.length };
		} catch {
			art = null;
		}
	}
	let sounds = null;
	if (r.app) {
		const list = audioPaths(r.app).list;
		if (fs.existsSync(list))
			try {
				const l = JSON.parse(fs.readFileSync(list, 'utf8'));
				const entries = Object.values(l.sounds || {});
				sounds = { listed: entries.length, generated: entries.filter((x) => x?.generate).length, keepCurrent: !!l.keepCurrent };
			} catch {
				sounds = null;
			}
	}
	return {
		gameName: r.gameName,
		gameID: r.gameID,
		winType: r.winType,
		reelMotion: r.reelMotion,
		numReels: e.numReels,
		numRows: e.numRows,
		rtp: e.rtp,
		wincap: r.wincap,
		socialSafe: r.socialSafe ?? null,
		symbols: Object.keys(r.symbols || {}).map((name) => ({ name, special: r.symbols[name]?.special_properties || [], topPay: top(r.paytable?.[name]) })),
		modes: Object.entries(e.betModes || {}).map(([name, m]) => ({ name, cost: m.cost, rtp: m.rtp ?? e.rtp, maxWin: m.max_win ?? r.wincap, feature: !!m.feature, buyBonus: !!m.buyBonus, description: m.description ?? null })),
		art,
		sounds,
	};
}

route('GET', '/api/games', () =>
	listGames().map((name) => {
		const ev = evaluate(name);
		let raw = {};
		try {
			raw = readJson(gameFile(name));
		} catch {}
		return {
			name,
			extends: raw.extends ?? null,
			chain: ev.game?.chain ?? [],
			app: ev.game?.resolved.app ?? null,
			released: !!ev.game?.resolved.released,
			errors: ev.errors.length,
			warnings: ev.warnings.length,
			check: ev.game && !ev.errors.length ? checkSummary(ev.game) : { ok: false, files: [], notes: ['fix the errors first'] },
			summary: ev.game ? summary(ev.game) : null,
		};
	}),
);

route('GET', '/api/games/([a-z0-9-]+)', (req, [name]) => describeGame(existingGame(name)));

// --- deleting games (undoable: soul/.trash) ------------------------------------------------------------
const refused = (fn) => {
	try {
		return fn();
	} catch (e) {
		if (e instanceof Refusal) throw new HttpError(409, e.message);
		throw e;
	}
};
route('DELETE', '/api/games/([a-z0-9-]+)', (req, [name], body) => {
	checkName(name);
	return refused(() => removeGame(name, { force: body?.force === true }));
});
route('GET', '/api/trash', () => trashed());
route('POST', '/api/trash/restore', (req, _m, body) => {
	if (typeof body?.id !== 'string') throw new HttpError(400, 'body must be { "id": "<trash id or game name>" }');
	return refused(() => restoreGame(body.id));
});

// --- Claude --------------------------------------------------------------------------------------------
// Claude reads games and checks changes through these tools, and can only *propose* a change to a game
// file: the person applies it from the page (POST /api/claude/apply). Nothing here writes a file
// without that click, and the API key never leaves this server.
const SOUL_MD = [path.join(SOUL_ROOT, 'SOUL.md'), path.join(HERE, '..', 'SOUL.md')].find((f) => fs.existsSync(f));
const proposals = new Map(); // id -> { name, data, create }
let proposalSeq = 0;

function claudeSystem() {
	return [
		"You are Claude, working inside soul, Gremory Studios' local tool for slot game configs on Stake Engine.",
		'Each game is a JSON game file in soul/games that holds only what differs from what it extends (a template or another game). Use the tools to read games before answering about them; never guess values.',
		'To delete a game, call propose_delete (the person confirms; it can be restored from soul/.trash). To change a game, call propose_change with the complete new game file (the file itself: only what differs, keeping $schema, $comment and extends) and a one-line summary. It is checked first; fix every error it reports and propose again. A proposal is not saved: the person reviews it and clicks Apply. Never say a change was saved or applied.',
		'Keep these rules: Stake Engine limits are enforced by the checks (explain an E_ code, never work around it); a game with "released": true is frozen, so say Stake must agree before proposing a change to it; pays, bet modes, symbols and wincap must agree with the math, so after proposing such a change, say the math needs the matching change. Builds, art, sounds and shipping are commands the person runs (soul/SOUL.md); tell them which.',
		'Answer briefly and plainly, in short paragraphs. Use the game names people see (gameName) as well as the file names.',
		SOUL_MD ? `\nsoul's master file, for reference:\n\n${fs.readFileSync(SOUL_MD, 'utf8')}` : '',
	].join('\n');
}

/** What a proposal changes, one line per changed key; inside betModes, symbols, paytable… one line per entry. */
function changesBetween(before, after, prefix = '') {
	const keys = [...new Set([...Object.keys(before || {}), ...Object.keys(after || {})])];
	const show = (v) => (v === undefined ? null : JSON.stringify(v));
	return keys
		.filter((k) => JSON.stringify(before?.[k]) !== JSON.stringify(after?.[k]))
		.flatMap((k) =>
			!prefix && KEYED.includes(k) && isPlainObject(before?.[k] ?? {}) && isPlainObject(after?.[k] ?? {})
				? changesBetween(before?.[k] ?? {}, after?.[k] ?? {}, `${k}.`)
				: [{ key: `${prefix}${k}`, before: show(before?.[k]), after: show(after?.[k]) }]);
}

const claudeTools = (made) => ({
	propose_delete: {
		description: 'Propose deleting a game (its file and build output go to soul/.trash, where it can be restored). The person confirms it. Refused while another game extends it.',
		input_schema: { type: 'object', properties: { name: { type: 'string' }, summary: { type: 'string', description: 'one line: why' } }, required: ['name', 'summary'] },
		run: ({ name, summary: why }) => {
			existingGame(name);
			const kids = dependents(name);
			if (kids.length) throw new Error(`${kids.join(', ')} extend ${name}; it can't be deleted until they're changed or deleted`);
			const raw = readJson(gameFile(name));
			const id = `p${++proposalSeq}`;
			proposals.set(id, { name, remove: true, released: raw.released === true });
			made.push({ id, name, remove: true, summary: String(why || ''), changes: [], warnings: [], released: raw.released === true });
			return `Proposed deleting ${name} as ${id}. The person will confirm or not.`;
		},
	},
	list_games: {
		description: 'Every game (file name, display name, gameID, app, error and warning counts, grid, symbols, bet modes with cost, RTP and max win) and the templates a new game can extend.',
		input_schema: { type: 'object', properties: {} },
		run: () => ({
			games: listGames().map((name) => {
				const ev = evaluate(name);
				return { name, errors: ev.errors.length, warnings: ev.warnings.length, ...(ev.game ? summary(ev.game) : {}) };
			}),
			templates: listTemplates(),
		}),
	},
	show_game: {
		description: 'One game: its file as written (own), everything it resolves to with inheritance (resolved), the chain it inherits from, and its current errors and warnings.',
		input_schema: { type: 'object', properties: { name: { type: 'string', description: 'file name, e.g. soul-collector' } }, required: ['name'] },
		run: ({ name }) => {
			const d = describeGame(existingGame(name));
			return { name, file: d.raw, chain: d.chain, resolved: d.resolved, errors: d.errors, warnings: d.warnings };
		},
	},
	check_change: {
		description: 'Run every check on a would-be game file without proposing it. Returns errors and warnings.',
		input_schema: { type: 'object', properties: { name: { type: 'string' }, data: { type: 'object', description: 'the complete game file' } }, required: ['name', 'data'] },
		run: ({ name, data }) => {
			checkName(name);
			const ev = evaluate(name, data);
			return { errors: ev.errors, warnings: ev.warnings };
		},
	},
	propose_change: {
		description: 'Propose a new version of a game file (or a new game) for the person to review and apply. Checked first: errors are returned and nothing is proposed.',
		input_schema: {
			type: 'object',
			properties: {
				name: { type: 'string', description: 'file name (lowercase, digits, -)' },
				data: { type: 'object', description: 'the complete new game file' },
				summary: { type: 'string', description: 'one line: what changes and why' },
			},
			required: ['name', 'data', 'summary'],
		},
		run: ({ name, data, summary: why }) => {
			checkName(name);
			if (!isPlainObject(data)) throw new Error('data must be the game file as a JSON object');
			const create = !fs.existsSync(gameFile(name));
			const ev = evaluate(name, data);
			if (ev.errors.length) throw new Error(`Not proposed; fix these first:\n${ev.errors.map((e) => `${e.code} ${e.path || ''}: ${e.message}`).join('\n')}`);
			const before = create ? {} : readJson(gameFile(name));
			// only what this change adds: the game's existing warnings aren't news
			const had = new Set(create ? [] : evaluate(name).warnings.map((w) => `${w.code} ${w.path}`));
			const fresh = ev.warnings.filter((w) => !had.has(`${w.code} ${w.path}`));
			const id = `p${++proposalSeq}`;
			proposals.set(id, { name, data, create });
			made.push({ id, name, create, summary: String(why || ''), changes: changesBetween(before, data), warnings: fresh, existingWarnings: ev.warnings.length - fresh.length, released: !!ev.game?.resolved.released });
			return `Proposed as ${id}. The person will review it and choose whether to apply it.`;
		},
	},
});

route('GET', '/api/claude', () => ({ ready: !!claudeKey(), model: claudeModel() }));

route('POST', '/api/claude', async (req, _m, body) => {
	const messages = body?.messages;
	if (!Array.isArray(messages) || !messages.length || messages.at(-1)?.role !== 'user') throw new HttpError(400, 'body must be { "messages": [...] } ending with the person\'s message');
	const made = [];
	try {
		const out = await runAgent({ system: claudeSystem(), messages, tools: claudeTools(made) });
		return { messages: out.messages, text: out.text, steps: out.steps, proposals: made, model: claudeModel() };
	} catch (e) {
		if (e instanceof ClaudeError) throw new HttpError(502, e.message);
		throw e;
	}
});

route('POST', '/api/claude/apply', (req, _m, body) => {
	const p = proposals.get(body?.id);
	if (!p) throw new HttpError(404, 'that proposal is gone (soul was restarted, or it was already applied): ask Claude again');
	if (p.remove) {
		const r = refused(() => removeGame(p.name, { force: p.released && body?.force === true }));
		proposals.delete(body.id);
		return { deleted: p.name, ...r };
	}
	fs.mkdirSync(dirs.games, { recursive: true });
	fs.writeFileSync(gameFile(p.name), formatJson(p.data));
	proposals.delete(body.id);
	return { saved: rel(gameFile(p.name)), created: p.create, ...describeGame(p.name) };
});

route('POST', '/api/games/([a-z0-9-]+)/validate', (req, [name], body) => {
	checkName(name);
	if (!isPlainObject(body?.data)) throw new HttpError(400, 'body must be { "data": { ...game file... } }');
	return describeGame(name, body.data);
});

route('PUT', '/api/games/([a-z0-9-]+)', (req, [name], body) => {
	existingGame(name);
	if (!isPlainObject(body?.data)) throw new HttpError(400, 'body must be { "data": { ...game file... } }');
	fs.writeFileSync(gameFile(name), formatJson(body.data));
	return { saved: rel(gameFile(name)), ...describeGame(name) };
});

route('GET', '/api/games/([a-z0-9-]+)/check', (req, [name]) => {
	const ev = evaluate(existingGame(name));
	return ev.game && !ev.errors.length ? checkSummary(ev.game) : { ok: false, files: [], notes: ev.errors.map((e) => e.message) };
});

route('GET', '/api/math-configs', () => mathConfigs());

route('GET', '/api/games/([a-z0-9-]+)/diff', (req, [name], _b, query) => {
	const ev = evaluate(existingGame(name));
	if (ev.errors.length) throw new HttpError(422, 'fix the validation errors before comparing', { errors: ev.errors });
	let abs;
	if (query.get('against') === 'app') {
		if (!ev.game.resolved.app) throw new HttpError(400, `games/${name}.json has no "app"`);
		abs = appConfigPath(ev.game.resolved.app);
		if (!fs.existsSync(abs)) throw new HttpError(404, `no ${rel(abs)} on this branch`);
	} else abs = repoFile(query.get('file'));
	const other = parseConfigFile(fs.readFileSync(abs, 'utf8'), abs);
	const engine = toEngine(ev.game.resolved);
	const order = !abs.endsWith('.json');
	const loose = diffConfigs(engine, other, { strict: false, order });
	const strict = diffConfigs(engine, other, { strict: true, order });
	const real = new Set(loose.differences.map((d) => d.path));
	return {
		against: rel(abs),
		differences: loose.differences,
		// differences that only count with --strict (padding strip contents): expected, the math writes its own
		expected: strict.differences.filter((d) => !real.has(d.path)),
		notes: loose.notes,
	};
});

function buildFlags(src) {
	const on = (k) => src[k] === true || src[k] === '1' || src[k] === 'true';
	return { install: on('install'), force: on('force'), adopt: on('adopt') };
}

function preview(name, flags) {
	const ev = evaluate(name);
	if (ev.errors.length) return { ok: false, errors: ev.errors, warnings: ev.warnings, steps: [] };
	let steps;
	try {
		steps = planBuild(ev.game, flags);
	} catch (e) {
		if (e instanceof Refusal) return { ok: false, errors: [{ code: 'REFUSED', path: '', message: e.message }], warnings: ev.warnings, steps: [] };
		throw e;
	}
	const released = !!ev.game.resolved.released;
	return {
		ok: !steps.some((s) => s.action === 'refuse'),
		released,
		flags,
		warnings: ev.warnings,
		errors: [],
		steps: steps.map((s) => ({ file: rel(s.file), action: s.action, why: s.why, frozen: !!s.frozen })),
		// a released game whose files would change needs --force, which needs its own confirm
		needsReleasedConfirm: released && (flags.force || steps.some((s) => s.frozen)),
	};
}

route('GET', '/api/games/([a-z0-9-]+)/build', (req, [name], _b, query) => preview(existingGame(name), buildFlags(Object.fromEntries(query))));

route('POST', '/api/games/([a-z0-9-]+)/build', async (req, [name], body) => {
	existingGame(name);
	const flags = buildFlags(body || {});
	if (body?.confirm !== true) throw new HttpError(400, 'preview first, then send { "confirm": true }');
	const p = preview(name, flags);
	if (p.released && flags.force && body.confirmReleased !== true)
		throw new HttpError(409, `${name} is released: --force changes a live game's output. Confirm that separately ({ "confirmReleased": true }).`, { preview: p });
	const args = ['build', name, ...(flags.install ? ['--install'] : []), ...(flags.force ? ['--force'] : []), ...(flags.adopt ? ['--adopt'] : [])];
	const r = await runCli(args);
	return { command: `node soul/cli.mjs ${args.join(' ')}`, code: r.code, output: r.output, check: checkSummary(resolveGame(name)) };
});

route('POST', '/api/new', async (req, _m, body) => {
	const name = checkName(body?.name);
	const from = body?.from;
	if (typeof from !== 'string' || (!listTemplates().includes(from) && !listGames().includes(from))) throw new HttpError(400, `choose a template or game to start from`);
	if (body.app !== undefined && body.app !== '' && !/^[a-z0-9][a-z0-9_-]*$/.test(body.app)) throw new HttpError(400, `app "${body.app}" must be a folder name under apps/`);
	if (fs.existsSync(gameFile(name))) throw new HttpError(409, `games/${name}.json already exists`);
	const args = ['new', name, '--from', from, ...(body.app ? ['--app', body.app] : [])];
	const r = await runCli(args);
	if (r.code !== 0) throw new HttpError(400, r.output.trim());
	return { command: `node soul/cli.mjs ${args.join(' ')}`, output: r.output, ...describeGame(name) };
});

// --- HTTP -----------------------------------------------------------------------------------------

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml' };

function send(res, status, body, type = 'application/json; charset=utf-8') {
	const text = type.startsWith('application/json') ? JSON.stringify(body) : body;
	res.writeHead(status, {
		'Content-Type': type,
		'Cache-Control': 'no-store',
		'X-Content-Type-Options': 'nosniff',
		'X-Frame-Options': 'DENY',
		'Content-Security-Policy': "default-src 'self'; style-src 'self'; script-src 'self'; img-src 'self' data:; frame-ancestors 'none'",
	});
	res.end(text);
}

function readBody(req) {
	return new Promise((resolve, reject) => {
		let size = 0;
		const chunks = [];
		req.on('data', (c) => {
			size += c.length;
			if (size > MAX_BODY) {
				reject(new HttpError(413, 'body too large'));
				req.destroy();
			} else chunks.push(c);
		});
		req.on('end', () => {
			if (!size) return resolve(undefined);
			try {
				resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
			} catch {
				reject(new HttpError(400, 'body is not valid JSON'));
			}
		});
		req.on('error', reject);
	});
}

export function createServer() {
	let port = 0;
	const allowedHosts = () => [`127.0.0.1:${port}`, `localhost:${port}`];
	const server = http.createServer(async (req, res) => {
		try {
			// DNS rebinding: only answer requests addressed to this machine by name
			if (!allowedHosts().includes(req.headers.host)) throw new HttpError(403, 'unexpected Host header');
			const url = new URL(req.url, `http://${req.headers.host}`);
			if (req.method !== 'GET') {
				const origin = req.headers.origin;
				if (origin !== undefined && !allowedHosts().map((h) => `http://${h}`).includes(origin)) throw new HttpError(403, 'cross-origin request refused');
				if (!/^application\/json\b/.test(req.headers['content-type'] || '')) throw new HttpError(415, 'send JSON (Content-Type: application/json)');
			}
			if (url.pathname.startsWith('/api/')) {
				const r = routes.find((x) => x.method === req.method && x.re.test(url.pathname));
				if (!r) throw new HttpError(routes.some((x) => x.re.test(url.pathname)) ? 405 : 404, 'no such endpoint');
				const body = req.method === 'GET' ? undefined : await readBody(req);
				const out = await r.fn(req, url.pathname.match(r.re).slice(1), body, url.searchParams);
				return send(res, 200, out);
			}
			if (req.method !== 'GET') throw new HttpError(405, 'method not allowed');
			// the page formats values with soul's own rules, so it and the validator always agree
			if (url.pathname === '/units.js') return send(res, 200, fs.readFileSync(UNITS, 'utf8'), TYPES['.js']);
			const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1);
			if (!/^[a-z0-9-]+\.(html|js|css|svg)$/.test(file) || !fs.existsSync(path.join(PUBLIC, file))) throw new HttpError(404, 'not found');
			return send(res, 200, fs.readFileSync(path.join(PUBLIC, file), 'utf8'), TYPES[path.extname(file)]);
		} catch (e) {
			if (e instanceof HttpError) return send(res, e.status, { error: e.message, ...e.extra });
			if (e instanceof SoulError) return send(res, 400, { error: e.message, code: e.code });
			console.error(e);
			return send(res, 500, { error: String(e?.message || e) });
		}
	});
	const listen = (wanted = 4747) =>
		new Promise((resolve, reject) => {
			server.once('error', reject);
			server.listen(wanted, HOST, () => {
				port = server.address().port;
				resolve(port);
			});
		});
	return { server, listen };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
	const i = process.argv.indexOf('--port');
	const wanted = i > 0 ? Number(process.argv[i + 1]) : Number(process.env.SOUL_UI_PORT || 4747);
	const { listen } = createServer();
	listen(wanted).then(
		(port) => console.log(`soul ui: http://${HOST}:${port}/  (soul folder: ${rel(SOUL_ROOT) || 'soul'}; Ctrl+C to stop)`),
		(e) => {
			console.error(`soul ui: cannot listen on ${HOST}:${wanted}: ${e.message}`);
			process.exit(1);
		},
	);
}
