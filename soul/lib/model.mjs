// Shared facts about a game definition: the keys it may use, and the shorthand expansions
// (pay ranges, row counts, padding strips from weights). Both the validator and the generator use these.

export const WIN_TYPES = ['lines', 'ways', 'cluster', 'scatter', 'other']; // math-sdk win_type values
export const REEL_MOTIONS = ['spinning', 'cascading']; // utils-slots createReelForSpinning / createReelForCascading

// Top-level keys a game file or template may use. Anything else is a typo and is rejected.
export const TOP_LEVEL_KEYS = {
	// authoring-only keys (soul's, not written to the engine config)
	$schema: 'editor schema link',
	$comment: 'note',
	extends: 'template or game this file inherits from',
	app: 'folder under apps/ that `build --install` writes into',
	winType: 'math-sdk win_type: lines | ways | cluster | scatter | other',
	reelMotion: 'spinning | cascading (which utils-slots reel the app uses)',
	wincap: 'math-sdk wincap: default max_win for every bet mode',
	socialSafe: 'check mode names and descriptions for stake.us social-mode terms (unset warns, true errors, false off)',
	released: 'the game is live: build refuses to change its output without --force (never inherited)',
	symbolOrder: 'order of symbols in the engine config (apps list paying symbols in this order)',
	// engine config keys (math-sdk make_fe_config / apps/<game>/src/game/config.ts)
	providerName: '',
	gameName: '',
	gameID: '',
	rtp: '',
	numReels: '',
	numRows: '',
	betModes: '',
	paylines: '',
	symbols: '',
	paytable: 'pays per symbol; written into symbols[SYM].paytable',
	paddingReels: '',
};

export const BET_MODE_KEYS = ['cost', 'feature', 'buyBonus', 'rtp', 'max_win', 'description', '$comment'];
export const SYMBOL_KEYS = ['special_properties', '$comment'];
// special_properties values seen in the sample apps and both Gremory games.
export const KNOWN_SPECIALS = ['wild', 'scatter', 'multiplier', 'prize'];

export const DEFAULT_STRIP_LENGTH = 60;

// Limits from stake-engine.com/docs (page named per rule).
export const STUDIO_MIN_RTP = 0.96; // math-verification: RTP band, every mode
export const STUDIO_MAX_RTP = 0.967;
export const MODE_MAX_LEN = 32; // math file format: BetMode name length
export const MAX_MODES = 20; // math file format + general requirements
export const MAX_COST_MULTIPLIER = 50000; // math-verification: critical test
export const MAX_PAYOUT_MULTIPLIER = 1000000; // math-verification: critical test
// FAQ "Does the 0.5% RTP variation rule apply to all game modes?": every mode, any mechanic,
// must be within 0.5% RTP of the base game.
export const RTP_SPREAD = 0.005;

// math file format: a mode name may only contain letters, digits, - and _
export const MODE_RE = /^[A-Za-z0-9_-]+$/;

// math-verification, non-critical tests: failing one does not block submission, but lowers the
// game's maximum exposure and bet cost (so the largest bet it will accept).
export const EXPOSURE_PAYOUT_MULTIPLIER = 100000;
export const EXPOSURE_COST_MULTIPLIER = 5000;

// jurisdiction-requirements, "Restricted Phrases": not allowed anywhere in social (stake.us) mode,
// and "game mode names must not contain restricted terms such as buy, bet or pay".
// In a mode name, a space in a phrase matches _ or -.
export const SOCIAL_RESTRICTED = [
	'at the cost of', 'be awarded to', 'bet', 'bets', 'betting', 'bonus buy', 'bought', 'buy',
	'buy bonus', 'cash', 'cost of', 'credit', 'currency', 'deposit', 'fund', 'gamble', 'money',
	'paid', 'paid out', 'pay', 'pay out', 'payer', 'pays', 'pays out', 'place your bets', 'purchase',
	'rebet', 'stake', 'total bet', 'wager', 'withdraw', 'win feature',
];

