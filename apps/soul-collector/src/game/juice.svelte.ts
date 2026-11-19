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
