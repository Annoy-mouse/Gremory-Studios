// Gremory Rig on a 2D canvas: loading a rig's pictures, drawing a solved pose (meshes included), and RigPlayer,
// the one-line way to put an animated character on a page.
import { normalize, solve, Playback, mul, apply } from './core.js';

/** load a rig (an object, or the URL of its JSON) and its pictures. Picture paths are relative to the JSON. */
export async function loadRig(source, { base } = {}) {
	let rig = source, from = base;
	if (typeof source === 'string') {
		const url = new URL(source, globalThis.location?.href);
		const res = await fetch(url);
		if (!res.ok) throw new Error(`could not load ${url} (${res.status})`);
		rig = await res.json();
		from ??= url.href;
	}
	normalize(rig);
	const textures = {};
	await Promise.all(Object.entries(rig.images).map(async ([id, img]) => {
		const el = await loadImage(from ? new URL(img.src, from).href : img.src);
		img.w ||= el.naturalWidth;
		img.h ||= el.naturalHeight;
		textures[id] = el;
	}));
	return { rig, textures };
}

export function loadImage(src) {
	return new Promise((resolve, reject) => {
		const el = new Image();
		el.decoding = 'async';
		el.onload = () => resolve(el);
		el.onerror = () => reject(new Error(`could not load picture ${String(src).slice(0, 80)}`));
		el.src = src;
	});
}

/**
 * draw a solved pose. view: the matrix from rig space to canvas pixels. opts.highlight: slot id to tint (editor).
 */
export function drawPose(ctx, solved, textures, view = [1, 0, 0, 1, 0, 0], opts = {}) {
	for (const d of solved.draws) {
		const tex = textures[d.image];
		if (!tex || d.hidden || d.alpha <= 0.001) continue;
		const m = mul(view, d.matrix);
		ctx.save();
		ctx.globalAlpha = d.alpha * (opts.alpha ?? 1);
		if (d.mesh) drawMesh(ctx, tex, d.mesh, m);
		else {
			ctx.setTransform(m[0], m[1], m[2], m[3], m[4], m[5]);
			ctx.drawImage(tex, 0, 0, d.w, d.h);
		}
		ctx.restore();
	}
}

/** a bent picture: every grid cell drawn as two textured triangles */
function drawMesh(ctx, tex, mesh, m) {
	const { cols, uv, verts } = mesh, row = cols + 1;
	const sx = tex.naturalWidth / (uv[uv.length - 2] || 1), sy = tex.naturalHeight / (uv[uv.length - 1] || 1);
	const P = (k) => apply(m, verts[k * 2], verts[k * 2 + 1]);
	const U = (k) => [uv[k * 2] * sx, uv[k * 2 + 1] * sy];
	for (let r = 0; r < mesh.rows; r++) {
		for (let c = 0; c < cols; c++) {
			const a = r * row + c, b = a + 1, d = a + row, e = d + 1;
			triangle(ctx, tex, P(a), P(b), P(d), U(a), U(b), U(d));
			triangle(ctx, tex, P(b), P(e), P(d), U(b), U(e), U(d));
		}
	}
}

