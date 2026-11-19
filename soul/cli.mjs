#!/usr/bin/env node
// soul: the Gremory game authoring CLI. Run from the repository root:  node soul/cli.mjs <command>
// No dependencies beyond Node 22 (the engine's own requirement).
import fs from 'node:fs';
import path from 'node:path';
import { dirs, rel } from './lib/paths.mjs';
import { SoulError, listGames, listTemplates, readJson, resolveGame } from './lib/load.mjs';
import { validate, validateAcross } from './schema/validate.mjs';
import { toEngine } from './lib/generate.mjs';
import { parseConfigFile } from './lib/emit.mjs';
import { diffConfigs } from './lib/diff.mjs';
import { formatJson } from './lib/json.mjs';
import { Refusal, checkStates, orphanBuilds, planBuild, writeReadOnly } from './lib/build.mjs';
import { inspectArt, planArt } from './lib/art.mjs';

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
  node soul/cli.mjs art <game> [--install] [--force]
        Check the game's symbol art in apps/<app>/art/symbols/<SYMBOL>.kra|.png (Krita or PNG):
        one square, transparent image per symbol. --install copies it to src/assets/symbols/ and
        writes src/game/symbolArt.ts, the PixiJS asset map. Writes nothing if any art has errors.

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
		planBuild(r.game, { install: args.flags.has('install'), force: args.flags.has('force'), adopt: args.flags.has('adopt') }),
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
		const { files, notes } = checkStates(r.game);
		for (const n of notes) console.log(`${dim('note')}  ${n}`);
		for (const { file, state } of files) {
			if (state !== 'ok') problems++;
			console.log(`${state === 'ok' ? green('ok   ') : red('FAIL ')} ${rel(file)}${state === 'ok' ? '' : `  ${state}`}`);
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

function cmdArt(args) {
	const [name] = args._;
	if (!name) throw new Refusal('usage: art <game> [--install] [--force]');
	const [r] = loadAndValidate([name]);
	if (r.result.errors.length) {
		printFindings(name, r.result);
		console.log(red('\nfix the game file first: art is checked against its symbols'));
		return 1;
	}
	const art = inspectArt(r.game);
	console.log(dim(`apps/${art.app}/art/symbols  ·  ${art.symbols.length} of ${art.symbols.length + art.missing.length} symbols painted`));
	for (const s of art.symbols)
		if (s.info && !s.errors.length) console.log(`  ${green('✓')} ${s.symbol.padEnd(6)} ${dim(`${s.source}  ${s.info.width}x${s.info.height}`)}`);
	printFindings(`${name} art`, art);
	if (art.errors.length) {
		console.log(red('\nnothing installed: fix the art errors above first'));
		return 1;
	}
	if (!args.flags.has('install')) {
		console.log(dim(`\ncheck only. Install with: node soul/cli.mjs art ${name} --install`));
		return 0;
	}
	const steps = planArt(r.game, art, { force: args.flags.has('force') });
	const refused = steps.filter((s) => s.action === 'refuse');
	if (refused.length) {
		for (const s of refused) console.log(`${red('refused')} ${s.why}`);
		console.log(red('\nnothing written'));
		return 2;
	}
	console.log('');
	for (const s of steps) {
		if (s.action !== 'unchanged') writeReadOnly(s.file, s.content);
		const label = { create: green('created  '), update: green('updated  '), unchanged: dim('unchanged'), overwrite: yellow('overwrote') }[s.action];
		console.log(`${label} ${rel(s.file)}`);
	}
	return 0;
}

// --- main ---------------------------------------------------------------------------------------

const commands = { new: cmdNew, validate: cmdValidate, build: cmdBuild, check: cmdCheck, diff: cmdDiff, show: cmdShow, art: cmdArt };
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
