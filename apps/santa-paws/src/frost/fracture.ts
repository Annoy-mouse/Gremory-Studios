// Deterministic fracture geometry: seeded Voronoi cells (the pieces a symbol breaks into) and the crack network
// along the cells' shared edges, ordered by distance from the impact points. Because cracks run exactly along the
// piece boundaries, the symbol later splits where it visibly cracked.
import type { Rng } from './rng';

export type Pt = { x: number; y: number };
export type Poly = Pt[];
export type Box = { x0: number; y0: number; x1: number; y1: number };

/** keep the part of a convex polygon where (p - o) . n <= 0 */
const clip = (poly: Poly, o: Pt, n: Pt): Poly => {
	const out: Poly = [];
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i];
		const b = poly[(i + 1) % poly.length];
		const da = (a.x - o.x) * n.x + (a.y - o.y) * n.y;
		const db = (b.x - o.x) * n.x + (b.y - o.y) * n.y;
		if (da <= 0) out.push(a);
		if (da * db < 0) {
			const t = da / (da - db);
			out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
		}
	}
	return out;
};

export const voronoi = (seeds: Pt[], box: Box): Poly[] =>
	seeds.map((s, i) => {
		let poly: Poly = [
			{ x: box.x0, y: box.y0 },
			{ x: box.x1, y: box.y0 },
			{ x: box.x1, y: box.y1 },
			{ x: box.x0, y: box.y1 },
		];
		for (let j = 0; j < seeds.length && poly.length; j++) {
			if (j === i) continue;
			const t = seeds[j];
			poly = clip(poly, { x: (s.x + t.x) / 2, y: (s.y + t.y) / 2 }, { x: t.x - s.x, y: t.y - s.y });
		}
		return poly;
	});

/** seeds at least `minDist` apart (best effort), optionally weighted towards where `weight` is high */
export const scatter = (rng: Rng, count: number, box: Box, minDist: number, weight?: (p: Pt) => number): Pt[] => {
	const pts: Pt[] = [];
	for (let tries = 0; pts.length < count && tries < count * 60; tries++) {
		const p = { x: box.x0 + (box.x1 - box.x0) * rng(), y: box.y0 + (box.y1 - box.y0) * rng() };
		if (weight && rng() > weight(p)) continue;
		const d = tries > count * 40 ? minDist * 0.6 : minDist;
		if (pts.every((q) => (q.x - p.x) ** 2 + (q.y - p.y) ** 2 >= d * d)) pts.push(p);
	}
	return pts;
};

export const centroid = (poly: Poly): Pt => {
	let a = 0;
	let cx = 0;
	let cy = 0;
	for (let i = 0; i < poly.length; i++) {
		const p = poly[i];
		const q = poly[(i + 1) % poly.length];
		const f = p.x * q.y - q.x * p.y;
		a += f;
		cx += (p.x + q.x) * f;
		cy += (p.y + q.y) * f;
	}
	if (Math.abs(a) < 1e-6) return poly[0] ?? { x: 0, y: 0 };
	return { x: cx / (3 * a), y: cy / (3 * a) };
};

export type CrackEdge = {
	/** jittered polyline, ordered from the end nearest an impact */
	pts: Pt[];
	/** 0..1: when this crack starts to grow within the crack stage */
	start: number;
	/** 0..1: how long it takes to grow */
	span: number;
	/** 0..1 thickness factor (cracks near the impact are thicker) */
	weight: number;
};

/**
 * Cracks along the shared (interior) edges of the given cells. Edges on the box border are skipped.
 * Each edge gets a slightly jagged path and a start time from its distance to the nearest impact point.
 */
export const crackNetwork = (cells: Poly[], box: Box, impacts: Pt[], rng: Rng, jitter: number): CrackEdge[] => {
	const seen = new Set<string>();
	const raw: { a: Pt; b: Pt; d: number }[] = [];
	const onBorder = (p: Pt) =>
		Math.abs(p.x - box.x0) < 0.5 || Math.abs(p.x - box.x1) < 0.5 || Math.abs(p.y - box.y0) < 0.5 || Math.abs(p.y - box.y1) < 0.5;
	const dist = (p: Pt) => Math.min(...impacts.map((q) => Math.hypot(p.x - q.x, p.y - q.y)));
	for (const poly of cells) {
		for (let i = 0; i < poly.length; i++) {
			let a = poly[i];
			let b = poly[(i + 1) % poly.length];
			if (Math.hypot(a.x - b.x, a.y - b.y) < 1) continue;
			if (onBorder(a) && onBorder(b)) continue;
			const k1 = `${Math.round(a.x)},${Math.round(a.y)}`;
			const k2 = `${Math.round(b.x)},${Math.round(b.y)}`;
			const key = k1 < k2 ? `${k1}|${k2}` : `${k2}|${k1}`;
			if (seen.has(key)) continue;
			seen.add(key);
			if (dist(b) < dist(a)) [a, b] = [b, a];
			raw.push({ a, b, d: dist(a) });
		}
	}
	const maxD = Math.max(1, ...raw.map((e) => e.d));
	return raw.map(({ a, b, d }) => {
		const len = Math.hypot(b.x - a.x, b.y - a.y);
		const nx = -(b.y - a.y) / len;
		const ny = (b.x - a.x) / len;
		const steps = Math.max(2, Math.round(len / (jitter * 6)));
		const pts: Pt[] = [a];
		for (let k = 1; k < steps; k++) {
			const t = k / steps;
			const j = (rng() * 2 - 1) * jitter;
			pts.push({ x: a.x + (b.x - a.x) * t + nx * j, y: a.y + (b.y - a.y) * t + ny * j });
		}
		pts.push(b);
		const near = 1 - d / maxD;
		return { pts, start: (d / maxD) * 0.55, span: 0.3 + 0.15 * rng(), weight: 0.45 + 0.55 * near };
	});
};
