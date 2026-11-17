// soul ui: plain browser JavaScript, no dependencies. Every value shown comes from the local soul
// server (soul/ui/server.mjs); the page never builds config files itself.

import { formatMultiplier, inheritedPlaceholder, multiplierInput, parseMultiplier, parsePercent, percentInput } from './units.js';

const view = document.getElementById('view');

/**
 * One input for a value with a unit, used everywhere: RTP as a percent ("96.4" + "%"), multipliers
 * as "30" + "x". Typing converts to what the game file stores (0.964, 30); leaving the box shows the
 * stored value back in the standard form (so "0.964" becomes "96.4"). Empty = inherit, and the
 * placeholder shows the inherited value in the same format: "96.0% (inherited)".
 */
function unitInput(unit, value, inherited, onValue, attrs = {}) {
	const toText = unit === 'percent' ? percentInput : multiplierInput;
	const parse = unit === 'percent' ? parsePercent : parseMultiplier;
	const input = h('input', { type: 'text', inputmode: 'decimal', class: `num ${attrs.class || ''}`, value: toText(value), placeholder: inheritedPlaceholder(unit, inherited), title: attrs.title, disabled: attrs.disabled,
		oninput: (e) => onValue(parse(e.target.value)),
		onblur: (e) => {
			const v = parse(e.target.value);
			if (typeof v === 'number') e.target.value = toText(v);
		} });
	return h('span', { class: 'unit' }, input, h('span', { class: 'unit-label' }, unit === 'percent' ? '%' : 'x'));
}
const UNIT_KEYS = { rtp: 'percent', wincap: 'multiplier', cost: 'multiplier', max_win: 'multiplier' };

// --- tiny DOM helpers (no innerHTML: game data is always text) -------------------------------------
function h(tag, attrs = {}, ...kids) {
	const el = document.createElement(tag);
	for (const [k, v] of Object.entries(attrs || {})) {
		if (v === undefined || v === null || v === false) continue;
		if (k === 'class') el.className = v;
		else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v); // CSSOM: allowed by the page's CSP, unlike style=
		else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
		else if (k === 'value') el.value = v;
		else if (v === true) el.setAttribute(k, '');
		else el.setAttribute(k, v);
	}
	for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) el.append(kid instanceof Node ? kid : String(kid));
	return el;
}
const clear = (el, ...kids) => (el.replaceChildren(...kids.flat().filter(Boolean)), el);
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const show = (v) => (v === undefined ? '' : typeof v === 'string' ? v : JSON.stringify(v));

async function api(method, url, body) {
	const res = await fetch(url, {
		method,
		headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
		body: body === undefined ? undefined : JSON.stringify(body),
	});
	const data = await res.json().catch(() => ({ error: `HTTP ${res.status}` }));
	if (!res.ok) throw Object.assign(new Error(data.error || `HTTP ${res.status}`), { data, status: res.status });
	return data;
}

function debounce(fn, ms) {
	let t;
	return (...a) => {
		clearTimeout(t);
		t = setTimeout(() => fn(...a), ms);
	};
}

