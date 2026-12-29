// Gremory Rig core: the rig format and the maths that turns it into a pose. No DOM here, so it runs in the editor,
// in every game (plain HTML or Svelte/PixiJS) and in Node tests alike.
//
// A rig (see ../README.md for the full format):
//   bones      a tree; each has a setup pose (x, y, rot in degrees, sx, sy) relative to its parent
//   slots      the pictures; each is pinned to a bone with its own offset, an anchor, a draw order, an alpha,
//              and optionally a mesh (a cols x rows grid laid over the picture that animations can bend)
//   animations named clips; each track is keyed on one property of one bone or slot:
//              bone.<id>.x|y|rot|sx|sy    added to (x, y, rot) or multiplied by (sx, sy) the setup pose
//              slot.<id>.alpha            replaces the slot's alpha
//              slot.<id>.image            swaps the slot's picture (stepped, never blended)
//              slot.<id>.mesh             offsets for every mesh vertex, in picture pixels: [dx0, dy0, dx1, ...]
//              events                     [{ t, name }] fired as playback passes them

export const FORMAT = 'gremory-rig';
export const VERSION = 1;

// ---- easing ------------------------------------------------------------------------------------------------------

const cubic = (x1, y1, x2, y2) => {
	// a CSS-style cubic-bezier timing curve, solved for x by Newton's method with a bisection fallback
	const bx = (t) => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
	const by = (t) => 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
	const dx = (t) => 3 * (1 - t) * (1 - t) * x1 + 6 * (1 - t) * t * (x2 - x1) + 3 * t * t * (1 - x2);
	return (x) => {
		if (x <= 0) return 0;
		if (x >= 1) return 1;
		let t = x;
		for (let i = 0; i < 6; i++) {
			const d = dx(t);
			if (Math.abs(d) < 1e-6) break;
			const nt = t - (bx(t) - x) / d;
			if (nt < 0 || nt > 1) break;
			t = nt;
		}
		if (Math.abs(bx(t) - x) > 1e-4) {
			let lo = 0, hi = 1;
			for (let i = 0; i < 30; i++) {
				t = (lo + hi) / 2;
				if (bx(t) < x) lo = t; else hi = t;
			}
		}
		return by(t);
	};
};

/** easing presets by name; a key's `ease` may also be [x1, y1, x2, y2] (a cubic-bezier, as in CSS) */
export const EASES = {
	linear: (x) => x,
	step: (x) => (x < 1 ? 0 : 1),
	in: cubic(0.42, 0, 1, 1),
	out: cubic(0, 0, 0.58, 1),
	inOut: cubic(0.42, 0, 0.58, 1),
	sineInOut: (x) => -(Math.cos(Math.PI * x) - 1) / 2,
	backOut: (x) => { const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); },
	backIn: (x) => { const c = 1.70158; return (c + 1) * x * x * x - c * x * x; },
	elasticOut: (x) => (x === 0 || x === 1 ? x : Math.pow(2, -10 * x) * Math.sin((x * 10 - 0.75) * ((2 * Math.PI) / 3)) + 1),
	bounceOut: (x) => {
		const n = 7.5625, d = 2.75;
		if (x < 1 / d) return n * x * x;
		if (x < 2 / d) return n * (x -= 1.5 / d) * x + 0.75;
		if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + 0.9375;
		return n * (x -= 2.625 / d) * x + 0.984375;
	},
};
export const EASE_NAMES = Object.keys(EASES);
const bezierCache = new Map();
export function easeFn(ease) {
	if (Array.isArray(ease)) {
		const k = ease.join(',');
		if (!bezierCache.has(k)) bezierCache.set(k, cubic(...ease));
		return bezierCache.get(k);
	}
	return EASES[ease] || EASES.linear;
}

// ---- matrices (a, b, c, d, tx, ty: x' = a x + c y + tx, y' = b x + d y + ty) ----------------------------------------

