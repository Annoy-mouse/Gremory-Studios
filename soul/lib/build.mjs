// What a build would write, and what state the generated files are in, without printing anything.
// The CLI (build, check) and the local UI (soul/ui) both use these, so a preview in the UI is
// exactly what `node soul/cli.mjs build` will do.
import fs from 'node:fs';
import path from 'node:path';
import { dirs, rel, appConfigPath } from './paths.mjs';
import { listGames } from './load.mjs';
import { toConfigFe, toEngine } from './generate.mjs';
import { headerLines, inspect, renderJson, renderTs, valueHash } from './emit.mjs';

/** A build that cannot go ahead as asked (bad --install target, usage). The CLI exits 2. */
export class Refusal extends Error {}

export const buildCmd = (name) => `node soul/cli.mjs build ${name}`;

/** What a build would write for one game: [{ file, content, kind, hash, install?, engine? }] */
export function outputsFor(game, { install }) {
	const engine = toEngine(game.resolved);
	const header = headerLines(game, buildCmd(game.name));
	const ts = renderTs(engine, header);
	const fe = toConfigFe(engine);
	const outs = [
		{ file: path.join(dirs.build, game.name, 'config.ts'), content: ts, kind: 'ts', hash: valueHash(engine) },
		{ file: path.join(dirs.build, game.name, `config_fe_${engine.gameID}.json`), content: renderJson(fe, header), kind: 'json', hash: valueHash(fe) },
	];
	if (install) {
		if (!game.resolved.app) throw new Refusal(`${game.name}: --install needs "app" in games/${game.name}.json (the folder under apps/)`);
		const target = appConfigPath(game.resolved.app);
		if (!fs.existsSync(path.dirname(target))) throw new Refusal(`${game.name}: ${rel(path.dirname(target))} does not exist; is "app" right?`);
		outs.push({ file: target, content: ts, kind: 'ts', hash: valueHash(engine), install: true, engine });
	}
	return outs;
}

/** Decide what to do with each output without touching disk. Refusals are collected, not thrown. */
export function plan(outs, { force, adopt }) {
	return outs.map((o) => {
		if (!fs.existsSync(o.file)) return { ...o, action: 'create' };
		const text = fs.readFileSync(o.file, 'utf8');
		if (text === o.content) return { ...o, action: 'unchanged' };
		const info = inspect(text, o.kind);
		// same values, different bytes (CRLF checkout, prettier): leave it alone rather than fight the formatter
		if (info.generated && !info.handEdited && info.hash === o.hash && tsHeaderSame(text, o.content)) return { ...o, action: 'unchanged' };
		if (!info.generated) {
			if (o.install && adopt) return { ...o, action: 'adopt', previous: text };
			if (!o.install && force) return { ...o, action: 'overwrite' };
			return { ...o, action: 'refuse', previous: text, why: o.install ? `${rel(o.file)} was not written by soul. Run with --adopt to let soul own it from now on (differences listed below).` : `${rel(o.file)} is not a soul file; remove it or use --force.` };
		}
		if (info.handEdited && !force)
			return { ...o, action: 'refuse', why: `${rel(o.file)} was edited by hand since soul wrote it. Move the change into the game file, then rebuild (or --force to discard the edit).` };
		return { ...o, action: info.handEdited ? 'overwrite' : 'update' };
	});
}

// The header names the game file and its inheritance chain; if that changed, rewrite even when values match.
const firstLines = (t) => t.replace(/\r\n/g, '\n').split('\n').slice(0, 3).join('\n');
const tsHeaderSame = (a, b) => firstLines(a) === firstLines(b) || a.trimStart().startsWith('{');

// "released": true freezes a live game (Stake allows only cosmetic changes after approval).
// Creating a missing file is fine; changing an existing one needs --force.
export function frozen(game, s, force) {
	if (!game.resolved.released || force || !['update', 'overwrite', 'adopt'].includes(s.action)) return s;
	return { ...s, action: 'refuse', frozen: true, why: `${rel(s.file)} belongs to ${game.name}, which is released ("released": true), so its output is frozen. Rebuild with --force only for a change Stake has agreed to.` };
}

/** Every step `build` would take for one game (validated already), in order. Writes nothing. */
export function planBuild(game, { install = false, force = false, adopt = false } = {}) {
	return plan(outputsFor(game, { install }), { force, adopt })
		.map((s) => frozen(game, s, force))
		.map((s) => ({ ...s, game: game.name }));
}

export function writeReadOnly(file, content) {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	if (fs.existsSync(file)) fs.chmodSync(file, 0o644);
	const tmp = `${file}.soul-tmp`;
	fs.writeFileSync(tmp, content);
	fs.renameSync(tmp, file);
	fs.chmodSync(file, 0o444); // read-only: an editor will warn before anyone types into it
}

export function orphanBuilds() {
	if (!fs.existsSync(dirs.build)) return [];
	const games = new Set(listGames());
	return fs.readdirSync(dirs.build, { withFileTypes: true }).filter((e) => e.isDirectory() && !games.has(e.name)).map((e) => e.name);
}

/**
 * What `check` sees for one valid game: { files: [{ file, state }], notes: [...] }.
 * state is 'ok' or the reason the file needs a rebuild (the same words `check` prints).
 */
export function checkStates(game) {
	const notes = [];
	const outs = outputsFor(game, { install: false });
	const target = game.resolved.app && appConfigPath(game.resolved.app);
	if (target && fs.existsSync(target)) {
		const info = inspect(fs.readFileSync(target, 'utf8'), 'ts');
		if (info.generated) outs.push({ file: target, content: outs[0].content, kind: 'ts', hash: outs[0].hash });
		else notes.push(`${rel(target)} is not managed by soul yet (build --install --adopt)`);
	}
	const files = outs.map((o) => {
		let state = 'ok';
		if (!fs.existsSync(o.file)) state = 'missing: run the build';
		else {
			const text = fs.readFileSync(o.file, 'utf8');
			if (text !== o.content) {
				const info = inspect(text, o.kind);
				if (!info.generated) state = 'not a soul file any more: rebuild';
				else if (info.handEdited) state = 'HAND-EDITED: move the change into the game file';
				else if (info.hash !== o.hash) state = 'stale: the game file changed since the last build';
			}
		}
		return { file: o.file, state };
	});
	return { files, notes };
}