function findingsList(list, fix) {
	if (!list.length) return null;
	return h('ul', { class: 'findings' }, list.map((f) => h('li', { class: f.kind }, h('code', {}, f.code), ' ', f.path ? h('span', { class: 'muted' }, f.path, ': ') : '', f.message, fix ? fix(f) : null)));
}
const allFindings = (r) => [...(r.errors || []).map((f) => ({ ...f, kind: 'error' })), ...(r.warnings || []).map((f) => ({ ...f, kind: 'warning' }))];
const topKey = (p) => (p || '').split(/[.[]/)[0];

function errorBox(e) {
	return h('div', { class: 'notice error' }, e.message, e.data?.errors ? findingsList(allFindings({ errors: e.data.errors })) : null);
}

// --- router ----------------------------------------------------------------------------------------
let leaveGuard = null;
window.addEventListener('beforeunload', (e) => {
	if (leaveGuard?.()) e.preventDefault();
});
async function route() {
	const parts = location.hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
	leaveGuard = null;
	document.title = 'soul · Gremory Studios';
	for (const a of document.querySelectorAll('.top nav a')) a.toggleAttribute('aria-current', a.getAttribute('href') === (parts[0] === 'new' ? '#/new' : '#/') && (parts[0] === 'new' || !parts.length));
	for (const a of document.querySelectorAll('.top nav a[aria-current]')) a.setAttribute('aria-current', 'page');
	clear(view, h('p', { class: 'muted' }, 'Loading…'));
	try {
		if (!parts.length) return await gamesView();
		if (parts[0] === 'new') return await newView();
		if (parts[0] === 'game' && parts[1]) {
			if (parts[2] === 'diff') return await diffView(parts[1]);
			if (parts[2] === 'build') return await buildView(parts[1]);
			return await editorView(parts[1]);
		}
		clear(view, h('p', {}, 'Nothing here. ', h('a', { href: '#/' }, 'Back to the games')));
	} catch (e) {
		clear(view, errorBox(e));
	}
}
window.addEventListener('hashchange', route);

const gameNav = (name, here, heading) =>
	h('div', { class: 'row' },
		heading || h('h1', {}, name),
		h('span', { class: 'spacer' }),
		['edit', 'diff', 'build'].map((v) => (v === here ? h('strong', {}, { edit: 'Editor', diff: 'Compare', build: 'Build' }[v]) : h('a', { class: 'btn', href: `#/game/${name}${v === 'edit' ? '' : `/${v}`}` }, { edit: 'Editor', diff: 'Compare', build: 'Build' }[v]))),
	);

// --- 1. studio overview: every game, its board, its symbols and its bet modes on one stake line ------
const AXIS_MAX = 6; // log10 of 1,000,000x, Stake's max win ceiling
const at = (x) => Math.min(100, Math.max(0, (Math.log10(Math.max(1, x)) / AXIS_MAX) * 100));
const short = (x) => (x >= 1e6 ? `${x / 1e6}M` : x >= 1e3 ? `${x / 1e3}k` : String(x)).replace(/\.0+(?=[kM]|$)/, '') + 'x';
const mult = (x) => `${Number(x).toLocaleString('en-US', { maximumFractionDigits: 2 })}x`;
const pct = (r) => `${(r * 100).toFixed(r * 1000 % 1 ? 2 : 1)}%`;
const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const WIN_TYPE = { lines: 'paylines', ways: 'ways', cluster: 'cluster pays', scatter: 'pay anywhere', other: 'custom pays' };

function board(numRows, numReels) {
	const rows = Array.isArray(numRows) ? numRows : Array.from({ length: numReels }, () => numRows);
	const max = Math.max(...rows);
	const size = max > 10 ? 6 : max > 6 ? 8 : 10; // tall boards get smaller cells so every board fits
	const label = rows.every((r) => r === rows[0]) ? `${rows.length} × ${rows[0]}` : `${rows.length} reels: ${rows.join('-')}`;
	return h('div', {},
		h('div', { class: 'board', role: 'img', 'aria-label': `Board ${label}` },
			rows.map((n) => h('div', { class: 'reel' }, Array.from({ length: n }, () => h('span', { class: 'cell', style: { width: `${size}px`, height: `${size}px` } }))))),
		h('div', { class: 'board-caption' }, label));
}

function ladder(modes) {
	const ticks = [1, 10, 100, 1e3, 1e4, 1e5, 1e6];
	const lines = () => ticks.slice(1, -1).map((t) => h('span', { class: 'gridline', style: { left: `${at(t)}%` } }));
	return h('div', {},
		h('div', { class: 'ladder' },
			h('div', { class: 'ladder-axis' },
				h('span', { class: 'axis-pad' }),
				h('div', { class: 'axis', 'aria-hidden': 'true' }, ticks.map((t) => h('span', { style: { left: `${at(t)}%` } }, t === 1 ? '1x' : short(t).replace(/x$/, '')))),
				h('span', { class: 'axis-pad' })),
			modes.map((m) => [
				h('div', { class: 'mode-name' },
					h('strong', {}, m.name),
					h('span', { class: 'mode-kind' }, m.buyBonus ? h('span', { class: 'buy' }, 'Bonus buy') : m.name === 'base' ? 'Base game' : m.feature ? 'Feature bet' : 'Bet mode'),
					m.description && m.description.toLowerCase() !== 'base game' ? h('span', { class: 'mode-desc' }, m.description) : null),
				h('div', { class: 'track', role: 'img', 'aria-label': `${m.name}: costs ${mult(m.cost)}, pays up to ${mult(m.maxWin)}` },
					lines(),
					h('span', { class: 'reach', style: { left: `${at(m.cost)}%`, width: `${at(m.maxWin) - at(m.cost)}%` } }),
					h('span', { class: 'cap', style: { left: `${at(m.maxWin)}%` } }),
					h('span', { class: 'stake', style: { left: `${at(m.cost)}%` } })),
				h('div', { class: 'mode-nums' }, mult(m.cost), ' to ', h('span', { class: 'win' }, mult(m.maxWin)), h('div', {}, `RTP ${pct(m.rtp)}`)),
			])),
		h('div', { class: 'legend' }, h('span', {}, h('i', { class: 'l-stake' }), 'what the mode costs'), h('span', {}, h('i', { class: 'l-reach' }), 'how far it can pay (max win)'), h('span', {}, 'log scale, 1x to 1,000,000x')));
}

function gameRow(g) {
	const s = g.summary;
	const actions = h('div', { class: 'game-actions' },
		h('a', { class: 'btn primary', href: `#/game/${g.name}` }, 'Edit'),
		h('a', { class: 'btn', href: `#/game/${g.name}/diff` }, 'Compare'),
		h('a', { class: 'btn', href: `#/game/${g.name}/build` }, 'Build'),
		deleteGameButton(g.name, g.released, () => gamesView()));
	if (!s) return h('section', { class: 'game' }, h('div', { class: 'game-id' }, h('h2', { class: 'game-name' }, h('a', { href: `#/game/${g.name}` }, g.name)), actions), h('div', { class: 'game-broken bad-text' }, `${plural(g.errors, 'error')} in soul/games/${g.name}.json. Open it to see what to fix.`));
	const checkLine = g.errors
		? h('span', { class: 'bad-text' }, `${plural(g.errors, 'error')}: fix in the editor`)
		: g.check.ok ? h('span', { class: 'ok-text' }, 'Generated files match the game file') : h('span', { class: 'bad-text' }, 'Generated files are out of date: rebuild');
	return h('section', { class: 'game', 'aria-labelledby': `g-${g.name}` },
		h('div', { class: 'game-id' },
			h('div', {},
				h('h2', { class: 'game-name', id: `g-${g.name}` }, h('a', { href: `#/game/${g.name}` }, s.gameName), g.released ? h('span', { class: 'badge warn' }, 'released') : null),
				h('p', { class: 'game-facts' }, h('strong', {}, WIN_TYPE[s.winType] || s.winType), `, ${s.reelMotion}. Wincap `, h('strong', {}, mult(s.wincap)), `, RTP `, h('strong', {}, pct(s.rtp)), '.')),
			board(s.numRows, s.numReels),
			h('div', { class: 'symbols', 'aria-label': 'Symbols' }, s.symbols.map((y) => h('span', { class: `sym${y.special.length ? ' special' : ''}`, title: y.special.length ? y.special.join(', ') : `pays up to ${mult(y.topPay)}` }, y.name))),
			h('div', { class: 'status' },
				checkLine,
				g.warnings ? h('span', { class: 'warn-text' }, plural(g.warnings, 'warning')) : null,
				s.art ? h('span', {}, s.art.painted ? `${s.art.painted} of ${s.art.total} symbols painted` : 'No symbol art yet: placeholders in the game') : h('span', {}, g.app ? `apps/${g.app} is on its own branch` : 'No app yet'),
				s.sounds ? h('span', {}, `${plural(s.sounds.listed, 'sound')} in the sound list${s.sounds.generated ? `, ${s.sounds.generated} from ElevenLabs` : ''}`) : null,
				h('span', {}, s.socialSafe === true ? 'Checked for stake.us wording' : s.socialSafe === false ? 'stake.com only' : 'stake.us wording not enforced')),
			actions),
		h('div', { class: 'modes' }, ladder(s.modes)));
}

// --- deleting a game: inline confirmation, undoable (soul/.trash) ----------------------------------------
let lastDeleted = null; // { name, id } for the Games page's Undo
function deleteGameButton(name, released, after) {
	const box = h('span', { class: 'delete-box' });
	const ask = () => clear(box,
		h('span', { class: 'confirm' },
			released ? h('strong', { class: 'warn-text' }, `${name} is released. `) : null,
			`Delete ${name}? Its game file and build output move to soul/.trash; you can restore it. `,
			h('button', { class: 'small danger', type: 'button', onclick: go }, released ? 'Delete anyway' : 'Delete'),
			' ', h('button', { class: 'small', type: 'button', onclick: reset }, 'Cancel')));
	const reset = () => clear(box, h('button', { class: 'small danger', type: 'button', onclick: ask }, 'Delete game'));
	async function go() {
		try {
			const r = await api('DELETE', `/api/games/${name}`, { force: released });
			lastDeleted = { name, id: r.id };
			after?.();
		} catch (e) {
			clear(box, h('span', { class: 'bad-text' }, e.message, ' '), h('button', { class: 'small', type: 'button', onclick: reset }, 'OK'));
		}
	}
	reset();
	return box;
}

async function restoreGame(id) {
	await api('POST', '/api/trash/restore', { id });
	if (lastDeleted?.id === id) lastDeleted = null;
	gamesView();
}

// --- Claude panel (Games page): reads games and checks changes through the local server; it can only
// propose a change, which the person applies here. The conversation lives in this tab only.
const chat = { messages: [], turns: [], busy: false, status: null };

/** Claude's text as plain DOM: paragraphs, "- " lists, `code` and **bold**. No HTML is ever parsed. */
function richText(text) {
	const inline = (line) => line.split(/(`[^`]+`|\*\*[^*]+\*\*)/g).filter(Boolean).map((part) =>
		part.startsWith('`') && part.endsWith('`') ? h('code', {}, part.slice(1, -1)) : part.startsWith('**') && part.endsWith('**') ? h('strong', {}, part.slice(2, -2)) : part);
	return text.split(/\n{2,}/).map((block) => {
		const lines = block.split('\n');
		if (lines.every((l) => /^\s*[-*] /.test(l))) return h('ul', {}, lines.map((l) => h('li', {}, inline(l.replace(/^\s*[-*] /, '')))));
		return h('p', {}, lines.map((l, i) => [i ? h('br') : null, inline(l)]));
	});
}

const STEP_WORDS = { propose_delete: (i) => `Proposed deleting ${i.name}`, list_games: () => 'Looked at every game', show_game: (i) => `Read ${i.name}`, check_change: (i) => `Checked a change to ${i.name}`, propose_change: (i) => `Proposed a change to ${i.name}` };

function proposalCard(p) {
	const short = (v) => (v === null ? '(not set)' : v.length > 140 ? `${v.slice(0, 140)}…` : v);
	const status = h('span', { class: 'muted' });
	const apply = h('button', { class: 'small primary', onclick: async () => {
		apply.disabled = true;
		try {
			const r = await api('POST', '/api/claude/apply', { id: p.id, force: p.released });
			p.applied = true;
			if (r.deleted) {
				lastDeleted = { name: r.deleted, id: r.id };
				clear(status, h('span', { class: 'ok-text' }, `Deleted ${r.deleted} (in ${r.trash}).`));
			} else clear(status, h('span', { class: 'ok-text' }, `${r.created ? 'Created' : 'Saved'} ${r.saved}. `), h('a', { href: `#/game/${p.name}` }, 'Open in the editor'), '. Build it from its Build page.');
			apply.remove();
			chat.messages.push({ role: 'user', content: `(I applied proposal ${p.id} to ${p.name}.)` }, { role: 'assistant', content: 'Noted.' });
			refreshGames?.();
		} catch (e) {
			apply.disabled = false;
			clear(status, h('span', { class: 'bad-text' }, e.message));
		}
	} }, p.remove ? `Delete ${p.name}` : p.create ? `Create ${p.name}` : `Apply to ${p.name}`);
	return h('div', { class: 'proposal' },
		h('div', { class: 'proposal-head' }, h('strong', {}, p.remove ? `Delete ${p.name}` : p.create ? `New game: ${p.name}` : `Change to ${p.name}`), p.released ? h('span', { class: 'badge warn' }, 'released game') : null),
		p.summary ? h('p', {}, p.summary) : null,
		h('ul', { class: 'changes' }, p.changes.map((c) => h('li', {}, h('code', {}, c.key), ' ', h('span', { class: 'muted' }, short(c.before)), ' → ', short(c.after)))),
		p.remove ? h('p', { class: 'muted' }, 'Its game file and build output move to soul/.trash, where it can be restored.')
			: p.warnings?.length ? h('div', {}, h('span', { class: 'muted' }, 'New warnings from this change:'), findingsList(allFindings({ warnings: p.warnings }))) : h('p', { class: 'ok-text' }, 'No new warnings.'),
		h('div', { class: 'row' }, p.applied ? null : apply, status));
}

