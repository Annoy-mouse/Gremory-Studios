// Cutting a parts sheet into parts, in the browser: the background colour is found from the sheet's border and keyed
// out (any flat colour: magenta, green, white), then each separate piece becomes its own picture, in reading order.

/** a canvas of the picture with its background made transparent (edges un-mixed from the background colour) */
export function keySheet(img, { tolerance = 40, softness = 90 } = {}) {
	const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
	const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
	const c = cv.getContext('2d', { willReadFrequently: true });
	c.drawImage(img, 0, 0);
	const data = c.getImageData(0, 0, w, h), px = data.data;
	const bg = borderColour(px, w, h);
	if (!bg) return { canvas: cv, bg: null };          // already transparent
	for (let i = 0; i < px.length; i += 4) {
		const d = Math.hypot(px[i] - bg[0], px[i + 1] - bg[1], px[i + 2] - bg[2]);
		const a = Math.max(0, Math.min(1, (d - tolerance) / softness));
		if (a <= 0) { px[i + 3] = 0; continue; }
		if (a < 1) for (let ch = 0; ch < 3; ch++) px[i + ch] = Math.max(0, Math.min(255, (px[i + ch] - bg[ch] * (1 - a)) / a));
		px[i + 3] = Math.round(px[i + 3] * a);
	}
	c.putImageData(data, 0, 0);
	return { canvas: cv, bg };
}

/** the median colour of the border, or null when the border is mostly transparent */
function borderColour(px, w, h) {
	const rs = [], gs = [], bs = [];
	let clear = 0, n = 0;
	const take = (x, y) => { const i = (y * w + x) * 4; n++; if (px[i + 3] < 128) { clear++; return; } rs.push(px[i]); gs.push(px[i + 1]); bs.push(px[i + 2]); };
	const step = Math.max(1, Math.floor(Math.min(w, h) / 200));
	for (let x = 0; x < w; x += step) { take(x, 0); take(x, h - 1); }
	for (let y = 0; y < h; y += step) { take(0, y); take(w - 1, y); }
	if (clear > n / 2) return null;
	const med = (a) => a.sort((p, q) => p - q)[a.length >> 1];
	return [med(rs), med(gs), med(bs)];
}

/**
 * The separate pieces of a keyed sheet, as cropped canvases in reading order (rows top to bottom, left to right).
 * `gap`: pieces closer than this many pixels count as one (so a thin antenna stays with nothing else but itself).
 */
export function findParts(keyed, { gap = 0.006, minArea = 0.0004, pad = 6, grid = null } = {}) {
	const W = keyed.width, H = keyed.height;
	// label at a reduced size, then crop at full size
	const s = Math.min(1, 900 / Math.max(W, H)), w = Math.max(1, Math.round(W * s)), h = Math.max(1, Math.round(H * s));
	const small = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d', { willReadFrequently: true });
	small.drawImage(keyed, 0, 0, w, h);
	const a = small.getImageData(0, 0, w, h).data;
	const solid = new Uint8Array(w * h);
	for (let i = 0; i < w * h; i++) solid[i] = a[i * 4 + 3] > 100 ? 1 : 0;
	const g = Math.max(1, Math.round(gap * Math.max(w, h)));
	const grown = dilate(solid, w, h, g);
	const label = new Int32Array(w * h).fill(-1);
	const boxes = [];
	const stack = [];
	for (let i = 0; i < w * h; i++) {
		if (!grown[i] || label[i] >= 0) continue;
		const id = boxes.length, b = { id, x0: w, y0: h, x1: 0, y1: 0, area: 0 };
		label[i] = id; stack.push(i);
		while (stack.length) {
			const j = stack.pop(), x = j % w, y = (j / w) | 0;
			if (solid[j]) { b.area++; b.x0 = Math.min(b.x0, x); b.y0 = Math.min(b.y0, y); b.x1 = Math.max(b.x1, x); b.y1 = Math.max(b.y1, y); }
			for (const n of [j - 1, j + 1, j - w, j + w]) {
				if (n < 0 || n >= w * h || label[n] >= 0 || !grown[n]) continue;
				if ((n === j - 1 && x === 0) || (n === j + 1 && x === w - 1)) continue;
				label[n] = id; stack.push(n);
			}
		}
		boxes.push(b);
	}
	// on a grid, thin strokes count once grouped with the rest of their cell
	let keep = boxes.filter((b) => b.area >= minArea * w * h * (grid ? 0.1 : 1));
	if (grid) keep = byGrid(keep, w, h, grid).filter((g) => g.area >= minArea * w * h);
	else keep.forEach((b) => (b.ids = [b.id]));
	// reading order: rows grouped by centre height (a grid sheet is already in cell order)
	if (grid) return crop(keyed, keep, label, s, w, h, pad);
	const hs = keep.map((b) => b.y1 - b.y0).sort((p, q) => p - q), tol = (hs[hs.length >> 1] || 1) * 0.55;
	keep.sort((p, q) => (p.y0 + p.y1) - (q.y0 + q.y1));
	const rows = [];
	for (const b of keep) {
		const cy = (b.y0 + b.y1) / 2, row = rows[rows.length - 1];
		if (row && Math.abs(cy - row.cy) < tol) { row.items.push(b); row.cy = (row.cy * (row.items.length - 1) + cy) / row.items.length; }
		else rows.push({ cy, items: [b] });
	}
	const ordered = rows.flatMap((row) => row.items.sort((p, q) => p.x0 - q.x0));
	return crop(keyed, ordered, label, s, w, h, pad);
}

