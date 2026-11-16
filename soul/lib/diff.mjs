// Compares two engine configs field by field, ignoring formatting and ordering differences
// (symbols as a list or an object, paytable order, 1 vs 1.0, paylines keyed 1 or "1").
//
// Padding strip *contents* are compared only with { strict: true }: the math SDK writes its own
// strips, so by default only their shape (gameTypes, number of strips) has to agree.
import { isPlainObject } from './merge.mjs';
import { sha256 } from './emit.mjs';

function normalise(cfg) {
	const symbols = {};
	const rawSymbols = Array.isArray(cfg.symbols) ? Object.assign({}, ...cfg.symbols) : cfg.symbols || {};
	for (const [s, def] of Object.entries(rawSymbols)) {
		const pays = {};
		for (const entry of def?.paytable || []) for (const [n, v] of Object.entries(entry)) pays[n] = v;
		symbols[s] = { paytable: def?.paytable ? pays : null, special_properties: [...(def?.special_properties || [])].sort() };
	}
	const padding = {};
	for (const [gt, v] of Object.entries(cfg.paddingReels || {}))
		padding[gt] = Array.isArray(v)
			? { strips: v.length, lengths: v.map((s) => (Array.isArray(s) ? s.length : 0)), content: sha256(JSON.stringify(v.map((s) => (Array.isArray(s) ? s.map((x) => (isPlainObject(x) ? x.name : x)) : s)))) }
			: { none: v };
	const paylines = cfg.paylines ? Object.fromEntries(Object.entries(cfg.paylines).map(([k, v]) => [String(k), v])) : undefined;
	return { ...cfg, symbols, paddingReels: padding, paylines };
}

const fmt = (v) => (v === undefined ? '(absent)' : JSON.stringify(v));

// order = true for an app's config.ts; false for math-sdk config_fe output (see the notes below).
export function diffConfigs(ours, theirs, { strict = false, order = true } = {}) {
	const a = normalise(ours);
	const b = normalise(theirs);
	const out = [];
	const add = (path, x, y) => out.push({ path, ours: fmt(x), theirs: fmt(y) });

	for (const k of ['providerName', 'gameName', 'gameID', 'rtp', 'numReels'])
		if (a[k] !== b[k]) add(k, a[k], b[k]);
	if (JSON.stringify(a.numRows) !== JSON.stringify(b.numRows)) add('numRows', a.numRows, b.numRows);

	const modes = new Set([...Object.keys(a.betModes || {}), ...Object.keys(b.betModes || {})]);
	for (const m of modes) {
		const x = a.betModes?.[m];
		const y = b.betModes?.[m];
		if (!x || !y) {
			add(`betModes.${m}`, x ? 'defined' : undefined, y ? 'defined' : undefined);
			continue;
		}
		for (const f of new Set([...Object.keys(x), ...Object.keys(y)])) if (x[f] !== y[f]) add(`betModes.${m}.${f}`, x[f], y[f]);
	}

	const lines = new Set([...Object.keys(a.paylines || {}), ...Object.keys(b.paylines || {})]);
	for (const id of lines)
		if (JSON.stringify(a.paylines?.[id]) !== JSON.stringify(b.paylines?.[id])) add(`paylines.${id}`, a.paylines?.[id], b.paylines?.[id]);

	// Order is observable in an app's config.ts (apps iterate these objects), so there it counts.
	// The math SDK's config_fe lists symbols in Python set order, which means nothing, so order=false there.
	const orderNotes = [];
	for (const k of ['betModes', 'symbols']) {
		const x = Object.keys(a[k] || {});
		const y = Object.keys(b[k] || {});
		if (x.length === y.length && x.join() !== y.join() && x.every((n) => y.includes(n))) {
			if (order) add(`${k} (order)`, x.join(' '), y.join(' '));
			else orderNotes.push(`${k} are listed in a different order (not compared for math-sdk output)`);
		}
	}

	const syms = new Set([...Object.keys(a.symbols), ...Object.keys(b.symbols)]);
	for (const s of syms) {
		const x = a.symbols[s];
		const y = b.symbols[s];
		if (!x || !y) {
			add(`symbols.${s}`, x ? 'defined' : undefined, y ? 'defined' : undefined);
			continue;
		}
		if (JSON.stringify(x.special_properties) !== JSON.stringify(y.special_properties))
			add(`symbols.${s}.special_properties`, x.special_properties, y.special_properties);
		if ((x.paytable === null) !== (y.paytable === null)) add(`symbols.${s}.paytable`, x.paytable, y.paytable);
		else if (x.paytable)
			for (const n of new Set([...Object.keys(x.paytable), ...Object.keys(y.paytable)]))
				if (x.paytable[n] !== y.paytable[n]) add(`symbols.${s}.paytable.${n}`, x.paytable[n], y.paytable[n]);
	}

	const gts = new Set([...Object.keys(a.paddingReels), ...Object.keys(b.paddingReels)]);
	const paddingNotes = [];
	for (const gt of gts) {
		const x = a.paddingReels[gt];
		const y = b.paddingReels[gt];
		const p = `paddingReels.${gt}`;
		if (!x || !y) {
			// math-sdk output with include_padding = False has no gameType keys; '' (no strips) matches that
			if (!order && (x?.none === '' || y?.none === '')) paddingNotes.push(`${p}: "" on one side, absent on the other (equivalent for math-sdk output: no strips)`);
			else add(p, x ? 'defined' : undefined, y ? 'defined' : undefined);
		} else if ('none' in x || 'none' in y) {
			if (JSON.stringify(x) !== JSON.stringify(y)) add(p, 'none' in x ? x.none : `${x.strips} strips`, 'none' in y ? y.none : `${y.strips} strips`);
		} else if (x.strips !== y.strips) add(`${p} (strips)`, x.strips, y.strips);
		else if (x.content !== y.content) {
			if (strict) add(`${p} (contents)`, `lengths ${x.lengths.join('/')}`, `lengths ${y.lengths.join('/')}`);
			else paddingNotes.push(`${p}: same shape, different symbols (expected: the math writes its own strips; use --strict to count this)`);
		}
	}
	return { differences: out, notes: [...orderNotes, ...paddingNotes] };
}
