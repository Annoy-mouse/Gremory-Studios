// Talks to the Engine RGS (wallet/authenticate, wallet/play, wallet/end-round, bet/event, bet/replay), or,
// with no sessionID in the URL, to a local demo "server" that draws real books sampled from the math.
export const API_MULT = 1_000_000; // RGS amounts: 1,000,000 = 1.00 of the currency

const q = new URLSearchParams(location.search);
export const params = {
  sessionID: q.get('sessionID') || '',
  rgsUrl: q.get('rgs_url') || '',
  lang: q.get('lang') || 'en',
  currency: q.get('currency') || '',
  social: q.get('social') === 'true',
  replay: q.get('replay') === 'true',
  game: q.get('game') || '', version: q.get('version') || '', mode: q.get('mode') || '',
  event: q.get('event') || '', amount: Number(q.get('amount')) || 0,
  test: q.get('test') === '1',
};

export class RgsError extends Error {
  constructor(code, message) { super(message || code); this.code = code; }
}

function base(url) {
  if (!url) throw new RgsError('ERR_URL', 'no rgs_url');
  const u = /^https?:\/\//i.test(url) ? url : `https://${url}`;
  return u.replace(/\/+$/, '');
}

async function post(path, body) {
  let res;
  try {
    res = await fetch(base(params.rgsUrl) + path, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
  } catch (e) { throw new RgsError('ERR_NET', 'network'); }
  let data = null;
  try { data = await res.json(); } catch (e) { /* empty */ }
  const code = data?.status?.statusCode || data?.code || data?.error;
  if (!res.ok || (code && code !== 'SUCCESS')) throw new RgsError(typeof code === 'string' ? code : `HTTP_${res.status}`);
  return data;
}

export class RgsClient {
  constructor() { this.kind = 'rgs'; }
  async init() {
    const d = await post('/wallet/authenticate', { sessionID: params.sessionID, language: params.lang });
    const c = d.config || {};
    return {
      balance: (d.balance?.amount ?? 0) / API_MULT,
      currency: d.balance?.currency || params.currency || 'USD',
      betLevels: (c.betLevels || []).map(v => v / API_MULT),
      defaultBet: (c.defaultBetLevel ?? 0) / API_MULT,
      jurisdiction: c.jurisdiction || {},
      round: d.round && d.round.active ? normRound(d.round) : null,
    };
  }
  async play(bet, mode) {
    const d = await post('/wallet/play', { sessionID: params.sessionID, amount: Math.round(bet * API_MULT), currency: this.currency, mode });
    return { balance: (d.balance?.amount ?? 0) / API_MULT, round: normRound(d.round) };
  }
  async endRound() {
    const d = await post('/wallet/end-round', { sessionID: params.sessionID });
    return { balance: (d.balance?.amount ?? 0) / API_MULT };
  }
  async event(index) {
    try { await post('/bet/event', { sessionID: params.sessionID, event: String(index) }); } catch (e) { /* progress marker only */ }
  }
}

function normRound(r) {
  if (!r) throw new RgsError('ERR_STATE', 'no round');
  const state = Array.isArray(r.state) ? r.state : (r.state?.events || []);
  if (!state.length) throw new RgsError('ERR_STATE', 'empty round state');
  return {
    events: state,
    payout: (r.payout ?? 0) / API_MULT,
    payoutMultiplier: Number(r.payoutMultiplier ?? 0),
    active: !!r.active,
    amount: (r.amount ?? 0) / API_MULT,
    mode: (r.mode || 'base').toLowerCase(),
  };
}

export async function fetchReplay() {
  let res;
  try {
    res = await fetch(`${base(params.rgsUrl)}/bet/replay/${encodeURIComponent(params.game)}/${encodeURIComponent(params.version)}/${encodeURIComponent(params.mode)}/${encodeURIComponent(params.event)}`);
  } catch (e) { throw new RgsError('ERR_NET'); }
  if (!res.ok) throw new RgsError(`HTTP_${res.status}`);
  const d = await res.json();
  const state = Array.isArray(d.state) ? d.state : (d.round?.state || d.events || []);
  if (!state.length) throw new RgsError('ERR_STATE');
  return { events: state, mode: (params.mode || 'base').toLowerCase(), amount: params.amount ? params.amount / API_MULT : 1 };
}

// ---- demo -------------------------------------------------------------------------------------------------
// Stake's bet ladder, 1c to $1,000 (the same steps Stake's RGS sends; on Stake the levels always come from its
// authenticate answer, this is only for demo play). Never 1-2-5: there is no 0.50 on Stake.
export const DEMO_LEVELS = [0.01, 0.02, 0.05, 0.1, 0.2, 0.4, 0.6, 0.8, 1, 1.2, 1.4, 1.6, 1.8, 2, 3, 4, 5, 6, 8, 10, 12, 14,
  16, 18, 20, 30, 40, 50, 60, 80, 100, 120, 140, 160, 180, 200, 300, 400, 500, 600, 800, 1000];

async function loadDemoBooks(mode) {
  // .json.gz is what the build ships, so ask for it first (no 404 in the console); plain .json is the fallback for a
  // host that can't serve .gz.
  let res = await fetch(`demo/${mode}.json.gz`).catch(() => null);
  if (!res || !res.ok) res = await fetch(`demo/${mode}.json`);
  if (!res.ok) throw new RgsError('ERR_DEMO');
  // The file is gzip, but a host may already have unzipped it in transit (Content-Encoding), so check the magic bytes.
  const buf = new Uint8Array(await res.arrayBuffer());
  let text;
  if (buf[0] === 0x1f && buf[1] === 0x8b) {
    if (typeof DecompressionStream === 'undefined') throw new RgsError('ERR_DEMO', 'browser too old for the demo');
    text = await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  } else {
    text = new TextDecoder().decode(buf);
  }
  const books = JSON.parse(text);
  let acc = 0;
  const cum = books.map(b => (acc += b.p));
  return { books, cum, total: acc };
}

export class DemoClient {
  constructor(costs) { this.kind = 'demo'; this.costs = costs; this.cache = {}; this.balance = 1000; this.pending = null; }
  async init() {
    let saved = null;
    try { saved = Number(localStorage.getItem('zombee-demo-balance-1k')); } catch (e) { /* no storage */ }
    if (saved && saved > 0) this.balance = saved;
    return { balance: this.balance, currency: params.social ? 'XGC' : (params.currency || 'USD'), betLevels: DEMO_LEVELS, defaultBet: 1, jurisdiction: {}, round: null };
  }
  async books(mode) { return (this.cache[mode] ||= loadDemoBooks(mode)); }
  async play(bet, mode) {
    const cost = bet * this.costs[mode];
    if (cost > this.balance + 1e-9) throw new RgsError('ERR_IPB');
    const { books, cum, total } = await this.books(mode);
    const r = Math.random() * total;
    let lo = 0, hi = cum.length - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; }
    const book = books[lo];
    this.balance = Math.round((this.balance - cost) * 100) / 100;
    const pm = book.payoutMultiplier / 100;
    this.pending = pm * bet;
    this.save();
    return { balance: this.balance, round: { events: book.events, payoutMultiplier: pm / this.costs[mode], payout: pm * bet, active: pm > 0, amount: cost, mode, bookId: book.id } };
  }
  async endRound() {
    this.balance = Math.round((this.balance + (this.pending || 0)) * 100) / 100;
    this.pending = null; this.save();
    return { balance: this.balance };
  }
  async event() {}
  topUp() { this.balance = 1000; this.save(); return this.balance; }
  save() { try { localStorage.setItem('zombee-demo-balance-1k', String(this.balance)); } catch (e) { /* no storage */ } }
}