/**
 * On a sheet laid out as a grid (`grid: { rows, cols }`), everything in one cell is one piece (two sweat drops,
 * three motion lines), and pieces come out in cell order.
 */
function byGrid(boxes, w, h, { rows, cols }) {
	const cells = new Map();
	for (const b of boxes) {
		const cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
		const cell = Math.min(rows - 1, Math.floor((cy / h) * rows)) * cols + Math.min(cols - 1, Math.floor((cx / w) * cols));
		const g = cells.get(cell);
		if (!g) cells.set(cell, { ...b, ids: [b.id], cell });
		else { g.ids.push(b.id); g.x0 = Math.min(g.x0, b.x0); g.y0 = Math.min(g.y0, b.y0); g.x1 = Math.max(g.x1, b.x1); g.y1 = Math.max(g.y1, b.y1); g.area += b.area; }
	}
	return [...cells.values()].sort((a, b) => a.cell - b.cell);
}

// crop each piece at full size, clearing anything that belongs to another piece
function crop(keyed, ordered, label, s, w, h, pad) {
	const W = keyed.width, H = keyed.height;
	const src = keyed.getContext('2d', { willReadFrequently: true });
	return ordered.map((b) => {
		const mine = new Set(b.ids);
		const x0 = Math.max(0, Math.floor(b.x0 / s) - pad), y0 = Math.max(0, Math.floor(b.y0 / s) - pad);
		const x1 = Math.min(W, Math.ceil((b.x1 + 1) / s) + pad), y1 = Math.min(H, Math.ceil((b.y1 + 1) / s) + pad);
		const cw = x1 - x0, ch = y1 - y0;
		const img = src.getImageData(x0, y0, cw, ch), p = img.data;
		for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
			const lx = Math.min(w - 1, Math.floor((x0 + x) * s)), ly = Math.min(h - 1, Math.floor((y0 + y) * s));
			const l = label[ly * w + lx];
			if (l >= 0 && !mine.has(l)) p[(y * cw + x) * 4 + 3] = 0;
		}
		const cv = Object.assign(document.createElement('canvas'), { width: cw, height: ch });
		cv.getContext('2d').putImageData(img, 0, 0);
		return { canvas: cv, x: x0, y: y0, w: cw, h: ch };
	});
}

function dilate(m, w, h, r) {
	// square dilation, done as two passes of running maxima
	const tmp = new Uint8Array(w * h), out = new Uint8Array(w * h);
	for (let y = 0; y < h; y++) {
		let last = -Infinity;
		for (let x = 0; x < w; x++) { if (m[y * w + x]) last = x; if (x - last <= r) tmp[y * w + x] = 1; }
		last = Infinity;
		for (let x = w - 1; x >= 0; x--) { if (m[y * w + x]) last = x; if (last - x <= r) tmp[y * w + x] = 1; }
	}
	for (let x = 0; x < w; x++) {
		let last = -Infinity;
		for (let y = 0; y < h; y++) { if (tmp[y * w + x]) last = y; if (y - last <= r) out[y * w + x] = 1; }
		last = Infinity;
		for (let y = h - 1; y >= 0; y--) { if (tmp[y * w + x]) last = y; if (last - y <= r) out[y * w + x] = 1; }
	}
	return out;
}

/**
 * Cuts a dark hole (an open mouth) out of a piece, so a part drawn behind it (the jaw) shows through. Looks for the
 * biggest near-black area between `from` and `to` (fractions of the height), away from the edges, ringed by lighter
 * colour. Returns { piece, hole } (canvases the size of the piece: the piece with the hole cleared, and the hole's
 * dark fill on its own) or null when there is no such hole.
 */
