// Soul Fall book events, exactly as the math writes them (math/soul/run.py, docs/SCATTER_EVENTS.md).
// The RGS sends these unchanged; the handlers in bookEventHandlerMap.ts adapt them to the engine.
//
// Conventions from the math:
//   - every amount is an integer in hundredths of the bet (150 = 1.5x), like payoutMultiplier
//   - positions are [row, col] on a 14 x 7 board, row first (soulBoard.ts converts)
//   - boards are 14 rows of 7; a locked position is null
import type { BetType } from 'rgs-requests';

import type { MathBoard } from './soulCascade';

export type MathPosition = [row: number, col: number];
export type FeatureName =
	| 'SOUL_COLLECT_3'
	| 'SOUL_COLLECT_4'
	| 'PEARLY_GATES'
	| 'RIVER_STYX'
	| 'SIX_TO_HEAVEN'
	| 'ETERNAL_SOUL_COLLECT'
	| 'EARTH_BOUND';

type ScatterSplit = {
	scatterCount: number;
	heavenScatterCount: number;
	earthScatterCount: number;
	hellScatterCount: number;
};

type BookEventMysterySelection = {
	index: number;
	type: 'mystery_selection';
	// math rev 6: the card drawn. "five" / "five_judgement" open Pearly Gates or River Styx, as the
	// Scatters' sides decide (the round's freegame_trigger says which); Judgement is certain on the latter
	selectedBranch: 'earth_bound' | 'soul_link' | 'soul_tied' | 'five' | 'five_judgement' | 'six_to_heaven';
	tier?: number; // the price paid: 125, 250 or 500
	card?: string;
	judgement?: boolean;
};

type BookEventReveal = {
	index: number;
	type: 'reveal';
	board: MathBoard;
	scatterPositions: MathPosition[];
	unlockedPositions: number;
};

type BookEventWinInfo = {
	index: number;
	type: 'winInfo';
	cascadeIndex: number;
	cascadeMultiplier: number;
	rawTotalWin: number;
	wins: {
		symbol: string;
		kind: number;
		win: number;
		rawWin: number;
		positions: MathPosition[];
		meta: object;
	}[];
	totalWin: number;
	runningRoundPayout: number;
};

type BookEventUnlock = {
	index: number;
	type: 'unlock';
	positions: MathPosition[];
	unlockedPositions: number;
};

type BookEventCascade = {
	index: number;
	type: 'cascade';
	cascadeIndex: number;
	removed: MathPosition[];
	board: MathBoard;
};

type ScatterUpgrade = {
	from: FeatureName;
	to: FeatureName;
	tieBreak: boolean;
	addedSpins: number;
	remainingSpins: number;
	fullGrid: boolean;
	// how many columns the feature plays on: 7 in Six to Heaven, 6 everywhere else
	columns: number;
	openedPositions: MathPosition[];
	unlockedPositions: number;
};

type BookEventScatterLanding = {
	index: number;
	type: 'scatterLanding';
	positions: MathPosition[];
} & ScatterSplit &
	(
		| { context: 'cascade'; cascadeIndex: number }
		| { context: 'feature'; spin: number; upgrade: ScatterUpgrade | null }
	);

type BookEventFreegameTrigger = {
	index: number;
	type: 'freegame_trigger';
	feature: FeatureName;
	tieBreak: boolean;
	startingSpins: number;
	remainingSpins: number;
	fullGrid: boolean;
	// how many columns the feature plays on: 7 in Six to Heaven, 6 everywhere else
	columns: number;
	unlockedPositions: number;
	mystery_selected?: string;
	// math rev 5: Pearly Gates opens all of Heaven, River Styx all of Hell (cells opened at the start);
	// Earth Bound plays on the Earth row only
	openedPositions?: MathPosition[];
	earthOnly?: boolean;
} & ScatterSplit;

type BookEventFeatureSpin = {
	index: number;
	type: 'featureSpin';
	spin: number;
	remainingSpins: number;
};

type SoulBase = { index: number; type: 'soul'; remainingSpins: number };
type BookEventSoul = SoulBase &
	(
		| { orb: 'BLUE'; position: MathPosition; value: number }
		| { orb: 'PURPLE'; position: MathPosition; addedSpins: number }
		| { orb: 'GOLDEN'; position: MathPosition; opened: number; positions: MathPosition[] }
		| { orb: 'PRISM'; position: MathPosition; multiplier: number }
		| {
				orb: 'GREEN';
				position: MathPosition | null;
				multiplier: number;
				targets: MathPosition[];
				affectedSouls: { position: MathPosition; before: number; after: number }[];
		  }
		| {
				orb: 'BLACK';
				position: MathPosition | null;
				collected: number;
				reopened: MathPosition[];
				storedValue: number;
		  }
	);

