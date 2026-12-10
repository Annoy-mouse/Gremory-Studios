// Win tiers. Soul Fall's books carry no winLevel (math/soul/run.py writes none), so the front
// end decides the tier from the win itself.
//
// Front-end brief: Big 15x, Super 30x, Mega 50x, Epic 100x, Eternal Fortune 500x (plus a MAX WIN
// variant at the 100,000x cap). Below Big, the math SDK's standard levels (Config.get_win_level):
// 0.1x, 1x, 2x, 5x.
import type { WinLevel } from './winLevelMap';

export const MAX_WIN = 100_000; // x bet, the math's WINCAP (revision 6)

// lowest multiplier (x bet) for each level, highest first
const THRESHOLDS: [level: WinLevel, from: number][] = [
	[11, MAX_WIN], // MAX WIN
	[10, 500], // Eternal Fortune
	[9, 100], // Epic
	[8, 50], // Mega
	[7, 30], // Super
	[6, 15], // Big
	[5, 5],
	[4, 2],
	[3, 1],
	[2, 0.1],
];

/** the tier for a win of `multiplier` x bet (books store amounts x100: pass amount / 100) */
export const winLevelFor = (multiplier: number): WinLevel =>
	THRESHOLDS.find(([, from]) => multiplier >= from)?.[0] ?? 1;

export type WinScene = 'heaven' | 'hell';

/**
 * Mega and Epic come in a Heaven and a Hell version, picked by where the win came from.
 * River Styx and Hell-side wins use Hell; Pearly Gates and Heaven-side wins use Heaven.
 * heavenWin / hellWin: the win from clusters above / below the Earth row (Earth wins count for neither).
 * Other tiers have one version: returns undefined.
 */
export const winSceneFor = (
	level: WinLevel,
	{ feature, heavenWin, hellWin }: { feature?: string; heavenWin: number; hellWin: number },
): WinScene | undefined => {
	if (level !== 8 && level !== 9) return undefined;
	if (feature === 'RIVER_STYX') return 'hell';
	if (feature === 'PEARLY_GATES') return 'heaven';
	// TODO(brief): a tie (or an Earth-only win) is not covered by the brief; Heaven is a placeholder choice.
	return hellWin > heavenWin ? 'hell' : 'heaven';
};