let refreshGames = null;
function claudePanel() {
	const log = h('div', { class: 'claude-log', 'aria-live': 'polite' });
	const input = h('textarea', { rows: 2, placeholder: 'Ask about your games, or ask for a change: "Add a 75x bonus buy to Soul Collector"', 'aria-label': 'Message to Claude' });
	const send = h('button', { class: 'primary', type: 'submit' }, 'Send');
	const draw = () => {
		clear(log, chat.turns.map((t) => t.role === 'user'
			? h('div', { class: 'turn you' }, t.text)
			: h('div', { class: 'turn claude' },
				t.steps?.length ? h('div', { class: 'steps-done' }, t.steps.map((s) => h('span', { class: s.error ? 'warn-text' : '' }, (STEP_WORDS[s.tool] || (() => s.tool))(s.input || {}), s.error ? ' (needs fixing)' : ''))) : null,
				t.error ? h('p', { class: 'bad-text' }, t.error) : richText(t.text || ''),
				(t.proposals || []).map(proposalCard))),
			chat.busy ? h('div', { class: 'turn claude thinking' }, 'Claude is looking…') : null);
		send.disabled = input.disabled = chat.busy || !chat.status?.ready;
		// show the start of the newest reply (a long answer would otherwise scroll its top out of view)
		const lastTurn = log.lastElementChild;
		if (lastTurn) log.scrollTop = Math.max(0, lastTurn.offsetTop - log.offsetTop - 8);
	};
	const submit = async (e) => {
		e?.preventDefault();
		const text = input.value.trim();
		if (!text || chat.busy) return;
		input.value = '';
		chat.turns.push({ role: 'user', text });
		chat.busy = true;
		draw();
		try {
			const r = await api('POST', '/api/claude', { messages: [...chat.messages, { role: 'user', content: text }] });
			chat.messages = r.messages;
			chat.turns.push({ role: 'claude', text: r.text, steps: r.steps, proposals: r.proposals });
		} catch (err) {
			chat.turns.push({ role: 'claude', error: err.message });
		}
		chat.busy = false;
		draw();
		input.focus();
	};
	input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) submit(e); });
	const clearBtn = h('button', { class: 'small', type: 'button', onclick: () => { chat.messages = []; chat.turns = []; draw(); } }, 'New conversation');
	const head = h('div', { class: 'claude-head' }, h('h2', {}, 'Claude'), h('span', { class: 'muted' }, chat.status?.ready ? `Reads your games and proposes changes you apply. ${chat.status.model}` : ''), h('span', { class: 'spacer' }), chat.turns.length ? clearBtn : null);
	const setup = chat.status && !chat.status.ready
		? h('div', { class: 'notice' }, 'To use Claude here, add a line ', h('code', {}, 'ANTHROPIC_API_KEY=<your key>'), ' to ', h('code', {}, '.env'), ' at the repository root (it stays out of git), then restart soul. Keys: console.anthropic.com. API use is billed to that key.')
		: null;
	draw();
	return h('section', { class: 'claude', 'aria-label': 'Claude' }, head, setup, log, h('form', { class: 'claude-form', onsubmit: submit }, input, send));
}

