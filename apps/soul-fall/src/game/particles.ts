// Keys for Jessica's particle sheet (registered in assets.ts as `p.<name>`).
// An ember's life: it starts as a flame (ember0), cools through glowing rock (ember1-3) and ends as ash
// (ash0-1): `emberAt(t)` gives the sprite for a point 0..1 in that life, and whether it still glows
// (glowing stages draw with add blending, ash draws normally).
export const SPARKS = [0, 1, 2, 3, 4, 5].map((i) => `p.spark${i}`);
export const FEATHERS = [0, 1, 2, 3, 4, 5].map((i) => `p.feather${i}`);
export const SMOKE = [0, 1, 2, 3].map((i) => `p.smoke${i}`);
export const WISPS = ['p.wisp0', 'p.wisp1'];
const EMBER_LIFE = ['p.ember0', 'p.ember1', 'p.ember2', 'p.ember3', 'p.ash0', 'p.ash1'];

export const emberAt = (t: number) => {
	const i = Math.min(EMBER_LIFE.length - 1, Math.max(0, Math.floor(t * EMBER_LIFE.length)));
	return { key: EMBER_LIFE[i], glowing: i < 4 };
};
