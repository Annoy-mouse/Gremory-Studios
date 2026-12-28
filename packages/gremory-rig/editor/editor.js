// Gremory Rig editor. Everything lives in the page: pictures are read from the files you pick and kept as data URLs
// in the rig while you work; Save downloads the rig with them inside, Export for game downloads the JSON plus each
// picture as its own file. Work is also kept in this browser between visits (localStorage) when it fits.
import {
	createRig, normalize, solve, poseAt, sample, emptyPose, Playback, EASE_NAMES, trackPath, splitPath,
	local, mul, invert, apply, meshGrid,
} from '../src/core.js';
import { drawPose, loadImage } from '../src/canvas.js';
import { TEMPLATES } from '../src/template.js';
import { keySheet, findParts, cutHole, findEnds } from '../src/sheet.js';

const $ = (s) => document.querySelector(s);
const STORE = 'gremory-rig:autosave';
const BONE_PROPS = ['x', 'y', 'rot', 'sx', 'sy'];

// ---- state --------------------------------------------------------------------------------------------------------

const S = {
	rig: createRig(),
	tex: {},              // image id -> HTMLImageElement
	sel: null,            // { kind: 'bone' | 'slot', id }
	mode: 'setup',
	tool: 'move',
	anim: null,           // name of the animation being edited
	time: 0,
	playing: false,
	speed: 1,
	preview: null,        // a Playback for the cross-fade preview
	key: null,            // { path, t } the selected key on the timeline
	view: { zoom: 1, x: 0, y: 0 },
	undo: [], redo: [],
	tlScroll: 0,          // timeline rows scrolled past, in pixels
	onion: false,         // faint poses a few frames either side of the playhead
	clip: null,           // a copied pose: { kind, values }
};

const stage = $('#stage'), ctx = stage.getContext('2d');
const tl = $('#timeline'), tctx = tl.getContext('2d');

// ---- helpers ------------------------------------------------------------------------------------------------------

const bone = (id) => S.rig.bones.find((b) => b.id === id);
const slot = (id) => S.rig.slots.find((s) => s.id === id);
const anim = () => (S.anim ? S.rig.animations[S.anim] : null);
const animating = () => S.mode === 'animate' && anim();
const round = (v, n = 2) => Math.round(v * 10 ** n) / 10 ** n;

function status(msg, err = false) {
	const el = $('#status');
	el.textContent = msg;
	el.classList.toggle('err', err);
	clearTimeout(status.t);
	if (msg && !err) status.t = setTimeout(() => (el.textContent = ''), 4000);
}

function uniqueId(base, taken) {
	base = String(base).replace(/\.[a-z0-9]+$/i, '').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '') || 'part';
	let id = base, n = 2;
	while (taken.has(id)) id = `${base}-${n++}`;
	return id;
}
const allIds = () => new Set([...S.rig.bones.map((b) => b.id), ...S.rig.slots.map((s) => s.id)]);

function decompose(m) {
	const sx = Math.hypot(m[0], m[1]) || 1e-9;
	const rot = (Math.atan2(m[1], m[0]) * 180) / Math.PI;
	const sy = (m[0] * m[3] - m[1] * m[2]) / sx;
	return { x: m[4], y: m[5], rot, sx, sy };
}

// ---- undo ---------------------------------------------------------------------------------------------------------

const snapshot = () => JSON.stringify({ rig: S.rig, sel: S.sel, anim: S.anim });
function remember() {
	S.undo.push(snapshot());
	if (S.undo.length > 80) S.undo.shift();
	S.redo.length = 0;
}
function restore(snap) {
	const o = JSON.parse(snap);
	S.rig = normalize(o.rig);
	S.sel = o.sel;
	S.anim = o.anim && S.rig.animations[o.anim] ? o.anim : Object.keys(S.rig.animations)[0] || null;
	refreshAll();
}
function undo() { if (!S.undo.length) return; S.redo.push(snapshot()); restore(S.undo.pop()); }
function redo() { if (!S.redo.length) return; S.undo.push(snapshot()); restore(S.redo.pop()); }

// ---- pose ---------------------------------------------------------------------------------------------------------

function currentPose() {
	if (S.preview) return S.preview.pose();
	if (S.mode !== 'animate' || !anim()) return emptyPose();
	return poseAt(anim(), S.time);
}
const solved = () => solve(S.rig, currentPose());

/** the matrix from rig space to canvas pixels */
function viewMatrix() {
	const dpr = devicePixelRatio || 1;
	const z = S.view.zoom * dpr;
	return [z, 0, 0, z, (stage.clientWidth / 2 + S.view.x) * dpr, (stage.clientHeight / 2 + S.view.y) * dpr];
}
/** canvas CSS pixels -> rig space */
function toRig(px, py) {
	const dpr = devicePixelRatio || 1;
	return apply(invert(viewMatrix()), px * dpr, py * dpr);
}

/** a bone's local values as they are now (setup + animation), and its parent's world matrix */
function boneNow(id) {
	const b = bone(id), p = currentPose().bones[id] || {};
	return { x: b.x + (p.x || 0), y: b.y + (p.y || 0), rot: b.rot + (p.rot || 0), sx: b.sx * (p.sx ?? 1), sy: b.sy * (p.sy ?? 1) };
}
const parentWorld = (id, sol) => (bone(id).parent ? sol.world[bone(id).parent] : [1, 0, 0, 1, 0, 0]);

// ---- keys ---------------------------------------------------------------------------------------------------------

function setKey(path, value, t = S.time) {
	const a = anim();
	if (!a) return;
	const keys = (a.tracks[path] ||= []);
	t = round(t, 3);
	const k = keys.find((q) => Math.abs(q.t - t) < 1e-3);
	if (k) k.v = value;
	else { keys.push({ t, v: value, ease: 'inOut' }); keys.sort((p, q) => p.t - q.t); }
}
/** set a bone's local value: in setup mode on the bone, in animate mode as a key (delta / ratio of the setup) */
function setBone(id, prop, value) {
	const b = bone(id);
	if (!animating()) { b[prop] = value; return; }
	const v = prop === 'sx' || prop === 'sy' ? value / (b[prop] || 1e-9) : value - b[prop];
	setKey(trackPath('bone', id, prop), round(v, 4));
}
function keySelection() {
	if (!animating() || !S.sel) { status('Switch to Animate and pick an animation to add keys', true); return; }
	remember();
	if (S.sel.kind === 'bone') { const n = boneNow(S.sel.id); for (const p of BONE_PROPS) setBone(S.sel.id, p, n[p]); }
	else {
		const s = slot(S.sel.id), p = currentPose().slots[s.id] || {};
		setKey(trackPath('slot', s.id, 'alpha'), p.alpha ?? s.alpha);
		if (s.mesh) setKey(trackPath('slot', s.id, 'mesh'), p.mesh || new Array((s.mesh.cols + 1) * (s.mesh.rows + 1) * 2).fill(0));
	}
	refreshAll();
	status(`Keyed ${S.sel.id} at ${S.time.toFixed(2)} s`);
}

// ---- copy / paste a pose ---------------------------------------------------------------------------------------------

function copyPose() {
	if (!S.sel) return;
	if (S.sel.kind === 'bone') S.clip = { kind: 'bone', values: boneNow(S.sel.id) };
	else { const s = slot(S.sel.id), p = currentPose().slots[s.id] || {}; S.clip = { kind: 'slot', values: { alpha: p.alpha ?? s.alpha, mesh: p.mesh } }; }
	status(`Copied the pose of ${S.sel.id}`);
}
function pastePose() {
	if (!S.clip || !S.sel || S.sel.kind !== S.clip.kind) { status(S.clip ? `Select a ${S.clip.kind} to paste onto` : 'Copy a pose first (Ctrl+C)', true); return; }
	remember();
	if (S.clip.kind === 'bone') for (const p of BONE_PROPS) setBone(S.sel.id, p, S.clip.values[p]);
	else if (animating()) {
		setKey(trackPath('slot', S.sel.id, 'alpha'), S.clip.values.alpha);
		const s = slot(S.sel.id);
		if (S.clip.values.mesh && s.mesh && S.clip.values.mesh.length === (s.mesh.cols + 1) * (s.mesh.rows + 1) * 2) setKey(trackPath('slot', S.sel.id, 'mesh'), [...S.clip.values.mesh]);
	} else slot(S.sel.id).alpha = S.clip.values.alpha;
	refreshAll();
	status(`Pasted onto ${S.sel.id}${animating() ? ` at ${S.time.toFixed(2)} s` : ''}`);
}