type BookEventGoldenReplace = {
	index: number;
	type: 'golden_replace';
	position: MathPosition;
	replacementOrb: 'BLUE';
};

type BookEventPrismResolution = {
	index: number;
	type: 'prism_resolution';
	featureWinBeforePrism: number;
	prismMultipliers: number[];
	combinedPrismMultiplier: number;
	featureWinAfterPrism: number;
	cappedFeatureWin: number;
};

// math rev 5: a base-game Blue Soul. It is on the board as 'BS', pays its value at once, opens the
// 2-3 nearest locked cells (dealt fresh symbols: `board` is the board after) and stays until the spin ends.
type BookEventBaseSoul = {
	index: number;
	type: 'baseSoul';
	position: MathPosition;
	value: number;
	unlocked: MathPosition[];
	board: MathBoard;
	unlockedPositions: number;
	runningRoundPayout: number;
};

// math rev 5: Judgement on a feature's last spin. The scales weigh Heaven's Blue Souls against Hell's.
type BookEventJudgement = {
	index: number;
	type: 'judgement';
	heavenValue: number;
	hellValue: number;
	remainingSpins: number;
} & (
	| { verdict: 'mercy'; addedSpins: number }
	| {
			verdict: 'damnation';
			multiplier: number;
			affectedSouls: { position: MathPosition; before: number; after: number }[];
	  }
);

// math rev 7: the base game's three moments (math/PLAN-rev7.md)
// The Soul Fall: a soul falls down one column. Mercy (it stops in Heaven): the column's royals become
// upgradeTo. Claim (it falls into Hell): the column's Hell cells become wilds of one multiplier.
type BookEventSoulFall = {
	index: number;
	type: 'soulFall';
	column: number;
	path: MathPosition[];
	stopRow: number;
	outcome: 'mercy' | 'claim';
	upgradeTo: string | null;
	multiplier: number | null;
	positions: MathPosition[];
	board: MathBoard;
};

// math rev 7c: Max or Nothing. One soul falls down one column: it stops in Heaven (the 100,000x max
// win) or falls into Hell (nothing). amount: the round's payout (book units).
type BookEventMaxOrNothing = {
	index: number;
	type: 'maxOrNothing';
	column: number;
	path: MathPosition[];
	stopRow: number;
	outcome: 'heaven' | 'hell';
	amount: number;
};

// The Scales tipped (once a spin): Heaven's Blessing drops x2 wilds, Hell's Burning burns the royals
// away and new symbols fall in. heaven / hell: the wins on each side when it tipped.
type BookEventScales = {
	index: number;
	type: 'scales';
	side: 'heaven' | 'hell';
	heaven: number;
	hell: number;
	cascadeIndex: number;
	board: MathBoard;
} & (
	| { effect: 'blessing'; multiplier: number; positions: MathPosition[] }
	| { effect: 'burning'; removed: MathPosition[] }
);

// The Rift: the Earth row's symbols are copied into the open cells above and below (positions).
type BookEventRift = {
	index: number;
	type: 'rift';
	row: number;
	positions: MathPosition[];
	board: MathBoard;
};

type BookEventSetTotalWin = { index: number; type: 'setTotalWin'; amount: number };
type BookEventFinalWin = { index: number; type: 'finalWin'; amount: number };

// front end only: replays the state before a resumed round's next event (utils.ts)
type BookEventCreateBonusSnapshot = {
	index: number;
	type: 'createBonusSnapshot';
	bookEvents: BookEvent[];
};

export type BookEvent =
	| BookEventMysterySelection
	| BookEventReveal
	| BookEventWinInfo
	| BookEventUnlock
	| BookEventCascade
	| BookEventScatterLanding
	| BookEventFreegameTrigger
	| BookEventFeatureSpin
	| BookEventSoul
	| BookEventGoldenReplace
	| BookEventPrismResolution
	| BookEventBaseSoul
	| BookEventJudgement
	| BookEventSoulFall
	| BookEventMaxOrNothing
	| BookEventScales
	| BookEventRift
	| BookEventSetTotalWin
	| BookEventFinalWin
	| BookEventCreateBonusSnapshot;

export type Bet = BetType<BookEvent>;
export type BookEventOfType<T> = Extract<BookEvent, { type: T }>;
export type BookEventContext = { bookEvents: BookEvent[] };
