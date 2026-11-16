// Reads a game file and its `extends` chain, and merges them into one resolved definition.
import fs from 'node:fs';
import path from 'node:path';
import { dirs, rel } from './paths.mjs';
import { deepMerge, isPlainObject, stripComments } from './merge.mjs';

export class SoulError extends Error {
	constructor(code, message) {
		super(message);
		this.code = code;
	}
}

// Keys that belong to one game only. They are never inherited from a parent, so a reskin that
// extends another game can't silently reuse its gameID or install over its app.
export const OWN_ONLY_KEYS = ['gameID', 'gameName', 'app', 'released'];
const NOT_MERGED = ['$schema', '$comment', 'extends'];

export function readJson(file) {
	let text;
	try {
		text = fs.readFileSync(file, 'utf8');
	} catch {
		throw new SoulError('E_FILE', `cannot read ${rel(file)}`);
	}
	try {
		return JSON.parse(text);
	} catch (e) {
		const m = /position (\d+)/.exec(e.message);
		let where = '';
		if (m) {
			const before = text.slice(0, Number(m[1]));
			where = ` (line ${before.split('\n').length}, column ${before.length - before.lastIndexOf('\n')})`;
		}
		throw new SoulError('E_JSON', `${rel(file)} is not valid JSON${where}: ${e.message}`);
	}
}

export const listGames = () =>
	fs.existsSync(dirs.games)
		? fs.readdirSync(dirs.games).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort()
		: [];

export const listTemplates = () =>
	fs.existsSync(dirs.templates)
		? fs.readdirSync(dirs.templates).filter((f) => f.endsWith('.json')).map((f) => f.slice(0, -5)).sort()
		: [];

function locate(name) {
	const t = path.join(dirs.templates, `${name}.json`);
	const g = path.join(dirs.games, `${name}.json`);
	const hasT = fs.existsSync(t);
	const hasG = fs.existsSync(g);
	if (hasT && hasG)
		throw new SoulError('E_EXTENDS', `"${name}" is both a template and a game; rename one of them`);
	if (hasT) return { kind: 'template', name, file: t };
	if (hasG) return { kind: 'game', name, file: g };
	throw new SoulError(
		'E_EXTENDS',
		`extends "${name}", which is neither _template/${name}.json nor games/${name}.json`,
	);
}

function cleaned(data, isSelf) {
	const out = {};
	for (const [k, v] of Object.entries(data)) {
		if (NOT_MERGED.includes(k)) continue;
		if (!isSelf && OWN_ONLY_KEYS.includes(k)) continue;
		out[k] = stripComments(v);
	}
	return out;
}

/**
 * Resolve games/<name>.json.
 * Returns { name, file, chain, layers, own, parent, resolved }:
 *   own      — what the game file itself sets (without $schema/$comment/extends)
 *   parent   — everything it inherits (the merged chain without the game file)
 *   resolved — parent + own: the full definition the validator and generator work on
 *   layers   — each file in the chain, the game first: { kind, name, label, data } (data as it
 *              takes part in the merge), so a tool can tell where an inherited value comes from
 * With { data }, that object stands in for the game file's contents (unsaved edits); the file
 * itself is not read and does not have to exist.
 */
export function resolveGame(name, { data: unsaved } = {}) {
	const file = path.join(dirs.games, `${name}.json`);
	if (unsaved === undefined && !fs.existsSync(file)) throw new SoulError('E_FILE', `no game file games/${name}.json`);

	const nodes = [];
	const seen = new Set();
	let node = { kind: 'game', name, file };
	for (;;) {
		if (seen.has(`${node.kind}:${node.name}`))
			throw new SoulError('E_EXTENDS', `extends cycle: ${[...nodes.map((n) => n.name), node.name].join(' → ')}`);
		seen.add(`${node.kind}:${node.name}`);
		const data = nodes.length === 0 && unsaved !== undefined ? structuredClone(unsaved) : readJson(node.file);
		if (!isPlainObject(data)) throw new SoulError('E_TYPE', `${rel(node.file)} must contain a JSON object`);
		nodes.push({ ...node, data });
		if (data.extends === undefined) break;
		if (typeof data.extends !== 'string' || !data.extends)
			throw new SoulError('E_EXTENDS', `${rel(node.file)}: "extends" must be the name of a template or game`);
		node = locate(data.extends);
	}

	let parent = {};
	for (let i = nodes.length - 1; i >= 1; i--) parent = deepMerge(parent, cleaned(nodes[i].data, false));
	const own = cleaned(nodes[0].data, true);
	const notInherited = OWN_ONLY_KEYS.filter((k) => nodes.slice(1).some((n) => n.data[k] !== undefined));
	const label = (n) => (n.kind === 'game' ? `games/${n.name}` : n.name);
	return {
		name,
		file,
		notInherited,
		chain: nodes.slice(1).map(label),
		layers: nodes.map((n, i) => ({ kind: n.kind, name: n.name, label: label(n), data: cleaned(n.data, i === 0) })),
		own,
		parent,
		resolved: deepMerge(parent, own),
	};
}
