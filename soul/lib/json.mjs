// JSON formatting for files people edit: tabs, and short arrays/objects kept on one line
// (a payline or a symbol's pays reads better as one row than as eight).
const MAX = 90;

function inline(v) {
	if (v === null || typeof v !== 'object') return JSON.stringify(v);
	if (Array.isArray(v)) return `[${v.map(inline).join(', ')}]`;
	const e = Object.entries(v);
	return e.length ? `{ ${e.map(([k, x]) => `${JSON.stringify(k)}: ${inline(x)}`).join(', ')} }` : '{}';
}

function render(v, depth) {
	if (v === null || typeof v !== 'object') return JSON.stringify(v);
	const flat = inline(v);
	const nested = Array.isArray(v) ? v.some((x) => x && typeof x === 'object') : Object.values(v).some((x) => x && typeof x === 'object' && !Array.isArray(x));
	if (depth > 0 && !nested && flat.length + depth * 4 <= MAX) return flat;
	const tabs = '\t'.repeat(depth);
	const inner = '\t'.repeat(depth + 1);
	const items = Array.isArray(v) ? v.map((x) => inner + render(x, depth + 1)) : Object.entries(v).map(([k, x]) => `${inner}${JSON.stringify(k)}: ${render(x, depth + 1)}`);
	return Array.isArray(v) ? `[\n${items.join(',\n')}\n${tabs}]` : `{\n${items.join(',\n')}\n${tabs}}`;
}

export const formatJson = (v) => `${render(v, 0)}\n`;
