// Small seeded random numbers, so every shatter is varied but reproducible for a given seed.
export type Rng = () => number;

export const mulberry32 = (seed: number): Rng => {
	let a = seed | 0;
	return () => {
		a = (a + 0x6d2b79f5) | 0;
		let t = Math.imul(a ^ (a >>> 15), 1 | a);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
};

export type Range = number | readonly [number, number];

export const pick = (rng: Rng, v: Range) => (typeof v === 'number' ? v : v[0] + (v[1] - v[0]) * rng());
export const signed = (rng: Rng) => (rng() < 0.5 ? -1 : 1);