async function gamesView() {
	const [games, status, trash] = await Promise.all([api('GET', '/api/games'), chat.status ? Promise.resolve(chat.status) : api('GET', '/api/claude').catch(() => ({ ready: false })), api('GET', '/api/trash').catch(() => [])]);
	chat.status = status;
	refreshGames = () => { if (location.hash === '' || location.hash === '#/') gamesView(); };
	const modes = games.reduce((n, g) => n + (g.summary?.modes.length || 0), 0);
	const failing = games.filter((g) => g.errors || !g.check.ok).length;
	clear(view,
		h('div', { class: 'studio-head' },
			h('div', {},
				h('h1', {}, 'Games'),
				h('p', { class: 'sub' }, games.length
					? `${plural(games.length, 'game')} and ${plural(modes, 'bet mode')}. ${failing ? `${plural(failing, 'game needs', 'games need')} attention.` : 'Every generated file is current.'}`
					: 'No games yet.')),
			h('span', { class: 'spacer' }),
			h('a', { class: 'btn primary', href: '#/new' }, 'New game')),
		lastDeleted ? h('div', { class: 'notice' }, `Deleted ${lastDeleted.name}. `, h('button', { class: 'small', type: 'button', onclick: () => restoreGame(lastDeleted.id) }, 'Undo')) : null,
		claudePanel(),
		games.length ? games.map(gameRow) : h('div', { class: 'notice' }, 'Start the first game from a template: ', h('a', { href: '#/new' }, 'New game'), '.'),
		trash.length ? h('div', { class: 'trash' }, h('h2', {}, 'Deleted games'),
			h('p', { class: 'muted' }, 'In soul/.trash. Restore puts the game file and its build output back.'),
			h('ul', {}, trash.map((t) => h('li', {}, h('strong', {}, t.name), ' ', h('span', { class: 'muted' }, t.id.slice(0, 15).replace(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2}).*/, '$1-$2-$3 $4:$5 UTC')), ' ',
				h('button', { class: 'small', type: 'button', onclick: () => restoreGame(t.id).catch((e) => alert(e.message)) }, 'Restore'))))) : null,
	);
}

// --- 2. game editor ------------------------------------------------------------------------------------
const OWN_ONLY = ['gameID', 'gameName', 'app', 'released'];
const SPECIALS = ['wild', 'scatter', 'multiplier', 'prize'];