// draws the part of `tex` inside triangle (u0, u1, u2) onto triangle (p0, p1, p2). The clip is pushed out by about
// half a pixel so neighbouring triangles overlap and no hairline seams show.
function triangle(ctx, tex, p0, p1, p2, u0, u1, u2) {
	const cx = (p0[0] + p1[0] + p2[0]) / 3, cy = (p0[1] + p1[1] + p2[1]) / 3;
	const grow = (p) => { const dx = p[0] - cx, dy = p[1] - cy, l = Math.hypot(dx, dy) || 1; return [p[0] + (dx / l) * 0.6, p[1] + (dy / l) * 0.6]; };
	const q0 = grow(p0), q1 = grow(p1), q2 = grow(p2);
	// solve the affine map (u, v) -> (x, y)
	const du1 = u1[0] - u0[0], dv1 = u1[1] - u0[1], du2 = u2[0] - u0[0], dv2 = u2[1] - u0[1];
	const det = du1 * dv2 - du2 * dv1;
	if (Math.abs(det) < 1e-9) return;
	const dx1 = p1[0] - p0[0], dy1 = p1[1] - p0[1], dx2 = p2[0] - p0[0], dy2 = p2[1] - p0[1];
	const a = (dx1 * dv2 - dx2 * dv1) / det, b = (dy1 * dv2 - dy2 * dv1) / det;
	const c = (dx2 * du1 - dx1 * du2) / det, d = (dy2 * du1 - dy1 * du2) / det;
	const e = p0[0] - a * u0[0] - c * u0[1], f = p0[1] - b * u0[0] - d * u0[1];
	ctx.save();
	ctx.setTransform(1, 0, 0, 1, 0, 0);
	ctx.beginPath();
	ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]); ctx.closePath();
	ctx.clip();
	ctx.setTransform(a, b, c, d, e, f);
	ctx.drawImage(tex, 0, 0);
	ctx.restore();
}

/**
 * An animated character on a canvas.
 *
 *   const bee = await RigPlayer.create(canvas, 'zombee.rig.json', { scale: 0.5 });
 *   bee.play('idle');
 *   bee.play('cheer', { then: 'idle' });
 *   bee.on((e) => e.name === 'roar' && sfx.roar());
 *
 * The rig's origin (0, 0) is drawn at `origin` (default: the canvas's bottom centre). It runs its own frame loop
 * until stop(); pass { autoStart: false } and call tick(dt) yourself to drive it from a game loop instead.
 */
export class RigPlayer {
	static async create(canvas, source, opts = {}) {
		const { rig, textures } = await loadRig(source, opts);
		return new RigPlayer(canvas, rig, textures, opts);
	}
	constructor(canvas, rig, textures, opts = {}) {
		this.canvas = canvas;
		this.ctx = canvas.getContext('2d');
		this.rig = rig;
		this.textures = textures;
		this.playback = new Playback(rig);
		this.scale = opts.scale ?? 1;
		this.origin = opts.origin ?? null;
		this.dpr = opts.dpr ?? Math.min(2, globalThis.devicePixelRatio || 1);
		this.paused = false;
		this.raf = 0;
		this.last = 0;
		if (opts.autoStart !== false) this.start();
	}
	play(name, opts) { this.playback.play(name, opts); return this; }
	enqueue(name, opts) { this.playback.enqueue(name, opts); return this; }
	on(fn) { return this.playback.on(fn); }
	get current() { return this.playback.cur?.name ?? null; }

	start() {
		if (this.raf) return;
		const loop = (now) => {
			const dt = this.last ? Math.min(0.1, (now - this.last) / 1000) : 0;
			this.last = now;
			this.tick(dt);
			this.raf = requestAnimationFrame(loop);
		};
		this.raf = requestAnimationFrame(loop);
	}
	stop() { cancelAnimationFrame(this.raf); this.raf = 0; this.last = 0; }

	tick(dt) {
		if (!this.paused) this.playback.update(dt);
		this.render();
	}
	render() {
		const c = this.canvas, dpr = this.dpr;
		const w = c.clientWidth || c.width / dpr, h = c.clientHeight || c.height / dpr;
		if (c.width !== Math.round(w * dpr) || c.height !== Math.round(h * dpr)) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
		const ctx = this.ctx;
		ctx.setTransform(1, 0, 0, 1, 0, 0);
		ctx.clearRect(0, 0, c.width, c.height);
		const [ox, oy] = this.origin ?? [w / 2, h];
		const s = this.scale * dpr;
		const view = [s, 0, 0, s, ox * dpr, oy * dpr];
		// beforeDraw(ctx, view) draws anything behind the character, in rig units through `view`
		if (this.beforeDraw) { ctx.save(); this.beforeDraw(ctx, view); ctx.restore(); }
		drawPose(ctx, solve(this.rig, this.playback.pose()), this.textures, view);
	}
}
