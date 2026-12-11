import { zoneOf, type MathPosition } from './soulBoard.ts';

/** Characters on sides touched by the positions; Earth alone has no side. */
export const characterSideOf = (positions: MathPosition[]): 'angel' | 'demon' | 'both' | undefined => {
	const heaven = positions.some(([row]) => zoneOf(row) === 'heaven');
	const hell = positions.some(([row]) => zoneOf(row) === 'hell');
	return heaven && hell ? 'both' : heaven ? 'angel' : hell ? 'demon' : undefined;
};