// general requirements: Engine games are strictly stateless.
export const FORBIDDEN_MODE_KEYS = [
	'jackpot', 'gamble', 'gambleFeature', 'continue', 'continuation',
	'cashout', 'earlyCashout', 'betAgain', 'repeatLast',
];

export const isPlaceholder = (v) => typeof v === 'string' && v.startsWith('<fill in');

/** numRows may be written as one number for a rectangular grid. */
export function rowsArray(def) {
	if (Array.isArray(def.numRows)) return def.numRows;
	if (Number.isInteger(def.numRows) && Number.isInteger(def.numReels)) return Array(def.numReels).fill(def.numRows);
	return null;
}

/**
 * Pays are written as { "3": 0.5, "13-36": 4 }. Returns [[count, pay], ...] in ascending count order,
 * or throws a message string for a bad key, a bad range or a count defined twice.
 */
export function expandPays(pays) {
	const out = new Map();
	for (const [key, pay] of Object.entries(pays)) {
		if (key === '$comment') continue;
		const m = /^(\d+)(?:-(\d+))?$/.exec(key);
		if (!m) throw `"${key}" is not a symbol count (use "5" or a range like "13-36")`;
		const lo = Number(m[1]);
		const hi = m[2] === undefined ? lo : Number(m[2]);
		if (hi < lo) throw `range "${key}" runs backwards`;
		for (let n = lo; n <= hi; n++) {
			if (out.has(n)) throw `count ${n} is defined twice (check overlapping ranges)`;
			out.set(n, pay);
		}
	}
	return [...out.entries()].sort((a, b) => a[0] - b[0]);
}

// mulberry32: a tiny seeded random generator, so generated padding strips are identical on every build.
function rng(seed) {
	let a = seed >>> 0;
	return () => {
		a = (a + 0x6d2b79f5) >>> 0;
		let t = a;
		t = Math.imul(t ^ (t >>> 15), t | 1);
		t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

/**
 * Padding strips from { weights, length, seed }: each reel gets `length` symbols in proportion to the
 * weights (every symbol with a weight above 0 appears at least once), shuffled with a fixed seed.
 * Padding is only what the reels show while spinning; the math decides the real boards.
 */
export function stripsFromWeights(spec, numReels) {
	const length = spec.length ?? DEFAULT_STRIP_LENGTH;
	const seed = spec.seed ?? 1;
	const entries = Object.entries(spec.weights).filter(([k, w]) => k !== '$comment' && w > 0);
	const total = entries.reduce((s, [, w]) => s + w, 0);
	if (length < entries.length) throw new Error(`strip length ${length} is shorter than the ${entries.length} weighted symbols`);
	// largest-remainder rounding to exactly `length`, at least 1 each
	const counts =entries.map(([sym, w]) => {
		const exact = (w / total) * length;
		return { sym, n: Math.max(1, Math.floor(exact)), frac: exact - Math.floor(exact) };
	});
	let sum = counts.reduce((s, c) => s + c.n, 0);
	const byFrac = [...counts].sort((a, b) => b.frac - a.frac || a.sym.localeCompare(b.sym));
	for (let i = 0; sum < length; i = (i + 1) % byFrac.length, sum++) byFrac[i].n++;
	const byCount = [...counts].sort((a, b) => b.n - a.n || a.sym.localeCompare(b.sym));
	for (let i = 0; sum > length; i = (i + 1) % byCount.length) {
		if (byCount[i].n > 1) {
			byCount[i].n--;
			sum--;
		}
	}
	const pool = counts.flatMap((c) => Array(c.n).fill(c.sym));
	return Array.from({ length: numReels }, (_, r) => {
		const strip = [...pool];
		const rand = rng(seed * 1000 + r);
		for (let i = strip.length - 1; i > 0; i--) {
			const j = Math.floor(rand() * (i + 1));
			[strip[i], strip[j]] = [strip[j], strip[i]];
		}
		return strip;
	});
}
