// The Zombee, rebuilt from the bee prompt's pictures (source/guide.jpg, source/parts.jpg, source/extras.jpg), in Gremory Rig.
// The parts were cut by the editor's Import sheet; this file places them over the guide and writes zombee.rig.json.
// Rig units are guide pixels (the guide is 2000 x 2000) with the origin under the bee, at the bottom centre.
//   node packages/gremory-rig/examples/zombee2/build.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { assembleBee, BEE_PARTS, BEE_EXTRAS, BEE_LEGS } from '../../src/template.js';
import { solve, invert, apply, mul, local } from '../../src/core.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const r = (v, n = 2) => Math.round(v * 10 ** n) / 10 ** n;

// the cut pieces' sizes in pixels
const SIZE = {
	head: [1165, 1174], jaw: [207, 126], 'eye-big': [292, 316], 'eye-small': [270, 302], 'eye-big-shut': [314, 313],
	'eye-small-shut': [297, 293], antenna: [210, 355], thorax: [407, 395], abdomen: [341, 447], stinger: [152, 311],
	'wing-fore': [466, 357], 'wing-hind': [421, 255], 'leg-front-upper': [288, 780], 'leg-mid-upper': [276, 775], 'leg-back-upper': [298, 805],
	'leg-lower': [165, 716], foot: [293, 393], 'foot-mirror': [291, 396],
	drool: [163, 264], brow: [439, 176],
	// the extras sheet (source/extras.jpg); the squint eyes are scaled and padded so their eyeball sits on the open eye's
	'mandible': [527, 1126], 'eye-big-squint': [333, 324], 'eye-small-squint': [300, 293], 'wing-fore-blur': [441, 376], 'wing-hind-blur': [419, 315], 'venom': [266, 439], 'sting-burst': [485, 481], 'sweat': [230, 276], 'snot-bubble': [343, 343], 'buzz-lines': [271, 270], 'puff': [354, 335], 'toxic-breath': [436, 313],
};
// the mouth is cut out of the head on import (the jaw shows through it)
// this bee's head (source/head2.jpg) has a closed face: no mouth hole and no teeth. The jaw's bone stays, unused.
// the legs come from the legs sheet (source/legs.jpg): one shin for all six, and a hooked foot on each
const NAMES = [...new Set([...BEE_PARTS, ...BEE_LEGS, ...BEE_EXTRAS].map((p) => p.name))].filter((n) => n !== 'jaw' && n !== 'snot-bubble' && !/^leg-\w+-lower$/.test(n));
// (no snot bubble on this bee: it looked out of place while he sleeps)
// the legs' real top and bottom ends (findEnds, as the editor's import finds them): joints pin to these
const ENDS = {"leg-front-upper":{"top":[0.699,0.058],"bottom":[0.388,0.941]},"leg-mid-upper":{"top":[0.688,0.057],"bottom":[0.399,0.942]},"leg-back-upper":{"top":[0.306,0.058],"bottom":[0.606,0.942]},"leg-lower":{"top":[0.511,0.059],"bottom":[0.446,0.941]},"foot":{"top":[0.745,0.064],"bottom":[0.097,0.934]},"foot-mirror":{"top":[0.262,0.066],"bottom":[0.893,0.932]}};
const images = Object.fromEntries(NAMES.map((n) => [n, { src: `${n}.webp`, w: SIZE[n][0], h: SIZE[n][1], ...(ENDS[n] ? { ends: ENDS[n] } : {}) }]));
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
	// the belly's top tucks well up under the chest fur, so the join never shows as the body sways and squashes
	abdomen: { at: g(1005, 1050) },
	stinger: { at: g(1005, 1658) },
	'antenna-L': { at: g(952, 455), rot: -30 },
	'wing-fore-L': { at: g(790, 735), rot: -7 },
	'wing-hind-L': { at: g(790, 805), rot: -20 },
	'leg-front-upper-L': { at: g(800, 905), rot: 110 },
	'leg-mid-upper-L': { at: g(830, 990), rot: 98 },
	'leg-back-upper-L': { at: g(860, 1045), rot: 64 },
	// shins: world angle; their knees come from the thigh's length
	'leg-front-lower-L': { rot: 42 },
	'leg-mid-lower-L': { rot: 36 },
	'leg-back-lower-L': { rot: 6 },
	// extras: pincers hinge at the mouth's corners and their tips meet under the chin
	'mandible-L': { at: g(940, 748), rot: -4 },
	venom: { at: g(1005, 1792) },
	'sting-burst': { at: g(1005, 1818) },
	sweat: { at: g(1235, 520) },
	'snot-bubble': { at: g(1045, 705) },
	'toxic-breath': { at: g(1050, 745) },
	'buzz-lines-L': { at: g(540, 640) },
	'puff-L': { at: g(850, 1895) },
};
const SCALE = {
	// the head is scaled so its eye sockets are as far apart as the eyes (686 px in the picture, 286 on the guide)
	head: 0.417, jaw: 1.0, drool: 0.5, brow: 1.0, 'eye-big': 0.69, 'eye-small': 0.65, thorax: 1.2, abdomen: 1.5,
	stinger: 0.5, antenna: 1.0, 'wing-fore': 1.6, 'wing-hind': 1.35,
	'leg-front-upper': 0.34, 'leg-mid-upper': 0.34, 'leg-back-upper': 0.34,
	'leg-front-lower': 0.46, 'leg-mid-lower': 0.46, 'leg-back-lower': 0.5, 'leg-lower': 0.46, foot: 0.34,
	mandible: 0.2, venom: 0.28, 'sting-burst': 0.5, sweat: 0.5, 'snot-bubble': 0.32, 'toxic-breath': 0.85,
	'buzz-lines': 0.6, puff: 0.55,
};