// ---- rename / delete ----------------------------------------------------------------------------------------------

function renameTracks(kind, from, to) {
	for (const a of Object.values(S.rig.animations)) {
		for (const path of Object.keys(a.tracks)) {
			const [k, id, prop] = splitPath(path);
			if (k === kind && id === from) { a.tracks[trackPath(kind, to, prop)] = a.tracks[path]; delete a.tracks[path]; }
		}
	}
}
function rename(kind, from, to) {
	to = to.trim();
	if (!to || to === from) return;
	if (allIds().has(to)) { status(`"${to}" is already taken`, true); return; }
	remember();
	if (kind === 'bone') {
		for (const b of S.rig.bones) { if (b.id === from) b.id = to; if (b.parent === from) b.parent = to; }
		for (const s of S.rig.slots) if (s.bone === from) s.bone = to;
	} else slot(from).id = to;
	renameTracks(kind, from, to);
	S.sel = { kind, id: to };
	refreshAll();
}
function deleteSel() {
	if (!S.sel) return;
	if (S.key) { deleteKey(); return; }
	if (S.sel.kind === 'bone' && S.sel.id === 'root') { status('The root bone stays', true); return; }
	remember();
	const dropTracks = (kind, id) => { for (const a of Object.values(S.rig.animations)) for (const p of Object.keys(a.tracks)) { const [k, i] = splitPath(p); if (k === kind && i === id) delete a.tracks[p]; } };
	if (S.sel.kind === 'slot') { S.rig.slots = S.rig.slots.filter((s) => s.id !== S.sel.id); dropTracks('slot', S.sel.id); }
	else {
		// its children and parts move up to its parent, keeping where they are on screen
		const b = bone(S.sel.id), sol = solve(S.rig);
		for (const c of S.rig.bones.filter((q) => q.parent === b.id)) Object.assign(c, decompose(mul(invert(sol.world[b.parent]), sol.world[c.id])), { parent: b.parent });
		for (const s of S.rig.slots.filter((q) => q.bone === b.id)) Object.assign(s, decompose(mul(invert(sol.world[b.parent]), mul(sol.world[b.id], local(s.x, s.y, s.rot, s.sx, s.sy)))), { bone: b.parent });
		S.rig.bones = S.rig.bones.filter((q) => q !== b);
		dropTracks('bone', b.id);
	}
	S.sel = null;
	refreshAll();
}

// ---- pictures -----------------------------------------------------------------------------------------------------

async function addPictures(files) {
	if (!files.length) return;
	remember();
	const parent = S.sel?.kind === 'bone' ? S.sel.id : S.sel?.kind === 'slot' ? slot(S.sel.id).bone : 'root';
	let n = 0;
	for (const f of files) {
		const src = await new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });
		const el = await loadImage(src);
		const id = uniqueId(f.name, new Set(Object.keys(S.rig.images)));
		S.rig.images[id] = { src, w: el.naturalWidth, h: el.naturalHeight, file: f.name };
		S.tex[id] = el;
		const sid = uniqueId(id, allIds());
		S.rig.slots.push({ id: sid, bone: parent, image: id, x: 0, y: 0, rot: 0, sx: 1, sy: 1, alpha: 1, anchor: [0.5, 0.5] });
		S.sel = { kind: 'slot', id: sid };
		n++;
	}
	normalize(S.rig);
	refreshAll();
	if (n && S.rig.slots.length === n) fit();
	status(`Added ${n} picture${n === 1 ? '' : 's'}`);
}

async function loadTextures() {
	S.tex = {};
	await Promise.all(Object.entries(S.rig.images).map(async ([id, img]) => {
		try {
			const el = await loadImage(img.src);
			img.w ||= el.naturalWidth; img.h ||= el.naturalHeight;
			S.tex[id] = el;
		} catch { status(`Picture "${id}" is missing: add it again with Add pictures`, true); }
	}));
}

async function openRig(rig, label) {
	try {
		S.rig = normalize(rig);
		await loadTextures();
		S.guideImg = null;
		if (S.rig.editor?.guide?.src) try { S.guideImg = await loadImage(S.rig.editor.guide.src); } catch { /* shown without it */ }
		S.sel = null; S.key = null; S.time = 0; S.preview = null;
		S.anim = Object.keys(S.rig.animations)[0] || null;
		S.undo = []; S.redo = [];
		refreshAll();
		fit();
		status(`Opened ${label}`);
	} catch (e) { status(e.message, true); }
}

// ---- saving -------------------------------------------------------------------------------------------------------

