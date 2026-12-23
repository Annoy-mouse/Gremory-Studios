// Usage: (once) npm i jsdom@24 in any folder, then: NODE_PATH=<that folder>/node_modules is not used by ESM,
// so run this file from that folder:  cp tools/fe-headless-test.mjs <folder>/ && node <folder>/fe-headless-test.mjs <path to web/> [mode]
// Env: LIMIT=n (books per mode), STRIDE=n (every nth book), TIER=name (one bonus tier), SOCIAL=1 (social-mode strings).
// Headless smoke test: loads the game's modules against a jsdom page and plays every demo round through
// the real event handlers (animations stubbed, timers sped up). Reports any handler error.
import { JSDOM } from 'jsdom';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
const WEB = process.argv[2];
const MODE_FILTER = process.argv[3] || '';
const html = fs.readFileSync(path.join(WEB, 'index.html'), 'utf8').replace(/<script[^>]*><\/script>/, '');
const dom = new JSDOM(html, { url: 'https://game.local/index.html?test=1' + (process.env.SOCIAL ? '&social=true' : ''), pretendToBeVisual: true });
const w = dom.window;
const realST = setTimeout;
const fast = (fn, ms, ...a) => realST(fn, Math.min(ms || 0, 2), ...a);
w.setTimeout = fast; globalThis.setTimeout = fast;
const t0 = performance.now();
const fastNow = () => t0 + (performance.now() - t0) * 200;
w.performance.now = fastNow;
w.requestAnimationFrame = cb => realST(() => cb(fastNow()), 1);
w.cancelAnimationFrame = globalThis.cancelAnimationFrame = id => clearTimeout(id);
for (const k of ['window', 'document', 'location', 'localStorage', 'navigator', 'HTMLElement', 'Element', 'Node', 'Image', 'requestAnimationFrame', 'getComputedStyle',
  'Text', 'Comment', 'DocumentFragment', 'Event', 'CustomEvent', 'MouseEvent', 'KeyboardEvent', 'FocusEvent', 'SVGElement', 'HTMLTemplateElement', 'MutationObserver', 'getSelection', 'CSS', 'HTMLInputElement', 'HTMLSelectElement']) {
  try { globalThis[k] = k === 'window' ? w : w[k]; } catch (e) { Object.defineProperty(globalThis, k, { value: k === 'window' ? w : w[k], configurable: true }); }
}
w.Element.prototype.animate = function () { return { finished: Promise.resolve(), cancel() {}, onfinish: null }; };
// jsdom has no layout, canvas or media queries: stubs for the board frame (ResizeObserver), the rain and the
// mascot canvases (a 2D context that draws nothing) and the reduced-motion checks
w.ResizeObserver = globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
const ctx2d = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => { t[k] = v; return true; } });
w.HTMLCanvasElement.prototype.getContext = () => ctx2d;
w.matchMedia = w.matchMedia || (() => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
class FakeImage { set src(v) { this._s = v; realST(() => this.onload && this.onload(), 0); } get src() { return this._s; } }
w.Image = FakeImage; globalThis.Image = FakeImage;
w.HTMLElement.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: 100, height: 100, right: 100, bottom: 100 }; };
Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', { get() { return 100; } });
const fetchLocal = async url => {
  const p = path.join(WEB, String(url).replace(/^https:\/\/game\.local\//, ''));
  if (!fs.existsSync(p)) return new Response('nf', { status: 404 });
  return new Response(fs.readFileSync(p));
};
globalThis.fetch = fetchLocal; w.fetch = fetchLocal;
await import(path.join(WEB, 'js/main.js'));
const T = w.__sitgsTest;
await new Promise(r => realST(r, 300));
const go = w.document.querySelector('#goBtn');
if (!go || !w.document.querySelector('#loader.ready')) { console.log('loader not ready', w.document.querySelector('#loaderMsg')?.textContent); process.exit(1); }
go.onclick();
await new Promise(r => realST(r, 50));
const app = T.app;
console.log('balance', app.balance, 'bet', app.bet, 'levels', app.levels.length, 'balText', w.document.querySelector('#balV').textContent);
// 1) a few real plays through the demo client (spin button path, incl. end-round)
// (SKIP_PLAYS=1 skips this: it waits on the real spin timing)
if (!process.env.SKIP_PLAYS) { for (let i = 0; i < 5; i++) { await app.play('base'); } await app.play('get_bonus'); }
console.log('after plays balance', app.balance, w.document.querySelector('#balV').textContent, 'errors', T.errors.length);
// 2) every demo book through the handlers
let n = 0, start = Date.now();
// every mode the build ships demo rounds for (demo/<mode>.json.gz)
const MODES = fs.readdirSync(path.join(WEB, 'demo')).filter(f => f.endsWith('.json.gz')).map(f => f.replace('.json.gz', ''));
for (const mode of MODES) {
  if (MODE_FILTER && mode !== MODE_FILTER) continue;
  const books = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(WEB, 'demo', mode + '.json.gz'))));
  const lim = Number(process.env.LIMIT || 1e9);
  const stride = Number(process.env.STRIDE || 1);
  const TIER = process.env.TIER; const pool = TIER ? books.filter(b => b.events.some(e => e.type === 'bonusTier' && e.tier === TIER)) : books;
  for (const b of pool.filter((_, i) => i % stride === 0).slice(0, lim)) {
    const before = T.errors.length;
    const r = new (await import(path.join(WEB, 'js/play.js'))).Round({ board: app.board, ui: app.ui, bet: 1, mode });
    if (process.env.VERBOSE) console.log('round', mode, b.id);
    let total;
    try { total = await r.run(b.events); } catch (e) { T.errors.push(e); }
    if (T.errors.length > before) { console.log('ERR', mode, b.id, T.errors.at(-1)?.stack?.split('\n').slice(0, 4).join(' | ')); }
    else if (Math.round(total) !== Math.round(b.payoutMultiplier)) console.log('TOTAL MISMATCH', mode, b.id, total, b.payoutMultiplier);
    n++;
    if (T.errors.length > 10) break;
  }
}
console.log('rounds', n, 'errors', T.errors.length, 'secs', (Date.now() - start) / 1000);
process.exit(0);
