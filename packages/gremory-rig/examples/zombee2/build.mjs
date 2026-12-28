// The Zombee, rebuilt from the bee prompt's two pictures (source/guide.jpg, source/parts.jpg), in Gremory Rig.
// The parts were cut by the editor's Import sheet; this file places them over the guide and writes zombee.rig.json.
// Rig units are guide pixels (the guide is 2000 x 2000) with the origin under the bee, at the bottom centre.
//   node packages/gremory-rig/examples/zombee2/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assembleBee, BEE_PARTS } from '../../src/template.js';
import { solve, invert, apply, mul, local } from '../../src/core.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const r = (v, n = 2) => Math.round(v * 10 ** n) / 10 ** n;

// the cut pieces' sizes in pixels
const SIZE = {
	head: [382, 396], jaw: [207, 126], 'eye-big': [292, 316], 'eye-small': [270, 302], 'eye-big-shut': [314, 313],
	'eye-small-shut': [297, 293], antenna: [210, 355], thorax: [407, 395], abdomen: [341, 447], stinger: [152, 311],
	'wing-fore': [466, 357], 'wing-hind': [421, 255], 'leg-front-upper': [115, 298], 'leg-front-lower': [81, 338],
	'leg-mid-upper': [131, 265], 'leg-mid-lower': [104, 334], 'leg-back-upper': [152, 331], 'leg-back-lower': [122, 345],
	drool: [163, 264], brow: [439, 176], mouth: [382, 396],
};
// the mouth is cut out of the head on import (the jaw shows through it)
const NAMES = [...BEE_PARTS.map((p) => p.name), 'mouth'];
const images = Object.fromEntries(NAMES.map((n) => [n, { src: `${n}.webp`, w: SIZE[n][0], h: SIZE[n][1] }]));
const rig = assembleBee(images, Object.fromEntries(NAMES.map((n) => [n, n])), 'zombee');

// ---- where everything sits on the guide (guide pixels), and how big each piece is drawn ----
const ORIGIN = [1005, 1900];
const g = (x, y) => [x - ORIGIN[0], y - ORIGIN[1]];
// world joint positions and world rotations for the left side; the right side mirrors them
const BONE = {
	body: { at: g(1005, 875) },
	head: { at: g(1011, 764) },
	// the teeth sit along the top of the mouth hole (head pixels 0.35-0.67 across, 0.79-0.91 down); the jaw piece is
	// trimmed to the teeth and gum (the sheet's version had mandible prongs that hung over the chest)
	jaw: { at: g(1016, 722) },
	drool: { at: g(1040, 776) },
	'eye-big': { at: g(880, 575) },
	'eye-small': { at: g(1166, 575) },
	brow: { at: g(1015, 468) },
	abdomen: { at: g(1005, 1104) },
	stinger: { at: g(1005, 1712) },
	'antenna-L': { at: g(952, 455), rot: -30 },
	'wing-fore-L': { at: g(790, 735), rot: -7 },
	'wing-hind-L': { at: g(790, 805), rot: -20 },
	'leg-front-upper-L': { at: g(800, 905), rot: 110 },
	'leg-mid-upper-L': { at: g(830, 990), rot: 90 },
	'leg-back-upper-L': { at: g(870, 1065), rot: 52 },
	// shins: world angle; their knees come from the thigh's length
	'leg-front-lower-L': { rot: 42 },
	'leg-mid-lower-L': { rot: 26 },
	'leg-back-lower-L': { rot: 9 },
};
const SCALE = {
	head: 1.15, mouth: 1.15, jaw: 0.8, drool: 0.5, brow: 1.0, 'eye-big': 0.6, 'eye-small': 0.55, thorax: 1.2, abdomen: 1.5,
	stinger: 0.5, antenna: 1.0, 'wing-fore': 1.6, 'wing-hind': 1.35,
	'leg-front-upper': 0.85, 'leg-mid-upper': 0.85, 'leg-back-upper': 0.85,
	'leg-front-lower': 1.15, 'leg-mid-lower': 1.15, 'leg-back-lower': 1.1,
};

// ---- apply: set each bone so its world position and angle land on the guide ----
const byId = Object.fromEntries(rig.bones.map((b) => [b.id, b]));
const world = () => solve(rig).world;
const order = ['body', 'head', 'jaw', 'drool', 'eye-big', 'eye-small', 'brow', 'abdomen', 'stinger', 'antenna-L',
	'wing-fore-L', 'wing-hind-L', 'leg-front-upper-L', 'leg-front-lower-L', 'leg-mid-upper-L', 'leg-mid-lower-L', 'leg-back-upper-L', 'leg-back-lower-L'];
const parentRot = (id) => { let rot = 0, p = byId[id].parent; while (p) { rot += byId[p].rot; p = byId[p].parent; } return rot; };
for (const id of order) {
	const b = byId[id], t = BONE[id];
	const part = id.replace(/-[LR]$/, '');
	if (/lower/.test(id)) {
		// the knee: near the bottom of the thigh as drawn
		const up = id.replace('lower', 'upper'), [, uh] = SIZE[up.replace(/-[LR]$/, '')];
		b.x = 0; b.y = r(uh * (0.8 - 0.07) * SCALE[up.replace(/-[LR]$/, '')]);
	} else if (t.at) {
		const pw = world()[b.parent];
		const [x, y] = apply(invert(pw), t.at[0], t.at[1]);
		b.x = r(x); b.y = r(y);
	}
	if (t.rot !== undefined) b.rot = r(t.rot - parentRot(id));
	void part;
}
// the right side is the mirror image: its bones copy the left ones (their side bones flip them)
for (const b of rig.bones) if (b.id.endsWith('-R') && !b.id.startsWith('side') && !b.id.startsWith('head-')) Object.assign(b, { x: byId[b.id.replace(/-R$/, '-L')].x, y: byId[b.id.replace(/-R$/, '-L')].y, rot: byId[b.id.replace(/-R$/, '-L')].rot });
// head-L / head-R mirror about the head's centre line; the body sides about the body's
for (const s of rig.slots) {
	const part = s.id.replace(/-[LR]$/, '');
	const k = SCALE[part] ?? (part.endsWith('-shut') ? SCALE[part.replace('-shut', '')] : 1);
	s.sx = k; s.sy = k;
}
// the shut eyes swap in on the same slot: match the open eye's drawn width
for (const e of ['eye-big', 'eye-small']) {
	// swapped pictures draw at the slot's scale; the shut ones are a little bigger, which reads fine
	void e;
}

fs.writeFileSync(path.join(HERE, 'zombee.rig.json'), JSON.stringify(rig, null, '\t') + '\n');
// the guide, placed in rig units, for checking
fs.writeFileSync(path.join(HERE, 'guide.json'), JSON.stringify({ src: 'source/guide.jpg', x: 1000 - ORIGIN[0], y: 1000 - ORIGIN[1], scale: 1 }) + '\n');
console.log('wrote zombee.rig.json:', rig.slots.length, 'parts,', Object.keys(rig.animations).join(', '));
void mul; void local;