async function editorView(name) {
	const [schema, info, choices] = await Promise.all([api('GET', '/api/schema'), api('GET', `/api/games/${name}`), api('GET', '/api/templates')]);
	let data = clone(info.raw);
	let saved = JSON.stringify(data);
	let last = info;
	const dirty = () => JSON.stringify(data) !== saved;
	leaveGuard = dirty;

	const status = h('span', { class: 'muted' });
	const headingName = h('span', { class: 'editing-name' });
	const heading = h('h1', {}, h('span', { class: 'muted' }, 'Editing: '), headingName);
	const topFindings = h('div');
	const fieldSlots = {}; // key -> { badge, findings }
	const saveBtn = h('button', { class: 'primary', onclick: save }, 'Save');
	const revertBtn = h('button', { onclick: () => { data = clone(JSON.parse(saved)); renderForm(); revalidate(); } }, 'Revert');

	const revalidate = debounce(async () => {
		try {
			const before = JSON.stringify(last.parent ?? null);
			last = await api('POST', `/api/games/${name}/validate`, { data });
			// a new parent (extends changed): every inherited value shown in the form is out of date, so redraw it
			if (JSON.stringify(last.parent ?? null) !== before) renderForm();
			refreshFindings();
			refreshInherited();
		} catch (e) {
			clear(topFindings, errorBox(e));
		}
	}, 250);
	const changed = (structural = false) => {
		updateStatus();
		if (structural) renderForm();
		revalidate();
	};

	function updateStatus() {
		status.textContent = dirty() ? 'Unsaved changes' : 'Saved';
		status.className = dirty() ? 'warn-text' : 'muted';
		updateHeading();
	}

	// "Editing: Soul Collector": the game's display name, as typed; the file name until it has one
	function updateHeading() {
		const gn = data.gameName;
		const shown = typeof gn === 'string' && gn.trim() && !gn.startsWith('<fill in') ? gn.trim() : name;
		headingName.textContent = shown;
		document.title = `Editing: ${shown} · soul`;
	}

	async function save() {
		saveBtn.disabled = true;
		try {
			last = await api('PUT', `/api/games/${name}`, { data });
			data = clone(last.raw);
			saved = JSON.stringify(data);
			renderForm();
			refreshFindings();
			status.textContent = `Saved to ${last.saved}`;
			status.className = 'ok-text';
		} catch (e) {
			clear(topFindings, errorBox(e));
		} finally {
			saveBtn.disabled = false;
		}
	}

	function originOf(key) {
		if (OWN_ONLY.includes(key) || data[key] !== undefined) return null;
		return last.origins?.[key];
	}
	function badgeFor(key) {
		if (data[key] !== undefined)
			return h('span', {}, h('span', { class: 'badge own' }, 'set here'),
				h('button', { class: 'small remove-field', type: 'button', title: `Delete ${key} from games/${name}.json (the game then inherits it, if its template has it)`, onclick: () => setKey(key, undefined, true) }, 'Remove'));
		const o = originOf(key);
		return o ? h('span', { class: 'badge inh' }, `inherited from ${o}`) : h('span', { class: 'badge inh' }, 'not set');
	}
	function refreshFindings() {
		const list = allFindings(last);
		const byKey = {};
		const loose = [];
		for (const f of list) {
			const k = topKey(f.path);
			if (fieldSlots[k]) (byKey[k] ||= []).push(f);
			else loose.push(f);
		}
		for (const [k, slot] of Object.entries(fieldSlots)) clear(slot.findings, findingsList(byKey[k] || [], quickFix));
		const counts = `${last.errors?.length || 0} error(s), ${last.warnings?.length || 0} warning(s)`;
		clear(topFindings,
			h('div', { class: `notice ${last.errors?.length ? 'error' : last.warnings?.length ? 'warn' : 'ok'}` }, last.errors?.length || last.warnings?.length ? counts : 'Valid: no errors or warnings.'),
			findingsList(loose, quickFix),
		);
	}
	// W_REDUNDANT: one click deletes the line that restates the inherited value
	function quickFix(f) {
		if (f.code !== 'W_REDUNDANT' || !f.path || /[[\]]/.test(f.path)) return null;
		return h('button', { class: 'small fix', type: 'button', onclick: () => {
			const parts = f.path.split('.');
			let node = data;
			for (const p of parts.slice(0, -1)) node = isObj(node?.[p]) ? node[p] : undefined;
			if (node) delete node[parts.at(-1)];
			changed(true);
		} }, 'Use the inherited value');
	}
	function refreshInherited() {
		for (const [k, slot] of Object.entries(fieldSlots)) {
			clear(slot.badgeBox, badgeFor(k));
			slot.refresh?.();
		}
	}

	// generic controls ------------------------------------------------------------------------------
	const setKey = (key, value, structural = false) => {
		if (value === undefined) delete data[key];
		else data[key] = value;
		changed(structural);
	};
	const inheritedValue = (key) => (OWN_ONLY.includes(key) ? undefined : last.parent?.[key]);

	function scalarControl(key, prop) {
		const type = Array.isArray(prop.type) ? prop.type[0] : prop.type;
		if (key === 'extends') {
			const opts = [...choices.templates.map((t) => t.name), ...choices.games.filter((g) => g !== name)];
			return h('select', { onchange: (e) => setKey(key, e.target.value || undefined, true) }, h('option', { value: '' }, '(nothing: a base file)'), opts.map((o) => h('option', { value: o, selected: data[key] === o }, o)));
		}
		if (prop.enum || type === 'boolean') {
			const values = prop.enum || [true, false];
			const inh = inheritedValue(key);
			const sel = h('select', { onchange: (e) => setKey(key, e.target.value === '' ? undefined : JSON.parse(e.target.value)) },
				h('option', { value: '' }, inh === undefined ? '(not set)' : `(inherit: ${show(inh)})`),
				values.map((v) => h('option', { value: JSON.stringify(v), selected: data[key] === v }, String(v))));
			return sel;
		}
		if (key === 'numRows') {
			const input = h('input', { class: 'short', placeholder: inheritedPlaceholder('plain', Array.isArray(inheritedValue(key)) ? inheritedValue(key).join(', ') : inheritedValue(key)), value: data[key] === undefined ? '' : Array.isArray(data[key]) ? data[key].join(', ') : String(data[key]),
				oninput: (e) => {
					const t = e.target.value.trim();
					if (!t) return setKey(key, undefined);
					const nums = t.split(/[,\s]+/).filter(Boolean).map(Number);
					setKey(key, nums.length === 1 ? nums[0] : nums);
				} });
			return h('span', {}, input, h('span', { class: 'muted' }, '  one number, or one per reel: 4, 4, 5, 4, 4'));
		}
		if (UNIT_KEYS[key]) return unitInput(UNIT_KEYS[key], data[key], inheritedValue(key), (v) => setKey(key, v));
		const numeric = type === 'number' || type === 'integer' || prop.$ref === '#/definitions/positive' || prop.$ref === '#/definitions/fraction';
		const input = h('input', {
			class: numeric ? 'num' : '',
			type: numeric ? 'number' : 'text',
			step: numeric ? 'any' : undefined,
			placeholder: inheritedPlaceholder('plain', inheritedValue(key)),
			value: data[key] === undefined ? '' : String(data[key]),
			oninput: (e) => {
				const t = e.target.value;
				if (t === '') return setKey(key, undefined);
				setKey(key, numeric && t.trim() !== '' && !Number.isNaN(Number(t)) ? Number(t) : t);
			},
		});
		if (!numeric) input.size = 44;
		return input;
	}

	function jsonControl(key) {
		const own = data[key];
		const ta = h('textarea', { class: own === undefined ? 'inherited' : '', spellcheck: 'false' });
		ta.value = JSON.stringify(own === undefined ? inheritedValue(key) ?? null : own, null, 2);
		const msg = h('div', { class: 'expanded' });
		const overrideBtn = h('button', { class: 'small', onclick: () => setKey(key, clone(inheritedValue(key) ?? (key === 'symbolOrder' ? [] : {})), true) }, 'Override');
		const resetBtn = h('button', { class: 'small', onclick: () => setKey(key, undefined, true) }, 'Remove from this game');
		ta.readOnly = own === undefined;
		ta.addEventListener('input', () => {
			try {
				const v = JSON.parse(ta.value);
				msg.textContent = '';
				setKey(key, v);
			} catch (e) {
				msg.textContent = `Not valid JSON yet: ${e.message}`;
			}
		});
		const dropBtn = own === undefined && inheritedValue(key) != null ? h('button', { class: 'small danger', title: `Set ${key} to null: this game drops the inherited one`, onclick: () => setKey(key, null, true) }, `Remove the inherited ${key}`) : null;
		return h('div', {}, ta, msg, h('div', { class: 'row' }, own === undefined ? overrideBtn : resetBtn, dropBtn, own === undefined ? h('span', { class: 'muted' }, 'Inherited value shown read-only. Override to edit it here.') : null));
	}

	// bet modes -----------------------------------------------------------------------------------
	function betModesControl() {
		const own = isObj(data.betModes) ? data.betModes : {};
		const parent = isObj(last.parent?.betModes) ? last.parent.betModes : {};
		const names = [...new Set([...Object.keys(parent), ...Object.keys(own)])];
		const setMode = (mode, value, structural = false) => {
			const bm = isObj(data.betModes) ? data.betModes : {};
			if (value === undefined) delete bm[mode];
			else bm[mode] = value;
			data.betModes = bm;
			if (!Object.keys(bm).length) delete data.betModes;
			changed(structural);
		};
		const cols = [['cost', 'number'], ['feature', 'bool'], ['buyBonus', 'bool'], ['rtp', 'number'], ['max_win', 'number'], ['description', 'text']];
		const rows = names.map((mode) => {
			const mine = own[mode];
			const removed = mine === null;
			const effective = removed ? null : { ...(parent[mode] || {}), ...(isObj(mine) ? mine : {}) };
			const editable = isObj(mine);
			const origin = editable ? (parent[mode] ? 'set here (over inherited)' : 'set here') : removed ? 'removed here' : `inherited from ${last.origins?.[`betModes.${mode}`] || 'parent'}`;
			// handlers start from the mode as it is now, not as it was when the row was drawn: otherwise
			// setting cost and then buyBonus would write the old cost back
			const now = () => ({ ...(isObj(data.betModes?.[mode]) ? data.betModes[mode] : {}) });
			const cell = (k, kind) => {
				if (removed) return h('td', { class: 'muted' }, '—');
				const v = editable && mine[k] !== undefined ? mine[k] : undefined;
				const inh = parent[mode]?.[k];
				if (kind === 'bool')
					return h('td', {}, h('select', { onchange: (e) => { const first = !isObj(data.betModes?.[mode]); const m = now(); if (e.target.value === '') delete m[k]; else m[k] = e.target.value === 'true'; setMode(mode, m, first); } },
						h('option', { value: '' }, inh === undefined ? '—' : `(${inh})`), h('option', { value: 'true', selected: v === true }, 'true'), h('option', { value: 'false', selected: v === false }, 'false')));
				if (UNIT_KEYS[k])
					// a mode without its own rtp / max_win uses the game's: show that as the inherited value
					return h('td', {}, unitInput(UNIT_KEYS[k], v, inh ?? (k === 'rtp' ? last.resolved?.rtp : k === 'max_win' ? last.resolved?.wincap : undefined),
						(val) => { const m = now(); if (val === undefined) delete m[k]; else m[k] = val; setMode(mode, m); }, { title: editable ? undefined : 'Inherited: type to change it for this game only' }));
				return h('td', {}, h('input', { type: 'text', size: 28, placeholder: inheritedPlaceholder('plain', inh), value: v === undefined ? '' : String(v),
					oninput: (e) => { const m = now(); const t = e.target.value; if (t === '') delete m[k]; else m[k] = t; setMode(mode, m); } }));
			};
			const actions = h('td', {},
				!editable && !removed ? h('button', { class: 'small', onclick: () => setMode(mode, {}, true) }, 'Override') : null,
				editable && parent[mode] ? h('button', { class: 'small', onclick: () => setMode(mode, undefined, true) }, 'Reset') : null,
				!removed && parent[mode] ? h('button', { class: 'small danger', onclick: () => setMode(mode, null, true) }, 'Remove') : null,
				!removed && !parent[mode] ? h('button', { class: 'small danger', onclick: () => setMode(mode, undefined, true) }, 'Delete') : null,
				removed ? h('button', { class: 'small', onclick: () => setMode(mode, undefined, true) }, 'Restore') : null);
			const modeFindings = h('div');
			slotsForRows.push({ prefix: `betModes.${mode}`, el: modeFindings });
			return [h('tr', {}, h('td', {}, h('strong', { class: 'mono' }, mode), h('div', { class: 'expanded' }, origin)), cols.map(([k, kind]) => cell(k, kind)), actions), h('tr', {}, h('td', { colspan: cols.length + 2 }, modeFindings))];
		});
		// templates give only the base mode: bonus buys and feature modes are the designer's to add
		const onlyBase = names.every((n) => n === 'base' || own[n] === null);
		const newName = h('input', { placeholder: onlyBase ? 'mode name, e.g. bonus_normal' : 'new_mode', class: 'mono', size: 26, 'aria-label': 'new mode name' });
		const add = () => { const n = newName.value.trim(); if (n) setMode(n, { cost: 1, feature: false, buyBonus: false }, true); };
		newName.addEventListener('keydown', (e) => { if (e.key === 'Enter') add(); });
		const hint = onlyBase
			? h('tr', { class: 'empty-modes' }, h('td', { colspan: cols.length + 2 }, h('strong', {}, 'Add your bonus and feature modes here.'), ' Templates give a new game only the base mode. Name a mode below, then set its cost and whether it is a bonus buy or a feature.'))
			: null;
		return h('div', {},
			h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Mode'), cols.map(([k]) => h('th', {}, k)), h('th', {}, ''))), h('tbody', {}, rows, hint))),
			h('div', { class: `row${onlyBase ? ' add-mode-first' : ''}` }, newName, h('button', { class: onlyBase ? 'small primary' : 'small', onclick: add }, 'Add mode')));
	}

	// symbols ---------------------------------------------------------------------------------------
	function symbolsControl() {
		const own = isObj(data.symbols) ? data.symbols : {};
		const parent = isObj(last.parent?.symbols) ? last.parent.symbols : {};
		const names = [...new Set([...Object.keys(parent), ...Object.keys(own)])];
		const setSym = (sym, value, structural = true) => {
			const s = isObj(data.symbols) ? data.symbols : {};
			if (value === undefined) delete s[sym];
			else s[sym] = value;
			data.symbols = s;
			if (!Object.keys(s).length) delete data.symbols;
			changed(structural);
		};
		const rows = names.map((sym) => {
			const mine = own[sym];
			const removed = mine === null;
			const eff = removed ? null : isObj(mine) ? mine : parent[sym] || {};
			const props = eff?.special_properties || [];
			const editable = isObj(mine);
			return h('tr', {},
				h('td', {}, h('strong', { class: 'mono' }, sym), h('div', { class: 'expanded' }, editable ? 'set here' : removed ? 'removed here' : `inherited from ${last.origins?.[`symbols.${sym}`] || 'parent'}`)),
				h('td', {}, removed ? h('span', { class: 'muted' }, '—') : SPECIALS.map((sp) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: props.includes(sp),
					onchange: (e) => { const ownNow = isObj(data.symbols?.[sym]); const next = { ...(ownNow ? data.symbols[sym] : clone(parent[sym] || {})) }; const list = new Set(next.special_properties || []); e.target.checked ? list.add(sp) : list.delete(sp); if (list.size) next.special_properties = SPECIALS.filter((x) => list.has(x)); else delete next.special_properties; setSym(sym, next, !ownNow); /* first change to an inherited symbol: redraw so it shows as set here */ } }), sp))),
				h('td', {},
					!editable && !removed ? h('button', { class: 'small', onclick: () => setSym(sym, clone(parent[sym] || {})) }, 'Override') : null,
					editable && parent[sym] !== undefined ? h('button', { class: 'small', onclick: () => setSym(sym, undefined) }, 'Reset') : null,
					!removed && parent[sym] !== undefined ? h('button', { class: 'small danger', onclick: () => setSym(sym, null) }, 'Remove') : null,
					!removed && parent[sym] === undefined ? h('button', { class: 'small danger', onclick: () => setSym(sym, undefined) }, 'Delete') : null,
					removed ? h('button', { class: 'small', onclick: () => setSym(sym, undefined) }, 'Restore') : null));
		});
		const newName = h('input', { placeholder: 'H8', class: 'mono short' });
		return h('div', {}, h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, rows))),
			h('div', { class: 'row' }, newName, h('button', { class: 'small', onclick: () => { const n = newName.value.trim(); if (n) setSym(n, {}); } }, 'Add symbol')));
	}

	// 3. paytable editor ------------------------------------------------------------------------------
	function paytableControl() {
		const own = isObj(data.paytable) ? data.paytable : {};
		const parent = isObj(last.parent?.paytable) ? last.parent.paytable : {};
		const symbolNames = Object.keys(last.resolved?.symbols || {});
		const names = [...new Set([...symbolNames.filter((s) => parent[s] !== undefined || own[s] !== undefined), ...Object.keys(parent), ...Object.keys(own)])];
		const setRow = (sym, value, structural = false) => {
			const p = isObj(data.paytable) ? data.paytable : {};
			if (value === undefined) delete p[sym];
			else p[sym] = value;
			data.paytable = p;
			if (!Object.keys(p).length) delete data.paytable;
			changed(structural);
		};
		const expandedText = (sym) => {
			const x = last.paytableExpanded?.[sym];
			if (x === undefined) return '';
			if (typeof x === 'string') return h('span', { class: 'bad-text' }, x);
			return x.map(([n, pay]) => `${n}: ${formatMultiplier(pay)}`).join(' · ');
		};
		const rows = names.map((sym) => {
			const mine = own[sym];
			const removed = mine === null;
			const editable = isObj(mine);
			const shown = removed ? {} : editable ? mine : parent[sym] || {};
			const exp = h('div', { class: 'expanded' });
			const pairs = Object.entries(shown).filter(([k]) => k !== '$comment');
			const rebuild = (list) => setRow(sym, Object.fromEntries(list.filter(([k]) => k !== '')));
			let current = pairs.map(([k, v]) => [k, v]);
			const pairEls = current.map((pair, i) =>
				h('span', { class: 'pair' },
					h('input', { class: 'count mono', value: pair[0], disabled: !editable, title: 'count, or a range like 8-10', oninput: (e) => { current[i][0] = e.target.value.trim(); rebuild(current); } }),
					h('span', { class: 'muted' }, '→'),
					unitInput('multiplier', editable ? pair[1] : undefined, editable ? undefined : pair[1], (v) => { current[i][1] = v === undefined ? '' : v; rebuild(current); }, { class: 'pay mono', disabled: !editable, title: 'pay, as a multiplier of the bet' }),
					editable ? h('button', { class: 'small remove-count', title: 'remove this count', 'aria-label': `remove count ${pair[0]}`, onclick: () => { current.splice(i, 1); rebuild(current); renderForm(); } }, '−') : null));
			slotsForRows.push({ prefix: `paytable.${sym}`, el: exp, refresh: () => clear(exp, expandedText(sym)) });
			clear(exp, expandedText(sym));
			return h('tr', {},
				h('td', {}, h('strong', { class: 'mono' }, sym), h('div', { class: 'expanded' }, editable ? (parent[sym] ? 'set here (replaces the inherited row)' : 'set here') : removed ? 'removed here' : `inherited from ${last.origins?.[`paytable.${sym}`] || 'parent'}`)),
				h('td', {}, removed ? h('span', { class: 'muted' }, 'no pays') : h('div', { class: 'pairs' }, pairEls, editable ? h('button', { class: 'small', onclick: () => { current.push(['', 0]); setRow(sym, Object.fromEntries(current.filter(([k]) => k !== ''))); renderForm(); } }, '+ count') : null), exp),
				h('td', {},
					!editable && !removed ? h('button', { class: 'small', onclick: () => setRow(sym, clone(parent[sym] || {}), true) }, 'Override') : null,
					editable && parent[sym] !== undefined ? h('button', { class: 'small', onclick: () => setRow(sym, undefined, true) }, 'Reset') : null,
					!removed && parent[sym] !== undefined ? h('button', { class: 'small danger', onclick: () => setRow(sym, null, true) }, 'Remove') : null,
					!removed && parent[sym] === undefined ? h('button', { class: 'small danger', onclick: () => setRow(sym, undefined, true) }, 'Delete') : null,
					removed ? h('button', { class: 'small', onclick: () => setRow(sym, undefined, true) }, 'Restore') : null));
		});
		const missing = symbolNames.filter((s) => !names.includes(s));
		const pick = h('select', {}, missing.map((s) => h('option', { value: s }, s)));
		return h('div', {},
			h('p', { class: 'expanded' }, 'Counts can be ranges like ', h('code', {}, '8-10'), '. A row set here replaces the inherited row whole (soul never merges pays count by count). The grey line under each row is what the generator will read.'),
			h('div', { class: 'scroll' }, h('table', {}, h('tbody', {}, rows))),
			missing.length ? h('div', { class: 'row' }, pick, h('button', { class: 'small', onclick: () => setRow(pick.value, { 3: 0 }, true) }, 'Add pays for symbol')) : null);
	}

	const slotsForRows = [];
	const form = h('div', { class: 'card' });
	const SPECIAL = { betModes: betModesControl, symbols: symbolsControl, paytable: paytableControl };
	const JSONISH = ['symbolOrder', 'paylines', 'paddingReels'];

	function renderForm() {
		slotsForRows.length = 0;
		for (const k of Object.keys(fieldSlots)) delete fieldSlots[k];
		const fields = Object.entries(schema.properties)
			.filter(([k]) => k !== '$schema')
			.map(([key, prop]) => {
				const badgeBox = h('span', {}, badgeFor(key));
				const findings = h('div');
				const control = SPECIAL[key] ? SPECIAL[key]() : JSONISH.includes(key) ? jsonControl(key) : scalarControl(key, prop);
				fieldSlots[key] = { badgeBox, findings, refresh: () => slotsForRows.forEach((s) => s.refresh?.()) };
				return h('div', { class: 'field', id: `f-${key}` },
					h('div', {}, h('div', { class: 'label mono' }, key), badgeBox, prop.description ? h('div', { class: 'desc' }, prop.description) : null),
					h('div', { class: 'body' }, control, findings));
			});
		clear(form, fields);
		updateStatus();
		refreshFindings();
		routeRowFindings();
	}
	function routeRowFindings() {
		for (const s of slotsForRows) if (!s.refresh) clear(s.el, findingsList(allFindings(last).filter((f) => (f.path || '').startsWith(s.prefix)), quickFix));
	}
	const origRefresh = refreshFindings;
	refreshFindings = function () {
		origRefresh();
		routeRowFindings();
	};

	clear(view,
		gameNav(name, 'edit', heading),
		h('p', { class: 'sub' }, `games/${name}.json`, info.chain?.length ? ` inherits ${info.chain.join(' → ')}` : ''),
		h('div', { class: 'savebar row' }, saveBtn, revertBtn, status, h('span', { class: 'spacer' }), deleteGameButton(name, info.resolved?.released === true, () => { leaveGuard = null; location.hash = '#/'; }), h('a', { href: `#/game/${name}/build` }, 'Build and install →')),
		topFindings,
		form);
	renderForm();
}