function download(name, data, type = 'application/json') {
	const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type }));
	const a = Object.assign(document.createElement('a'), { href: url, download: name });
	document.body.append(a); a.click(); a.remove();
	setTimeout(() => URL.revokeObjectURL(url), 2000);
}
const fileName = () => S.rig.name.replace(/[^\w-]+/g, '-') || 'character';
function save() { download(`${fileName()}.rig.json`, JSON.stringify(S.rig)); status('Saved (pictures inside)'); }
async function exportGame() {
	// the rig with each picture as its own file next to it
	const out = JSON.parse(JSON.stringify(S.rig));
	delete out.editor; // the guide picture is for the editor only
	const exts = { 'image/png': 'png', 'image/webp': 'webp', 'image/jpeg': 'jpg' };
	const files = [];
	for (const [id, img] of Object.entries(out.images)) {
		const m = /^data:([^;]+);base64,/.exec(img.src || '');
		if (!m) continue;
		const name = `${id}.${exts[m[1]] || 'png'}`;
		files.push([name, await (await fetch(img.src)).blob()]);
		out.images[id] = { src: name, w: img.w, h: img.h };
	}
	download(`${fileName()}.rig.json`, JSON.stringify(out, null, '\t'));
	for (const [name, blob] of files) { await new Promise((r) => setTimeout(r, 250)); download(name, blob); }
	status(`Exported the rig and ${files.length} picture${files.length === 1 ? '' : 's'}: keep them in one folder`);
}
function exportFrames() {
	const a = anim();
	if (!a) { status('Pick an animation first', true); return; }
	const fps = Number(prompt('Frames per second?', '24')) || 24;
	const n = Math.max(1, Math.round(a.duration * fps));
	// bounds over the whole clip
	let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
	const poses = Array.from({ length: n }, (_, i) => solve(S.rig, poseAt(a, (i / n) * a.duration)));
	for (const sol of poses) for (const d of sol.draws) for (const [u, v] of [[0, 0], [d.w, 0], [0, d.h], [d.w, d.h]]) { const [x, y] = apply(d.matrix, u, v); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
	if (!Number.isFinite(x0)) { status('Nothing to draw', true); return; }
	const pad = 8, w = Math.ceil(x1 - x0) + pad * 2, h = Math.ceil(y1 - y0) + pad * 2;
	const cv = Object.assign(document.createElement('canvas'), { width: w * n, height: h });
	if (cv.width > 16384) { status(`Too wide (${cv.width} px): lower the frame rate`, true); return; }
	const c = cv.getContext('2d');
	poses.forEach((sol, i) => drawPose(c, sol, S.tex, [1, 0, 0, 1, i * w - x0 + pad, -y0 + pad]));
	cv.toBlob((b) => download(`${fileName()}-${S.anim}-${n}x${w}x${h}.png`, b));
	status(`Exported ${n} frames of ${w} x ${h}`);
}
function autosave() {
	try { localStorage.setItem(STORE, JSON.stringify({ rig: S.rig, anim: S.anim })); }
	catch { /* too big for this browser's storage: Save keeps it */ }
}

// ---- animations ---------------------------------------------------------------------------------------------------

function newAnim() {
	const name = prompt('Name of the new animation (e.g. idle, cheer, roar)?', Object.keys(S.rig.animations).length ? '' : 'idle');
	if (!name) return;
	if (S.rig.animations[name]) { status('That name is taken', true); return; }
	remember();
	S.rig.animations[name] = { duration: 1, loop: true, tracks: {}, events: [] };
	S.anim = name; S.mode = 'animate'; S.time = 0;
	refreshAll();
}
function renameAnim() {
	if (!S.anim) return;
	const name = prompt('New name?', S.anim);
	if (!name || name === S.anim) return;
	if (S.rig.animations[name]) { status('That name is taken', true); return; }
	remember();
	S.rig.animations[name] = S.rig.animations[S.anim];
	delete S.rig.animations[S.anim];
	S.anim = name;
	refreshAll();
}
function deleteAnim() {
	if (!S.anim || !confirm(`Delete the animation "${S.anim}"?`)) return;
	remember();
	delete S.rig.animations[S.anim];
	S.anim = Object.keys(S.rig.animations)[0] || null;
	refreshAll();
}
function addEvent() {
	const a = anim();
	if (!a) return;
	const name = prompt('Event name (the game listens for it, e.g. roar, flap, land)?');
	if (!name) return;
	remember();
	a.events.push({ t: round(S.time, 3), name });
	a.events.sort((p, q) => p.t - q.t);
	drawTimeline();
}
function deleteKey() {
	const a = anim();
	if (!a || !S.key) return;
	remember();
	if (S.key.path === 'events') a.events = a.events.filter((e) => Math.abs(e.t - S.key.t) > 1e-4 || e.name !== S.key.name);
	else {
		a.tracks[S.key.path] = (a.tracks[S.key.path] || []).filter((k) => Math.abs(k.t - S.key.t) > 1e-4);
		if (!a.tracks[S.key.path].length) delete a.tracks[S.key.path];
	}
	S.key = null;
	refreshAll();
}

// ---- drawing the stage --------------------------------------------------------------------------------------------

function sizeCanvas(cv) {
	const dpr = devicePixelRatio || 1, w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
	if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
}

function drawStage() {
	sizeCanvas(stage);
	const view = viewMatrix(), dpr = devicePixelRatio || 1;
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.clearRect(0, 0, stage.width, stage.height);
	// the origin cross
	const [ox, oy] = apply(view, 0, 0);
	ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = dpr;
	ctx.beginPath(); ctx.moveTo(0, oy); ctx.lineTo(stage.width, oy); ctx.moveTo(ox, 0); ctx.lineTo(ox, stage.height); ctx.stroke();
	const sol = solved();
	if (S.onion && animating() && !S.playing && !S.preview) {
		const a = anim();
		for (const [dt, alpha] of [[-0.25, 0.12], [-0.125, 0.22], [0.125, 0.22], [0.25, 0.12]]) {
			let t = S.time + dt * Math.min(1, a.duration);
			if (a.loop) t = ((t % a.duration) + a.duration) % a.duration; else if (t < 0 || t > a.duration) continue;
			drawPose(ctx, solve(S.rig, poseAt(a, t)), S.tex, view, { alpha });
		}
	}
	const g = S.rig.editor?.guide;
	if (g && S.guideImg && g.show !== false) {
		const m = mul(view, local(g.x, g.y, 0, g.scale, g.scale));
		ctx.save(); ctx.setTransform(...m); ctx.globalAlpha = g.alpha ?? 0.35;
		ctx.drawImage(S.guideImg, -S.guideImg.naturalWidth / 2, -S.guideImg.naturalHeight / 2);
		ctx.restore();
	}
	drawPose(ctx, sol, S.tex, view);
	// the selected part's outline (and mesh)
	if (S.sel?.kind === 'slot') {
		const d = sol.draws.find((q) => q.slot === S.sel.id);
		if (d) {
			const m = mul(view, d.matrix);
			ctx.setTransform(1, 0, 0, 1, 0, 0);
			ctx.strokeStyle = '#57d6ff'; ctx.lineWidth = 1.5 * dpr; ctx.setLineDash([6 * dpr, 4 * dpr]);
			ctx.beginPath();
			[[0, 0], [d.w, 0], [d.w, d.h], [0, d.h]].forEach(([u, v], i) => { const [x, y] = apply(m, u, v); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
			ctx.closePath(); ctx.stroke(); ctx.setLineDash([]);
			if (d.mesh && (S.tool === 'mesh' || S.mode === 'setup')) {
				const { cols, rows, verts } = d.mesh, P = (k) => apply(m, verts[k * 2], verts[k * 2 + 1]);
				ctx.strokeStyle = 'rgba(255,182,39,.55)'; ctx.lineWidth = dpr;
				ctx.beginPath();
				for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
					const k = r * (cols + 1) + c, [x, y] = P(k);
					if (c < cols) { const [x2, y2] = P(k + 1); ctx.moveTo(x, y); ctx.lineTo(x2, y2); }
					if (r < rows) { const [x2, y2] = P(k + cols + 1); ctx.moveTo(x, y); ctx.lineTo(x2, y2); }
				}
				ctx.stroke();
				if (S.tool === 'mesh') {
					ctx.fillStyle = '#ffb627';
					for (let k = 0; k < verts.length / 2; k++) { const [x, y] = P(k); ctx.fillRect(x - 3 * dpr, y - 3 * dpr, 6 * dpr, 6 * dpr); }
				}
			}
		}
	}
	// bones: a line from each parent joint, a ring at each joint
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	if (S.hideBones && !(S.sel?.kind === 'bone')) return;
	for (const b of S.rig.bones) {
		const [x, y] = apply(view, ...apply(sol.world[b.id], 0, 0));
		const sel = S.sel?.kind === 'bone' && S.sel.id === b.id;
		if (b.parent) {
			const [px, py] = apply(view, ...apply(sol.world[b.parent], 0, 0));
			ctx.strokeStyle = sel ? '#57d6ff' : 'rgba(255,255,255,.55)'; ctx.lineWidth = (sel ? 3 : 2) * dpr;
			ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(x, y); ctx.stroke();
		}
		ctx.fillStyle = sel ? '#57d6ff' : b.id === 'root' ? '#ffb627' : '#fff';
		ctx.strokeStyle = '#15121b'; ctx.lineWidth = 2 * dpr;
		ctx.beginPath(); ctx.arc(x, y, (sel ? 7 : 5) * dpr, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
		// its rotation, as a short tick
		const [tx, ty] = apply(view, ...apply(sol.world[b.id], 24 / S.view.zoom, 0));
		ctx.strokeStyle = sel ? '#57d6ff' : 'rgba(255,255,255,.35)'; ctx.lineWidth = dpr;
		ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(tx, ty); ctx.stroke();
	}
}

// ---- hit testing --------------------------------------------------------------------------------------------------

const alphaCache = new Map();
function opaqueAt(id, u, v) {
	const el = S.tex[id];
	if (!el) return true;
	let data = alphaCache.get(el);
	if (!data) {
		const c = Object.assign(document.createElement('canvas'), { width: el.naturalWidth, height: el.naturalHeight }).getContext('2d', { willReadFrequently: true });
		c.drawImage(el, 0, 0);
		try { data = c.getImageData(0, 0, el.naturalWidth, el.naturalHeight); } catch { return true; }
		alphaCache.set(el, data);
	}
	const x = Math.floor((u / (S.rig.images[id].w || 1)) * data.width), y = Math.floor((v / (S.rig.images[id].h || 1)) * data.height);
	if (x < 0 || y < 0 || x >= data.width || y >= data.height) return false;
	return data.data[(y * data.width + x) * 4 + 3] > 24;
}
function hit(px, py) {
	const sol = solved(), dpr = devicePixelRatio || 1, view = viewMatrix();
	// bones first (they sit on top), nearest joint within 9 px
	let best = null, bd = 9 * dpr;
	for (const b of S.rig.bones) {
		const [x, y] = apply(view, ...apply(sol.world[b.id], 0, 0));
		const d = Math.hypot(x - px * dpr, y - py * dpr);
		if (d < bd) { bd = d; best = { kind: 'bone', id: b.id }; }
	}
	if (best) return best;
	const [rx, ry] = toRig(px, py);
	for (let i = sol.draws.length - 1; i >= 0; i--) {
		const d = sol.draws[i];
		if (d.hidden || d.alpha < 0.05) continue;
		const [u, v] = apply(invert(d.matrix), rx, ry);
		if (u >= 0 && v >= 0 && u <= d.w && v <= d.h && opaqueAt(d.image, u, v)) return { kind: 'slot', id: d.slot };
	}
	return null;
}

// ---- dragging -----------------------------------------------------------------------------------------------------

let drag = null;
stage.addEventListener('pointerdown', (e) => {
	stage.setPointerCapture(e.pointerId);
	if (e.button === 1 || e.altKey || e.button === 2) { drag = { kind: 'pan', x: e.offsetX, y: e.offsetY, vx: S.view.x, vy: S.view.y }; return; }
	if (S.playing) togglePlay();
	const [rx, ry] = toRig(e.offsetX, e.offsetY);
	// a mesh vertex of the selected part
	if (S.tool === 'mesh' && S.sel?.kind === 'slot' && slot(S.sel.id).mesh) {
		const d = solved().draws.find((q) => q.slot === S.sel.id), m = mul(viewMatrix(), d.matrix), dpr = devicePixelRatio || 1;
		let k = -1, kd = 10 * dpr;
		for (let i = 0; i < d.mesh.verts.length / 2; i++) { const [x, y] = apply(m, d.mesh.verts[i * 2], d.mesh.verts[i * 2 + 1]); const dd = Math.hypot(x - e.offsetX * dpr, y - e.offsetY * dpr); if (dd < kd) { kd = dd; k = i; } }
		if (k >= 0) {
			if (!animating()) { status('Bend in Animate mode: it adds a key at the current time', true); return; }
			remember();
			drag = { kind: 'mesh', vertex: k, inv: invert(d.matrix), start: [...(currentPose().slots[S.sel.id]?.mesh || new Array(d.mesh.verts.length).fill(0))], from: apply(invert(d.matrix), rx, ry) };
			return;
		}
	}
	const h = hit(e.offsetX, e.offsetY);
	S.sel = h; S.key = null;
	refreshPanels();
	if (!h) { drag = { kind: 'pan', x: e.offsetX, y: e.offsetY, vx: S.view.x, vy: S.view.y }; return; }
	// in animate mode a part moves with its bone
	let target = h;
	if (h.kind === 'slot' && animating() && S.tool !== 'mesh') target = { kind: 'bone', id: slot(h.id).bone };
	if (S.tool === 'pivot' && (target.kind !== 'bone' || animating())) { status('Joint works on bones, in Setup mode', true); return; }
	remember();
	const sol = solved();
	drag = { kind: S.tool, target, from: [rx, ry], sol };
	if (target.kind === 'bone') {
		drag.start = boneNow(target.id);
		drag.pw = parentWorld(target.id, sol);
		drag.origin = apply(sol.world[target.id], 0, 0);
		if (S.tool === 'pivot') {
			drag.kids = S.rig.bones.filter((q) => q.parent === target.id).map((q) => [q, sol.world[q.id]]);
			drag.parts = S.rig.slots.filter((q) => q.bone === target.id).map((q) => [q, mul(sol.world[target.id], local(q.x, q.y, q.rot, q.sx, q.sy))]);
		}
	} else {
		const s = slot(target.id);
		drag.start = { x: s.x, y: s.y, rot: s.rot, sx: s.sx, sy: s.sy };
		drag.pw = sol.world[s.bone];
		drag.origin = apply(mul(sol.world[s.bone], local(s.x, s.y)), 0, 0);
	}
});

stage.addEventListener('pointermove', (e) => {
	if (!drag) return;
	if (drag.kind === 'pan') { S.view.x = drag.vx + e.offsetX - drag.x; S.view.y = drag.vy + e.offsetY - drag.y; return; }
	const [rx, ry] = toRig(e.offsetX, e.offsetY);
	if (drag.kind === 'mesh') {
		const [u, v] = apply(drag.inv, rx, ry), off = [...drag.start];
		off[drag.vertex * 2] = round(drag.start[drag.vertex * 2] + u - drag.from[0], 2);
		off[drag.vertex * 2 + 1] = round(drag.start[drag.vertex * 2 + 1] + v - drag.from[1], 2);
		setKey(trackPath('slot', S.sel.id, 'mesh'), off);
		return;
	}
	const { target, start, pw, origin } = drag;
	const inv = invert(pw);
	const isBone = target.kind === 'bone';
	const put = (prop, v) => (isBone ? setBone(target.id, prop, v) : (slot(target.id)[prop] = v));
	if (drag.kind === 'move' || drag.kind === 'pivot') {
		// the movement, measured in the parent's space
		const [ax, ay] = apply(inv, ...drag.from), [bx, by] = apply(inv, rx, ry);
		put('x', round(start.x + bx - ax)); put('y', round(start.y + by - ay));
		if (drag.kind === 'pivot') {
			// keep everything hanging from it where it was
			const w = solve(S.rig, currentPose()).world[target.id], wi = invert(w);
			for (const [q, was] of drag.kids) Object.assign(q, roundAll(decompose(mul(wi, was))));
			for (const [q, was] of drag.parts) Object.assign(q, roundAll(decompose(mul(wi, was))));
		}
	} else if (drag.kind === 'rotate') {
		const a0 = Math.atan2(drag.from[1] - origin[1], drag.from[0] - origin[0]), a1 = Math.atan2(ry - origin[1], rx - origin[0]);
		let d = ((a1 - a0) * 180) / Math.PI;
		if (e.shiftKey) d = Math.round(d / 15) * 15;
		put('rot', round(start.rot + d));
	} else if (drag.kind === 'scale') {
		const d0 = Math.hypot(drag.from[0] - origin[0], drag.from[1] - origin[1]) || 1, d1 = Math.hypot(rx - origin[0], ry - origin[1]);
		const f = d1 / d0;
		put('sx', round(start.sx * f, 3));
		if (!e.shiftKey) put('sy', round(start.sy * f, 3));
	}
});
const roundAll = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, round(v, k === 'sx' || k === 'sy' ? 4 : 2)]));
stage.addEventListener('pointerup', () => { if (drag && drag.kind !== 'pan') refreshAll(); drag = null; });
stage.addEventListener('contextmenu', (e) => e.preventDefault());
stage.addEventListener('wheel', (e) => {
	e.preventDefault();
	const before = toRig(e.offsetX, e.offsetY);
	S.view.zoom = Math.max(0.05, Math.min(20, S.view.zoom * Math.exp(-e.deltaY * 0.0015)));
	const after = toRig(e.offsetX, e.offsetY);
	S.view.x += (after[0] - before[0]) * S.view.zoom;
	S.view.y += (after[1] - before[1]) * S.view.zoom;
}, { passive: false });