// ---- apply: set each bone so its world position and angle land on the guide ----
const byId = Object.fromEntries(rig.bones.map((b) => [b.id, b]));
const world = () => solve(rig).world;
const order = ['body', 'head', 'jaw', 'drool', 'eye-big', 'eye-small', 'brow', 'abdomen', 'stinger', 'antenna-L',
	'wing-fore-L', 'wing-hind-L', 'mandible-L', 'venom', 'sting-burst', 'sweat', 'snot-bubble', 'toxic-breath', 'buzz-lines-L', 'puff-L', 'leg-front-upper-L', 'leg-front-lower-L', 'leg-mid-upper-L', 'leg-mid-lower-L', 'leg-back-upper-L', 'leg-back-lower-L'];
const parentRot = (id) => { let rot = 0, p = byId[id].parent; while (p) { rot += byId[p].rot; p = byId[p].parent; } return rot; };
for (const id of order) {
	const b = byId[id], t = BONE[id];
	const part = id.replace(/-[LR]$/, '');
	if (/lower/.test(id)) {
		// the knee: the thigh's real bottom end, at the thigh's drawn size (just inside it, so the shin tucks under)
		const up = id.replace('lower', 'upper').replace(/-[LR]$/, ''), e = ENDS[up], [uw, uh] = SIZE[up], k = SCALE[up];
		void uw;
		b.x = r((e.bottom[0] - e.top[0]) * uw * k * 0.95); b.y = r((e.bottom[1] - e.top[1]) * uh * k * 0.95);
	} else if (t.at) {
		const pw = world()[b.parent];
		const [x, y] = apply(invert(pw), t.at[0], t.at[1]);
		b.x = r(x); b.y = r(y);
	}
	if (t.rot !== undefined) b.rot = r(t.rot - parentRot(id));
	void part;
}
// the ankles: each shin's real bottom end, at the shin's drawn size
for (const leg of ['front', 'mid', 'back']) {
	const e = ENDS['leg-lower'], [w, h] = SIZE['leg-lower'], k = SCALE[`leg-${leg}-lower`];
	Object.assign(byId[`leg-${leg}-foot-L`], { x: r((e.bottom[0] - e.top[0]) * w * k * 0.96), y: r((e.bottom[1] - e.top[1]) * h * k * 0.96), rot: 0 });
}
// the right side is the mirror image: its bones copy the left ones (their side bones flip them)
for (const b of rig.bones) if (b.id.endsWith('-R') && !b.id.startsWith('side') && !b.id.startsWith('head-')) Object.assign(b, { x: byId[b.id.replace(/-R$/, '-L')].x, y: byId[b.id.replace(/-R$/, '-L')].y, rot: byId[b.id.replace(/-R$/, '-L')].rot });
// head-L / head-R mirror about the head's centre line; the body sides about the body's
for (const s of rig.slots) {
	const part = s.id.replace(/-[LR]$/, '');
	const k = SCALE[part] ?? SCALE[part.replace(/-(shut|squint|blur|lid)$/, '')] ?? (/^leg-\w+-foot$/.test(part) ? SCALE.foot : 1);
	s.sx = k; s.sy = k;
}

// the head hangs from its bone at the point that puts the sockets' midpoint (604, 562 in the picture) between the eyes
{
	const head = rig.slots.find((q) => q.id === 'head'), k = SCALE.head, mid = [604, 562], eyes = [1023, 575], bone = [1011, 764];
	head.anchor = [r((mid[0] + (bone[0] - eyes[0]) / k) / SIZE.head[0], 3), r((mid[1] + (bone[1] - eyes[1]) / k) / SIZE.head[1], 3)];
}
fs.writeFileSync(path.join(HERE, 'zombee.rig.json'), JSON.stringify(rig, null, '\t') + '\n');
// the guide, placed in rig units, for checking
fs.writeFileSync(path.join(HERE, 'guide.json'), JSON.stringify({ src: 'source/guide.jpg', x: 1000 - ORIGIN[0], y: 1000 - ORIGIN[1], scale: 1 }) + '\n');
console.log('wrote zombee.rig.json:', rig.slots.length, 'parts,', Object.keys(rig.animations).join(', '));
void mul; void local;