// --- 4. diff ----------------------------------------------------------------------------------------------
async function diffView(name) {
	const [info, configs] = await Promise.all([api('GET', `/api/games/${name}`), api('GET', '/api/math-configs')]);
	const out = h('div');
	const pick = h('select', {},
		info.resolved?.app ? h('option', { value: 'app' }, `The app's config.ts (apps/${info.resolved.app}/src/game/config.ts)`) : null,
		configs.map((c) => h('option', { value: `file:${c}` }, `Math output: ${c}`)),
		h('option', { value: 'other' }, 'Another file in the repository…'));
	const other = h('input', { class: 'mono', size: 60, placeholder: 'apps/<app>/math/<game>/library/configs/config_fe_<id>.json' });
	const run = async () => {
		clear(out, h('p', { class: 'muted' }, 'Comparing…'));
		const q = pick.value === 'app' ? 'against=app' : `file=${encodeURIComponent(pick.value === 'other' ? other.value.trim() : pick.value.slice(5))}`;
		try {
			const d = await api('GET', `/api/games/${name}/diff?${q}`);
			const table = (list) => h('div', { class: 'scroll' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'Field'), h('th', {}, 'soul'), h('th', {}, d.against))), h('tbody', {}, list.map((x) => h('tr', {}, h('td', { class: 'mono' }, x.path), h('td', { class: 'mono' }, x.ours), h('td', { class: 'mono' }, x.theirs))))));
			clear(out,
				h('h2', {}, `Real differences (${d.differences.length})`),
				d.differences.length ? table(d.differences) : h('div', { class: 'notice ok' }, 'None: soul and this file agree.'),
				h('h2', {}, `Expected differences (${d.expected.length + d.notes.length})`),
				h('p', { class: 'expanded' }, 'Padding strips are only what the reels show while spinning, and the math writes its own, so their contents may differ. These are not counted as real differences.'),
				d.expected.length ? table(d.expected) : null,
				d.notes.length ? h('ul', {}, d.notes.map((n) => h('li', { class: 'muted' }, n))) : null,
				!d.expected.length && !d.notes.length ? h('p', { class: 'muted' }, 'None.') : null);
		} catch (e) {
			clear(out, errorBox(e));
		}
	};
	clear(view, gameNav(name, 'diff'), h('p', { class: 'sub' }, 'Compare what soul generates for this game with another config.'),
		h('div', { class: 'card' }, h('div', { class: 'row' }, pick, h('button', { class: 'primary', onclick: run }, 'Compare')), h('div', { class: 'row' }, other)), out);
	pick.addEventListener('change', () => (other.hidden = pick.value !== 'other'));
	other.hidden = pick.value !== 'other';
}

