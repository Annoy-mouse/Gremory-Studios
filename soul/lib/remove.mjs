// Deleting a game, undoably. The game file and its soul/build/<game>/ output move to
// soul/.trash/<stamp>-<game>/ (git-ignored), from where `restore` puts them back. Refused while another
// game extends it (that game would break), and for a released game without --force.
// An app's installed config.ts is the app's: it stays where it is.
import fs from 'node:fs';
import path from 'node:path';
import { SOUL_ROOT, dirs, rel } from './paths.mjs';
import { listGames, readJson, resolveGame } from './load.mjs';
import { Refusal } from './build.mjs';

export const trashDir = () => path.join(SOUL_ROOT, '.trash');

/** Games whose inheritance chain includes `name`. */
export function dependents(name) {
	return listGames().filter((g) => {
		if (g === name) return false;
		try {
			return resolveGame(g).layers.some((l) => l.kind === 'game' && l.name === name); // the chain lists games as games/<name>
		} catch {
			try {
				return readJson(path.join(dirs.games, `${g}.json`)).extends === name;
			} catch {
				return false;
			}
		}
	});
}

/** Move a game to the trash. Returns { id, moved: [paths] }. Throws Refusal when it can't. */
export function removeGame(name, { force = false } = {}) {
	const file = path.join(dirs.games, `${name}.json`);
	if (!fs.existsSync(file)) throw new Refusal(`no game called "${name}" (games/${name}.json)`);
	const kids = dependents(name);
	if (kids.length) throw new Refusal(`${kids.join(', ')} extend${kids.length === 1 ? 's' : ''} ${name}; change or delete ${kids.length === 1 ? 'it' : 'them'} first`);
	let released = false;
	try {
		released = readJson(file).released === true;
	} catch {
		/* a broken file can always go */
	}
	if (released && !force) throw new Refusal(`${name} is released ("released": true); delete it only if it's really gone from Stake, with --force`);
	const id = `${new Date().toISOString().replace(/[-:]/g, '').replace(/\..*$/, '')}-${name}`;
	const into = path.join(trashDir(), id);
	fs.mkdirSync(into, { recursive: true });
	const moved = [];
	fs.renameSync(file, path.join(into, `${name}.json`));
	moved.push(rel(file));
	const build = path.join(dirs.build, name);
	if (fs.existsSync(build)) {
		for (const f of fs.readdirSync(build)) fs.chmodSync(path.join(build, f), 0o644); // generated files are read-only
		fs.renameSync(build, path.join(into, 'build'));
		moved.push(`${rel(build)}/`);
	}
	return { id, moved, trash: rel(into) };
}

/** Deleted games, newest first: [{ id, name }] */
export function trashed() {
	if (!fs.existsSync(trashDir())) return [];
	return fs
		.readdirSync(trashDir())
		.filter((d) => /^\d{8}T\d{6}-[a-z0-9-]+$/.test(d))
		.sort()
		.reverse()
		.map((id) => ({ id, name: id.replace(/^\d{8}T\d{6}-/, '') }));
}

/** Put a deleted game back. `which` is a trash id or a game name (its newest copy). */
export function restoreGame(which) {
	const hit = trashed().find((t) => t.id === which) || trashed().find((t) => t.name === which);
	if (!hit) throw new Refusal(`nothing called "${which}" in soul/.trash`);
	const from = path.join(trashDir(), hit.id);
	const file = path.join(dirs.games, `${hit.name}.json`);
	if (fs.existsSync(file)) throw new Refusal(`games/${hit.name}.json exists again; rename or delete it first`);
	fs.mkdirSync(dirs.games, { recursive: true });
	fs.renameSync(path.join(from, `${hit.name}.json`), file);
	const build = path.join(dirs.build, hit.name);
	if (fs.existsSync(path.join(from, 'build')) && !fs.existsSync(build)) {
		fs.mkdirSync(dirs.build, { recursive: true });
		fs.renameSync(path.join(from, 'build'), build);
		for (const f of fs.readdirSync(build)) fs.chmodSync(path.join(build, f), 0o444);
	}
	fs.rmSync(from, { recursive: true, force: true });
	return { name: hit.name, file: rel(file) };
}