function fit() {
	const sol = solve(S.rig);
	let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
	for (const d of sol.draws) for (const [u, v] of [[0, 0], [d.w, 0], [0, d.h], [d.w, d.h]]) { const [x, y] = apply(d.matrix, u, v); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
	if (!Number.isFinite(x0)) { S.view = { zoom: 1, x: 0, y: 0 }; return; }
	const w = stage.clientWidth, h = stage.clientHeight;
	S.view.zoom = Math.min(4, 0.8 * Math.min(w / (x1 - x0 || 1), h / (y1 - y0 || 1)));
	S.view.x = -((x0 + x1) / 2) * S.view.zoom;
	S.view.y = -((y0 + y1) / 2) * S.view.zoom;
}

// ---- panels -------------------------------------------------------------------------------------------------------

function animatedIds() {
	const a = anim(), out = new Set();
	if (a) for (const p of Object.keys(a.tracks)) out.add(splitPath(p).slice(0, 2).join('.'));
	return out;
}

function drawTree() {
	const ul = $('#tree'), keyed = animatedIds();
	ul.innerHTML = '';
	const row = (kind, id, label, depth) => {
		const li = document.createElement('li');
		const r = document.createElement('div');
		r.className = `row ${kind}${S.sel?.kind === kind && S.sel.id === id ? ' sel' : ''}`;
		r.setAttribute('role', 'treeitem');
		r.style.paddingLeft = `${8 + depth * 14}px`;
		r.innerHTML = `<span class="ic">${kind === 'bone' ? '◆' : '▢'}</span><span class="nm"></span>`;
		r.querySelector('.nm').textContent = label;
		if (keyed.has(`${kind}.${id}`)) r.insertAdjacentHTML('beforeend', '<span class="anim" title="animated in this clip"></span>');
		r.onclick = () => { S.sel = { kind, id }; S.key = null; refreshPanels(); };
		if (kind === 'slot') {
			const s = slot(id);
			const up = Object.assign(document.createElement('button'), { className: 'ord', textContent: '▲', title: 'Draw in front' });
			const dn = Object.assign(document.createElement('button'), { className: 'ord', textContent: '▼', title: 'Draw behind' });
			const eye = Object.assign(document.createElement('button'), { className: 'eye', textContent: s.hidden ? 'hidden' : '👁', title: 'Hide in the editor only' });
			up.onclick = (e) => { e.stopPropagation(); reorder(id, 1); };
			dn.onclick = (e) => { e.stopPropagation(); reorder(id, -1); };
			eye.onclick = (e) => { e.stopPropagation(); s.hidden = !s.hidden || undefined; drawTree(); };
			r.append(eye, up, dn);
		}
		li.append(r);
		return li;
	};
	const walk = (parentId, depth, into) => {
		for (const b of S.rig.bones.filter((q) => q.parent === parentId)) {
			into.append(row('bone', b.id, b.id, depth));
			// parts drawn front-most first, as they stack
			const parts = S.rig.slots.map((s, i) => [s, s.order ?? i]).filter(([s]) => s.bone === b.id).sort((p, q) => q[1] - p[1]);
			for (const [s] of parts) into.append(row('slot', s.id, s.id, depth + 1));
			walk(b.id, depth + 1, into);
		}
	};
	walk(null, 0, ul);
}
function reorder(id, dir) {
	remember();
	// draw order is the slots' order in the list (order fields are dropped once the list is used)
	S.rig.slots.forEach((s, i) => { s.order = undefined; void i; });
	const i = S.rig.slots.findIndex((s) => s.id === id), j = i + dir;
	if (j < 0 || j >= S.rig.slots.length) return;
	[S.rig.slots[i], S.rig.slots[j]] = [S.rig.slots[j], S.rig.slots[i]];
	refreshAll();
}

function field(label, input, keyed = false) {
	const f = document.createElement('label');
	f.className = `f${keyed ? ' keyed' : ''}`;
	f.innerHTML = `<span>${label}</span>`;
	f.append(input);
	return f;
}
function num(value, onchange, step = 1) {
	const i = Object.assign(document.createElement('input'), { type: 'number', step, value: round(value, 3) });
	i.onchange = () => { const v = parseFloat(i.value); if (Number.isFinite(v)) { remember(); onchange(v); refreshAll(); } };
	return i;
}
function text(value, onchange) {
	const i = Object.assign(document.createElement('input'), { value });
	i.onchange = () => onchange(i.value);
	return i;
}
function select(options, value, onchange) {
	const s = document.createElement('select');
	for (const [v, l] of options) s.append(new Option(l, v, false, v === value));
	s.onchange = () => { remember(); onchange(s.value); refreshAll(); };
	return s;
}

function drawProps() {
	const box = $('#props');
	box.innerHTML = '';
	const a = anim(), isAnim = animating();
	const keyedAt = (path) => !!a?.tracks[path]?.some((k) => Math.abs(k.t - S.time) < 1e-3);
	if (!S.sel) {
		box.append(field('Name', text(S.rig.name, (v) => { remember(); S.rig.name = v.trim() || 'character'; })));
		const n = document.createElement('p');
		n.className = 'note';
		n.innerHTML = `${S.rig.bones.length} bones, ${S.rig.slots.length} parts, ${Object.keys(S.rig.animations).length} animations.<br><br><b>Build:</b> Add pictures, add bones, put each part on its bone (Properties → Bone), set the joints with the Joint tool.<br><b>Animate:</b> + New animation, move the playhead, pose with Move / Rotate / Scale; every change is a key.`;
		box.append(n);
		const g = S.rig.editor?.guide;
		if (g) {
			const h = document.createElement('h4'); h.textContent = 'Guide picture (editor only)'; box.append(h);
			const show = Object.assign(document.createElement('input'), { type: 'checkbox', checked: g.show !== false });
			show.onchange = () => { g.show = show.checked; autosave(); };
			box.append(field('Show', show));
			box.append(field('Opacity', num(g.alpha ?? 0.35, (v) => (g.alpha = Math.max(0, Math.min(1, v))), 0.05)));
			box.append(field('Size', num(g.scale, (v) => (g.scale = Math.max(0.01, v)), 0.01)));
			box.append(field('X', num(g.x, (v) => (g.x = v))), field('Y', num(g.y, (v) => (g.y = v))));
			const n2 = document.createElement('p'); n2.className = 'note';
			n2.textContent = 'Line the parts up over the guide with Move and Joint in Setup mode. The guide is not saved into game exports.';
			box.append(n2);
		}
		return;
	}
	if (S.sel.kind === 'bone') {
		const b = bone(S.sel.id), now = boneNow(b.id);
		box.append(field('Name', text(b.id, (v) => rename('bone', b.id, v))));
		if (b.id !== 'root') {
			// a bone can hang from any bone that is not itself or under it
			const under = new Set([b.id]);
			let grew = true;
			while (grew) { grew = false; for (const q of S.rig.bones) if (q.parent && under.has(q.parent) && !under.has(q.id)) { under.add(q.id); grew = true; } }
			box.append(field('Parent', select(S.rig.bones.filter((q) => !under.has(q.id)).map((q) => [q.id, q.id]), b.parent, (v) => {
				const sol = solve(S.rig), w = sol.world[b.id];
				b.parent = v;
				Object.assign(b, roundAll(decompose(mul(invert(sol.world[v]), w))));
			})));
		}
		const h = document.createElement('h4');
		h.textContent = isAnim ? `Pose at ${S.time.toFixed(2)} s` : 'Setup pose';
		box.append(h);
		const pair = (l1, p1, l2, p2, step) => {
			const d = document.createElement('div'); d.className = 'pair';
			d.append(field(l1, num(now[p1], (v) => setBone(b.id, p1, v), step), isAnim && keyedAt(trackPath('bone', b.id, p1))),
				field(l2, num(now[p2], (v) => setBone(b.id, p2, v), step), isAnim && keyedAt(trackPath('bone', b.id, p2))));
			return d;
		};
		box.append(pair('X', 'x', 'Y', 'y', 1));
		box.append(field('Rotation', num(now.rot, (v) => setBone(b.id, 'rot', v), 1), isAnim && keyedAt(trackPath('bone', b.id, 'rot'))));
		box.append(pair('Scale X', 'sx', 'Scale Y', 'sy', 0.05));
	} else {
		const s = slot(S.sel.id), p = currentPose().slots[s.id] || {};
		box.append(field('Name', text(s.id, (v) => rename('slot', s.id, v))));
		box.append(field('Bone', select(S.rig.bones.map((q) => [q.id, q.id]), s.bone, (v) => {
			// keep the part where it is on screen
			const sol = solve(S.rig), w = mul(sol.world[s.bone], local(s.x, s.y, s.rot, s.sx, s.sy));
			s.bone = v;
			Object.assign(s, roundAll(decompose(mul(invert(sol.world[v]), w))));
		})));
		const imgs = Object.keys(S.rig.images).map((k) => [k, k]);
		if (isAnim) box.append(field('Picture', select(imgs, p.image ?? s.image, (v) => setKey(trackPath('slot', s.id, 'image'), v)), keyedAt(trackPath('slot', s.id, 'image'))));
		else box.append(field('Picture', select(imgs, s.image, (v) => (s.image = v))));
		box.append(field('Opacity', num(p.alpha ?? s.alpha, (v) => (isAnim ? setKey(trackPath('slot', s.id, 'alpha'), Math.max(0, Math.min(1, v))) : (s.alpha = Math.max(0, Math.min(1, v)))), 0.05), isAnim && keyedAt(trackPath('slot', s.id, 'alpha'))));
		if (!isAnim) {
			const h = document.createElement('h4'); h.textContent = 'Placement on its bone'; box.append(h);
			const d1 = document.createElement('div'); d1.className = 'pair';
			d1.append(field('X', num(s.x, (v) => (s.x = v))), field('Y', num(s.y, (v) => (s.y = v))));
			const d2 = document.createElement('div'); d2.className = 'pair';
			d2.append(field('Scale X', num(s.sx, (v) => (s.sx = v), 0.05)), field('Scale Y', num(s.sy, (v) => (s.sy = v), 0.05)));
			const d3 = document.createElement('div'); d3.className = 'pair';
			d3.append(field('Anchor X', num(s.anchor[0], (v) => (s.anchor[0] = v), 0.05)), field('Anchor Y', num(s.anchor[1], (v) => (s.anchor[1] = v), 0.05)));
			box.append(d1, field('Rotation', num(s.rot, (v) => (s.rot = v))), d2, d3);
			const h2 = document.createElement('h4'); h2.textContent = 'Mesh (lets animations bend it)'; box.append(h2);
			const d4 = document.createElement('div'); d4.className = 'pair';
			const setMesh = (c, r) => {
				if (!c || !r) { delete s.mesh; } else s.mesh = { cols: c, rows: r };
				// a mesh of another size invalidates its bend keys
				for (const an of Object.values(S.rig.animations)) delete an.tracks[trackPath('slot', s.id, 'mesh')];
			};
			d4.append(field('Columns', num(s.mesh?.cols || 0, (v) => setMesh(Math.max(0, Math.round(v)), s.mesh?.rows || 3))),
				field('Rows', num(s.mesh?.rows || 0, (v) => setMesh(s.mesh?.cols || 3, Math.max(0, Math.round(v))))));
			box.append(d4);
			const n = document.createElement('p'); n.className = 'note';
			n.textContent = s.mesh ? 'Use Bend in Animate mode to drag the grid points; each drag is a key. Changing the grid size clears this part\'s bend keys.' : '0 = no mesh. 3 x 3 suits most parts; more points bend more smoothly.';
			box.append(n);
		}
	}
}

function drawAnimBar() {
	const sel = $('#animSel'), then = $('#thenSel');
	sel.innerHTML = ''; then.innerHTML = '';
	const names = Object.keys(S.rig.animations);
	if (!names.length) sel.append(new Option('(none yet)', ''));
	for (const n of names) { sel.append(new Option(n, n, false, n === S.anim)); then.append(new Option(n, n)); }
	const a = anim();
	$('#animDur').value = a ? a.duration : '';
	$('#animLoop').checked = !!a?.loop;
	for (const id of ['#animDur', '#animLoop', '#bAnimRen', '#bAnimDel', '#bPlay', '#time', '#bKey', '#bEvent', '#bMix', '#bFrames']) $(id).disabled = !a;
	$('#time').max = a ? a.duration : 1;
	$('#time').value = S.time;
	$('#timeTxt').textContent = `${S.time.toFixed(2)} s`;
	$('#bPlay').textContent = S.playing ? 'Pause' : 'Play';
	for (const b of document.querySelectorAll('[data-tool]')) b.setAttribute('aria-checked', String(b.dataset.tool === S.tool));
	for (const b of document.querySelectorAll('[data-mode]')) b.setAttribute('aria-checked', String(b.dataset.mode === S.mode));
	const k = selectedKey();
	$('#keyEase').disabled = !k || S.key?.path === 'events';
	$('#bKeyDel').disabled = !S.key;
	if (k && !Array.isArray(k.ease)) $('#keyEase').value = k.ease || 'linear';
	$('#bOnion').setAttribute('aria-checked', String(S.onion));
	$('#bBones').setAttribute('aria-checked', String(!S.hideBones));
	$('#bUndo').disabled = !S.undo.length;
	$('#bRedo').disabled = !S.redo.length;
}
function selectedKey() {
	const a = anim();
	if (!a || !S.key || S.key.path === 'events') return null;
	return (a.tracks[S.key.path] || []).find((k) => Math.abs(k.t - S.key.t) < 1e-4) || null;
}

// ---- timeline -----------------------------------------------------------------------------------------------------

const TL = { label: 170, row: 18, top: 22 };
function timelineRows() {
	const a = anim();
	if (!a) return [];
	const rows = Object.keys(a.tracks).sort((p, q) => {
		// the selected item's tracks first
		const sp = S.sel && p.startsWith(`${S.sel.kind}.${S.sel.id}.`), sq = S.sel && q.startsWith(`${S.sel.kind}.${S.sel.id}.`);
		return sp === sq ? p.localeCompare(q) : sp ? -1 : 1;
	});
	return ['events', ...rows];
}
function drawTimeline() {
	sizeCanvas(tl);
	const dpr = devicePixelRatio || 1, W = tl.width / dpr, H = tl.height / dpr;
	tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
	tctx.clearRect(0, 0, W, H);
	const a = anim();
	tctx.font = '11px system-ui, sans-serif';
	if (!a) { tctx.fillStyle = '#9c93ad'; tctx.fillText('Make an animation with + New to start keying.', 12, 24); return; }
	const x = (t) => TL.label + (t / a.duration) * (W - TL.label - 14);
	// ruler
	tctx.fillStyle = '#9c93ad';
	const step = a.duration > 4 ? 1 : a.duration > 1.5 ? 0.25 : 0.1;
	for (let t = 0; t <= a.duration + 1e-6; t += step) {
		tctx.fillRect(x(t), 14, 1, 6);
		tctx.fillText(t.toFixed(step < 0.25 ? 1 : 2), x(t) + 2, 11);
	}
	const rows = timelineRows();
	S.tlScroll = Math.max(0, Math.min(S.tlScroll, rows.length * TL.row - (H - TL.top)));
	tctx.save();
	tctx.beginPath(); tctx.rect(0, TL.top, W, H - TL.top); tctx.clip();
	rows.forEach((path, i) => {
		const y = TL.top + i * TL.row - S.tlScroll;
		if (y > H || y + TL.row < TL.top) return;
		const mine = S.sel && path.startsWith(`${S.sel.kind}.${S.sel.id}.`);
		tctx.fillStyle = i % 2 ? '#1e1a27' : '#221d2c';
		tctx.fillRect(0, y, W, TL.row);
		tctx.fillStyle = mine ? '#57d6ff' : '#d9cfe9';
		tctx.fillText(path === 'events' ? 'events' : path.replace(/^(bone|slot)\./, ''), 8, y + 13);
		const keys = path === 'events' ? a.events : a.tracks[path];
		for (const k of keys) {
			const sel = S.key && S.key.path === path && Math.abs(S.key.t - k.t) < 1e-4;
			const cx = x(k.t), cy = y + TL.row / 2;
			tctx.fillStyle = sel ? '#57d6ff' : path === 'events' ? '#ff6a9a' : '#ffb627';
			tctx.beginPath(); tctx.moveTo(cx, cy - 5); tctx.lineTo(cx + 5, cy); tctx.lineTo(cx, cy + 5); tctx.lineTo(cx - 5, cy); tctx.closePath(); tctx.fill();
			if (path === 'events') { tctx.fillStyle = '#ff9abb'; tctx.fillText(k.name, cx + 7, cy + 4); }
		}
	});
	tctx.restore();
	if (rows.length * TL.row > H - TL.top) { tctx.fillStyle = '#9c93ad'; tctx.fillText('scroll for more ↓', W - 110, 11); }
	// playhead
	tctx.fillStyle = '#57d6ff';
	tctx.fillRect(x(S.time) - 0.5, 0, 1.5, H);
}
let tlDrag = null;
tl.addEventListener('pointerdown', (e) => {
	const a = anim();
	if (!a) return;
	tl.setPointerCapture(e.pointerId);
	const W = tl.clientWidth, toT = (px) => Math.max(0, Math.min(a.duration, ((px - TL.label) / (W - TL.label - 14)) * a.duration));
	const rows = timelineRows(), i = e.offsetY < TL.top ? -1 : Math.floor((e.offsetY - TL.top + S.tlScroll) / TL.row);
	if (e.offsetX > TL.label - 6 && i >= 0 && i < rows.length) {
		const path = rows[i], keys = path === 'events' ? a.events : a.tracks[path];
		const k = keys.find((q) => Math.abs(TL.label + (q.t / a.duration) * (W - TL.label - 14) - e.offsetX) < 7);
		if (k) {
			S.key = { path, t: k.t, name: k.name };
			if (path !== 'events') { const [kind, id] = splitPath(path); S.sel = { kind, id }; }
			remember();
			tlDrag = { key: k, path, toT };
			S.time = k.t;
			refreshPanels();
			return;
		}
	}
	S.key = null;
	tlDrag = { scrub: true, toT };
	S.time = round(toT(e.offsetX), 3);
	refreshPanels();
});
tl.addEventListener('pointermove', (e) => {
	if (!tlDrag) return;
	const t = round(tlDrag.toT(e.offsetX), 3);
	if (tlDrag.scrub) { S.time = t; refreshPanels(); return; }
	tlDrag.key.t = t;
	S.key.t = t; S.time = t;
	const a = anim();
	(tlDrag.path === 'events' ? a.events : a.tracks[tlDrag.path]).sort((p, q) => p.t - q.t);
	refreshPanels();
});
tl.addEventListener('pointerup', () => { tlDrag = null; });
tl.addEventListener('wheel', (e) => { e.preventDefault(); S.tlScroll += e.deltaY; drawTimeline(); }, { passive: false });

// ---- playback -----------------------------------------------------------------------------------------------------

function togglePlay() {
	if (!anim()) return;
	S.preview = null;
	S.playing = !S.playing;
	if (S.playing) { S.mode = 'animate'; S.key = null; }
	refreshPanels();
}
function previewMix() {
	const from = S.anim, to = $('#thenSel').value;
	if (!from || !to) return;
	S.playing = false;
	S.preview = new Playback(S.rig);
	S.preview.play(from, { loop: false, then: to, mix: Number($('#mixT').value) || 0 });
	S.preview.queue = [{ name: to, opts: { mix: Number($('#mixT').value) || 0, loop: false } }];
	status(`Previewing ${from} → ${to}`);
}

let last = 0;
function frame(now) {
	const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
	last = now;
	const a = anim();
	if (S.playing && a) {
		S.time += dt * S.speed;
		if (S.time >= a.duration) S.time = a.loop ? S.time % a.duration : (S.playing = false, a.duration);
		$('#time').value = S.time;
		$('#timeTxt').textContent = `${S.time.toFixed(2)} s`;
		drawTimeline();
	}
	if (S.preview) {
		S.preview.update(dt * S.speed);
		if (!S.preview.cur || (S.preview.cur.time >= S.preview.cur.anim.duration && !S.preview.queue.length && !S.preview.cur.loop)) setTimeout(() => (S.preview = null), 600);
	}
	drawStage();
	requestAnimationFrame(frame);
}

// ---- refresh ------------------------------------------------------------------------------------------------------

function refreshPanels() { drawTree(); drawProps(); drawAnimBar(); drawTimeline(); }
function refreshAll() { normalize(S.rig); refreshPanels(); autosave(); }

// ---- wiring -------------------------------------------------------------------------------------------------------

$('#bNew').onclick = () => { if (S.rig.slots.length && !confirm('Start a new rig? Unsaved work is lost (Save first).')) return; openRig(createRig(), 'a new rig'); };
$('#bOpen').onclick = () => $('#fOpen').click();
$('#fOpen').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; try { await openRig(JSON.parse(await f.text()), f.name); } catch (err) { status(`Couldn't open ${f.name}: ${err.message}`, true); } };
$('#bExample').onclick = async () => {
	try {
		const url = new URL('../examples/zombee/zombee.rig.json', location.href);
		const rig = await (await fetch(url)).json();
		for (const img of Object.values(rig.images)) img.src = new URL(img.src, url).href;
		// pictures as data URLs, so Save keeps them inside the file
		for (const img of Object.values(rig.images)) { const b = await (await fetch(img.src)).blob(); img.src = await new Promise((r) => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); }); }
		await openRig(rig, 'the zombee example');
	} catch (e) { status(`Couldn't open the example: ${e.message}`, true); }
};
$('#bAddImg').onclick = () => $('#fImg').click();