// --- 5. build and install ------------------------------------------------------------------------------
async function buildView(name) {
	const flags = { install: false, adopt: false, force: false };
	const out = h('div');
	const check = (k, label, help) => h('label', { class: 'check', title: help }, h('input', { type: 'checkbox', onchange: (e) => { flags[k] = e.target.checked; clear(out); } }), label);
	const previewBtn = h('button', { class: 'primary', onclick: doPreview }, 'Preview');

	async function doPreview() {
		clear(out, h('p', { class: 'muted' }, 'Planning…'));
		const q = Object.entries(flags).filter(([, v]) => v).map(([k]) => `${k}=1`).join('&');
		let p;
		try {
			p = await api('GET', `/api/games/${name}/build${q ? `?${q}` : ''}`);
		} catch (e) {
			return clear(out, errorBox(e));
		}
		if (p.errors.length) return clear(out, h('div', { class: 'notice error' }, 'Nothing can be written until these are fixed:'), findingsList(allFindings(p)));
		const releasedOk = h('input', { type: 'checkbox' });
		const confirmBtn = h('button', { class: 'primary', disabled: !p.ok && !(p.needsReleasedConfirm && flags.force) }, 'Confirm: run the build');
		const result = h('div');
		confirmBtn.addEventListener('click', async () => {
			if (p.needsReleasedConfirm && !releasedOk.checked) return clear(result, h('div', { class: 'notice error' }, 'Tick the released-game confirmation first.'));
			confirmBtn.disabled = true;
			try {
				const r = await api('POST', `/api/games/${name}/build`, { ...flags, confirm: true, confirmReleased: p.needsReleasedConfirm ? releasedOk.checked : undefined });
				clear(result, h('div', { class: `notice ${r.code === 0 ? 'ok' : 'error'}` }, r.code === 0 ? 'Done.' : `soul exited with code ${r.code}.`), h('pre', {}, `$ ${r.command}\n${r.output}`),
					h('div', {}, 'check: ', r.check.ok ? h('span', { class: 'ok-text' }, 'every generated file matches') : h('span', { class: 'bad-text' }, r.check.files.filter((f) => f.state !== 'ok').map((f) => `${f.file}: ${f.state}`).join('; ') || r.check.notes.join('; '))));
			} catch (e) {
				clear(result, errorBox(e));
				confirmBtn.disabled = false;
			}
		});
		clear(out,
			p.warnings.length ? findingsList(allFindings({ warnings: p.warnings })) : null,
			h('table', { class: 'steps' }, h('thead', {}, h('tr', {}, h('th', {}, 'File'), h('th', {}, 'Action'), h('th', {}, ''))), h('tbody', {}, p.steps.map((s) => h('tr', {}, h('td', { class: 'mono' }, s.file), h('td', { class: s.action }, s.action), h('td', { class: 'expanded' }, s.why || ''))))),
			!p.ok && !p.needsReleasedConfirm ? h('div', { class: 'notice error' }, 'soul would refuse this build: nothing will be written. See the reasons above.') : null,
			p.needsReleasedConfirm
				? h('div', { class: 'notice warn' }, p.steps.some((s) => s.frozen) && !flags.force ? 'This game is released ("released": true), so its output is frozen. Tick --force and preview again to change it.' : h('label', { class: 'check' }, releasedOk, `${name} is released. I confirm this change to a live game is one Stake has agreed to (--force).`))
				: null,
			h('div', { class: 'row' }, confirmBtn, p.steps.every((s) => s.action === 'unchanged') ? h('span', { class: 'muted' }, 'Nothing would change.') : null),
			result);
		if (p.needsReleasedConfirm && !flags.force) confirmBtn.disabled = true;
	}

	clear(view, gameNav(name, 'build'), h('p', { class: 'sub' }, 'Preview what ', h('code', {}, `node soul/cli.mjs build ${name}`), ' would write, then confirm to run it.'),
		h('div', { class: 'card' }, h('div', { class: 'row' },
			check('install', '--install', 'also write apps/<app>/src/game/config.ts'),
			check('adopt', '--adopt', 'let --install replace an app config.ts soul did not write yet'),
			check('force', '--force', 'overwrite hand edits, and change a released game'),
			previewBtn)), out);
}

