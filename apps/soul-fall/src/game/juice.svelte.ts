// Small "feel" effects shared between components.
// Board shake: a short, decaying jolt when something heavy lands (a 20x+ Blue Soul, Damnation).
// BoardContainer.svelte adds `shake` to the board's position.
export const shake = $state({ x: 0, y: 0 });

let frame = 0;
export const shakeBoard = (strength = 5, ms = 320) => {
	if (typeof requestAnimationFrame === 'undefined') return;
	cancelAnimationFrame(frame);
	const start = performance.now();
	const tick = (now: number) => {
		const t = (now - start) / ms;
		if (t >= 1) {
			shake.x = 0;
			shake.y = 0;
			return;
		}
		const amp = strength * (1 - t) * (1 - t);
		shake.x = Math.sin(now / 18) * amp;
		shake.y = Math.cos(now / 23) * amp * 0.7;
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
