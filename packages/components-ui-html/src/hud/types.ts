// Gremory HUD: the contract between the HUD (presentation) and a game (data + actions).
// The HUD never talks to the engine directly. It reads and calls a `HudAdapter`:
//   - `createEngineHudAdapter()` (adapters/engine.svelte.ts) connects it to the engine's shared state
//   - `createDemoHudAdapter()`   (adapters/demo.svelte.ts)   drives Storybook and previews
// Getters are functions so they stay reactive when they read Svelte `$state`.

export type HudSpinState = 'spin' | 'spin_disabled' | 'stop' | 'stop_disabled';

export type HudBonus = {
	id: string;
	title: string;
	description: string;
	/** a longer explanation of the mode, shown when its card is opened in the 'gallery' layout;
	 *  default: the description */
	details?: string;
	/** price as a multiple of the base bet; the authoritative price is costMultiplier × bet */
	costMultiplier: number;
	/** 'buy' plays the feature now; 'activate' turns on a mode for the following spins */
	type: 'buy' | 'activate';
	/** 1 (low) to 5 (extreme); omitted = not shown */
	volatility?: number;
	icon?: string;
	/** currently switched on (activate modes) */
	active?: boolean;
	/**
	 * Bonuses with the same group share one card with a slider across them (a ladder of levels, e.g.
	 * Enhancer 3× / 5× / MAX), in the order they come. Omitted = a card of its own.
	 */
	group?: string;
	/** the grouped card's title (the first in the group that has one wins); default: this bonus's title */
	groupTitle?: string;
	/** this level's label on the slider, e.g. '5×' or 'MAX'; default: its title */
	step?: string;
	/**
	 * Poster cards only, optional: the card's painting drifts slowly behind its frame. `frame` is the
	 * card with its picture window cut out (transparent), `picture` the painting on its own. Fractions
	 * of the card: `window` [left, top, right, bottom] is the cut-out, `at` [left, top, width] is where
	 * the painting lines up with the card. Still for players who ask for reduced motion.
	 */
	posterLive?: { frame: string; picture: string; window: [number, number, number, number]; at: [number, number, number] };
};

export type HudRound = {
	id: string;
	time: number;
	mode: string;
	bet: number;
	win: number;
};

/** A round left open on the RGS when the game was reloaded (Stake: it must be restorable). */
export type HudResume = {
	/** what kind of round it is, e.g. 'Normal Bonus' */
	title: string;
	/** the bet (currency major unit) */
	bet: number;
	/** continue the round where it stopped */
	onresume: () => void;
	/** jump to the result (offered for bonus rounds); omit to offer Resume only */
	onskip?: () => void;
	/** the second button's label; default 'Skip to result' */
	skipLabel?: string;
};

/** Values in the currency's major unit (e.g. dollars). */
export type HudLimit = number | null;

export type HudAutoplayOptions = {
	/** Infinity = until stopped */
	rounds: number;
	/** stop when total loss reaches this amount; null = no limit */
	lossLimit: HudLimit;
	/** stop when a single win reaches this amount; null = no limit */
	singleWinLimit: HudLimit;
	stopOnFeature: boolean;
};

export type HudCapabilities = {
	autoplay: boolean;
	turbo: boolean;
	buyBonus: boolean;
	spacebar: boolean;
	sound: boolean;
	music: boolean;
	history: boolean;
	/** the game calls `adapter.notifyFeature()` when a feature triggers, so stop-on-feature works */
	stopOnFeature: boolean;
};

export type HudAdapter = {
	// ---- values ----
	balance: () => number;
	win: () => number;
	bet: () => number;
	/** the bet levels the operator allows, ascending */
	betOptions: () => number[];
	format: (amount: number) => string;
	spinState: () => HudSpinState;
	/** bets, autoplay and bonus buys can only change between rounds */
	isIdle: () => boolean;
	/** the next spin costs more than the balance */
	insufficientBalance: () => boolean;
	/** 0 = not running; Infinity = until stopped */
	autoplayRemaining: () => number;
	/** the rounds autoplay started with (for the progress ring) */
	autoplayTotal: () => number;
	turbo: () => boolean;
	sound: () => boolean;
	music: () => boolean;
	bonuses: () => HudBonus[];
	/** multiplier of the bet the next spin costs (activate modes cost more) */
	spinCostMultiplier: () => number;
	history: () => HudRound[];
	capabilities: () => HudCapabilities;
	/** social casino: say "play" instead of "bet" */
	social?: () => boolean;

	// ---- actions ----
	spin: () => void;
	setBet: (amount: number) => void;
	startAutoplay: (options: HudAutoplayOptions) => void;
	stopAutoplay: () => void;
	setTurbo: (on: boolean) => void;
	setSound: (on: boolean) => void;
	setMusic: (on: boolean) => void;
	/** buys or activates; the HUD has already asked the player to confirm */
	buyBonus: (id: string) => void;
	/** turn an active mode off again */
	deactivateBonus?: (id: string) => void;
	/** call when a feature triggers; stops autoplay when the player chose stop-on-feature */
	notifyFeature: () => void;
	soundPress?: () => void;
};

// ---- title data for the Info panel ----

export type HudPaySymbol = {
	name: string;
	image?: string;
	/** e.g. [{ count: '8-9', pays: 0.25 }] in multiples of the bet */
	pays: { count: string; pays: number }[];
	note?: string;
};

export type HudInfoBlock =
	| { type: 'heading'; text: string }
	| { type: 'text'; text: string }
	| { type: 'image'; src: string; alt: string }
	| { type: 'paytable'; symbols: HudPaySymbol[] }
	| { type: 'list'; items: string[] };

export type HudInfoSection = { id: string; label: string; blocks: HudInfoBlock[] };

export type HudGameInfo = {
	title: string;
	rtp?: string;
	maxWin?: string;
	version?: string;
	sections: HudInfoSection[];
};

// ---- themes ----

export type HudTheme = {
	name: string;
	accent: string;
	accentInk: string;
	accentSoft: string;
	surface: string;
	surfaceRaised: string;
	line: string;
	text: string;
	muted: string;
	danger: string;
	success: string;
	glow: string;
	/** bright tube colour for neon edges and backlight; defaults to accent */
	neon?: string;
	/** colour of the spin glyph; defaults to accentInk */
	glyph?: string;
	/** glyph colour while pressed / spinning; defaults to glyph */
	glyphActive?: string;
	/** CSS background for the spin button face; defaults to an accent gradient */
	spinFace?: string;
	/** size of the picture box on each bonus card (CSS lengths), for titles with full card art;
	 *  defaults to an 84px square icon */
	bonusArt?: { width: string; height: string };
	/** how the bonus menu lays out its cards: 'grid' (default, all at once) or 'wheel' (one big card in
	 *  the middle, the others tilted away on a curved track; swipe, drag, arrows or keys to slide) or
	 *  'gallery' (every card small on one page, sized so nothing scrolls; hovering a card, or tapping
	 *  it, enlarges it with the mode's details, price and button) */
	bonusLayout?: 'grid' | 'wheel' | 'gallery';
	/** how a bonus card with a picture looks: 'tile' (default: the picture in a box on a dark card, with the
	 *  title and description) or 'poster' (the picture in full, as the card itself, with the price and the
	 *  button under it; for full card art that already shows the title and its information) */
	bonusCard?: 'tile' | 'poster';
};
