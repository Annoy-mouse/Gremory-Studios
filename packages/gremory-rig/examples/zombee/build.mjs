// Builds zombee.rig.json from the zombee's three pictures (the same ones Zombee draws), so the example can be
// regenerated: node packages/gremory-rig/examples/zombee/build.mjs
// Placement comes from Zombee's puppet (js/fx.js PUP, in a 600 x 574 box): rig units are that box's units, with the
// origin at its bottom centre (where the bee's feet would stand).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { normalize } from '../../src/core.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const r = (v) => Math.round(v * 1000) / 1000;

// pictures: [file, px width, px height]
const IMG = { body: ['bee_body.webp', 364, 494], wingL: ['wingL.webp', 220, 231], wingR: ['wingR.webp', 221, 231] };
const box = (x, y) => [x - 300, y - 574];
// body: left 101, top 17, width 398 in the box; it bends about 50% / 30% of its picture
const bodyScale = 398 / 364, bodyH = 494 * bodyScale;
const bodyPivot = box(101 + 199, 17 + 0.3 * bodyH);
// wings: width 172; left wing hinges at 93% / 93%, right at 7% / 93%
const wlS = 172 / 220, wrS = 172 / 221;
const wlPivot = box(81 + 0.93 * 172, 47 + 0.93 * 231 * wlS);
const wrPivot = box(347 + 0.07 * 172, 47 + 0.93 * 231 * wrS);

const rig = {
	format: 'gremory-rig', version: 1, name: 'zombee',
	images: Object.fromEntries(Object.entries(IMG).map(([k, [src, w, h]]) => [k, { src, w, h }])),
	bones: [
		{ id: 'root', parent: null, x: 0, y: 0 },
		{ id: 'body', parent: 'root', x: r(bodyPivot[0]), y: r(bodyPivot[1]) },
		{ id: 'wing-L', parent: 'body', x: r(wlPivot[0] - bodyPivot[0]), y: r(wlPivot[1] - bodyPivot[1]) },
		{ id: 'wing-R', parent: 'body', x: r(wrPivot[0] - bodyPivot[0]), y: r(wrPivot[1] - bodyPivot[1]) },
	],
	// drawn in this order: the wings behind the body
	slots: [
		{ id: 'wing-L', bone: 'wing-L', image: 'wingL', anchor: [0.93, 0.93], sx: r(wlS), sy: r(wlS) },
		{ id: 'wing-R', bone: 'wing-R', image: 'wingR', anchor: [0.07, 0.93], sx: r(wrS), sy: r(wrS) },
		// a 3 x 4 mesh over the body, so the abdomen can pulse and sway
		{ id: 'body', bone: 'body', image: 'body', anchor: [0.5, 0.3], sx: r(bodyScale), sy: r(bodyScale), mesh: { cols: 3, rows: 4 } },
	],
	animations: {},
};

// ---- helpers ----
const keys = (pairs, ease = 'sineInOut') => pairs.map(([t, v]) => ({ t: r(t), v: typeof v === 'number' ? r(v) : v, ease }));
/** a wing beat for `dur` seconds: each wing swings between `open` and `shut` degrees every `period` seconds */
function wings(tracks, dur, period, open = 4, shut = -12, squash = 0.92) {
	const L = [], R = [], sL = [];
	for (let t = 0, i = 0; t <= dur + 1e-9; t += period / 2, i++) {
		const up = i % 2 === 0;
		L.push([t, up ? open : shut]);
		R.push([t, up ? -open : -shut]);
		sL.push([t, up ? 1 : squash]);
	}
	tracks['bone.wing-L.rot'] = keys(L);
	tracks['bone.wing-R.rot'] = keys(R);
	tracks['bone.wing-L.sy'] = keys(sL);
	tracks['bone.wing-R.sy'] = keys(sL);
}
// the body's mesh: 4 columns x 5 rows of points; rows 3 and 4 are the abdomen. Offsets in picture pixels.
const COLS = 4, ROWS = 5;
function abdomen(dx = 0, dy = 0, flare = 0) {
	const off = new Array(COLS * ROWS * 2).fill(0);
	for (let row = 3; row < ROWS; row++) {
		const k = row === 4 ? 1 : 0.45;
		for (let c = 0; c < COLS; c++) {
			const i = (row * COLS + c) * 2, side = (c - (COLS - 1) / 2) / ((COLS - 1) / 2); // -1 .. 1
			off[i] = r((dx + side * flare) * k);
			off[i + 1] = r(dy * k);
		}
	}
	return off;
}
const loopKeys = (dur, values, ease) => keys(values.map((v, i) => [(dur * i) / (values.length - 1), v]), ease);