export const IDENTITY = [1, 0, 0, 1, 0, 0];
export function local(x = 0, y = 0, rotDeg = 0, sx = 1, sy = 1) {
	const r = (rotDeg * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r);
	return [cs * sx, sn * sx, -sn * sy, cs * sy, x, y];
}
export function mul(m, n) {
	return [
		m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1],
		m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3],
		m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5],
	];
}
export function invert(m) {
	const det = m[0] * m[3] - m[1] * m[2] || 1e-12;
	return [m[3] / det, -m[1] / det, -m[2] / det, m[0] / det, (m[2] * m[5] - m[3] * m[4]) / det, (m[1] * m[4] - m[0] * m[5]) / det];
}
export const apply = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

// ---- the rig ------------------------------------------------------------------------------------------------------

/** an empty rig */
export function createRig(name = 'character') {
	return { format: FORMAT, version: VERSION, name, images: {}, bones: [{ id: 'root', parent: null, x: 0, y: 0, rot: 0, sx: 1, sy: 1 }], slots: [], animations: {} };
}

/** fills in defaults and checks references; returns the same (mutated) rig. Throws on anything it can't repair. */
export function normalize(rig) {
	if (!rig || rig.format !== FORMAT) throw new Error(`not a ${FORMAT} file`);
	if (rig.version > VERSION) throw new Error(`made by a newer Gremory Rig (format ${rig.version}); this player reads ${VERSION}`);
	rig.images ||= {};
	rig.animations ||= {};
	const ids = new Set();
	for (const b of rig.bones) {
		if (ids.has(b.id)) throw new Error(`two bones are called "${b.id}"`);
		ids.add(b.id);
		b.parent ??= null;
		for (const [k, v] of [['x', 0], ['y', 0], ['rot', 0], ['sx', 1], ['sy', 1]]) b[k] ??= v;
	}
	for (const b of rig.bones) if (b.parent !== null && !ids.has(b.parent)) throw new Error(`bone "${b.id}" hangs from a missing bone "${b.parent}"`);
	// a bone must not end up its own ancestor
	const byId = Object.fromEntries(rig.bones.map((b) => [b.id, b]));
	for (const b of rig.bones) {
		let p = b.parent, n = 0;
		while (p !== null) {
			if (p === b.id || ++n > rig.bones.length) throw new Error(`bone "${b.id}" is its own ancestor`);
			p = byId[p].parent;
		}
	}
	const sids = new Set();
	for (const s of rig.slots) {
		if (sids.has(s.id)) throw new Error(`two slots are called "${s.id}"`);
		sids.add(s.id);
		if (!ids.has(s.bone)) throw new Error(`slot "${s.id}" is pinned to a missing bone "${s.bone}"`);
		for (const [k, v] of [['x', 0], ['y', 0], ['rot', 0], ['sx', 1], ['sy', 1], ['alpha', 1]]) s[k] ??= v;
		s.anchor ||= [0.5, 0.5];
		if (s.mesh) { s.mesh.cols = Math.max(1, s.mesh.cols | 0); s.mesh.rows = Math.max(1, s.mesh.rows | 0); }
	}
	for (const [name, a] of Object.entries(rig.animations)) {
		a.duration = Math.max(0.01, +a.duration || 1);
		a.loop ??= true;
		a.tracks ||= {};
		a.events ||= [];
		for (const keys of Object.values(a.tracks)) keys.sort((p, q) => p.t - q.t);
		a.events.sort((p, q) => p.t - q.t);
		void name;
	}
	return rig;
}

/** bones ordered parents first, so world matrices can be built in one pass */
export function boneOrder(rig) {
	const out = [], seen = new Set();
	const byParent = new Map();
	for (const b of rig.bones) {
		const k = b.parent ?? '\0';
		if (!byParent.has(k)) byParent.set(k, []);
		byParent.get(k).push(b);
	}
	const walk = (k) => { for (const b of byParent.get(k) || []) if (!seen.has(b.id)) { seen.add(b.id); out.push(b); walk(b.id); } };
	walk('\0');
	return out;
}

/** mesh vertices of a slot in picture pixels (top-left 0,0), row by row */
export function meshGrid(cols, rows, w, h) {
	const v = [];
	for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) v.push((c / cols) * w, (r / rows) * h);
	return v;
}

// ---- sampling tracks ----------------------------------------------------------------------------------------------

