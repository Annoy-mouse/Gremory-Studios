#!/usr/bin/env node
// Copy soul's Claude Code setup into the repository's .claude/ folder:  node soul/claude/install.mjs
//   soul/claude/settings.json  → .claude/settings.json   (the hooks around file edits, allowed soul commands)
//   soul/claude/commands/*.md  → .claude/commands/        (/soul-change, /soul-new-game, /soul-art, /ship-check)
// Refuses to replace a .claude/settings.json that differs, unless --force. Rerunning is safe.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '..', '..');
const force = process.argv.includes('--force');
const rel = (p) => path.relative(ROOT, p).split(path.sep).join('/');

const pairs = [[path.join(HERE, 'settings.json'), path.join(ROOT, '.claude', 'settings.json'), true]];
for (const f of fs.readdirSync(path.join(HERE, 'commands')).filter((f) => f.endsWith('.md')))
	pairs.push([path.join(HERE, 'commands', f), path.join(ROOT, '.claude', 'commands', f), false]);

let refused = 0;
for (const [from, to, guarded] of pairs) {
	const content = fs.readFileSync(from);
	if (fs.existsSync(to)) {
		if (fs.readFileSync(to).equals(content)) {
			console.log(`unchanged  ${rel(to)}`);
			continue;
		}
		if (guarded && !force) {
			console.log(`refused    ${rel(to)} already exists and differs. Merge ${rel(from)} into it by hand, or rerun with --force to replace it.`);
			refused++;
			continue;
		}
	}
	fs.mkdirSync(path.dirname(to), { recursive: true });
	const existed = fs.existsSync(to);
	fs.writeFileSync(to, content);
	console.log(`${existed ? 'updated  ' : 'installed'}  ${rel(to)}`);
}
if (!refused) console.log('\nDone. Restart Claude Code (or open a new session) in this folder to load the hooks and commands.');
process.exit(refused ? 1 : 0);
