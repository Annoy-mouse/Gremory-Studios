/**
 * Springs for the character rigs (AngelRig.svelte, DemonRig.svelte).
 *
 * Each rig works out a target pose every frame from its clock (breathing, a fist pumped, a wing raised).
 * Drawn straight, those targets snap whenever the mode changes: a raised fist drops in one frame when a
 * big win ends. Here every joint follows its target through its own damped spring instead, so poses
 * blend into each other, and joints with softer springs (wings, forearms, the head) trail the body a
 * little and overshoot as they settle: the follow-through a hand animator would draw.
 */

/** w: how fast the joint follows (radians per second; higher is snappier). zeta: damping, 1 settles
 *  without overshoot, lower overshoots a little before it settles */
export type SpringSpec = { w: number; zeta: number };

/** stepped at no more than 1/240 s, so the springs behave the same at any frame rate */
const MAX_STEP = 1 / 240;

export function createRigSprings<K extends string>(specs: Record<K, SpringSpec>) {
	const x = {} as Record<K, number>;
	const v = {} as Record<K, number>;
	let started = false;
	return {
		/** move every joint toward its target by dt seconds; returns the joints' current values */
		step(targets: Record<K, number>, dt: number): Record<K, number> {
			const keys = Object.keys(specs) as K[];
			if (!started) {
				// the first frame starts at rest on the targets, so the rig never swings in from zero
				for (const k of keys) {
					x[k] = targets[k];
					v[k] = 0;
				}
				started = true;
				return { ...x };
			}
			const n = Math.max(1, Math.ceil(dt / MAX_STEP));
			const h = dt / n;
			for (const k of keys) {
				const { w, zeta } = specs[k];
				const target = targets[k];
				let p = x[k];
				let s = v[k];
				for (let i = 0; i < n; i++) {
					s += (w * w * (target - p) - 2 * zeta * w * s) * h;
					p += s * h;
				}
				x[k] = p;
				v[k] = s;
			}
			return { ...x };
		},
	};
}

/** How long a face takes to dissolve into the next one (ms): long enough to hide the swap, short enough
 *  that a blink still reads as a blink */
export const FACE_FADE_MS = 90;