/** the value of a keyed track at time t. Numbers and arrays blend; anything else steps. */
export function sample(keys, t) {
	if (!keys || !keys.length) return undefined;
	if (t <= keys[0].t) return keys[0].v;
	const last = keys[keys.length - 1];
	if (t >= last.t) return last.v;
	let i = 1;
	while (keys[i].t < t) i++;
	const a = keys[i - 1], b = keys[i];
	const f = easeFn(a.ease)((t - a.t) / (b.t - a.t || 1));
	return mix(a.v, b.v, f);
}

export function mix(a, b, f) {
	if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * f;
	if (Array.isArray(a) && Array.isArray(b)) {
		const n = Math.max(a.length, b.length), out = new Array(n);
		for (let i = 0; i < n; i++) out[i] = (a[i] || 0) + ((b[i] || 0) - (a[i] || 0)) * f;
		return out;
	}
	return f < 1 ? a : b;
}

// ---- poses --------------------------------------------------------------------------------------------------------

/**
 * A pose: the animated values for every bone and slot (deltas and multipliers on top of the setup pose).
 *   { bones: { id: { x, y, rot, sx, sy } }, slots: { id: { alpha, image, mesh } } }
 * Missing entries mean "as in the setup pose".
 */
export function emptyPose() { return { bones: {}, slots: {} }; }

/** the pose of one animation at time t (seconds, already wrapped or clamped by the caller) */
export function poseAt(anim, t) {
	const pose = emptyPose();
	if (!anim) return pose;
	for (const [path, keys] of Object.entries(anim.tracks)) {
		const [kind, id, prop] = splitPath(path);
		const v = sample(keys, t);
		if (v === undefined) continue;
		const bag = kind === 'bone' ? pose.bones : pose.slots;
		(bag[id] ||= {})[prop] = v;
	}
	return pose;
}

/** a track path, e.g. 'bone.wing-L.rot' -> ['bone', 'wing-L', 'rot'] (ids may contain dots) */
export function splitPath(path) {
	const a = path.indexOf('.'), b = path.lastIndexOf('.');
	return [path.slice(0, a), path.slice(a + 1, b), path.slice(b + 1)];
}
export const trackPath = (kind, id, prop) => `${kind}.${id}.${prop}`;

const NEUTRAL = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };
/** blend two poses: f = 0 gives a, 1 gives b. Values missing on one side blend from neutral. */
export function blendPoses(a, b, f) {
	if (f <= 0) return a;
	if (f >= 1) return b;
	const out = emptyPose();
	for (const id of new Set([...Object.keys(a.bones), ...Object.keys(b.bones)])) {
		const pa = a.bones[id] || {}, pb = b.bones[id] || {}, o = (out.bones[id] = {});
		for (const k of new Set([...Object.keys(pa), ...Object.keys(pb)])) o[k] = mix(pa[k] ?? NEUTRAL[k], pb[k] ?? NEUTRAL[k], f);
	}
	for (const id of new Set([...Object.keys(a.slots), ...Object.keys(b.slots)])) {
		const pa = a.slots[id] || {}, pb = b.slots[id] || {}, o = (out.slots[id] = {});
		for (const k of new Set([...Object.keys(pa), ...Object.keys(pb)])) {
			if (k === 'image') o[k] = f < 0.5 ? (pa[k] ?? pb[k]) : (pb[k] ?? pa[k]);
			else if (k === 'mesh') o[k] = mix(pa[k] || [], pb[k] || [], f);
			else o[k] = mix(pa[k] ?? 1, pb[k] ?? 1, f);
		}
	}
	return out;
}

/**
 * Everything a renderer needs to draw a pose: for each slot in draw order, its picture, alpha, the matrix from
 * picture pixels to rig space, and (with a mesh) its bent vertices.
 */
