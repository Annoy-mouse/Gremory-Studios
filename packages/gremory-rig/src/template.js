// Templates: a skeleton, part placement and ready-made animations for one kind of character, so a parts sheet drawn
// to the matching prompt (prompts/<template>.md) becomes an animated rig in one step. No DOM; runs in Node.
//
// Every part on a sheet is drawn at the same scale, so rig units are sheet pixels. Bone positions are worked out
// from the parts' own sizes (the thorax for the body, the head for the face), which keeps the assembly right
// whatever size the sheet is.
import { FORMAT, VERSION, normalize } from './core.js';

const r = (v, n = 2) => Math.round(v * 10 ** n) / 10 ** n;

// ---- the bee (also fits wasps, flies and other bugs drawn front-on) ------------------------------------------------

/**
 * Parts in the order the bee prompt lays them out (left to right, top to bottom). Each part says where its joint is
 * on its own picture (anchor, 0..1), which bone it hangs on, and how it must be drawn for that anchor to be right.
 * Parts marked `side: true` are drawn once, for the bee's left (the viewer's left), and mirrored for the right.
 */
export const BEE_PARTS = [
	{ name: 'head', anchor: [0.5, 0.88], hole: 'mouth', drawn: 'face on, no antennae, no lower jaw; mouth drawn as a dark open hole' },
	{ name: 'jaw', anchor: [0.5, 0.12], drawn: 'the lower jaw alone with its teeth, hinge along the top edge' },
	{ name: 'eye-big', anchor: [0.5, 0.5], drawn: 'the bigger glowing eye, round, on its own' },
	{ name: 'eye-small', anchor: [0.5, 0.5], drawn: 'the smaller glowing eye, round, on its own' },
	{ name: 'eye-big-shut', anchor: [0.5, 0.5], drawn: 'the bigger eye closed: a lid with a curved line', swapFor: 'eye-big' },
	{ name: 'eye-small-shut', anchor: [0.5, 0.5], drawn: 'the smaller eye closed', swapFor: 'eye-small' },
	{ name: 'antenna', anchor: [0.5, 0.94], side: true, drawn: 'standing up, base at the bottom, tip curling to the left' },
	{ name: 'thorax', anchor: [0.5, 0.5], drawn: 'the fuzzy chest alone, round, no holes or sockets' },
	{ name: 'abdomen', anchor: [0.5, 0.08], drawn: 'the striped belly, hanging straight down, top edge is the join' },
	{ name: 'stinger', anchor: [0.5, 0.1], drawn: 'the stinger alone, pointing straight down, base at the top' },
	{ name: 'wing-fore', anchor: [0.88, 0.9], side: true, drawn: 'the big front wing, root at the bottom right, tip up and to the left' },
	{ name: 'wing-hind', anchor: [0.88, 0.85], side: true, drawn: 'the small back wing, root at the bottom right, tip up and to the left' },
	{ name: 'leg-front-upper', anchor: [0.5, 0.07], side: true, drawn: 'thigh, hanging straight down, hip at the top' },
	{ name: 'leg-front-lower', anchor: [0.5, 0.06], side: true, drawn: 'shin and claw foot, hanging straight down, knee at the top' },
	{ name: 'leg-mid-upper', anchor: [0.5, 0.07], side: true, drawn: 'as the front thigh' },
	{ name: 'leg-mid-lower', anchor: [0.5, 0.06], side: true, drawn: 'as the front shin' },
	{ name: 'leg-back-upper', anchor: [0.5, 0.07], side: true, drawn: 'as the front thigh, a little longer' },
	{ name: 'leg-back-lower', anchor: [0.5, 0.06], side: true, drawn: 'as the front shin, a little longer' },
	{ name: 'drool', anchor: [0.5, 0.05], drawn: 'one drip of green drool, hanging down, top at the top' },
	{ name: 'brow', anchor: [0.5, 0.5], drawn: 'an angry stitched brow ridge that sits over both eyes' },
];