// ---- import a parts sheet -----------------------------------------------------------------------------------------

const SH = { pieces: [], guide: null, name: 'character' };
const dlg = $('#dlgSheet');
for (const [id, t] of Object.entries(TEMPLATES)) $('#shTemplate').append(new Option(t.label, id));
const shTemplate = () => TEMPLATES[$('#shTemplate').value];
/** the sheet being imported: its parts, grid and whether it adds to the open character */
const shSheet = () => {
	const t = shTemplate();
	return (t.sheets || [{ id: 'parts', parts: t.parts }]).find((q) => q.id === $('#shKind').value) || t.sheets?.[0] || { id: 'parts', parts: t.parts };
};
function shKinds() {
	const sel = $('#shKind'); sel.innerHTML = '';
	for (const q of shTemplate().sheets || [{ id: 'parts', label: 'Parts sheet' }]) sel.append(new Option(q.label, q.id));
}
function shOptions(sel, chosen) {
	sel.innerHTML = '';
	sel.append(new Option('(skip)', ''));
	for (const p of shSheet().parts) sel.append(new Option(p.name, p.name, false, p.name === chosen));
	sel.append(new Option('(extra part)', '+', false, chosen === '+'));
}
function shCheck() {
	const seen = new Map();
	const rows = [...document.querySelectorAll('.sh-part')];
	for (const r of rows) { const v = r.querySelector('select').value; if (v && v !== '+') seen.set(v, (seen.get(v) || 0) + 1); }
	let dupes = 0;
	for (const r of rows) { const v = r.querySelector('select').value; const d = v && v !== '+' && seen.get(v) > 1; r.classList.toggle('dupe', !!d); dupes += d ? 1 : 0; }
	const missing = shSheet().parts.map((p) => p.name).filter((n) => !seen.has(n));
	$('#shBuild').disabled = !SH.pieces.length || dupes > 0;
	$('#shNote').textContent = !SH.pieces.length ? 'Pick the sheet drawn from the template\'s prompt.'
		: dupes ? 'Two pieces have the same name: change one (outlined in pink).'
		: `${SH.pieces.length} pieces found.${missing.length ? ` Not on this sheet: ${missing.join(', ')} (the character still builds; add them later).` : ' Every part is here.'}`;
}
function shRender() {
	const box = $('#shParts');
	box.innerHTML = '';
	const names = shSheet().parts.map((p) => p.name);
	SH.pieces.forEach((pc, i) => {
		const d = document.createElement('div'); d.className = 'sh-part';
		const cv = document.createElement('canvas'); cv.width = pc.w; cv.height = pc.h; cv.getContext('2d').drawImage(pc.canvas, 0, 0);
		const sel = document.createElement('select'); sel.setAttribute('aria-label', `Name of piece ${i + 1}`);
		shOptions(sel, pc.name ?? names[i] ?? '');
		sel.onchange = () => { pc.name = sel.value; shCheck(); };
		pc.name = sel.value;
		d.append(cv, sel); box.append(d);
	});
	shCheck();
}
async function shLoad(file) {
	const url = URL.createObjectURL(file);
	try { return await loadImage(url); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
}
$('#bSheet').onclick = () => { shKinds(); if (S.rig.template && S.rig.template === $('#shTemplate').value && [...$('#shKind').options].some((o) => o.value === 'extras')) $('#shKind').value = 'extras'; SH.pieces = []; SH.guide = null; $('#shFile').value = ''; $('#shGuide').value = ''; shRender(); dlg.showModal(); };
$('#shTemplate').onchange = () => { shKinds(); for (const p of SH.pieces) p.name = undefined; shRender(); };
$('#shKind').onchange = () => { for (const p of SH.pieces) p.name = undefined; SH.pieces = SH.raw ? findParts(SH.raw, { grid: shSheet().grid }) : []; shRender(); };
$('#shFile').onchange = async (e) => {
	const f = e.target.files[0];
	if (!f) return;
	$('#shNote').textContent = 'Cutting the sheet…';
	try {
		const { canvas } = keySheet(await shLoad(f));
		SH.raw = canvas;
		SH.pieces = findParts(canvas, { grid: shSheet().grid });
		SH.name = f.name.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-') || 'character';
		shRender();
	} catch (err) { $('#shNote').textContent = `Couldn't read that sheet: ${err.message}`; }
};
$('#shGuide').onchange = async (e) => {
	const f = e.target.files[0];
	if (!f) { SH.guide = null; return; }
	try {
		// the guide is the biggest piece on its picture (a turnaround sheet works: the first big pose is used)
		const pieces = findParts(keySheet(await shLoad(f)).canvas);
		const big = pieces.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a), pieces[0]);
		SH.guide = big ? big.canvas.toDataURL('image/png') : null;
	} catch (err) { $('#shNote').textContent = `Couldn't read the guide: ${err.message}`; }
};
dlg.addEventListener('close', async () => {
	if (dlg.returnValue !== 'build' || !SH.pieces.length) return;
	const images = {}, parts = {}, extras = [];
	for (const pc of SH.pieces) {
		if (!pc.name) continue;
		const id = pc.name === '+' ? uniqueId('extra', new Set([...Object.keys(images), ...extras])) : pc.name;
		let canvas = pc.canvas;
		// a part with a hole (the bee's mouth) is cut open so the part behind shows through
		const hole = shSheet().parts.find((q) => q.name === pc.name)?.hole;
		if (hole) {
			const cut = cutHole(canvas);
			if (cut) { canvas = cut.piece; images[hole] = { src: cut.hole.toDataURL('image/png'), w: pc.w, h: pc.h }; parts[hole] = hole; }
		}
		// long pieces get their real ends found, so joints pin to them
		const ends = shSheet().parts.find((q) => q.name === pc.name)?.ends ? findEnds(canvas) : undefined;
		images[id] = { src: canvas.toDataURL('image/png'), w: pc.w, h: pc.h, ...(ends ? { ends } : {}) };
		if (pc.name === '+') extras.push(id); else parts[pc.name] = id;
	}
	let rig;
	if (shSheet().adds) {
		// add to the open character: rebuild it with every part, keeping where you put things
		const old = S.rig;
		if (old.template !== $('#shTemplate').value) { status('Open a character built from this template first (Import sheet → Parts sheet)', true); return; }
		// which picture is which part: recorded by the template, or read off the parts (left/right share one picture)
		const known = old.templateParts || Object.fromEntries(old.slots.map((q) => [q.id.replace(/-[LR]$/, ''), q.image]));
		const merged = { ...known, ...parts };
		for (const gone of shSheet().replaces || []) if (!parts[gone]) delete merged[gone];
		rig = shTemplate().assemble({ ...old.images, ...images }, merged, old.name);
		const ob = Object.fromEntries(old.bones.map((b) => [b.id, b])), os = Object.fromEntries(old.slots.map((q) => [q.id, q]));
		for (const b of rig.bones) if (ob[b.id]) for (const key of ['x', 'y', 'rot', 'sx', 'sy']) b[key] = ob[b.id][key];
		// slots whose picture is unchanged keep how you set them up; swapped pictures start fresh
		for (const q of rig.slots) if (os[q.id] && os[q.id].image === q.image) for (const key of ['x', 'y', 'rot', 'sx', 'sy', 'anchor', 'mesh', 'order']) if (os[q.id][key] !== undefined) q[key] = os[q.id][key];
		// your own animations stay; the template's are rebuilt to use the new parts
		for (const [n, a] of Object.entries(old.animations)) if (!rig.animations[n]) rig.animations[n] = a;
		// new parts on a part you scaled: scale them the same (a squint eye like its eye, a blurred wing like its wing)
		const scaleOf = (id) => os[id]?.sx;
		for (const q of rig.slots) if (!os[q.id]) { const base = q.id.replace(/-(squint|blur)(?=-|$)/, ''); if (scaleOf(base)) { q.sx = os[base].sx; q.sy = os[base].sy; } }
		if (old.editor) rig.editor = old.editor;
		remember();
	} else rig = shTemplate().assemble(images, parts, SH.name);
	// extra pieces go on the body, beside it, for you to place
	extras.forEach((id, i) => rig.slots.push({ id, bone: rig.bones.find((b) => b.id === 'body') ? 'body' : 'root', image: id, x: 260 + i * 40, y: 0, rot: 0, sx: 1, sy: 1, alpha: 1, anchor: [0.5, 0.5] }));
	if (SH.guide && !shSheet().adds) {
		// fit the guide over the built character
		const gi = await loadImage(SH.guide), sol = solve(normalize(rig));
		let y0 = Infinity, y1 = -Infinity, x0 = Infinity, x1 = -Infinity;
		for (const d of sol.draws) for (const [u, v] of [[0, 0], [d.w, 0], [0, d.h], [d.w, d.h]]) { const [x, y] = apply(d.matrix, u, v); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
		const scale = Number.isFinite(y0) ? (y1 - y0) / gi.naturalHeight : 1;
		rig.editor = { guide: { src: SH.guide, x: round((x0 + x1) / 2), y: round((y0 + y1) / 2), scale: round(scale, 4), alpha: 0.35 } };
	}
	await openRig(rig, shSheet().adds ? `Added ${Object.keys(parts).length} parts to ${rig.name}` : `${SH.name} (${Object.keys(parts).length} parts, ${Object.keys(rig.animations).length} animations)`);
	S.anim = rig.animations.idle ? 'idle' : S.anim;
	refreshPanels();
});
$('#fImg').onchange = async (e) => { const fs = [...e.target.files]; e.target.value = ''; await addPictures(fs); };
$('#bSave').onclick = save;
$('#bExport').onclick = exportGame;
$('#bFrames').onclick = exportFrames;
$('#bUndo').onclick = undo;
$('#bRedo').onclick = redo;
$('#bFit').onclick = fit;
$('#bAddBone').onclick = () => {
	remember();
	const parent = S.sel?.kind === 'bone' ? S.sel.id : S.sel?.kind === 'slot' ? slot(S.sel.id).bone : 'root';
	const id = uniqueId('bone', allIds());
	S.rig.bones.push({ id, parent, x: 40, y: 0, rot: 0, sx: 1, sy: 1 });
	S.sel = { kind: 'bone', id };
	S.tool = 'pivot';
	refreshAll();
	status('New bone: drag it into place with Joint, then pin parts to it');
};
$('#bDel').onclick = deleteSel;
for (const b of document.querySelectorAll('[data-tool]')) b.onclick = () => { S.tool = b.dataset.tool; drawAnimBar(); };
for (const b of document.querySelectorAll('[data-mode]')) b.onclick = () => { S.mode = b.dataset.mode; S.playing = false; S.preview = null; refreshPanels(); };
$('#animSel').onchange = (e) => { S.anim = e.target.value || null; S.time = 0; S.key = null; refreshPanels(); };
$('#bAnimNew').onclick = newAnim;
$('#bAnimRen').onclick = renameAnim;
$('#bAnimDel').onclick = deleteAnim;
$('#animDur').onchange = (e) => { const v = parseFloat(e.target.value); if (anim() && v > 0) { remember(); anim().duration = v; S.time = Math.min(S.time, v); refreshAll(); } };
$('#animLoop').onchange = (e) => { if (anim()) { remember(); anim().loop = e.target.checked; refreshAll(); } };
$('#bPlay').onclick = togglePlay;
$('#time').oninput = (e) => { S.time = Number(e.target.value); S.mode = 'animate'; S.preview = null; refreshPanels(); };
$('#speed').onchange = (e) => (S.speed = Number(e.target.value));
$('#bKey').onclick = keySelection;
for (const n of EASE_NAMES) $('#keyEase').append(new Option(n, n));
$('#keyEase').onchange = (e) => { const k = selectedKey(); if (k) { remember(); k.ease = e.target.value; refreshAll(); } };
$('#bKeyDel').onclick = deleteKey;
$('#bEvent').onclick = addEvent;
$('#bMix').onclick = previewMix;
$('#bOnion').onclick = () => { S.onion = !S.onion; drawAnimBar(); };
$('#bBones').onclick = () => { S.hideBones = !S.hideBones; drawAnimBar(); };

addEventListener('keydown', (e) => {
	if (e.target.closest('input, select, textarea')) return;
	const k = e.key.toLowerCase();
	if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
	if ((e.ctrlKey || e.metaKey) && k === 'y') { e.preventDefault(); redo(); return; }
	if ((e.ctrlKey || e.metaKey) && k === 's') { e.preventDefault(); save(); return; }
	if ((e.ctrlKey || e.metaKey) && k === 'c') { copyPose(); return; }
	if ((e.ctrlKey || e.metaKey) && k === 'v') { pastePose(); return; }
	if (e.ctrlKey || e.metaKey || e.altKey) return;
	if (k === ' ') { e.preventDefault(); togglePlay(); }
	else if (k === 'delete' || k === 'backspace') { e.preventDefault(); deleteSel(); }
	else if (k === 'k') keySelection();
	else if (k === 'f') fit();
	else if (k === 'o') { S.onion = !S.onion; drawAnimBar(); }
	else if (k === 'b') { S.hideBones = !S.hideBones; drawAnimBar(); }
	else if ({ v: 'move', r: 'rotate', s: 'scale', p: 'pivot', m: 'mesh' }[k]) { S.tool = { v: 'move', r: 'rotate', s: 'scale', p: 'pivot', m: 'mesh' }[k]; drawAnimBar(); }
	else if (k === 'arrowleft' || k === 'arrowright') { const a = anim(); if (a) { S.time = Math.max(0, Math.min(a.duration, round(S.time + (k === 'arrowleft' ? -1 : 1) / 24, 3))); refreshPanels(); } }
});
addEventListener('resize', () => { drawTimeline(); });
addEventListener('beforeunload', autosave);

// start: last session's work, if any
(async () => {
	try {
		const saved = JSON.parse(localStorage.getItem(STORE) || 'null');
		if (saved?.rig) { await openRig(saved.rig, 'your last session'); if (saved.anim && S.rig.animations[saved.anim]) { S.anim = saved.anim; refreshPanels(); } }
		else refreshAll();
	} catch { refreshAll(); }
	requestAnimationFrame(frame);
})();

// for tests
window.__rig = S;
void sample;
