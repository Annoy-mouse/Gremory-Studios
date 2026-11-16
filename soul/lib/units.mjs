// How values are typed and shown to people, whatever the game file stores.
//   RTP:          shown and typed as a percent (96.4%); stored as a fraction (0.964).
//   Multipliers:  cost, max_win, wincap and pays, shown and typed as 30x; stored as 30.
// Used by the validator's messages and by the soul UI (served to the browser as /units.js), so
// both always agree. No Node or DOM APIs here: it runs in both.

const trimZeros = (s) => s.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');

/** 0.964 → "96.4" (at least one decimal, at most four: 0.96 → "96.0", 0.96700012 → "96.7") */
export function percentNumber(fraction) {
	const s = trimZeros((fraction * 100).toFixed(4));
	return s.includes('.') ? s : `${s}.0`;
}

/** 0.964 → "96.4%"; anything that isn't a number is shown as JSON (so a bad value stays visible). */
export function formatPercent(fraction) {
	return typeof fraction === 'number' && Number.isFinite(fraction) ? `${percentNumber(fraction)}%` : JSON.stringify(fraction);
}

/** 30 → "30x"; 0.5 → "0.5x"; anything that isn't a number is shown as JSON. */
export function formatMultiplier(value) {
	return typeof value === 'number' && Number.isFinite(value) ? `${trimZeros(String(value))}x` : JSON.stringify(value);
}

const NUMBER_RE = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

/**
 * What someone typed into an RTP box → the stored fraction.
 * "96.4", "96.4%" or " 96.4 % " → 0.964. A fraction typed by habit ("0.964", any value up to 1) is
 * taken as already a fraction, so "0.964" is 96.4%, not 0.964%. Empty → undefined (inherit).
 * Text that isn't a number comes back unchanged, so the validator reports it instead of it being lost.
 */
export function parsePercent(text) {
	const t = String(text ?? '').trim().replace(/\s*%$/, '').trim();
	if (t === '') return undefined;
	if (!NUMBER_RE.test(t)) return String(text).trim();
	const n = Number(t);
	return n <= 1 ? n : Number((n / 100).toFixed(10));
}

/** What someone typed into a cost / max_win / wincap / pay box → the stored number. "30", "30x", "30 ×" → 30. */
export function parseMultiplier(text) {
	const t = String(text ?? '').trim().replace(/\s*[x×]$/i, '').trim();
	if (t === '') return undefined;
	if (!NUMBER_RE.test(t)) return String(text).trim();
	return Number(t);
}

/** The text an input box shows for a stored value (no unit: the box has its own "%" / "x" label). */
export const percentInput = (fraction) => (typeof fraction === 'number' && Number.isFinite(fraction) ? percentNumber(fraction) : fraction === undefined ? '' : String(fraction));
export const multiplierInput = (value) => (typeof value === 'number' && Number.isFinite(value) ? trimZeros(String(value)) : value === undefined ? '' : String(value));

/** Placeholder for an empty box: the inherited value in the same format, e.g. "96.0% (inherited)". */
export function inheritedPlaceholder(kind, value) {
	if (value === undefined) return '';
	const shown = kind === 'percent' ? formatPercent(value) : kind === 'multiplier' ? formatMultiplier(value) : typeof value === 'string' ? value : JSON.stringify(value);
	return `${shown} (inherited)`;
}

/** Which unit a game-file path is typed in: 'percent', 'multiplier' or null. */
export function unitOf(path) {
	if (path === 'rtp' || /^betModes\.[^.]+\.rtp$/.test(path)) return 'percent';
	if (path === 'wincap' || /^betModes\.[^.]+\.(cost|max_win)$/.test(path) || /^paytable\.[^.]+\.[^.]+$/.test(path)) return 'multiplier';
	return null;
}