// back to front; `-L` / `-R` are the two sides of a `side` part
const BEE_ORDER = [
	'antenna-L', 'antenna-R', 'wing-hind-L', 'wing-hind-R', 'wing-fore-L', 'wing-fore-R',
	// each shin behind its thigh, so the knee joint tucks under the thigh's end
	'leg-back-lower-L', 'leg-back-upper-L', 'leg-back-lower-R', 'leg-back-upper-R',
	'leg-mid-lower-L', 'leg-mid-upper-L', 'leg-mid-lower-R', 'leg-mid-upper-R',
	'stinger', 'abdomen', 'leg-front-lower-L', 'leg-front-upper-L', 'leg-front-lower-R', 'leg-front-upper-R',
	// the jaw sits behind the head and shows through the mouth, cut out of the head on import (`hole`); the mouth's
	// dark inside goes behind the jaw. The jaw opens by dropping down.
	'thorax', 'mouth', 'jaw', 'head', 'drool', 'eye-big', 'eye-small', 'brow',
];

/**
 * Builds a bee rig. `parts` maps part names (BEE_PARTS) to image ids already in `images` ({ id: { src, w, h } }).
 * Missing parts are fine: their bones stay, so a later picture can be pinned to them.
 */
export function assembleBee(images, parts, name = 'bee') {
	const size = (p, fallback) => { const im = images[parts[p]]; return im ? [im.w, im.h] : fallback; };
	const [Tw, Th] = size('thorax', [200, 180]);
	const T = Math.max(Tw, Th);                           // body size everything else is measured in
	const [Hw, Hh] = size('head', [T * 1.1, T * 1.05]);
	const [, Ah] = size('abdomen', [T, T * 1.4]);
	const legLen = (p) => size(p, [T * 0.25, T * 0.6])[1];

	const bones = [
		{ id: 'root', parent: null },
		// the thorax's centre; the feet hang about 1.1 T below it
		{ id: 'body', parent: 'root', y: -r(T * 1.55) },
		{ id: 'abdomen', parent: 'body', y: r(Th * 0.32) },
		{ id: 'stinger', parent: 'abdomen', y: r(Ah * 0.86) },
		{ id: 'head', parent: 'body', y: -r(Th * 0.3) },
		{ id: 'jaw', parent: 'head', y: -r(Hh * 0.2) },
		{ id: 'drool', parent: 'jaw', x: r(Hw * 0.12), y: r(Hh * 0.12) },
		{ id: 'eye-big', parent: 'head', x: -r(Hw * 0.2), y: -r(Hh * 0.52) },
		{ id: 'eye-small', parent: 'head', x: r(Hw * 0.21), y: -r(Hh * 0.5) },
		{ id: 'brow', parent: 'head', y: -r(Hh * 0.68) },
		// one bone per side; the right side is the left one mirrored, so animating the left animates both the same way
		{ id: 'side-L', parent: 'body' },
		{ id: 'side-R', parent: 'body', sx: -1 },
	];
	for (const s of ['L', 'R']) {
		const side = `side-${s}`, head = `head-${s}`;
		bones.push(
			// the antennae hang on the head, mirrored with a head-side bone of their own
			{ id: head, parent: 'head', sx: s === 'R' ? -1 : 1 },
			{ id: `antenna-${s}`, parent: head, x: -r(Hw * 0.17), y: -r(Hh * 0.86), rot: -12 },
			{ id: `wing-fore-${s}`, parent: side, x: -r(Tw * 0.3), y: -r(Th * 0.28), rot: -8 },
			{ id: `wing-hind-${s}`, parent: side, x: -r(Tw * 0.26), y: -r(Th * 0.05), rot: 14 },
		);
		// legs: hips along the side of the chest, thighs swung out, shins bent back in
		for (const [leg, y, out, bend] of [['front', -0.12, 52, -62], ['mid', 0.12, 38, -40], ['back', 0.34, 22, -20]]) {
			bones.push(
				{ id: `leg-${leg}-upper-${s}`, parent: side, x: -r(Tw * 0.36), y: r(Th * y), rot: out },
				{ id: `leg-${leg}-lower-${s}`, parent: `leg-${leg}-upper-${s}`, y: r(legLen(`leg-${leg}-upper`) * 0.8), rot: bend },
			);
		}
	}

	const anchorOf = Object.fromEntries(BEE_PARTS.map((p) => [p.name, p.anchor]));
	// parts made on import rather than drawn: the mouth's inside, cut out of the head
	const slots = [];
	for (const id of BEE_ORDER) {
		const part = id.replace(/-[LR]$/, '');
		const image = parts[part];
		if (!image || !images[image]) continue;
		const bone = { thorax: 'body', mouth: 'head' }[id] ?? id;
		const anchor = part === 'mouth' ? anchorOf.head : anchorOf[part];
		slots.push({ id, bone, image, anchor: [...anchor], ...(part === 'abdomen' ? { mesh: { cols: 2, rows: 3 } } : {}) });
	}
	// the drool and the brow start hidden; animations bring them in
	for (const s of slots) if (s.id === 'drool' || s.id === 'brow') s.alpha = 0;

	const rig = { format: FORMAT, version: VERSION, name, template: 'bee', images, bones, slots, animations: beeAnimations({ T, has: (p) => !!images[parts[p]], parts }) };
	return normalize(rig);
}

