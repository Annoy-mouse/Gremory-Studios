// Inheritance rules, used for every key at every depth:
//   - objects merge key by key
//   - arrays and plain values replace the inherited value
//   - null deletes the inherited key (e.g. "bonus": null drops the bonus mode)
//   - "$comment" keys are notes for people and are dropped
// Exception: a symbol's pay row (paytable.H1) and one gameType's padding (paddingReels.basegame)
// replace the inherited value whole. Merging them count by count would let a template edit change
// a game's pays without the game file showing it.

export const isAtomic = (path) => /^(paytable|paddingReels)\.[^.]+$/.test(path);

export const isPlainObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export function stripComments(value) {
	if (Array.isArray(value)) return value.map(stripComments);
	if (!isPlainObject(value)) return value;
	const out = {};
	for (const [k, v] of Object.entries(value)) if (k !== '$comment') out[k] = stripComments(v);
	return out;
}

export function deepMerge(base, over, path = '') {
	if (!isPlainObject(base) || !isPlainObject(over)) return structuredClone(over);
	const out = structuredClone(base);
	for (const [k, v] of Object.entries(over)) {
		const p = path ? `${path}.${k}` : k;
		if (v === null) delete out[k];
		else if (isPlainObject(v) && !isAtomic(p)) out[k] = deepMerge(isPlainObject(out[k]) ? out[k] : {}, v, p);
		else out[k] = structuredClone(v);
	}
	return out;
}

export function deepEqual(a, b) {
	if (a === b) return true;
	if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((x, i) => deepEqual(x, b[i]));
	if (isPlainObject(a) && isPlainObject(b)) {
		const ka = Object.keys(a);
		return ka.length === Object.keys(b).length && ka.every((k) => k in b && deepEqual(a[k], b[k]));
	}
	return false;
}
