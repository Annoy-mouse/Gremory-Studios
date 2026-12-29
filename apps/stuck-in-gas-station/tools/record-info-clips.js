// Records Game Info clips from real demo rounds: fast-forwards (super turbo) to the feature, plays it at normal speed.
// Run from a folder with playwright, with the game served on localhost:8090; then: python cut-info-clips.py <en|social> <out dir>.
// usage: node zb_clips.js <en|social> [clip ...]
const { chromium } = require('playwright');
const fs = require('fs');
const CLIPS = {
  wax_lock:  { mode: 'base', id: 295451 },
  wax_spill: { mode: 'base', id: 54422 },
  breach:    { mode: 'base', id: 372368 },     // also cut for the zombee's warning
  bloom:     { mode: 'base', id: 324250 },
  sticky:    { mode: 'get_bonus', id: 879, s: 12, e: 13 },
  days:      { mode: 'get_bonus', id: 405, s: 25, e: 31 },
  shield:    { mode: 'get_bonus', id: 16584, s: 50, e: 53 },
  knock:     { mode: 'get_bonus', id: 10182, s: 41, e: 43 },
  max_hold:  { mode: 'max_mutation', id: 1 },
  max_broke: { mode: 'max_mutation', id: 3 },
};
const [tag, ...only] = process.argv.slice(2); const q = tag === 'social' ? '&social=true' : '';
(async () => {
  const b = await chromium.launch(); const errs = [];
  for (const [name, c] of Object.entries(CLIPS)) {
    if (only.length && !only.includes(name)) continue;
    const dir = `clips/${tag}/${name}`; fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
    const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir, size: { width: 1280, height: 720 } } });
    const p = await ctx.newPage(); const vStart = Date.now(); p.on('pageerror', e => errs.push(name + ': ' + e.message));
    await p.goto('http://localhost:8090/?test=1' + q); await p.waitForTimeout(1200);
    await p.getByText(/TAP TO START/i).click().catch(() => {}); await p.waitForTimeout(1500);
    await p.mouse.click(640, 360); await p.waitForTimeout(1500); await p.click('#goBtn').catch(() => {}); await p.waitForTimeout(3000);
    const r = await p.evaluate(async ({ c }) => {
      const { Round } = await import('/js/play.js'); const { state } = await import('/js/util.js'); const a = window.__sitgsTest.app;
      const buf = await (await fetch(`demo/${c.mode}.json.gz`)).arrayBuffer();
      const u8 = new Uint8Array(buf);
      const text = u8[0] === 0x1f ? await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(u8);
      const book = JSON.parse(text).find(x => x.id === c.id); const ev = book.events;
      const s = c.s ?? 0, e = c.e ?? ev.length - 1;
      const round = new Round({ board: a.board, ui: a.ui, bet: 1, mode: c.mode });
      round.tellDue = ['base', 'swarm_spin'].includes(c.mode) && ev.some(x => x.type === 'freeSpinTrigger' || x.type === 'breach');
      const fast = v => { state.turboLevel = v ? 2 : 0; state.turbo = !!v; };
      let t0 = 0, t1 = 0, bt = 0;
      fast(s > 0);
      for (let i = 0; i <= e; i++) {
        if (i === s) { fast(false); await new Promise(r => setTimeout(r, s > 0 ? 900 : 0)); t0 = Date.now(); }
        if (ev[i].type === 'breach' && !bt) bt = Date.now();
        const fn = round[`on_${ev[i].type}`]; if (fn) await fn.call(round, ev[i]);
      }
      t1 = Date.now();
      return { t0, t1, bt, box: (() => { const r = document.getElementById('board').getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; })() };
    }, { c });
    await p.waitForTimeout(1600);
    const v = p.video(); await ctx.close(); const path = await v.path();
    const meta = { video: path, t0: (r.t0 - vStart) / 1000, t1: (r.t1 - vStart) / 1000, bt: r.bt ? (r.bt - vStart) / 1000 : 0, box: r.box };
    fs.writeFileSync(`${dir}/meta.json`, JSON.stringify(meta)); console.log(name, JSON.stringify(meta));
  }
  console.log('errors', JSON.stringify(errs)); await b.close();
})();
