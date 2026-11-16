// Validation rules for a resolved game definition. Runs before every build; a build never writes
// anything while there are errors.
//
// Every finding has a stable code, the path of the offending value and a message saying how to fix it.
// Errors block the build. Warnings don't (unless --strict).
//
// Stake Engine's limits live in lib/model.mjs, each with the docs page it comes from. Where neither
// the docs nor the repository say what Stake Engine allows, the rule is a warning, not an invented
// hard limit.

import { deepEqual, isAtomic, isPlainObject, stripComments } from '../lib/merge.mjs';
import {
	BET_MODE_KEYS,
	FORBIDDEN_MODE_KEYS,
	KNOWN_SPECIALS,
	MAX_COST_MULTIPLIER,
	MAX_MODES,
	MAX_PAYOUT_MULTIPLIER,
	EXPOSURE_COST_MULTIPLIER,
	EXPOSURE_PAYOUT_MULTIPLIER,
	MODE_MAX_LEN,
	MODE_RE,
	REEL_MOTIONS,
	RTP_SPREAD,
	SOCIAL_RESTRICTED,
	STUDIO_MAX_RTP,
	STUDIO_MIN_RTP,
	SYMBOL_KEYS,
	TOP_LEVEL_KEYS,
	WIN_TYPES,
	expandPays,
	isPlaceholder,
	rowsArray,
} from '../lib/model.mjs';
// values in messages appear as people type them: RTP as 96.4%, multipliers as 30x
import { formatMultiplier as x, formatPercent as pct } from '../lib/units.mjs';

const NAME_RE = /^[A-Za-z][A-Za-z0-9_]*$/; // symbols become TypeScript keys (type SymbolName)
const GAME_ID_RE = /^[A-Za-z0-9_]+$/; // math-sdk uses game_id as a folder name under games/
const APP_RE = /^[a-z0-9][a-z0-9_-]*$/;

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isInt = (v) => Number.isInteger(v);
const show = (v) => JSON.stringify(v);

