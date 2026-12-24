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
	/** price as a multiple of the base bet; the authoritative price is costMultiplier × bet */
	costMultiplier: number;
	/** 'buy' plays the feature now; 'activate' turns on a mode for the following spins */
	type: 'buy' | 'activate';
	/** 1 (low) to 5 (extreme); omitted = not shown */
	volatility?: number;
	icon?: string;
	/** the card's own colour (its art glow, edge, meter and button); defaults to the HUD accent */
	accent?: string;
	/** where it sits in the Bonus menu's showcase (the house style): 'poster' = a tall illustrated card in the top row,
	 *  'bar' = a slim row underneath. Left out: grouped modes with a slider (e.g. Bonus Hunt) are bars and everything
	 *  else is a poster. 'card' on every bonus switches the game back to the old plain grid */
	layout?: 'poster' | 'bar' | 'card';
	/** the poster in the middle, drawn larger (left out: the most expensive poster) */
	featured?: boolean;
	/** where it sits in the showcase, left to right (lowest first); the featured poster always takes the middle */
	order?: number;
	/** a scene image behind a poster's art (cropped to fit, tinted with the accent) */
	backdrop?: string;
	/** which part of the backdrop a poster shows: the point to centre on (x, y in % of the picture, from its top
	 *  left) and how far to zoom in (1 = the whole picture fits the card's width). Left out: the bottom middle,
	 *  zoomed 1.35. Giving each poster its own x lets the row read as one scene from left to right */
	backdropFocus?: { x: number; y: number; zoom?: number };
	/** draws a poster's art bigger (1 = as usual; e.g. 1.18 for a wide picture that would otherwise look small) */
	heroScale?: number;
	/** the poster's art stands on the scene's bottom edge (art cut off at the bottom, e.g. a figure from the knees up) */
	heroGrounded?: boolean;
	/** the poster's art as stacked layers of one size, each with an optional idle motion (instead of icon): 'spin' turns
	 *  slowly, 'sway-l'/'sway-r' swing gently (wings), 'breathe' rises and falls, 'blink' flashes now and then.
	 *  origin: the point it moves about ('x% y%'); left out, its centre */
	heroParts?: { src: string; motion?: 'spin' | 'sway-l' | 'sway-r' | 'breathe' | 'blink'; origin?: string }[];
	/** art for the slider's handle on a card with steps (e.g. one of the game's coins); the HUD's own handle otherwise */
	knob?: string;
	/** false: no studio mark on the handle (art with no plain face for it, e.g. a spotted mushroom cap) */
	knobMark?: boolean;
	/** a gold number standing over a poster's art, e.g. '20x' (digits and x only; drawn with the game's own numerals) */
	badge?: string;
	/** how far up the picture the badge stands, in % (left out: 5) */
	badgeY?: number;
	/** star sparkles twinkling round a poster's art (true = gold, or a colour) */
	sparkles?: boolean | string;
	/** currently switched on (activate modes) */
	active?: boolean;
	/** modes sharing a group show as ONE card with a slider (e.g. Bonus Hunt 5x / 10x / 20x / 40x / MAX); the
	 *  card takes its title from the group's first mode */
	group?: string;
	/** the slider's label for this step, e.g. '5×' or 'MAX' */
	step?: string;
};

export type HudRound = {
	id: string;
	time: number;
	mode: string;
	bet: number;
	win: number;
	/** the game kept this round's outcome, so it can be watched again from History */
	replayable?: boolean;
};

/** A message the player must see: a server error, a lost connection, a balance too low. */
export type HudMessage = {
	title: string;
	text: string;
	note?: string;
	/** the button's words, e.g. 'OK' or 'Reload' */
	action: string;
	onaction: () => void;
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
};

/** A replay on screen: a Stake replay link or a round watched again from History. The HUD switches to replay mode:
 *  no balance, no bet controls, no autoplay or bonus buys; the spin button starts the replay / plays it again. */
