// Links the studio-owned Soul Fall math (apps/soul-fall/math/soul) into the
// pinned Stake Engine math-sdk submodule. The SDK only looks for games in its own
// `games/` folder, so this exposes ours there without modifying the upstream SDK.
//
// Usage (from the repository root):  pnpm --filter=soul-fall run math:link
import { existsSync, lstatSync, readFileSync, appendFileSync, symlinkSync, realpathSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const gameId = 'soul';
const source = path.join(appDir, 'math', gameId);
const sdkDir = path.join(appDir, 'math-sdk');
const linkPath = path.join(sdkDir, 'games', gameId);

if (!existsSync(path.join(sdkDir, 'games'))) {
	console.error('math-sdk is not initialised. From the repository root run:\n  git submodule update --init -- apps/soul-fall/math-sdk');
	process.exit(1);
}

let linked = false;
try {
	linked = lstatSync(linkPath).isSymbolicLink() || realpathSync(linkPath) !== linkPath;
} catch {
	// not present yet
}

if (linked) {
	if (realpathSync(linkPath) !== realpathSync(source)) {
		console.error(`${linkPath} links somewhere else. Remove it and run this again.`);
		process.exit(1);
	}
	console.log(`Already linked: ${linkPath} -> ${source}`);
} else if (existsSync(linkPath)) {
	console.error(`${linkPath} exists and is a real folder. Move it out of the SDK, then run this again.`);
	process.exit(1);
} else {
	// 'junction' needs no admin rights on Windows; the type is ignored elsewhere.
	symlinkSync(source, linkPath, 'junction');
	console.log(`Linked ${linkPath} -> ${source}`);
}

// Keep the link from showing up as a change inside the submodule.
const excludeFile = path.resolve(
	sdkDir,
	execFileSync('git', ['rev-parse', '--git-path', 'info/exclude'], { cwd: sdkDir, encoding: 'utf8' }).trim(),
);
const entry = `/games/${gameId}`;
const current = existsSync(excludeFile) ? readFileSync(excludeFile, 'utf8') : '';
if (!current.split(/\r?\n/).includes(entry)) appendFileSync(excludeFile, `${current.endsWith('\n') || !current ? '' : '\n'}${entry}\n`);
