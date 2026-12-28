// node packages/gremory-rig/test/core.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRig, normalize, solve, poseAt, sample, EASES, easeFn, Playback, blendPoses, apply, splitPath, meshGrid, invert, mul } from '../src/core.js';

const close = (a, b, eps = 1e-6) => assert.ok(Math.abs(a - b) < eps, `${a} != ${b}`);

function arm() {
	const rig = createRig('arm');
	rig.images.a = { src: 'a.png', w: 100, h: 20 };
	rig.bones.push({ id: 'upper', parent: 'root', x: 10, y: 0 }, { id: 'lower', parent: 'upper', x: 100, y: 0 });
	rig.slots.push({ id: 'skin', bone: 'lower', image: 'a', anchor: [0, 0.5] });
	rig.animations.wave = { duration: 1, tracks: { 'bone.upper.rot': [{ t: 0, v: 0, ease: 'linear' }, { t: 1, v: 90 }] }, events: [{ t: 0.5, name: 'mid' }] };
	return normalize(rig);
}

test('easing presets start at 0 and end at 1', () => {
	for (const [name, f] of Object.entries(EASES)) {
		close(f(0), 0, 1e-3);
		close(f(1), 1, 1e-3);
		assert.ok(Number.isFinite(f(0.5)), name);
	}
	close(easeFn([0.25, 0.1, 0.25, 1])(0.5), 0.8024, 1e-3); // CSS 'ease'
	close(EASES.inOut(0.5), 0.5, 1e-3);
});

test('sample blends numbers and arrays, steps strings, holds the ends', () => {
	const keys = [{ t: 0, v: 0 }, { t: 2, v: 10 }];
	close(sample(keys, -1), 0);
	close(sample(keys, 1), 5);
	close(sample(keys, 5), 10);
	assert.deepEqual(sample([{ t: 0, v: [0, 0] }, { t: 1, v: [2, 4] }], 0.5), [1, 2]);
	assert.equal(sample([{ t: 0, v: 'open' }, { t: 1, v: 'shut' }], 0.5), 'open');
	assert.equal(sample([{ t: 0, v: 0, ease: 'step' }, { t: 1, v: 1 }], 0.99), 0);
});

test('bones chain: a child follows its parent', () => {
	const rig = arm();
	const s0 = solve(rig);
	assert.deepEqual(apply(s0.world.lower, 0, 0).map(Math.round), [110, 0]);
	const s1 = solve(rig, poseAt(rig.animations.wave, 1)); // upper turned 90 degrees
	const [x, y] = apply(s1.world.lower, 0, 0);
	close(x, 10); close(y, 100);
	// the slot's picture: anchor (0, 0.5) sits on the bone
	const d = s1.draws[0];
	const [px, py] = apply(d.matrix, 0, 10);
	close(px, 10); close(py, 100);
});

test('invert undoes a matrix', () => {
	const m = solve(arm(), poseAt(arm().animations.wave, 0.3)).world.lower;
	const i = mul(invert(m), m);
	[1, 0, 0, 1, 0, 0].forEach((v, k) => close(i[k], v));
});

test('normalize refuses broken rigs', () => {
	const r = createRig();
	r.bones.push({ id: 'a', parent: 'nope' });
	assert.throws(() => normalize(r), /missing bone/);
	const c = createRig();
	c.bones.push({ id: 'a', parent: 'b' }, { id: 'b', parent: 'a' });
	assert.throws(() => normalize(c), /own ancestor/);
	assert.throws(() => normalize({ format: 'spine' }), /not a gremory-rig/);
});

test('ids with dots survive track paths', () => {
	assert.deepEqual(splitPath('bone.wing.L.rot'), ['bone', 'wing.L', 'rot']);
});

test('playback loops, fires events, cross-fades and queues', () => {
	const rig = arm();
	rig.animations.rest = { duration: 1, tracks: {}, events: [] };
	normalize(rig);
	const p = new Playback(rig), seen = [];
	p.on((e) => seen.push(`${e.type}:${e.name ?? e.anim}`));
	p.play('wave');
	p.update(0.6);
	p.update(0.6); // wraps past 1.0 to 0.2
	assert.deepEqual(seen, ['event:mid']);
	close(p.cur.time, 0.2, 1e-9);
	p.update(0.4); // passes 0.5 on the second lap
	assert.deepEqual(seen, ['event:mid', 'event:mid']);
	// a one-shot with then: ends, then the next clip plays with a fade from it
	p.play('wave', { then: 'rest', mix: 0 });
	p.update(1.2);
	assert.equal(p.cur.name, 'rest');
	assert.ok(seen.includes('end:wave'));
	// cross-fade: halfway through a 0.2 s mix, upper's rot is half of where wave left it
	p.play('wave', { loop: true, mix: 0 });
	p.update(0.5); // rot 45
	p.play('rest', { mix: 0.2 });
	p.update(0.1);
	const rot = p.pose().bones.upper.rot;
	assert.ok(rot > 20 && rot < 30, `rot ${rot}`);
});

test('blendPoses blends from neutral when one side has no value', () => {
	const b = blendPoses({ bones: { a: { sx: 2 } }, slots: {} }, { bones: {}, slots: {} }, 0.5);
	close(b.bones.a.sx, 1.5);
});

test('mesh offsets bend the vertices', () => {
	const rig = arm();
	rig.slots[0].mesh = { cols: 2, rows: 1 };
	normalize(rig);
	const base = meshGrid(2, 1, 100, 20);
	assert.equal(base.length, 12);
	const off = new Array(12).fill(0);
	off[3] = -8; // middle top vertex up 8 px
	const s = solve(rig, { bones: {}, slots: { skin: { mesh: off } } });
	close(s.draws[0].mesh.verts[3], -8);
	close(s.draws[0].mesh.uv[3], 0);
});