export type HudReplay = {
	/** ready: Stake's Start Replay card · playing · done: the round's result · error: the round couldn't be loaded */
	phase: 'ready' | 'playing' | 'done' | 'error';
	/** what kind of round, e.g. 'Funguy Bonus' */
	title: string;
	/** base bet and what the round cost (base bet x the mode's cost multiplier), currency major unit */
	bet: number;
	spent: number;
	/** the round's total win */
	win: number;
	error?: string;
	start: () => void;
	again: () => void;
	/** History replays: back to the player's own game */
	exit?: () => void;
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
	/** an amount as money; `maxDecimals` caps its decimals (default: what a win at the current bet can need) */
	format: (amount: number, maxDecimals?: number) => string;
	/** the most decimals the balance shows (default 2) */
	balanceDecimals?: () => number;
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
	/** turbo's two speeds (0 off, 1 turbo, 2 super turbo); without it the turbo button is a plain on/off */
	turboLevel?: () => 0 | 1 | 2;
	sound: () => boolean;
	music: () => boolean;
	/** 0 to 1, for the menu's sliders (0 when switched off); without them the sliders work as on / off */
	soundVolume?: () => number;
	musicVolume?: () => number;
	bonuses: () => HudBonus[];
	/** multiplier of the bet the next spin costs (activate modes cost more) */
	spinCostMultiplier: () => number;
	history: () => HudRound[];
	/** watch a past round again (History). Only rounds marked replayable; nothing is sent to the RGS */
	replayRound?: (id: string) => void;
	capabilities: () => HudCapabilities;
	/** social casino: say "play" instead of "bet" */
	social?: () => boolean;

	// ---- actions ----
	spin: () => void;
	setBet: (amount: number) => void;
	startAutoplay: (options: HudAutoplayOptions) => void;
	stopAutoplay: () => void;
	setTurbo: (on: boolean) => void;
	setTurboLevel?: (level: 0 | 1 | 2) => void;
	setSound: (on: boolean) => void;
	setMusic: (on: boolean) => void;
	/** 0 switches it off */
	setSoundVolume?: (v: number) => void;
	setMusicVolume?: (v: number) => void;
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
	/** a family of symbols shown together in one full-width card, each in its own tile with its picture, its name and
	 *  what it's worth (from `pays` to `upTo` times the bet; just `pays` when it has one value). E.g. a game's coins */
	gallery?: HudPayTile[];
};

export type HudPayTile = { name: string; image: string; pays: number; upTo?: number; color?: string };

export type HudInfoBlock =
	/** `major`: a part's own title inside a long tab (bigger, with a rule above it) */
	| { type: 'heading'; text: string; major?: boolean }
	| { type: 'text'; text: string }
	/** a picture (e.g. a screenshot of a feature), with an optional caption under it */
	/** `socialSrc`: the same picture taken in social mode (no currency sign, social wording), shown there instead */
	| { type: 'image'; src: string; socialSrc?: string; alt: string; caption?: string; wide?: boolean }
	| { type: 'paytable'; symbols: HudPaySymbol[] }
	| { type: 'list'; items: string[] }
	/** a picture guide: each row a small picture (a button, a symbol), its name and what it does */
	| { type: 'guide'; items: HudGuideItem[] }
	/** the paylines: each line as the row it takes on each reel (0 = top), drawn as a small numbered board */
	| { type: 'lines'; rows: number; lines: number[][] };

/** one row of a picture guide; `socialSrc` as for an image block */
export type HudGuideItem = { src: string; socialSrc?: string; title: string; text: string };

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
	/** the game's own display font for the bonus menu's card titles (a font-family the game has loaded, e.g. the
	 *  lettering its win amounts use), so the menu reads as part of the game. Defaults to the HUD's font */
	titleFont?: string;
	/** the weight that font is drawn at (display fonts usually come in one weight); defaults to 400 with a titleFont */
	titleWeight?: number;
	/** makes that font larger or smaller (1 = as is): display fonts differ a lot in how big they look */
	titleScale?: number;
	/** how wide a capital of that font is, as a part of its size (default 0.82, a heavy sans; condensed fonts about 0.56):
	 *  long titles are sized by it so they never get cut off */
	titleWidth?: number;
	/** the BONUS button's colour; defaults to accent */
	tile?: string;
	/** lettering on that colour (a chosen autoplay chip); defaults to near-black */
	tileInk?: string;
	/** the bonus menu: its cards' colour, their edge, the button that switches a mode on, the button that buys a round */
	card?: string;
	edge?: string;
	on?: string;
	buy?: string;
	/** the game's own painted numerals for the bonus cards' badges, one picture per character, e.g. 'wild/num/{ch}.webp'.
	 *  Left out, badges are written in titleFont */
	digits?: string;
};