export function validate(game) {
	const d = game.resolved;
	const errors = [];
	const warnings = [];
	const E = (code, path, message) => errors.push({ code, path, message });
	const W = (code, path, message) => warnings.push({ code, path, message });

	// --- unfinished scaffold values -------------------------------------------------------------
	(function walk(v, path) {
		if (isPlaceholder(v)) E('E_PLACEHOLDER', path, `still a placeholder: ${v}`);
		else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`));
		else if (isPlainObject(v)) for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k);
	})(d, '');
	const placeholderPaths = new Set(errors.map((e) => e.path));
	const ready = (path) => !placeholderPaths.has(path);

	// --- top level ------------------------------------------------------------------------------
	for (const k of Object.keys(d))
		if (!(k in TOP_LEVEL_KEYS)) E('E_UNKNOWN_KEY', k, `unknown key "${k}" (typo?). Allowed: ${Object.keys(TOP_LEVEL_KEYS).join(', ')}`);

	const required = ['providerName', 'gameName', 'gameID', 'rtp', 'wincap', 'winType', 'reelMotion', 'numReels', 'numRows', 'betModes', 'symbols', 'paytable', 'paddingReels'];
	for (const k of required)
		if (d[k] === undefined)
			E('E_REQUIRED', k, game.notInherited?.includes(k) ? `"${k}" must be set in games/${game.name}.json itself; it is never inherited from ${game.chain[0]}` : `missing required field "${k}"`);

	for (const k of ['socialSafe', 'released'])
		if (d[k] !== undefined && typeof d[k] !== 'boolean') E('E_TYPE', k, `"${k}" must be true or false`);

	for (const k of ['providerName', 'gameName'])
		if (d[k] !== undefined && ready(k) && (typeof d[k] !== 'string' || !d[k].trim())) E('E_TYPE', k, `"${k}" must be a non-empty string`);
	if (d.gameID !== undefined && ready('gameID') && (typeof d.gameID !== 'string' || !GAME_ID_RE.test(d.gameID)))
		E('E_FORMAT', 'gameID', `gameID ${show(d.gameID)} must be letters, digits and _ only (it is the math-sdk game_id)`);
	if (d.app !== undefined && (typeof d.app !== 'string' || !APP_RE.test(d.app)))
		E('E_FORMAT', 'app', `app ${show(d.app)} must be a folder name under apps/ (lowercase, digits, - and _)`);

	if (d.rtp !== undefined && ready('rtp')) {
		if (!isNum(d.rtp) || d.rtp <= 0 || d.rtp > 1) E('E_RANGE', 'rtp', `rtp ${pct(d.rtp)} must be above 0% and at most 100% (e.g. 96.7%, stored as 0.967)`);
		// math-verification critical test: every mode's RTP must sit between 96.0% and 96.7%.
		// soul sees the declared target, not the RTP the math produces; a target outside the band fails.
		else if (d.rtp < STUDIO_MIN_RTP || d.rtp > STUDIO_MAX_RTP)
			E('E_RTP_BAND', 'rtp', `declared rtp ${pct(d.rtp)} is outside Stake's ${pct(STUDIO_MIN_RTP)}–${pct(STUDIO_MAX_RTP)} band (a critical test: submission is blocked)`);
	}
	if (d.wincap !== undefined && ready('wincap') && (!isNum(d.wincap) || d.wincap <= 0))
		E('E_RANGE', 'wincap', `wincap ${x(d.wincap)} must be a positive multiplier of the bet`);
	// math-verification critical test: no mode's max win above 1,000,000x; wincap is every mode's default
	else if (isNum(d.wincap) && d.wincap > MAX_PAYOUT_MULTIPLIER)
		E('E_WINCAP_CEILING', 'wincap', `wincap ${d.wincap}x is above Stake's ${MAX_PAYOUT_MULTIPLIER}x ceiling (it is every mode's default max_win)`);
	if (d.winType !== undefined && !WIN_TYPES.includes(d.winType))
		E('E_ENUM', 'winType', `winType ${show(d.winType)} must be one of ${WIN_TYPES.join(', ')}`);
	if (d.reelMotion !== undefined && !REEL_MOTIONS.includes(d.reelMotion))
		E('E_ENUM', 'reelMotion', `reelMotion ${show(d.reelMotion)} must be one of ${REEL_MOTIONS.join(', ')}`);

	// --- grid -----------------------------------------------------------------------------------
	let rows = null;
	if (d.numReels !== undefined && (!isInt(d.numReels) || d.numReels < 1)) E('E_GRID', 'numReels', `numReels ${show(d.numReels)} must be a whole number of at least 1`);
	else if (d.numRows !== undefined) {
		if (Array.isArray(d.numRows)) {
			if (d.numRows.length !== d.numReels)
				E('E_GRID', 'numRows', `numRows lists ${d.numRows.length} reels but numReels is ${d.numReels}`);
			else if (!d.numRows.every((r) => isInt(r) && r >= 1)) E('E_GRID', 'numRows', 'every numRows entry must be a whole number of at least 1');
			else rows = d.numRows;
		} else if (!isInt(d.numRows) || d.numRows < 1) E('E_GRID', 'numRows', `numRows ${show(d.numRows)} must be a whole number, or one per reel`);
		else rows = rowsArray(d);
	}
	const cells = rows ? rows.reduce((s, r) => s + r, 0) : null;

	// --- symbols --------------------------------------------------------------------------------
	const symbols = isPlainObject(d.symbols) ? d.symbols : {};
	if (d.symbols !== undefined && !isPlainObject(d.symbols)) E('E_TYPE', 'symbols', 'symbols must be an object: { "H1": {}, "W": { "special_properties": ["wild"] } }');
	else if (d.symbols !== undefined && Object.keys(symbols).length === 0) E('E_REQUIRED', 'symbols', 'a game needs at least one symbol');
	const defined = new Set(Object.keys(symbols));
	for (const [sym, def] of Object.entries(symbols)) {
		const p = `symbols.${sym}`;
		if (!NAME_RE.test(sym)) E('E_FORMAT', p, `symbol name "${sym}" must start with a letter and use only letters, digits and _`);
		if (!isPlainObject(def)) {
			E('E_TYPE', p, `symbol ${sym} must be an object ({} for a plain paying symbol)`);
			continue;
		}
		for (const k of Object.keys(def))
			if (!SYMBOL_KEYS.includes(k))
				E('E_UNKNOWN_KEY', `${p}.${k}`, k === 'paytable' ? `put ${sym}'s pays in the top-level "paytable" object, not inside the symbol` : `unknown symbol key "${k}"; allowed: special_properties`);
		if (def.special_properties !== undefined) {
			if (!Array.isArray(def.special_properties) || !def.special_properties.every((s) => typeof s === 'string'))
				E('E_TYPE', `${p}.special_properties`, 'special_properties must be a list of strings');
			else
				for (const s of def.special_properties)
					if (!KNOWN_SPECIALS.includes(s))
						W('W_UNKNOWN_SPECIAL', `${p}.special_properties`, `"${s}" is not a special property used anywhere in the repo (${KNOWN_SPECIALS.join(', ')})`);
		}
	}

	if (d.symbolOrder !== undefined) {
		if (!Array.isArray(d.symbolOrder) || !d.symbolOrder.every((s) => typeof s === 'string'))
			E('E_TYPE', 'symbolOrder', 'symbolOrder must be a list of symbol names');
		else {
			const seen = new Set();
			d.symbolOrder.forEach((s, i) => {
				if (!defined.has(s)) E('E_DANGLING_SYMBOL', `symbolOrder[${i}]`, `symbolOrder lists "${s}", which is not in symbols`);
				if (seen.has(s)) E('E_FORMAT', `symbolOrder[${i}]`, `"${s}" is listed twice`);
				seen.add(s);
			});
			const missing = [...defined].filter((s) => !seen.has(s));
			if (missing.length) E('E_REQUIRED', 'symbolOrder', `symbolOrder must list every symbol; missing: ${missing.join(', ')}`);
		}
	}

	// --- paytable -------------------------------------------------------------------------------
	const paytable = isPlainObject(d.paytable) ? d.paytable : {};
	if (d.paytable !== undefined && !isPlainObject(d.paytable)) E('E_TYPE', 'paytable', 'paytable must be an object: { "H1": { "3": 5, "4": 10, "5": 20 } }');
	for (const [sym, pays] of Object.entries(paytable)) {
		const p = `paytable.${sym}`;
		if (!defined.has(sym)) {
			E('E_PAYTABLE_UNDEFINED_SYMBOL', p, `paytable has pays for "${sym}", which is not in symbols${d.symbols && sym in (game.parent.symbols || {}) ? ' (it was removed with null: remove its paytable entry too)' : ''}`);
			continue;
		}
		if (!isPlainObject(pays)) {
			E('E_TYPE', p, `pays for ${sym} must be an object of count → pay, e.g. { "3": 0.5, "4": 1 }`);
			continue;
		}
		let expanded;
		try {
			expanded = expandPays(pays);
		} catch (msg) {
			E('E_PAYTABLE_COUNT', p, String(msg));
			continue;
		}
		if (expanded.length === 0) E('E_PAYTABLE_COUNT', p, `${sym} has an empty paytable; remove the entry (null) if it pays nothing`);
		for (const [n, pay] of expanded) {
			if (n < 1) E('E_PAYTABLE_COUNT', `${p}.${n}`, 'a symbol count must be at least 1');
			if (!isNum(pay) || pay < 0) E('E_TYPE', `${p}.${n}`, `pay ${x(pay)} must be a multiplier of at least 0x`);
		}
		const maxCount = d.winType === 'lines' || d.winType === 'ways' ? d.numReels : cells;
		const over = expanded.filter(([n]) => isInt(maxCount) && n > maxCount).map(([n]) => n);
		if (over.length)
			W('W_PAYTABLE_UNREACHABLE', p, `pays for ${over[0]}${over.length > 1 ? `–${over.at(-1)}` : ''} of a kind can never happen: at most ${maxCount} with ${d.winType} on this grid`);
	}
	for (const [sym, def] of Object.entries(symbols))
		if (!(sym in paytable) && !(isPlainObject(def) && Array.isArray(def.special_properties) && def.special_properties.length))
			W('W_SYMBOL_NO_ROLE', `symbols.${sym}`, `${sym} has no pays and no special_properties, so it can never matter`);

	// --- paylines -------------------------------------------------------------------------------
	if (d.winType === 'lines' && d.paylines === undefined) E('E_PAYLINES_MISSING', 'paylines', 'winType "lines" needs paylines');
	if (d.paylines !== undefined && d.winType !== undefined && d.winType !== 'lines')
		E('E_PAYLINES_WINTYPE', 'paylines', `paylines only apply to winType "lines" (this game is "${d.winType}"); set "paylines": null to drop inherited ones`);
	if (d.paylines !== undefined) {
		if (!isPlainObject(d.paylines) || Object.keys(d.paylines).length === 0) E('E_TYPE', 'paylines', 'paylines must be an object of id → row per reel, e.g. { "1": [1,1,1,1,1] }');
		else {
			const seenLines = new Map();
			for (const [id, line] of Object.entries(d.paylines)) {
				const p = `paylines.${id}`;
				if (!Array.isArray(line) || !line.every(isInt)) {
					E('E_TYPE', p, `payline ${id} must be a list of row numbers, one per reel`);
					continue;
				}
				if (isInt(d.numReels) && line.length > d.numReels)
					E('E_PAYLINE_LENGTH', p, `payline ${id} has ${line.length} positions but there are only ${d.numReels} reels`);
				else if (isInt(d.numReels) && line.length < d.numReels)
					E('E_PAYLINE_LENGTH', p, `payline ${id} has ${line.length} positions; it needs one per reel (${d.numReels})`);
				if (rows)
					line.forEach((row, reel) => {
						if (reel < rows.length && (row < 0 || row >= rows[reel]))
							E('E_PAYLINE_ROW', `${p}[${reel}]`, `payline ${id} uses row ${row} on reel ${reel + 1}, which has rows 0–${rows[reel] - 1}`);
					});
				const key = line.join(',');
				if (seenLines.has(key)) W('W_PAYLINE_DUPLICATE', p, `payline ${id} is the same as payline ${seenLines.get(key)}`);
				else seenLines.set(key, id);
			}
		}
	}

	// --- bet modes ------------------------------------------------------------------------------
	const modes = isPlainObject(d.betModes) ? d.betModes : null;
	if (d.betModes !== undefined && !modes) E('E_TYPE', 'betModes', 'betModes must be an object of mode name → settings');
	if (modes) {
		if (Object.keys(modes).length === 0) E('E_BETMODE_NONE', 'betModes', 'a game needs at least the base bet mode');
		// math file format + general requirements: at most 20 modes
		else if (Object.keys(modes).length > MAX_MODES)
			E('E_BETMODE_COUNT', 'betModes', `${Object.keys(modes).length} bet modes; the limit is ${MAX_MODES}`);
		const folded = new Map();
		for (const [name, m] of Object.entries(modes)) {
			const p = `betModes.${name}`;
			if (!MODE_RE.test(name)) E('E_BETMODE_NAME', p, `mode name "${name}" must be letters, digits and _ only (it is the math-sdk BetMode name)`);
			else if (name !== name.toLowerCase()) W('W_BETMODE_NAME', p, `mode names are lowercase in every game in the repo; the frontend upper-cases them itself`);
			if (MODE_RE.test(name) && name.length > MODE_MAX_LEN)
				E('E_BETMODE_NAME_LEN', p, `mode name "${name}" is ${name.length} characters; the limit is ${MODE_MAX_LEN}`);
			const f = name.toUpperCase();
			if (folded.has(f)) E('E_BETMODE_NAME', p, `"${name}" and "${folded.get(f)}" are the same mode to the frontend, which upper-cases mode names`);
			folded.set(f, name);
			if (!isPlainObject(m)) {
				E('E_TYPE', p, `bet mode ${name} must be an object`);
				continue;
			}
			for (const k of Object.keys(m)) if (!BET_MODE_KEYS.includes(k) && !FORBIDDEN_MODE_KEYS.includes(k)) E('E_UNKNOWN_KEY', `${p}.${k}`, `unknown bet mode key "${k}"; allowed: ${BET_MODE_KEYS.filter((x) => x[0] !== '$').join(', ')}`);
			if (m.cost === undefined) E('E_REQUIRED', `${p}.cost`, `bet mode ${name} needs a cost (x base bet)`);
			// math file format: cost must be >= 1
			else if (ready(`${p}.cost`) && (!isNum(m.cost) || m.cost < 1)) E('E_BETMODE_COST', `${p}.cost`, `cost ${x(m.cost)} must be at least 1x the base bet`);
			// math-verification: no mode's cost multiplier may exceed 50,000x
			else if (isNum(m.cost) && m.cost > MAX_COST_MULTIPLIER) E('E_BETMODE_COST_MAX', `${p}.cost`, `cost ${m.cost}x is above the documented ${MAX_COST_MULTIPLIER}x limit`);
			for (const k of ['feature', 'buyBonus']) {
				if (m[k] === undefined) E('E_REQUIRED', `${p}.${k}`, `bet mode ${name} needs "${k}": true or false`);
				else if (typeof m[k] !== 'boolean') E('E_TYPE', `${p}.${k}`, `"${k}" must be true or false`);
			}
			if (m.rtp !== undefined && ready(`${p}.rtp`)) {
				if (!isNum(m.rtp) || m.rtp <= 0 || m.rtp > 1) E('E_BETMODE_RTP', `${p}.rtp`, `rtp ${pct(m.rtp)} must be above 0% and at most 100%`);
				// math-verification: every mode's RTP must sit between 96.0% and 96.7%. Modes may differ
				// from each other, within 0.5% of base (checked below, E_BETMODE_RTP_SPREAD). This is a
				// declared value, not the real RTP (expected payout / cost), which soul cannot see.
				else if (m.rtp < STUDIO_MIN_RTP || m.rtp > STUDIO_MAX_RTP)
					E('E_BETMODE_RTP_BAND', `${p}.rtp`, `declared rtp ${pct(m.rtp)} is outside Stake's ${pct(STUDIO_MIN_RTP)}–${pct(STUDIO_MAX_RTP)} band (a critical test: submission is blocked)`);
			}
			if (m.max_win !== undefined && ready(`${p}.max_win`)) {
				if (!isNum(m.max_win) || m.max_win <= 0) E('E_BETMODE_MAXWIN', `${p}.max_win`, `max_win ${x(m.max_win)} must be a positive multiplier of the bet`);
				// math-verification: no mode's maximum win may exceed 1,000,000x.
				else if (m.max_win > MAX_PAYOUT_MULTIPLIER)
					E('E_BETMODE_MAXWIN_CEILING', `${p}.max_win`, `max_win ${m.max_win}x is above the documented ${MAX_PAYOUT_MULTIPLIER}x ceiling`);
				// still worth a warning above the game's own wincap, but that is not the rule
				else if (isNum(d.wincap) && m.max_win > d.wincap) W('W_BETMODE_MAXWIN', `${p}.max_win`, `max_win ${x(m.max_win)} is above the game's wincap ${x(d.wincap)}`);
			}
			// math-verification, non-critical tests: allowed, but each failed class lowers the game's
			// maximum exposure and bet cost. A mode without its own max_win uses the game's wincap.
			{
				const maxWin = isNum(m.max_win) ? m.max_win : d.wincap;
				if (isNum(maxWin) && maxWin > EXPOSURE_PAYOUT_MULTIPLIER && maxWin <= MAX_PAYOUT_MULTIPLIER)
					W('W_BETMODE_MAXWIN_EXPOSURE', `${p}.max_win`, `${name} can win ${maxWin}x, above Stake's ${EXPOSURE_PAYOUT_MULTIPLIER}x non-critical limit: allowed, but it lowers the game's maximum exposure and bet size`);
				if (isNum(m.cost) && m.cost > EXPOSURE_COST_MULTIPLIER && m.cost <= MAX_COST_MULTIPLIER)
					W('W_BETMODE_COST_EXPOSURE', `${p}.cost`, `${name} costs ${m.cost}x, above Stake's ${EXPOSURE_COST_MULTIPLIER}x non-critical limit: allowed, but it lowers the game's maximum bet cost`);
			}
			if (m.description !== undefined && typeof m.description !== 'string') E('E_TYPE', `${p}.description`, 'description must be a string');
			// The docs never forbid a mode being both a persistent feature and a one-off buy, and
			// math-sdk keeps is_feature and is_buybonus separate; every example sets at most one.
			if (m.feature === true && m.buyBonus === true)
				W('W_BETMODE_FEATURE_AND_BUY', p, `${name} is both a feature mode and a bonus buy; every mode in the repo is at most one of these`);
			if (m.buyBonus === true && isNum(m.cost) && m.cost <= 1)
				W('W_BETMODE_CHEAP_BUY', `${p}.cost`, `${name} is a bonus buy costing ${m.cost}x, no more than a base spin`);
			// general requirements: Engine games are strictly stateless
			for (const k of Object.keys(m))
				if (FORBIDDEN_MODE_KEYS.includes(k))
					E('E_STATELESS', `${p}.${k}`, `"${k}" makes the game stateful; Engine games must be stateless (no jackpots, gamble features, continuation or early cashout)`);
			// jurisdiction-requirements: mode names must not contain restricted terms, and must match in
			// the game, the replay window and the math files. Every game is considered for stake.us, so
			// this runs unless the game opts out ("socialSafe": false); "socialSafe": true makes it an error.
			if (d.socialSafe !== false)
				for (const term of SOCIAL_RESTRICTED) {
					const words = term.split(' ').join('[_-]');
					if (new RegExp(`(^|[_-])${words}($|[_-])`, 'i').test(name)) {
						const msg = `mode name "${name}" contains "${term}", restricted in social (stake.us) mode; rename the mode in the math too, since names must match everywhere`;
						if (d.socialSafe === true) E('E_SOCIAL_NAME', p, msg);
						else W('W_SOCIAL_NAME', p, `${msg} (set "socialSafe": false if the game is stake.com only)`);
						break;
					}
				}
			// jurisdiction-requirements, "Restricted Phrases": not allowed anywhere in social mode, so the
			// mode's description (frontend text) gets the same check, with the same three states.
			// Prose: a term matches as whole words, and a phrase across spaces.
			if (d.socialSafe !== false && typeof m.description === 'string')
				for (const term of SOCIAL_RESTRICTED) {
					const words = term.split(' ').join('\\s+');
					if (new RegExp(`\\b${words}\\b`, 'i').test(m.description)) {
						const msg = `${name}'s description contains "${term}", restricted in social (stake.us) mode: "${m.description}"`;
						if (d.socialSafe === true) E('E_SOCIAL_DESCRIPTION', `${p}.description`, msg);
						else W('W_SOCIAL_DESCRIPTION', `${p}.description`, `${msg} (set "socialSafe": false if the game is stake.com only)`);
						break;
					}
				}
		}
		const base = modes.base;
		if (!base) E('E_BETMODE_NO_BASE', 'betModes', 'there is no "base" bet mode (every game in the repo has one; it is the normal 1x spin)');
		else if (isPlainObject(base)) {
			if (isNum(base.cost) && base.cost !== 1) E('E_BETMODE_BASE_COST', 'betModes.base.cost', `the base mode costs ${base.cost}x; it must cost 1 (every other cost is a multiple of it)`);
			if (base.buyBonus === true) E('E_BETMODE_BASE_BUY', 'betModes.base.buyBonus', 'the base mode cannot be a bonus buy');
			// FAQ: "All game modes must fall within a 0.5% RTP variation of the base game", whatever the mechanic.
			// A mode without its own rtp uses the game rtp, as the build does.
			const rtpOf = (m) => (isNum(m.rtp) ? m.rtp : d.rtp);
			const validRtp = (r) => isNum(r) && r > 0 && r <= 1;
			const baseRtp = rtpOf(base);
			if (validRtp(baseRtp))
				for (const [name, m] of Object.entries(modes)) {
					if (name === 'base' || !isPlainObject(m) || !validRtp(rtpOf(m))) continue;
					const gap = Math.abs(rtpOf(m) - baseRtp);
					if (gap > RTP_SPREAD + 1e-9)
						E('E_BETMODE_RTP_SPREAD', `betModes.${name}.rtp`, `${name} rtp ${pct(rtpOf(m))} is ${(gap * 100).toFixed(2)} points from the base game's ${pct(baseRtp)}; every mode must be within ${(RTP_SPREAD * 100).toFixed(1)} points`);
				}
		}
	}

	// --- padding reels --------------------------------------------------------------------------
	const pad = d.paddingReels;
	if (pad !== undefined && !isPlainObject(pad)) E('E_TYPE', 'paddingReels', 'paddingReels must be an object of gameType → strips');
	else if (pad !== undefined) {
		if (!('basegame' in pad))
			E('E_PADDING', 'paddingReels', 'paddingReels has no "basegame" entry (the math-sdk basegame_type, which every game in the repo uses)');
		for (const [gt, v] of Object.entries(pad)) {
			const p = `paddingReels.${gt}`;
			if (v === '') {
				if (d.reelMotion === 'spinning')
					E('E_PADDING', p, `spinning reels need padding strips for "${gt}"; "" only works with reelMotion "cascading" (createReelForCascading ignores padding)`);
			} else if (Array.isArray(v)) {
				if (isInt(d.numReels) && v.length !== d.numReels) E('E_PADDING', p, `${v.length} strips for ${d.numReels} reels; give one strip per reel`);
				v.forEach((strip, r) => {
					if (!Array.isArray(strip) || strip.length === 0) {
						E('E_PADDING', `${p}[${r}]`, 'each strip must be a non-empty list of symbol names');
						return;
					}
					strip.forEach((s, i) => {
						if (!defined.has(s)) E('E_DANGLING_SYMBOL', `${p}[${r}][${i}]`, `padding strip uses "${s}", which is not in symbols`);
					});
					if (rows && rows[r] !== undefined && strip.length < rows[r])
						W('W_PADDING_SHORT', `${p}[${r}]`, `strip has ${strip.length} symbols, fewer than the ${rows[r]} rows it fills`);
				});
			} else if (isPlainObject(v)) {
				for (const k of Object.keys(v)) if (!['weights', 'length', 'seed', '$comment'].includes(k)) E('E_UNKNOWN_KEY', `${p}.${k}`, `unknown padding key "${k}"; allowed: weights, length, seed`);
				if (!isPlainObject(v.weights) || Object.keys(v.weights).length === 0) {
					E('E_PADDING', `${p}.weights`, 'generated padding needs "weights": { "H1": 4, "L1": 11, ... }');
					continue;
				}
				let positive = 0;
				for (const [s, w] of Object.entries(v.weights)) {
					if (s === '$comment') continue;
					if (!defined.has(s)) E('E_DANGLING_SYMBOL', `${p}.weights.${s}`, `padding weight for "${s}", which is not in symbols`);
					if (!isNum(w) || w < 0) E('E_TYPE', `${p}.weights.${s}`, `weight ${show(w)} must be a number of at least 0`);
					else if (w > 0) positive++;
				}
				if (positive === 0) E('E_PADDING', `${p}.weights`, 'at least one weight must be above 0');
				const len = v.length ?? 60;
				if (!isInt(len) || len < 1) E('E_TYPE', `${p}.length`, 'length must be a whole number of at least 1');
				else if (len < positive) E('E_PADDING', `${p}.length`, `length ${len} cannot fit all ${positive} weighted symbols once`);
				if (v.seed !== undefined && !isInt(v.seed)) E('E_TYPE', `${p}.seed`, 'seed must be a whole number');
			} else E('E_TYPE', p, 'each gameType needs "" (cascading only), a list of strips, or { "weights": {...} }');
		}
	}

	// --- the game file should hold only differences ---------------------------------------------
	(function redundant(own, parent, path) {
		for (const [k, v] of Object.entries(own)) {
			if (k === '$comment') continue;
			const p = path ? `${path}.${k}` : k;
			if (v === null) {
				if (!isPlainObject(parent) || !(k in parent)) W('W_REDUNDANT', p, `deletes "${k}" with null, but nothing by that name is inherited`);
			} else if (isPlainObject(parent) && k in parent) {
				if (deepEqual(stripComments(v), parent[k]))
					W('W_REDUNDANT', p, `restates the inherited value (from ${game.chain[0] ?? 'the template'}); delete it from games/${game.name}.json`);
				else if (isPlainObject(v) && isPlainObject(parent[k]) && !isAtomic(p)) redundant(v, parent[k], p);
			}
		}
	})(game.own, game.parent, '');

	return { errors, warnings };
}

/** Checks across games: two games may not share a gameID or install into the same app. */
export function validateAcross(games) {
	const errors = [];
	for (const key of ['gameID', 'app']) {
		const seen = new Map();
		for (const g of games) {
			const v = g.resolved[key];
			if (typeof v !== 'string' || isPlaceholder(v)) continue;
			if (seen.has(v)) errors.push({ game: g.name, code: key === 'gameID' ? 'E_DUPLICATE_GAMEID' : 'E_DUPLICATE_APP', path: key, message: `${key} "${v}" is also used by games/${seen.get(v)}.json` });
			else seen.set(v, g.name);
		}
	}
	return errors;
}