// ---- idle: breathe, bob, buzz; the abdomen pulses ----
{
	const d = 2.4, t = {};
	t['bone.root.y'] = loopKeys(d, [0, -7, 0]);
	t['bone.body.sx'] = loopKeys(d, [1, 1.012, 1]);
	t['bone.body.sy'] = loopKeys(d, [1, 0.988, 1]);
	t['bone.body.rot'] = loopKeys(d, [0, 1.2, 0, -1.2, 0]);
	t['slot.body.mesh'] = loopKeys(d, [abdomen(), abdomen(3, 4, 5), abdomen(), abdomen(-3, 4, 5), abdomen()]);
	wings(t, d, 0.22);
	rig.animations.idle = { duration: d, loop: true, tracks: t, events: [] };
}
// ---- cheer: a big hop, a spin of joy, wings at full speed ----
{
	const d = 1.6, t = {};
	t['bone.root.y'] = [
		{ t: 0, v: 0, ease: 'out' }, { t: 0.12, v: 14, ease: 'out' }, { t: 0.4, v: -90, ease: 'in' }, { t: 0.7, v: 0, ease: 'out' },
		{ t: 0.82, v: 8, ease: 'out' }, { t: 1.05, v: -34, ease: 'in' }, { t: 1.3, v: 0, ease: 'bounceOut' }, { t: 1.6, v: 0 },
	];
	t['bone.body.sy'] = keys([[0, 1], [0.12, 0.88], [0.3, 1.1], [0.7, 0.9], [0.85, 1.04], [1.3, 0.96], [1.6, 1]], 'out');
	t['bone.body.sx'] = keys([[0, 1], [0.12, 1.1], [0.3, 0.94], [0.7, 1.08], [0.85, 0.98], [1.3, 1.03], [1.6, 1]], 'out');
	t['bone.body.rot'] = keys([[0, 0], [0.4, -8], [0.7, 6], [1.05, -4], [1.6, 0]], 'inOut');
	t['slot.body.mesh'] = keys([[0, abdomen()], [0.4, abdomen(0, 10, 8)], [0.7, abdomen(0, -6, -4)], [1.6, abdomen()]], 'out');
	wings(t, d, 0.12, 10, -22, 0.85);
	rig.animations.cheer = { duration: d, loop: false, tracks: t, events: [{ t: 0.12, name: 'cheer' }] };
}
// ---- roar: a wind-up, then a lunge with the abdomen flared and a shake ----
{
	const d = 1.0, t = {};
	t['bone.body.sx'] = keys([[0, 1], [0.18, 0.92], [0.3, 1.14], [0.75, 1.1], [1, 1]], 'out');
	t['bone.body.sy'] = keys([[0, 1], [0.18, 1.06], [0.3, 0.9], [0.75, 0.93], [1, 1]], 'out');
	t['bone.root.y'] = keys([[0, 0], [0.18, 10], [0.3, -18], [0.75, -12], [1, 0]], 'out');
	const shake = [[0, 0], [0.3, 0]];
	for (let i = 0; i < 9; i++) shake.push([0.33 + i * 0.045, i % 2 ? -5 : 5]);
	shake.push([0.8, 0], [1, 0]);
	t['bone.root.x'] = keys(shake, 'linear');
	t['slot.body.mesh'] = keys([[0, abdomen()], [0.18, abdomen(0, -4, -3)], [0.3, abdomen(0, 8, 12)], [0.75, abdomen(0, 6, 10)], [1, abdomen()]], 'out');
	wings(t, d, 0.08, 14, -26, 0.82);
	rig.animations.roar = { duration: d, loop: false, tracks: t, events: [{ t: 0.3, name: 'roar' }] };
}
// ---- cower: shrinks down and trembles, wings tucked ----
{
	const d = 1.2, t = {};
	t['bone.root.y'] = loopKeys(d, [16, 14, 16]);
	t['bone.body.sy'] = loopKeys(d, [0.9, 0.91, 0.9]);
	t['bone.body.sx'] = loopKeys(d, [1.04, 1.03, 1.04]);
	const tremble = [];
	for (let i = 0; i <= 24; i++) tremble.push([(d * i) / 24, i % 2 ? -1.6 : 1.6]);
	t['bone.root.x'] = keys(tremble, 'linear');
	t['bone.body.rot'] = loopKeys(d, [-5, -6, -5]);
	t['slot.body.mesh'] = loopKeys(d, [abdomen(0, -6, -3), abdomen(0, -4, -2), abdomen(0, -6, -3)]);
	wings(t, d, 0.1, -10, -18, 0.85);
	rig.animations.cower = { duration: d, loop: true, tracks: t, events: [] };
}
// ---- sleep: slumped to one side, slow deep breaths, wings still ----
{
	const d = 3.2, t = {};
	t['bone.root.rot'] = loopKeys(d, [7, 8, 7]);
	t['bone.root.y'] = loopKeys(d, [6, 2, 6]);
	t['bone.body.sx'] = loopKeys(d, [1, 1.03, 1]);
	t['bone.body.sy'] = loopKeys(d, [1, 0.97, 1]);
	t['slot.body.mesh'] = loopKeys(d, [abdomen(), abdomen(0, 6, 8), abdomen()]);
	t['bone.wing-L.rot'] = loopKeys(d, [-16, -14, -16]);
	t['bone.wing-R.rot'] = loopKeys(d, [16, 14, 16]);
	t['bone.wing-L.sy'] = loopKeys(d, [0.86, 0.86, 0.86]);
	t['bone.wing-R.sy'] = loopKeys(d, [0.86, 0.86, 0.86]);
	rig.animations.sleep = { duration: d, loop: true, tracks: t, events: [{ t: 1.6, name: 'snore' }] };
}

normalize(rig);
fs.writeFileSync(path.join(HERE, 'zombee.rig.json'), JSON.stringify(rig, null, '\t') + '\n');
console.log('wrote zombee.rig.json:', Object.keys(rig.animations).join(', '));
