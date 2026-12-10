// Soul Fall features, as the math plays them (math/soul/run.py, _soul_feature / _land_soul):
// a hold-and-win on the open cells. Souls land and stay ("held"); the feature pays
//   (banked Black Soul totals + the Blue Souls still on the board) x every Prism, capped at 100,000x.
// No imports on purpose, so this can be checked against real books from Node.

export type FeatureName =
	| 'SOUL_COLLECT_3'
	| 'SOUL_COLLECT_4'
	| 'PEARLY_GATES'
	| 'RIVER_STYX'
	| 'SIX_TO_HEAVEN'
	| 'ETERNAL_SOUL_COLLECT'
	| 'EARTH_BOUND';

export const FEATURE_TITLES: Record<FeatureName, string> = {
	SOUL_COLLECT_3: 'SOUL COLLECT 3',
	SOUL_COLLECT_4: 'SOUL COLLECT 4',
	PEARLY_GATES: 'PEARLY GATES',
	RIVER_STYX: 'RIVER STYX',
	SIX_TO_HEAVEN: 'SIX TO HEAVEN',
	ETERNAL_SOUL_COLLECT: 'ETERNAL SOUL COLLECT',
	EARTH_BOUND: 'EARTH BOUND',
};

/** the upgrade ladder above Soul Collect 3: one lock each (front-end brief, top bar) */
export const LADDER: FeatureName[][] = [
	['SOUL_COLLECT_4'],
	['PEARLY_GATES', 'RIVER_STYX'],
	['SIX_TO_HEAVEN'],
];
const RUNG: Record<FeatureName, number> = {
	SOUL_COLLECT_3: 0,
	SOUL_COLLECT_4: 1,
	PEARLY_GATES: 2,
	RIVER_STYX: 2,
	SIX_TO_HEAVEN: 3,
	ETERNAL_SOUL_COLLECT: 3,
	EARTH_BOUND: 0,
};
/** how many of the three locks a feature has opened */
export const locksOpen = (feature: string | undefined) =>
	feature ? (RUNG[feature as FeatureName] ?? 0) : 0;

export type OrbKind = 'BLUE' | 'PURPLE' | 'GOLDEN' | 'GREEN' | 'BLACK' | 'PRISM' | 'SCATTER';
/** a held soul. value / stored are x100 bet (as in the books); mult for Green and Prism; spins for Purple */
export type HeldSoul = {
	orb: OrbKind;
	value?: number;
	stored?: number;
	mult?: number;
	spins?: number;
	opened?: number;
	/** a big Blue Soul's value stays a mystery ("?") until the spin is done */
	hidden?: boolean;
	/** it is charging up to reveal its value, over this many ms */
	charging?: number;
};

export const key = (row: number, col: number) => `${row},${col}`;
export const unkey = (k: string) => k.split(',').map(Number) as [number, number];

/** the feature's win so far, before Prisms: banked Black totals + Blue Souls on the board (x100 bet) */
export const featureRunningTotal = (souls: Record<string, HeldSoul>, banked: number) =>
	banked +
	Object.values(souls).reduce((sum, s) => sum + (s.orb === 'BLUE' && !s.hidden ? (s.value ?? 0) : 0), 0);

export const prismProduct = (souls: Record<string, HeldSoul>) =>
	Object.values(souls).reduce((p, s) => (s.orb === 'PRISM' ? p * (s.mult ?? 1) : p), 1);

/** which side a 5-Scatter tie-break went (the scales tip towards the winner) */
export const tieBreakSide = (feature: string): 'heaven' | 'hell' | undefined =>
	feature === 'PEARLY_GATES' ? 'heaven' : feature === 'RIVER_STYX' ? 'hell' : undefined;
