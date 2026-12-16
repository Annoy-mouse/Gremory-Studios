// Small "feel" effects shared between components.
// Board shake: a short, decaying jolt when something heavy lands (a 20x+ Blue Soul, Damnation).
// BoardContainer.svelte adds `shake` to the board's position.
export const shake = $state({ x: 0, y: 0 });

// Trauma shake (animation audit, Dec 16 2026: the old one was a regular sine wobble that a new shake
// cut short). Each hit adds trauma that drains over its time; the offset is trauma squared times smooth
// noise, so hits stack, big ones feel much bigger than small ones, and the motion never repeats.
let frame = 0;
let trauma = 0; // 0..1
let peak = 0; // the strongest hit still shaking, in px
let drain = 1; // trauma lost per ms (the slowest hit still shaking sets it)
let last = 0;
const seed = Math.random() * 1000;
// smooth 1D value noise in -1..1
const hash = (n: number) => {
	const x = Math.sin(n * 127.1 + seed) * 43758.5453;
	return (x - Math.floor(x)) * 2 - 1;
};
const noise = (t: number) => {
	const i = Math.floor(t);
	const f = t - i;
	const u = f * f * (3 - 2 * f);
	return hash(i) * (1 - u) + hash(i + 1) * u;
};
export const shakeBoard = (strength = 5, ms = 320) => {
	if (typeof requestAnimationFrame === 'undefined') return;
	peak = trauma > 0 ? Math.max(peak, strength) : strength;
	trauma = Math.min(1, trauma + 0.75);
	drain = Math.min(drain, 1 / ms);
	if (frame) return; // already shaking: the hit just adds trauma
	last = performance.now();
	const tick = (now: number) => {
		trauma = Math.max(0, trauma - (now - last) * drain);
		last = now;
		if (trauma <= 0) {
			shake.x = 0;
			shake.y = 0;
			frame = 0;
			drain = 1;
			return;
		}
		const amp = peak * trauma * trauma * 1.6;
		const t = now / 1000;
		shake.x = amp * (noise(t * 28) * 0.8 + noise(t * 61 + 50) * 0.2);
		shake.y = amp * (noise(t * 25 + 100) * 0.8 + noise(t * 57 + 150) * 0.2) * 0.8;
		frame = requestAnimationFrame(tick);
	};
	frame = requestAnimationFrame(tick);
};

// Camera push-in (the showpieces: a late Scatter drop, the ladder climb): the camera leans toward a
// point on the board and zooms in a little, then eases back. Camera.svelte blends this over its own
// view. `x`, `y` are in board space (as cells are drawn); `amount` 0..1.
export const focus = $state({ amount: 0, x: 0, y: 0 });
let focusFrame = 0;
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const pushIn = (x: number, y: number, amount: number, ms: number) =>
	new Promise<void>((resolve) => {
		if (typeof requestAnimationFrame === 'undefined') return resolve();
		cancelAnimationFrame(focusFrame);
		const from = focus.amount;
		if (amount > 0) {
			focus.x = x;
			focus.y = y;
		}
		const start = performance.now();
		const tick = (now: number) => {
			const t = Math.min(1, (now - start) / Math.max(1, ms));
			focus.amount = from + (amount - from) * ease(t);
			if (t < 1) focusFrame = requestAnimationFrame(tick);
			else resolve();
		};
		focusFrame = requestAnimationFrame(tick);
	});
/** back to the camera's own view */
export const release = (ms = 450) => pushIn(focus.x, focus.y, 0, ms);
