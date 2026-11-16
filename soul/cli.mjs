#!/usr/bin/env node
// soul: the Gremory game authoring CLI. Run from the repository root:  node soul/cli.mjs <command>
// No dependencies beyond Node 22 (the engine's own requirement).
import fs from 'node:fs';
import path from 'node:path';
import { dirs, rel, appConfigPath } from './lib/paths.mjs';
import { SoulError, listGames, listTemplates, readJson, resolveGame } from './lib/load.mjs';
import { validate, validateAcross } from './schema/validate.mjs';
import { toConfigFe, toEngine } from './lib/generate.mjs';
import { headerLines, inspect, parseConfigFile, renderJson, renderTs, valueHash } from './lib/emit.mjs';
import { diffConfigs } from './lib/diff.mjs';
import { formatJson } from './lib/json.mjs';

const HELP = `soul: define a Gremory game by filling in values

  node soul/cli.mjs new <game> --from <template> [--app <app>]
        Scaffold games/<game>.json from a template (only placeholders to fill in).
  node soul/cli.mjs validate [game ...] [--strict] [--json]
        Check game files (all if none named). --strict makes warnings fail too.
  node soul/cli.mjs build [game ...] [--install] [--force] [--adopt]
        Validate, then write soul/build/<game>/config.ts and config_fe_<gameID>.json.
        --install also writes apps/<app>/src/game/config.ts (the game file's "app").
        --adopt   lets --install replace an app config.ts that soul did not write yet.
        --force   overwrites generated files that were edited by hand, and changes the output
                  of a released game ("released": true).
  node soul/cli.mjs check [game ...]
        Fail if any generated file is missing, stale or hand-edited (for CI / pre-commit).
  node soul/cli.mjs diff <game> <config.ts | config_fe_*.json> [--strict]
        Compare what soul generates with another config, e.g. the math SDK's own output.
  node soul/cli.mjs show <game> [--engine]
        Print the resolved definition (everything inherited), or with --engine the engine config.

Exit codes: 0 ok · 1 validation/check/diff failures · 2 refused or usage error`;

// --- small helpers ------------------------------------------------------------------------------

const color = process.stdout.isTTY && !process.env.NO_COLOR;
const paint = (code) => (s) => (color ? `\x1b[${code}m${s}\x1b[0m` : s);
const red = paint(31), yellow = paint(33), green = paint(32), dim = paint(2);

function parseArgs(argv) {
	const args = { _: [], flags: new Set(), opts: {} };
	for (let i = 0; i < argv.length; i++) {
		const a = argv[i];
		if (a === '--from' || a === '--app') args.opts[a.slice(2)] = argv[++i];
		else if (a.startsWith('--')) args.flags.add(a.slice(2));
		else args._.push(a);
	}
	return args;
}

class Refusal extends Error {}
const buildCmd = (name) => `node soul/cli.mjs build ${name}`;

function printFindings(name, { errors, warnings }) {
	const head = errors.length ? red(`✗ ${name}`) : warnings.length ? yellow(`! ${name}`) : green(`✓ ${name}`);
	const counts = [errors.length && `${errors.length} error${errors.length > 1 ? 's' : ''}`, warnings.length && `${warnings.length} warning${warnings.length > 1 ? 's' : ''}`].filter(Boolean).join(', ');
	console.log(`${head}${counts ? `: ${counts}` : ''}`);
	for (const f of errors) console.log(`  ${red('error')} ${f.code.padEnd(28)} ${dim(f.path || '(top level)')}\n        ${f.message}`);
	for (const f of warnings) console.log(`  ${yellow('warn ')} ${f.code.padEnd(28)} ${dim(f.path || '(top level)')}\n        ${f.message}`);
}

/** Resolve + validate a set of games. Returns [{ game, result }] with cross-game errors folded in. */
function loadAndValidate(names) {
	const all = names.length ? names : listGames();
	if (!all.length) throw new SoulError('E_FILE', 'no games yet: create one with `node soul/cli.mjs new <game> --from <template>`');
	const out = [];
	for (const name of all) {
		try {
			const game = resolveGame(name);
			out.push({ name, game, result: validate(game) });
		} catch (e) {
			if (!(e instanceof SoulError)) throw e;
			out.push({ name, game: null, result: { errors: [{ code: e.code, path: '', message: e.message }], warnings: [] } });
		}
	}
	// cross-game checks always look at every game, so a new game can't reuse an existing gameID
	const everyone = listGames().map((n) => out.find((o) => o.name === n)?.game ?? tryResolve(n)).filter(Boolean);
	for (const err of validateAcross(everyone)) out.find((o) => o.name === err.game)?.result.errors.push(err);
	return out;
}
function tryResolve(name) {
	try {
		return resolveGame(name);
	} catch {
		return null;
	}
}