// --- 6. new game -----------------------------------------------------------------------------------------
async function newView() {
	const choices = await api('GET', '/api/templates');
	let from = null;
	const nameIn = h('input', { class: 'mono', placeholder: 'my-game', pattern: '[a-z0-9][a-z0-9-]*' });
	const appIn = h('input', { class: 'mono', placeholder: '(optional) folder under apps/' });
	const out = h('div');
	const cards = h('div', { class: 'choices' });
	const renderChoices = () => clear(cards,
		choices.templates.map((t) => h('button', { class: `choice${from === t.name ? ' selected' : ''}`, onclick: () => { from = t.name; renderChoices(); } }, h('strong', {}, t.name), h('small', {}, t.comment || 'template'))),
		choices.games.map((g) => h('button', { class: `choice${from === g ? ' selected' : ''}`, onclick: () => { from = g; renderChoices(); } }, h('strong', {}, g), h('small', {}, 'game: a reskin inherits everything but gameID, gameName, app and released'))));
	renderChoices();

	const create = async () => {
		try {
			const r = await api('POST', '/api/new', { name: nameIn.value.trim(), from, app: appIn.value.trim() || undefined });
			fillPlaceholders(r);
		} catch (e) {
			clear(out, errorBox(e));
		}
	};
	function fillPlaceholders(r) {
		const name = r.name;
		const data = clone(r.raw);
		const found = h('div');
		const saveBtn = h('button', { class: 'primary' }, 'Save and open the editor');
		const recheck = debounce(async () => {
			const v = await api('POST', `/api/games/${name}/validate`, { data });
			clear(found, v.errors.length || v.warnings.length ? findingsList(allFindings(v)) : h('div', { class: 'notice ok' }, 'Valid.'));
		}, 250);
		saveBtn.addEventListener('click', async () => {
			try {
				await api('PUT', `/api/games/${name}`, { data });
				location.hash = `#/game/${name}`;
			} catch (e) {
				clear(found, errorBox(e));
			}
		});
		clear(out,
			h('pre', {}, `$ ${r.command}\n${r.output}`),
			h('div', { class: 'card' }, h('h2', {}, `Fill in ${r.placeholders.length} placeholder${r.placeholders.length === 1 ? '' : 's'}`),
				r.placeholders.map((k) => h('div', { class: 'field' }, h('div', { class: 'label mono' }, k), h('div', {}, h('input', { class: 'mono', size: 40, placeholder: data[k], oninput: (e) => { data[k] = e.target.value || r.raw[k]; recheck(); } })))),
				h('div', { class: 'row' }, saveBtn), found));
		recheck();
	}

	clear(view, h('h1', {}, 'New game'), h('p', { class: 'sub' }, 'Start from a template or an existing game, then fill in only its placeholders. Runs ', h('code', {}, 'node soul/cli.mjs new'), '.'),
		h('div', { class: 'card' }, h('h2', {}, '1. Start from'), cards,
			h('h2', {}, '2. Name it'), h('div', { class: 'row' }, h('label', {}, 'Game ', nameIn), h('label', {}, 'App ', appIn), h('button', { class: 'primary', onclick: create }, 'Create'))), out);
}

// start once everything above is defined
route();