// ---- the bee's animations -----------------------------------------------------------------------------------------

const k = (t, v, ease = 'sineInOut') => ({ t: r(t, 3), v: typeof v === 'number' ? r(v, 3) : v, ease });
/** evenly spaced keys over `dur`, ending where it starts when the list does */
const loop = (dur, values, ease) => values.map((v, i) => k((dur * i) / (values.length - 1), v, ease));
/** a buzz between two angles every `period` seconds */
function buzz(dur, period, a, b) {
	const out = [];
	for (let t = 0, i = 0; t <= dur + 1e-9; t += period / 2, i++) out.push(k(t, i % 2 ? b : a));
	return out;
}
/** both sides get the same keys (the right side is mirrored by its parent bone) */
function both(tracks, bone, prop, keys) { for (const s of ['L', 'R']) tracks[`bone.${bone}-${s}.${prop}`] = keys; }
const legs = ['front', 'mid', 'back'];

function wingsOf(t, dur, period, open, shut) {
	both(t, 'wing-fore', 'rot', buzz(dur, period, open, shut));
	both(t, 'wing-hind', 'rot', buzz(dur, period, open * 0.8, shut * 0.8));
	both(t, 'wing-fore', 'sy', buzz(dur, period, 1, 0.9));
}
export function beeAnimations({ T, has, parts }) {
	const A = {};
	const img = (p) => parts[p];
	const swap = (t, keys) => {
		// eye swaps name the image ids, which may differ from the part names
		for (const e of ['eye-big', 'eye-small']) {
			if (!has(`${e}-shut`)) continue;
			t[`slot.${e}.image`] = keys.map(([time, open]) => k(time, img(open ? e : `${e}-shut`), 'step'));
		}
	};

	// idle: hover and breathe, wings buzzing, antennae and legs swaying out of step, a blink
	{
		const d = 3.2, t = {};
		t['bone.root.y'] = loop(d, [0, -T * 0.05, 0, -T * 0.03, 0]);
		t['bone.body.rot'] = loop(d, [0, 1.5, 0, -1.5, 0]);
		t['bone.head.rot'] = loop(d, [0, -2.5, 0, 2, 0]);
		t['bone.abdomen.rot'] = loop(d, [0, -3, 0, 3, 0]);
		t['bone.abdomen.sy'] = loop(d, [1, 1.03, 1, 1.03, 1]);
		t['bone.stinger.rot'] = loop(d, [0, 6, 0, -6, 0]);
		t['bone.jaw.y'] = loop(d, [0, 0, T * 0.02, 0, 0, T * 0.015, 0]);
		both(t, 'antenna', 'rot', loop(d, [0, 6, -3, 5, 0]));
		legs.forEach((leg, i) => {
			both(t, `leg-${leg}-upper`, 'rot', loop(d, [0, 4 + i, 0, -3 - i, 0]));
			both(t, `leg-${leg}-lower`, 'rot', loop(d, [0, -5, 0, 6, 0]));
		});
		wingsOf(t, d, 0.2, 4, -14);
		swap(t, [[0, true], [2.2, false], [2.34, true]]);
		A.idle = { duration: d, loop: true, tracks: t, events: [] };
	}
	// blink: on its own, for the game to call now and then over another loop
	if (has('eye-big-shut') || has('eye-small-shut')) {
		const t = {};
		swap(t, [[0, false], [0.14, true]]);
		A.blink = { duration: 0.3, loop: false, tracks: t, events: [] };
	}
	// cheer: crouch, leap with legs kicked out, a spin of the head, land with a bounce
	{
		const d = 1.6, t = {};
		t['bone.root.y'] = [k(0, 0, 'out'), k(0.14, T * 0.08, 'out'), k(0.45, -T * 0.55, 'in'), k(0.8, 0, 'out'), k(0.92, T * 0.04, 'out'), k(1.15, -T * 0.18, 'in'), k(1.4, 0, 'bounceOut'), k(1.6, 0)];
		t['bone.body.sy'] = [k(0, 1, 'out'), k(0.14, 0.88, 'out'), k(0.35, 1.08), k(0.8, 0.92, 'out'), k(1, 1.03), k(1.6, 1)];
		t['bone.body.sx'] = [k(0, 1, 'out'), k(0.14, 1.1, 'out'), k(0.35, 0.95), k(0.8, 1.06, 'out'), k(1, 0.99), k(1.6, 1)];
		t['bone.head.rot'] = [k(0, 0), k(0.45, -10), k(0.8, 8), k(1.15, -5), k(1.6, 0)];
		t['bone.jaw.y'] = [k(0, 0), k(0.3, T * 0.09, 'backOut'), k(1.2, T * 0.07), k(1.6, 0)];
		t['bone.jaw.sy'] = [k(0, 1), k(0.3, 1.08, 'backOut'), k(1.2, 1.05), k(1.6, 1)];
		both(t, 'antenna', 'rot', [k(0, 0), k(0.3, -18, 'backOut'), k(0.8, 10), k(1.6, 0)]);
		legs.forEach((leg, i) => {
			both(t, `leg-${leg}-upper`, 'rot', [k(0, 0), k(0.14, -10), k(0.45, 30 - i * 8, 'backOut'), k(0.8, -6), k(1.6, 0)]);
			both(t, `leg-${leg}-lower`, 'rot', [k(0, 0), k(0.14, -18), k(0.45, 35, 'backOut'), k(0.8, -8), k(1.6, 0)]);
		});
		t['bone.abdomen.rot'] = [k(0, 0), k(0.45, 8), k(0.8, -6), k(1.6, 0)];
		t['bone.stinger.rot'] = [k(0, 0), k(0.45, -12), k(0.8, 10), k(1.6, 0)];
		wingsOf(t, d, 0.1, 10, -26);
		swap(t, [[0, true]]);
		A.cheer = { duration: d, loop: false, tracks: t, events: [{ t: 0.14, name: 'cheer' }, { t: 0.8, name: 'land' }] };
	}
	// roar: rear back, then lunge with the jaw wide, eyes bulging, brow down, a shake
	{
		const d = 1.1, t = {};
		t['bone.body.rot'] = [k(0, 0, 'out'), k(0.2, -4, 'out'), k(0.32, 3), k(0.85, 2), k(1.1, 0)];
		t['bone.root.y'] = [k(0, 0, 'out'), k(0.2, T * 0.05, 'out'), k(0.32, -T * 0.1), k(0.85, -T * 0.06), k(1.1, 0)];
		t['bone.head.sx'] = [k(0, 1), k(0.2, 0.96), k(0.32, 1.12, 'backOut'), k(0.85, 1.08), k(1.1, 1)];
		t['bone.head.sy'] = t['bone.head.sx'];
		t['bone.jaw.y'] = [k(0, 0), k(0.2, -T * 0.01), k(0.32, T * 0.14, 'backOut'), k(0.85, T * 0.12), k(1.1, 0)];
		t['bone.jaw.sy'] = [k(0, 1), k(0.32, 1.15, 'backOut'), k(0.85, 1.12), k(1.1, 1)];
		t['bone.jaw.sx'] = [k(0, 1), k(0.32, 1.06, 'backOut'), k(0.85, 1.05), k(1.1, 1)];
		for (const e of ['eye-big', 'eye-small']) { t[`bone.${e}.sx`] = [k(0, 1), k(0.32, 1.25, 'elasticOut'), k(0.85, 1.2), k(1.1, 1)]; t[`bone.${e}.sy`] = t[`bone.${e}.sx`]; }
		const shake = [k(0, 0), k(0.32, 0, 'linear')];
		for (let i = 0; i < 10; i++) shake.push(k(0.35 + i * 0.045, (i % 2 ? -1 : 1) * T * 0.025, 'linear'));
		shake.push(k(0.85, 0), k(1.1, 0));
		t['bone.head.x'] = shake;
		if (has('brow')) t['slot.brow.alpha'] = [k(0, 0), k(0.2, 1, 'out'), k(0.9, 1), k(1.1, 0)];
		both(t, 'antenna', 'rot', [k(0, 0), k(0.32, 20, 'backOut'), k(0.85, 16), k(1.1, 0)]);
		legs.forEach((leg) => {
			both(t, `leg-${leg}-upper`, 'rot', [k(0, 0), k(0.32, 18, 'backOut'), k(0.85, 14), k(1.1, 0)]);
			both(t, `leg-${leg}-lower`, 'rot', [k(0, 0), k(0.32, -22, 'backOut'), k(0.85, -18), k(1.1, 0)]);
		});
		wingsOf(t, d, 0.07, 16, -30);
		A.roar = { duration: d, loop: false, tracks: t, events: [{ t: 0.32, name: 'roar' }] };
	}
	// cower: curl up, head tucked, legs pulled in, eyes shut, trembling
	{
		const d = 1.2, t = {};
		t['bone.root.y'] = loop(d, [T * 0.12, T * 0.11, T * 0.12]);
		t['bone.body.sy'] = loop(d, [0.92, 0.93, 0.92]);
		t['bone.head.y'] = loop(d, [T * 0.1, T * 0.09, T * 0.1]);
		t['bone.head.rot'] = loop(d, [-6, -7, -6]);
		const shiver = [];
		for (let i = 0; i <= 24; i++) shiver.push(k((d * i) / 24, i % 2 ? -T * 0.008 : T * 0.008, 'linear'));
		t['bone.root.x'] = shiver;
		t['bone.abdomen.rot'] = loop(d, [-14, -15, -14]);
		legs.forEach((leg) => {
			both(t, `leg-${leg}-upper`, 'rot', loop(d, [-30, -32, -30]));
			both(t, `leg-${leg}-lower`, 'rot', loop(d, [-40, -42, -40]));
		});
		both(t, 'antenna', 'rot', loop(d, [30, 34, 30]));
		wingsOf(t, d, 0.08, -14, -22);
		swap(t, [[0, false]]);
		A.cower = { duration: d, loop: true, tracks: t, events: [] };
	}
	// sleep: slumped, eyes shut, jaw slack with a drool drip, slow deep breaths, wings still
	{
		const d = 3.6, t = {};
		t['bone.root.rot'] = loop(d, [6, 7, 6]);
		t['bone.root.y'] = loop(d, [T * 0.04, T * 0.01, T * 0.04]);
		t['bone.body.sx'] = loop(d, [1, 1.035, 1]);
		t['bone.body.sy'] = loop(d, [1, 0.97, 1]);
		t['bone.head.rot'] = loop(d, [12, 10, 12]);
		t['bone.jaw.y'] = loop(d, [T * 0.05, T * 0.07, T * 0.05]);
		t['bone.jaw.rot'] = loop(d, [6, 7, 6]);
		if (has('drool')) { t['slot.drool.alpha'] = loop(d, [1, 1, 1]); t['bone.drool.sy'] = loop(d, [0.7, 1.25, 0.7]); }
		both(t, 'antenna', 'rot', loop(d, [40, 36, 40]));
		both(t, 'wing-fore', 'rot', loop(d, [-18, -16, -18]));
		both(t, 'wing-hind', 'rot', loop(d, [-14, -12, -14]));
		legs.forEach((leg) => {
			both(t, `leg-${leg}-upper`, 'rot', loop(d, [-12, -10, -12]));
			both(t, `leg-${leg}-lower`, 'rot', loop(d, [8, 10, 8]));
		});
		swap(t, [[0, false]]);
		A.sleep = { duration: d, loop: true, tracks: t, events: [{ t: d / 2, name: 'snore' }] };
	}
	// sting: rears up, the belly swings forward at the viewer and the stinger jabs twice
	if (has('stinger')) {
		const d = 1.4, t = {}, hit = 0.46;
		t['bone.root.y'] = [k(0, 0, 'out'), k(0.32, -T * 0.1, 'in'), k(hit, T * 0.05, 'out'), k(0.95, T * 0.03), k(1.4, 0)];
		t['bone.body.sx'] = [k(0, 1), k(0.32, 0.95), k(hit, 1.06, 'backOut'), k(0.95, 1.04), k(1.4, 1)];
		t['bone.body.sy'] = [k(0, 1), k(0.32, 1.05), k(hit, 0.95, 'backOut'), k(0.95, 0.97), k(1.4, 1)];
		// the belly curls toward the viewer: it shortens and widens
		t['bone.abdomen.sy'] = [k(0, 1, 'out'), k(0.32, 1.08, 'in'), k(hit, 0.68, 'backOut'), k(0.95, 0.72), k(1.4, 1)];
		t['bone.abdomen.sx'] = [k(0, 1), k(0.32, 0.96), k(hit, 1.08, 'backOut'), k(0.95, 1.06), k(1.4, 1)];
		// the stinger grows (coming closer) and jabs twice; its base stays tucked behind the belly
		t['bone.stinger.sx'] = [k(0, 1), k(hit - 0.06, 1.2, 'out'), k(hit, 2.8, 'backOut'), k(0.62, 2.0, 'in'), k(0.74, 3.0, 'backOut'), k(0.95, 2.6), k(1.05, 1.2), k(1.4, 1)];
		t['bone.stinger.sy'] = t['bone.stinger.sx'];
		t['bone.stinger.y'] = [k(0, 0), k(hit, T * 0.03, 'out'), k(0.95, T * 0.03), k(1.4, 0)];
		t['bone.jaw.y'] = [k(0, 0), k(hit, T * 0.1, 'backOut'), k(0.95, T * 0.08), k(1.4, 0)];
		for (const e of ['eye-big', 'eye-small']) { t[`bone.${e}.sx`] = [k(0, 1), k(hit, 1.18, 'backOut'), k(0.95, 1.12), k(1.4, 1)]; t[`bone.${e}.sy`] = t[`bone.${e}.sx`]; }
		if (has('brow')) t['slot.brow.alpha'] = [k(0, 0), k(0.3, 1, 'out'), k(1.0, 1), k(1.3, 0)];
		both(t, 'antenna', 'rot', [k(0, 0), k(0.32, -14), k(hit, 18, 'backOut'), k(0.95, 14), k(1.4, 0)]);
		legs.forEach((leg) => {
			both(t, `leg-${leg}-upper`, 'rot', [k(0, 0), k(0.32, -16), k(hit, 20, 'backOut'), k(0.95, 16), k(1.4, 0)]);
			both(t, `leg-${leg}-lower`, 'rot', [k(0, 0), k(0.32, -14), k(hit, 18, 'backOut'), k(0.95, 14), k(1.4, 0)]);
		});
		wingsOf(t, d, 0.07, 14, -28);
		swap(t, [[0, true]]);
		A.sting = { duration: d, loop: false, tracks: t, events: [{ t: hit, name: 'sting' }, { t: 0.74, name: 'sting' }] };
	}
	// alert: the swarm warning; antennae shoot up, eyes wide, a quick look left and right
	{
		const d = 1.4, t = {};
		both(t, 'antenna', 'rot', [k(0, 0), k(0.12, -22, 'backOut'), k(1.1, -18), k(1.4, 0)]);
		for (const e of ['eye-big', 'eye-small']) { t[`bone.${e}.sx`] = [k(0, 1), k(0.12, 1.2, 'backOut'), k(1.1, 1.15), k(1.4, 1)]; t[`bone.${e}.sy`] = t[`bone.${e}.sx`]; }
		t['bone.head.rot'] = [k(0, 0), k(0.25, -9, 'out'), k(0.55, -9), k(0.75, 9, 'inOut'), k(1.05, 9), k(1.4, 0)];
		t['bone.head.x'] = [k(0, 0), k(0.25, -T * 0.05, 'out'), k(0.55, -T * 0.05), k(0.75, T * 0.05, 'inOut'), k(1.05, T * 0.05), k(1.4, 0)];
		t['bone.root.y'] = [k(0, 0, 'out'), k(0.12, -T * 0.08, 'out'), k(1.1, -T * 0.06), k(1.4, 0)];
		t['bone.jaw.y'] = [k(0, 0), k(0.12, T * 0.05), k(1.1, T * 0.04), k(1.4, 0)];
		wingsOf(t, d, 0.09, 8, -22);
		swap(t, [[0, true]]);
		A.alert = { duration: d, loop: false, tracks: t, events: [{ t: 0.12, name: 'alert' }] };
	}
	return A;
}

/** the templates the editor offers */
export const TEMPLATES = {
	bee: { label: 'Bee / bug (front view)', parts: BEE_PARTS, assemble: assembleBee, prompt: 'prompts/bee-parts.md' },
};