/** What a build would write for one game: [{ file, content, kind, install }] */
function outputsFor(game, { install }) {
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
function plan(outs, { force, adopt }) {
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
function frozen(game, s, force) {
	if (!game.resolved.released || force || !['update', 'overwrite', 'adopt'].includes(s.action)) return s;
	return { ...s, action: 'refuse', why: `${rel(s.file)} belongs to ${game.name}, which is released ("released": true), so its output is frozen. Rebuild with --force only for a change Stake has agreed to.` };
}

function writeReadOnly(file, content) {
	fs.mkdirSync(path.dirname(file), { recursive: true });
	if (fs.existsSync(file)) fs.chmodSync(file, 0o644);
	const tmp = `${file}.soul-tmp`;
	fs.writeFileSync(tmp, content);
	fs.renameSync(tmp, file);
	fs.chmodSync(file, 0o444); // read-only: an editor will warn before anyone types into it
}

function orphanBuilds() {
	if (!fs.existsSync(dirs.build)) return [];
	const games = new Set(listGames());
	return fs.readdirSync(dirs.build, { withFileTypes: true }).filter((e) => e.isDirectory() && !games.has(e.name)).map((e) => e.name);
}

// --- commands -----------------------------------------------------------------------------------

function cmdNew(args) {
	const [name] = args._;
	if (!name) throw new Refusal('usage: new <game> --from <template> [--app <app>]');
	if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) throw new Refusal(`game name "${name}" must be lowercase letters, digits and - (it becomes games/${name}.json)`);
	const file = path.join(dirs.games, `${name}.json`);
	if (fs.existsSync(file)) throw new Refusal(`games/${name}.json already exists`);
	const from = args.opts.from;
	const choices = [...listTemplates(), ...listGames().map((g) => `${g}  (game)`)];
	if (!from) throw new Refusal(`choose what to start from with --from <name>:\n${choices.map((c) => `  ${c.padEnd(10)}${describe(c)}`).join('\n')}`);
	if (!listTemplates().includes(from) && !listGames().includes(from)) throw new Refusal(`no template or game called "${from}". Options:\n  ${choices.join('\n  ')}`);
	const data = {
		$schema: '../schema/game.schema.json',
		$comment: `Only what differs from "${from}". See everything inherited with: node soul/cli.mjs show ${name}`,
		extends: from,
		...(args.opts.app ? { app: args.opts.app } : {}),
		gameName: '<fill in: display name>',
		gameID: '<fill in: math-sdk game_id (letters, digits, _)>',
	};
	fs.mkdirSync(dirs.games, { recursive: true });
	fs.writeFileSync(file, formatJson(data));
	console.log(`${green('created')} ${rel(file)} (extends ${from})`);
	console.log(`next: fill in the placeholders and change what differs, then: node soul/cli.mjs validate ${name}`);
	return 0;
}
function describe(choice) {
	const name = choice.split(' ')[0];
	const f = path.join(dirs.templates, `${name}.json`);
	if (!fs.existsSync(f)) return '';
	try {
		const c = readJson(f).$comment;
		return c ? dim(`  ${c}`) : '';
	} catch {
		return '';
	}
}

function cmdValidate(args) {
	const results = loadAndValidate(args._);
	const fails = (r) => r.result.errors.length || (args.flags.has('strict') && r.result.warnings.length);
	if (args.flags.has('json')) {
		console.log(JSON.stringify(results.map((r) => ({ game: r.name, ...r.result })), null, 2));
		return results.some(fails) ? 1 : 0;
	}
	let failed = 0;
	for (const r of results) {
		printFindings(r.name, r.result);
		if (r.result.errors.length || (args.flags.has('strict') && r.result.warnings.length)) failed++;
	}
	console.log(failed ? red(`\n${failed} of ${results.length} game(s) failed validation`) : green(`\nall ${results.length} game(s) valid`));
	return failed ? 1 : 0;
}

function cmdBuild(args) {
	const results = loadAndValidate(args._);
	const bad = results.filter((r) => r.result.errors.length || (args.flags.has('strict') && r.result.warnings.length));
	if (bad.length) {
		for (const r of bad) printFindings(r.name, r.result);
		console.log(red(`\nnothing written: fix the errors above first`));
		return 1;
	}
	for (const r of results) if (r.result.warnings.length) printFindings(r.name, r.result);

	const steps = results.flatMap((r) =>
		plan(outputsFor(r.game, { install: args.flags.has('install') }), { force: args.flags.has('force'), adopt: args.flags.has('adopt') })
			.map((s) => frozen(r.game, s, args.flags.has('force')))
			.map((s) => ({ ...s, game: r.name })),
	);
	const refused = steps.filter((s) => s.action === 'refuse');
	if (refused.length) {
		for (const s of refused) {
			console.log(`${red('refused')} ${s.why}`);
			if (s.install && s.previous !== undefined) printDiff(s.engine, parseConfigFile(s.previous, s.file), false, '          ');
		}
		console.log(red('\nnothing written'));
		return 2;
	}
	for (const s of steps) {
		if (s.action !== 'unchanged') writeReadOnly(s.file, s.content);
		const label = { create: green('created  '), update: green('updated  '), unchanged: dim('unchanged'), overwrite: yellow('overwrote'), adopt: yellow('adopted  ') }[s.action];
		console.log(`${label} ${rel(s.file)}`);
	}
	for (const o of orphanBuilds()) console.log(`${yellow('note')}     soul/build/${o}/ has no game file any more; delete it if the game is gone`);
	return 0;
}

function cmdCheck(args) {
	const results = loadAndValidate(args._);
	let problems = 0;
	for (const r of results) {
		if (r.result.errors.length) {
			printFindings(r.name, r.result);
			problems++;
			continue;
		}
		const outs = outputsFor(r.game, { install: false });
		const target = r.game.resolved.app && appConfigPath(r.game.resolved.app);
		if (target && fs.existsSync(target)) {
			const info = inspect(fs.readFileSync(target, 'utf8'), 'ts');
			if (info.generated) outs.push({ file: target, content: outs[0].content, kind: 'ts', hash: outs[0].hash });
			else console.log(`${dim('note')}  ${rel(target)} is not managed by soul yet (build --install --adopt)`);
		}
		for (const o of outs) {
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
			if (state !== 'ok') problems++;
			console.log(`${state === 'ok' ? green('ok   ') : red('FAIL ')} ${rel(o.file)}${state === 'ok' ? '' : `  ${state}`}`);
		}
	}
	for (const o of orphanBuilds()) console.log(`${yellow('note')}  soul/build/${o}/ has no game file`);
	console.log(problems ? red(`\n${problems} problem(s): see the FAIL lines above`) : green('\nevery generated file matches its game file'));
	return problems ? 1 : 0;
}

function printDiff(engine, other, strict, indent = '  ', order = true) {
	const { differences, notes } = diffConfigs(engine, other, { strict, order });
	if (!differences.length) console.log(`${indent}${green('no differences')}`);
	for (const d of differences) console.log(`${indent}${d.path}\n${indent}  soul:  ${d.ours}\n${indent}  other: ${d.theirs}`);
	for (const n of notes) console.log(`${indent}${dim(`note: ${n}`)}`);
	return differences.length;
}

function cmdDiff(args) {
	const [name, file] = args._;
	if (!name || !file) throw new Refusal('usage: diff <game> <config.ts | config_fe_*.json> [--strict]');
	const [r] = loadAndValidate([name]);
	if (r.result.errors.length) {
		printFindings(name, r.result);
		return 1;
	}
	const abs = path.resolve(file);
	const other = parseConfigFile(fs.readFileSync(abs, 'utf8'), abs);
	console.log(`soul games/${name}.json  vs  ${rel(abs)}`);
	return printDiff(toEngine(r.game.resolved), other, args.flags.has('strict'), '  ', !abs.endsWith('.json')) ? 1 : 0;
}

function cmdShow(args) {
	const [name] = args._;
	if (!name) throw new Refusal('usage: show <game> [--engine]');
	const game = resolveGame(name);
	console.log(dim(`// games/${name}.json${game.chain.length ? ` inherits ${game.chain.join(' → ')}` : ''}`));
	console.log(JSON.stringify(args.flags.has('engine') ? toEngine(game.resolved) : game.resolved, null, 2));
	return 0;
}

// --- main ---------------------------------------------------------------------------------------

const commands = { new: cmdNew, validate: cmdValidate, build: cmdBuild, check: cmdCheck, diff: cmdDiff, show: cmdShow };
const [cmd, ...rest] = process.argv.slice(2);
if (!cmd || cmd === 'help' || cmd === '--help' || !commands[cmd]) {
	console.log(HELP);
	process.exit(cmd && !['help', '--help'].includes(cmd) ? 2 : 0);
}
try {
	process.exit(commands[cmd](parseArgs(rest)));
} catch (e) {
	if (e instanceof Refusal || e instanceof SoulError) {
		console.error(red(e.message));
		process.exit(2);
	}
	throw e;
}