export function cutHole(src, { from = 0.55, to = 1, dark = 60 } = {}) {
	const w = src.width, h = src.height;
	const c = src.getContext('2d', { willReadFrequently: true });
	const img = c.getImageData(0, 0, w, h), p = img.data;
	const isDark = new Uint8Array(w * h);
	for (let i = 0; i < w * h; i++) {
		const r = p[i * 4], g = p[i * 4 + 1], b = p[i * 4 + 2], a = p[i * 4 + 3];
		isDark[i] = a > 200 && 0.3 * r + 0.59 * g + 0.11 * b < dark ? 1 : 0;
	}
	// thin dark lines (outlines) are opened away so only filled areas remain
	const core = erode(isDark, w, h, 3);
	const label = new Int32Array(w * h).fill(-1), regions = [], stack = [];
	for (let i = 0; i < w * h; i++) {
		if (!core[i] || label[i] >= 0) continue;
		const id = regions.length, reg = { id, n: 0, sx: 0, sy: 0, x0: w, y0: h, x1: 0, y1: 0 };
		label[i] = id; stack.push(i);
		while (stack.length) {
			const j = stack.pop(), x = j % w, y = (j / w) | 0;
			reg.n++; reg.sx += x; reg.sy += y;
			reg.x0 = Math.min(reg.x0, x); reg.x1 = Math.max(reg.x1, x); reg.y0 = Math.min(reg.y0, y); reg.y1 = Math.max(reg.y1, y);
			for (const n of [j - 1, j + 1, j - w, j + w]) if (n >= 0 && n < w * h && core[n] && label[n] < 0 && Math.abs((n % w) - x) <= 1) { label[n] = id; stack.push(n); }
		}
		regions.push(reg);
	}
	const fits = regions.filter((g) => {
		const cx = g.sx / g.n / w, cy = g.sy / g.n / h;
		return cy >= from && cy <= to && cx > 0.2 && cx < 0.8 && g.x0 > 2 && g.y0 > 2 && g.x1 < w - 3 && g.y1 < h - 3 && g.n > w * h * 0.004;
	}).sort((a, b) => b.n - a.n);
	if (!fits.length) return null;
	const reg = fits[0];
	// grow back what the erosion took, staying on dark pixels, plus a pixel of the rim
	const mask = new Uint8Array(w * h);
	for (let i = 0; i < w * h; i++) if (label[i] === reg.id) mask[i] = 1;
	let grown = mask;
	for (let k = 0; k < 4; k++) { const d = dilateBy1(grown, w, h); for (let i = 0; i < w * h; i++) d[i] = d[i] && (isDark[i] || grown[i]) ? 1 : 0; grown = d; }
	const holeImg = new ImageData(w, h);
	for (let i = 0; i < w * h; i++) {
		if (!grown[i]) continue;
		holeImg.data.set([p[i * 4], p[i * 4 + 1], p[i * 4 + 2], 255], i * 4);
		p[i * 4 + 3] = 0;
	}
	const piece = Object.assign(document.createElement('canvas'), { width: w, height: h });
	piece.getContext('2d').putImageData(img, 0, 0);
	const hole = Object.assign(document.createElement('canvas'), { width: w, height: h });
	hole.getContext('2d').putImageData(holeImg, 0, 0);
	return { piece, hole, box: [reg.x0 / w, reg.y0 / h, reg.x1 / w, reg.y1 / h] };
}
function erode(m, w, h, r) {
	const inv = new Uint8Array(w * h);
	for (let i = 0; i < w * h; i++) inv[i] = m[i] ? 0 : 1;
	const d = dilate(inv, w, h, r);
	for (let i = 0; i < w * h; i++) d[i] = d[i] ? 0 : 1;
	return d;
}
const dilateBy1 = (m, w, h) => dilate(m, w, h, 1);

/**
 * Where a long piece (a leg, an arm) really starts and ends: the centre of its top-most and bottom-most bands of
 * pixels, as fractions of the picture. Pieces are rarely drawn dead straight, so the joint is seldom at the centre.
 * Returns { top: [fx, fy], bottom: [fx, fy] }.
 */
export function findEnds(canvas, { band = 0.05, alpha = 100 } = {}) {
	const w = canvas.width, h = canvas.height;
	const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
	const rows = [];
	for (let y = 0; y < h; y++) { let n = 0, sx = 0; for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > alpha) { n++; sx += x; } rows.push(n ? sx / n : -1); }
	const filled = rows.map((v, y) => (v >= 0 ? y : -1)).filter((y) => y >= 0);
	if (!filled.length) return { top: [0.5, 0], bottom: [0.5, 1] };
	const y0 = filled[0], y1 = filled[filled.length - 1], b = Math.max(2, Math.round((y1 - y0) * band));
	const mean = (from, to) => { let s = 0, n = 0; for (let y = from; y <= to; y++) if (rows[y] >= 0) { s += rows[y]; n++; } return s / Math.max(1, n); };
	const r3 = (v) => Math.round(v * 1000) / 1000;
	// the joint sits a little inside each end, where the piece is as wide as it gets near there
	return { top: [r3(mean(y0, y0 + b) / w), r3((y0 + b) / h)], bottom: [r3(mean(y1 - b, y1) / w), r3((y1 - b) / h)] };
}