export function solve(rig, pose = emptyPose()) {
	const world = {};
	for (const b of boneOrder(rig)) {
		const p = pose.bones[b.id] || {};
		const m = local(b.x + (p.x || 0), b.y + (p.y || 0), b.rot + (p.rot || 0), b.sx * (p.sx ?? 1), b.sy * (p.sy ?? 1));
		world[b.id] = b.parent === null ? m : mul(world[b.parent], m);
	}
	const draws = [];
	rig.slots.forEach((s, i) => {
		const p = pose.slots[s.id] || {};
		const image = p.image ?? s.image;
		const alpha = Math.max(0, Math.min(1, p.alpha ?? s.alpha));
		const img = rig.images[image];
		const w = img?.w || 0, h = img?.h || 0;
		const m = mul(mul(world[s.bone], local(s.x, s.y, s.rot, s.sx, s.sy)), [1, 0, 0, 1, -s.anchor[0] * w, -s.anchor[1] * h]);
		let mesh = null;
		if (s.mesh && w && h) {
			const base = meshGrid(s.mesh.cols, s.mesh.rows, w, h);
			const off = p.mesh;
			const verts = off ? base.map((v, k) => v + (off[k] || 0)) : base;
			mesh = { cols: s.mesh.cols, rows: s.mesh.rows, uv: base, verts };
		}
		draws.push({ slot: s.id, image, alpha, matrix: m, w, h, mesh, order: s.order ?? i, hidden: !!s.hidden });
	});
	draws.sort((p, q) => p.order - q.order);
	return { world, draws };
}

// ---- playback -----------------------------------------------------------------------------------------------------

/**
 * Plays animations on a rig: one current clip, with an optional cross-fade from the previous one, a queue
 * (play 'cheer' then return to 'idle'), and events. Call update(dt) each frame, then pose() to draw.
 */
export class Playback {
	constructor(rig) {
		this.rig = rig;
		this.cur = null;     // { name, anim, time, loop, speed }
		this.prev = null;    // the clip being faded out
		this.fade = 0;       // seconds the cross-fade lasts
		this.fadeT = 0;      // seconds into it
		this.queue = [];
		this.listeners = new Set();
	}
	/** listen for events ({ type: 'event', name, anim } and { type: 'end', anim } when a non-looping clip ends) */
	on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
	emit(e) { for (const fn of this.listeners) fn(e); }

	/**
	 * play a clip now. opts: loop (defaults to the clip's own setting), mix (cross-fade seconds, default 0.15),
	 * speed (1), then (a clip name to play when this one ends; implies loop false)
	 */
	play(name, opts = {}) {
		const anim = this.rig.animations[name];
		if (!anim) throw new Error(`no animation "${name}"`);
		const loop = opts.then ? false : opts.loop ?? anim.loop;
		if (this.cur && (opts.mix ?? 0.15) > 0) {
			this.prev = { ...this.cur };
			this.fade = opts.mix ?? 0.15;
			this.fadeT = 0;
		} else this.prev = null;
		this.cur = { name, anim, time: 0, loop, speed: opts.speed ?? 1 };
		this.queue = opts.then ? [{ name: opts.then, opts: { mix: opts.mix } }] : [];
		return this;
	}
	/** queue a clip to start when the current one ends */
	enqueue(name, opts = {}) { this.queue.push({ name, opts }); return this; }

	update(dt) {
		if (!this.cur) return;
		if (this.prev) {
			this.prev.time = advance(this.prev, dt * this.prev.speed).time;
			this.fadeT += dt;
			if (this.fadeT >= this.fade) this.prev = null;
		}
		const c = this.cur, before = c.time, d = c.anim.duration;
		let after = before + dt * c.speed;
		// events between before and after (wrapping on loops)
		const fire = (from, to) => { for (const e of c.anim.events) if (e.t > from && e.t <= to) this.emit({ type: 'event', name: e.name, anim: c.name }); };
		if (c.loop) {
			if (after >= d) {
				fire(before, d);
				after %= d;
				fire(-1, after);
			} else fire(before, after);
			c.time = after;
		} else {
			fire(before, Math.min(after, d));
			c.time = Math.min(after, d);
			if (after >= d) {
				const next = this.queue.shift();
				this.emit({ type: 'end', anim: c.name });
				if (next) this.play(next.name, next.opts);
			}
		}
	}

	pose() {
		if (!this.cur) return emptyPose();
		const p = poseAt(this.cur.anim, this.cur.time);
		if (!this.prev) return p;
		return blendPoses(poseAt(this.prev.anim, this.prev.time), p, this.fadeT / this.fade);
	}
}

function advance(c, dt) {
	const d = c.anim.duration;
	let t = c.time + dt;
	t = c.loop ? t % d : Math.min(t, d);
	return { ...c, time: t };
}
