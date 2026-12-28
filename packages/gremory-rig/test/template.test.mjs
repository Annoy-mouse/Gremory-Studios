import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TEMPLATES, assembleBee, BEE_PARTS } from '../src/template.js';
import { solve, Playback, splitPath } from '../src/core.js';

const fakeImages = (names) => Object.fromEntries(names.map((n, i) => [n, { src: `${n}.png`, w: 80 + i * 3, h: 120 + i * 2 }]));

test('every template prompt lists exactly its parts, in order', () => {
	for (const [id, t] of Object.entries(TEMPLATES)) {
		const text = fs.readFileSync(new URL(`../${t.prompt}`, import.meta.url), 'utf8');
		const listed = [...text.matchAll(/^\s*\d+\.\s+([a-z-]+):/gm)].map((m) => m[1]);
		assert.deepEqual(listed, t.parts.map((p) => p.name), `${id}: the prompt's numbered parts differ from the template`);
	}
});

test('a full bee builds, and every animation names real bones and slots', () => {
	const names = BEE_PARTS.map((p) => p.name);
	const rig = assembleBee(fakeImages(names), Object.fromEntries(names.map((n) => [n, n])));
	for (const [name, a] of Object.entries(rig.animations)) {
		for (const path of Object.keys(a.tracks)) {
			const [kind, id] = splitPath(path);
			const found = kind === 'bone' ? rig.bones.some((b) => b.id === id) : rig.slots.some((s) => s.id === id);
			assert.ok(found, `${name}: ${path} names nothing`);
		}
	}
	// paired parts come out twice, the right side mirrored
	assert.ok(rig.slots.some((s) => s.id === 'leg-front-upper-R'));
	assert.equal(rig.bones.find((b) => b.id === 'side-R').sx, -1);
	const pb = new Playback(rig);
	for (const name of Object.keys(rig.animations)) {
		pb.play(name, { mix: 0 });
		pb.update(0.3);
		for (const d of solve(rig, pb.pose()).draws) assert.ok(d.matrix.every(Number.isFinite), `${name}: ${d.slot} has a broken matrix`);
	}
});

test('a bee with only a few parts still builds', () => {
	const rig = assembleBee(fakeImages(['head', 'thorax']), { head: 'head', thorax: 'thorax' });
	assert.equal(rig.slots.length, 2);
	assert.ok(rig.animations.idle && !rig.animations.blink, 'no blink without shut eyes');
});
