#!/usr/bin/env node
// Runs AssetPack for `node soul/cli.mjs pack`. Lives in soul/pack/ so it resolves @assetpack/core from
// soul/pack/node_modules (outside the pnpm workspace).
//   node soul/pack/run.mjs <raw-assets dir> <output dir>
// Writes the packed files and <output>/manifest.json, then prints "ok".
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { AssetPack } from '@assetpack/core';
import { pixiPipes } from '@assetpack/core/pixi';

const [entry, output] = process.argv.slice(2).map((p) => path.resolve(p));
if (!entry || !output) {
	console.error('usage: node soul/pack/run.mjs <raw-assets> <output>');
	process.exit(2);
}
fs.rmSync(output, { recursive: true, force: true }); // no stale hashed files from an earlier pack

const pack = new AssetPack({
	entry,
	output,
	cache: false, // the same inputs always give the same outputs; nothing to go stale between machines
	cacheLocation: fs.mkdtempSync(path.join(os.tmpdir(), 'soul-assetpack-')), // scratch, never in the repo
	logLevel: 'warn',
	ignore: ['**/*.md', '**/.gitkeep'], // notes for people, not assets
	pipes: [
		...pixiPipes({
			// default = as painted; low = half size for phones and low-power devices
			resolutions: { default: 1, low: 0.5 },
			compression: { webp: { quality: 90 }, png: true, jpg: false, avif: false },
			texturePacker: { addFrameNames: true, texturePacker: { padding: 2, removeFileExtension: false, nameStyle: 'relative' } },
			manifest: { output: path.join(output, 'manifest.json') },
		}),
	],
});
try {
	await pack.run();
} finally {
	fs.rmSync(pack.config.cacheLocation, { recursive: true, force: true });
}
console.log('ok');
