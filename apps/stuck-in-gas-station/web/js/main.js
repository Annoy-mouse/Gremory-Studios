// Start-up and the round loop. One build serves three ways in:
//   RGS mode    ?sessionID=…&rgs_url=…  real money / coins through Engine's wallet API
//   Replay mode ?replay=true&game=…&version=…&mode=…&event=…&rgs_url=…  plays one recorded round, no wallet
//   Demo mode   no sessionID: draws real rounds sampled from the math's books, with fun coins only
import { $, IMG, state, waitRaw, tsp } from './util.js';
import { T, setSocial, setCurrency, money, MODE_NAMES, social } from './text.js';
import { params, RgsClient, DemoClient, fetchReplay, RgsError } from './net.js';
import { unlock, ambience, sfx } from './audio.js';
import { Board, PARTS } from './board.js';
import { boardFrame } from './frame.js';
import { initFx, clearFx, zbLoad, zbLoadRest } from './fx.js';
import { UI } from './ui.js';
import { Round } from './play.js';
import { logoSVG } from './logo.js';
import { initScene } from './scene.js';
import { playIntro } from './intro.js';
import { initHud } from './hud.js';

// the Gremory Studios studio intro plays over the loader while assets load behind it
playIntro();

$('#loaderLogo').innerHTML = logoSVG();
$('#title').innerHTML = logoSVG();
// What the game is about, shown on the intro screen under the logo
$('#loaderFeat').innerHTML = [
  ['sym_S', '3+ Broadcasts start a bonus'],
  ['sym_W', 'Beeswax Wilds seal whole reels'],
  ['sym_F', 'Blooms multiply every win'],
  ['sym_Z', 'Survive 7 Days for up to 15,000x'],
].map(([img, txt]) => `<div class="lf"><img src="${IMG(img)}" alt=""><span>${txt}</span></div>`).join('');

// From the math (game_config.py / the published index.json). Costs are multiples of the bet.
// Bet mode ids are the math's mode names (publish_files/index.json), the same names players see.
const NO_REELS = new Set(['max_mutation']);
const COSTS = { base: 1, get_bonus: 100, day_4_start: 125, beekeeper_bonus: 250, bloom_season: 500, last_stand: 1000, max_mutation: 1000, swarm_spin: 20,
  bonus_hunt_5: 2.7, bonus_hunt_10: 4.7, bonus_hunt_20: 8.8, bonus_hunt_40: 17 };
// Bonus Hunt steps (the slider): the published chance of a bonus per spin, as "about 1 in N" (math README-MATH.md, Dec 17)
const HUNT = { bonus_hunt_5: { x: 5, every: 52 }, bonus_hunt_10: { x: 10, every: 27 }, bonus_hunt_20: { x: 20, every: 14 }, bonus_hunt_40: { x: 40, every: 7 } };
const RTP = '96.30';
const PAYTABLE = { // 3, 4, 5 of a kind (Scatter: 3, 4, 5, 6), in multiples of the bet
  H1: [0.5, 2, 7.5], H2: [0.4, 1.5, 5], H3: [0.3, 1, 4], H4: [0.3, 0.8, 3],
  L1: [0.2, 0.4, 1.5], L2: [0.1, 0.3, 1.2], L3: [0.1, 0.2, 1], L4: [0.1, 0.2, 0.8], S: [1, 5, 25, 50],
};
// What the loading bar waits for: the base game (symbols and their win strips, the frame, the wax, the base effects;
// the mascot's everyday clips load with it, js/fx.js zbLoad). Everything else, the bonus menu's cards, the bonus,
// Overrun, knock and MAX art and the mascot's rarer clips, loads in the background once the game has started, in
// parallel (LATER, and zbLoadRest); if a player gets there first the browser fetches it on the spot.
const PRELOAD = [
  'sym_H1', 'sym_H2', 'sym_H3', 'sym_H4', 'sym_L1', 'sym_L2', 'sym_L3', 'sym_L4', 'sym_W', 'sym_F', 'sym_S', 'sym_Z',
  'frame/frame', 'ooze_drip', 'fx_wax', 'fx/wax_lock', 'fx/wax_plates', 'fx/cell_breach',
  'fx_splat', 'fx_slime', 'fx_splinters', 'fx_glass', 'fx_smoke', 'fx_burst', 'fx_explosion',
  'glow_shield', 'glow_ring', 'glow_search', 'glow_burst', 'card_bonus', 'fx/logo_ink',
  // every symbol's win rig pieces (board.js PARTS)
  ...Object.entries(PARTS).flatMap(([n, r]) => ['calm', 'open', ...r.fly.map(f => f[0])].map(p => `parts/${n}/${p}`)),
];
// Only the layout on show: the bonus cards and backgrounds come in a landscape and a portrait version, and a player
// who turns the device gets the other one fetched on the spot.
const LATER = (lay = 'land') => [
  ...Object.keys(COSTS).filter(m => m !== 'base' && !HUNT[m]).map(m => `tile_${m}_${lay}`),
  'hero_last_stand', 'hero_bloom_season', 'bee_cluster', 'hunt_icon_wide', 'hunt_knob_face',
  'fx/knock', 'fx/heli',
  'card_day4', 'card_shield', 'card_bloom', 'card_breach', 'card_laststand', 'card_max', 'max_letters', 'hive_queen',
  ...['lightning', 'smoke', 'flowers', 'glassbee', 'queen'].map(n => `fx/ex_${n}`),
  ...['bonus', 'getbonus', 'day4', 'beekeeper', 'bloom', 'laststand', 'queen'].map(n => `bg_${n}_${lay}`),
];
// two quiet streams side by side, one file at a time each: the bonus art, and the mascot's other clips
function loadLater() {
  const lay = document.getElementById('stage')?.classList.contains('port') ? 'port' : 'land';
  (async () => { for (const n of LATER(lay)) await new Promise(res => { const im = new Image(); im.onload = im.onerror = res; im.src = IMG(n); }); })();
  zbLoadRest();
}

const app = {
  costs: COSTS, hunt: HUNT, rtp: RTP, paytable: PAYTABLE,
  feature: null,   // the mode every spin plays: a Bonus Hunt step, or a bonus bought from the menu; null for base
  get spinMode() { return this.feature || 'base'; },
  setFeature(m) {
    if (this.busy || this.auto) return;
    this.feature = m && m !== 'base' && COSTS[m] != null ? m : null;
    this.ui.setFeature(this.feature);
    this.ui.setBet(this.bet, this.canDown(), this.canUp());
  },
  client: null, balance: 0, levels: [1], betIdx: 0, busy: false, auto: null, ui: null, board: null,
  get bet() { return this.levels[this.betIdx]; },
  canUp() { return this.betIdx < this.levels.length - 1; },
  canDown() { return this.betIdx > 0; },
  canStart() { return !this.busy && !this.auto && !this.ui.modalOpen; },
  changeBet(d) {
    if (this.busy || this.auto) return;
    this.betIdx = Math.max(0, Math.min(this.levels.length - 1, this.betIdx + d));
    this.ui.setBet(this.bet, this.canDown(), this.canUp());
    try { localStorage.setItem('sitgs-bet', String(this.bet)); } catch (e) { /* */ }
  },
  spinPressed() {
    if (this.auto) { this.stopAuto(); return; }
    if (this.busy) { state.quick = true; state.skipCount = true; return; } // slam stop
    if (this.ui.modalOpen) return;
    this.play(this.spinMode);
  },
  startAuto(cfg) { this.auto = { total: cfg.left, ...cfg }; this.ui.setBusy(this.busy); this.autoNext(); },
  stopAuto() { this.auto = null; this.ui.setBusy(this.busy); },
  async autoNext() {
    if (!this.auto || this.busy) return;
    if (this.auto.left <= 0) { this.stopAuto(); return; }
    this.auto.left--;
    this.ui.setBusy(true);
    const r = await this.play(this.spinMode, true);
    if (!this.auto) return;
    if (!r || r.error) { this.stopAuto(); return; }
    if (this.auto.stopOnBonus && r.bonus) { this.stopAuto(); return; }
    if (this.auto.stopOnWin && r.win >= this.auto.stopOnWin * this.bet) { this.stopAuto(); return; }
    // the HUD's limits, in money: a single win this big, or this much lost since autoplay started
    if (this.auto.winLimit != null && r.win >= this.auto.winLimit) { this.stopAuto(); return; }
    if (this.auto.lossLimit != null && this.auto.startBalance - this.balance >= this.auto.lossLimit) { this.stopAuto(); return; }
    await waitRaw(tsp(400, 150, 60));
    this.autoNext();
  },
  resetDemo() { if (this.client.kind === 'demo') { this.balance = this.client.topUp(); this.ui.setBalance(this.balance); } },

  async play(mode, fromAuto = false) {
    if (this.busy) return null;
    if (!fromAuto && this.auto) return null;
    const bet = this.bet;
    const cost = bet * COSTS[mode];
    if (this.balance + 1e-9 < cost) { // never send a play the balance can't cover
      this.stopAuto();
      await this.ui.message(T.noFunds, { button: 'OK' });
      return { error: true };
    }
    this.busy = true;
    this.ui.setBusy(true);
    this.ui.winMsg('');
    this.ui.setWin(0);
    clearFx();
    state.quick = false; state.skipCount = false;
    // MAX Mutation has no reels (its book is one maxAttack event), so don't start them spinning:
    // nothing in that round would stop them.
    const reels = !NO_REELS.has(mode);
    if (reels) { this.board.spinStart(); sfx.spin(); }
    let res;
    try {
      res = await this.client.play(bet, mode);
    } catch (e) {
      this.board.setBoard(this.board.current);
      this.busy = false; this.ui.setBusy(false);
      this.stopAuto();
      await this.showError(e);
      return { error: true };
    }
    this.balance = res.balance;
    this.ui.setBalance(this.balance);
    const out = await this.playRound(res.round, bet, mode, reels);
    this.busy = false;
    this.ui.setBusy(false);
    return out;
  },

  async playRound(round, bet, mode, preSpun) {
    const r = new Round({ board: this.board, ui: this.ui, bet, mode, preSpun });
    let bonus = false;
    try {
      bonus = round.events.some(e => e.type === 'freeSpinTrigger');
      await r.run(round.events);
    } catch (e) {
      // an animation error must never block paying out the round
      if (window.__sitgsTest) window.__sitgsTest.errors.push(e);
    }
    const win = round.payout ?? r.amt(r.total);
    if (round.payoutMultiplier > 0 || round.payout > 0) {
      try {
        const end = await this.client.endRound();
        this.balance = end.balance;
      } catch (e) { await this.showError(e); return { error: true }; }
    }
    this.ui.setBalance(this.balance);
    return { win, bonus };
  },

  // watch a finished round again (History or a Stake replay link): its events on the reels, no wallet
  async watchRound(rec) {
    this.busy = true;
    this.ui.setWin(0); this.ui.winMsg(''); clearFx();
    state.quick = false; state.skipCount = false;
    const r = new Round({ board: this.board, ui: this.ui, bet: rec.bet, mode: rec.mode });
    try { await r.run(rec.events); } catch (e) { /* keep the replay usable */ }
    this.busy = false;
  },
  endWatch() { clearFx(); this.ui.exitBonus(); this.ui.winMsg(''); this.ui.setWin(0); this.ui.setBalance(this.balance); },

  async showError(e) {
    const code = e instanceof RgsError ? e.code : 'ERR';
    let msg = T.genericError;
    if (code === 'ERR_IPB') msg = T.noFunds;
    else if (code === 'ERR_IS' || code === 'ERR_ATE' || code === 'ERR_SESSION') msg = T.sessionError;
    else if (code === 'ERR_NET' || code === 'ERR_URL' || code.startsWith('HTTP_5')) msg = T.connError;
    await this.ui.message(msg, { button: 'OK' });
  },
};

// ---- layout: one fixed logical stage (1920x1080 or 1080x1920) scaled to fit the window ----
function fit() {
  const W = window.innerWidth, H = window.innerHeight;
  const port = H > W * 1.05;
  const stage = $('#stage');
  if (app.ui) app.ui.setLayout(port); else { stage.classList.toggle('port', port); stage.classList.toggle('land', !port); }
  const sw = port ? 1080 : 1920, sh = port ? 1920 : 1080;
  const k = Math.min(W / sw, H / sh);
  // a landscape window taller than 16:9: the game moves down so 3/4 of the spare height is above it (room for the
  // logo) and 1/4 below; centred otherwise
  const dy = port ? 0 : Math.max(0, H - sh * k) / 4;
  stage.style.transform = `translate(-50%, calc(-50% + ${dy.toFixed(1)}px)) scale(${k})`;
  // the game itself fits inside the screen; its painted background is scaled up to cover the whole screen (including
  // the extra height above a game moved down), so there are no empty bands on screens that are not exactly 16:9
  stage.style.setProperty('--bgk', String(Math.max(W / sw, (H + 2 * dy) / sh) / k + 0.002));
  stage.style.transformOrigin = 'center center';
  // sky above the stage (stage px): with room for a real logo it moves there, top-centre over the reels, and fills the
  // whole gap from the top of the screen down to the reel frame (8px clear of it), up to 520 stage px tall
  const sky = (H / k - sh) / 2 + dy / k;
  const frame = $('#board .bframe')?.getBoundingClientRect();
  const room = frame && frame.height ? (frame.top - 6 * k - 8) / k : sky + 30;
  const logoH = Math.min(520, room);
  stage.classList.toggle('sky', !port && logoH >= 120);
  stage.style.setProperty('--sky', `${Math.max(0, sky).toFixed(1)}px`);
  stage.style.setProperty('--logoh', `${logoH.toFixed(1)}px`);
  hudZoom(W, H, port);
  requestAnimationFrame(() => requestAnimationFrame(fitSide));
}

// The Gremory HUD sizes its corners to the screen by itself (--hud-auto-zoom). The old bar needed --hud-zoom set from
// the room under the reels; the corner HUD does not, so any value left from before is cleared.
function hudZoom() {
  document.documentElement.style.removeProperty('--hud-zoom');
}

// On short landscape screens (a phone on its side) the HUD's BONUS corner reaches up into the side panel: the panel
// shrinks from its top until it ends above the corner. Measured after the HUD has drawn at its new size.
function fitSide() {
  const side = $('#side'), tile = document.querySelector('#hudRoot .tile.bonus');
  if (!side) return;
  side.style.transform = ''; side.style.transformOrigin = '';
  if (!tile || !$('#stage').classList.contains('land')) return;
  const s = side.getBoundingClientRect(), t = tile.getBoundingClientRect();
  if (t.right < s.left || t.left > s.right || t.top >= s.bottom - 2) return;
  // the bonus CSS may already scale the panel (#stage.land.inbonus #side): shrink further from that, never grow it,
  // and keep that rule's top-left origin so the panel stays clear of the reel frame
  const cs = getComputedStyle(side).transform, m = cs && cs !== 'none' ? new DOMMatrix(cs).a : 1;
  const k = m * Math.max(0.55, (t.top - 8 - s.top) / s.height);
  side.style.transformOrigin = m < 0.999 ? '0 0' : 'top center';
  side.style.transform = `scale(${k.toFixed(3)})`;
}

function preload(onProgress) {
  let done = 0;
  const all = PRELOAD.map(n => new Promise(res => {
    const im = new Image();
    im.onload = im.onerror = () => { done++; onProgress(done / (PRELOAD.length + 1)); res(); };
    im.src = IMG(n);
  }));
  const font = document.fonts ? document.fonts.load('40px Bangers').catch(() => {}) : Promise.resolve();
  return Promise.all([...all, font.then(() => { done++; onProgress(done / (PRELOAD.length + 1)); })]);
}

async function boot() {
  setSocial(params.social);
  fit();
  window.addEventListener('resize', fit);
  const bar = $('#loader .lbar i');
  const pre = preload(p => (bar.style.width = `${Math.round(p * 100)}%`));
  initFx($('#stage'));
  initScene($('#stage'));
  app.board = new Board($('#board'));
  app.board.frame = boardFrame($('#board'));
  app.ui = new UI(app);
  app.hud = initHud(app, $('#hudRoot'));
  setTimeout(fitSide, 300);
  // entering or leaving the bonus changes the panel (its CSS scale and contents), so fit it again then
  new MutationObserver(() => requestAnimationFrame(fitSide)).observe($('#stage'), { attributes: true, attributeFilter: ['class'] });
  fit();

  let init = null, replay = null;
  try {
    if (params.replay) {
      replay = await fetchReplay();
    } else if (params.sessionID) {
      app.client = new RgsClient();
      init = await app.client.init();
    } else {
      app.client = new DemoClient(COSTS);
      init = await app.client.init();
    }
  } catch (e) {
    await pre;
    $('#loaderMsg').textContent = params.replay ? T.replayError : T.connError;
    if (params.replay) app.hud.replayError(T.replayError);
    $('#loader .lbar').style.display = 'none';
    return;
  }
  await Promise.all([pre, zbLoad().catch(() => {})]);   // the mascot's everyday clips too, so he's there at once

  if (init) {
    setCurrency(init.currency);
    app.client.currency = init.currency;
    app.balance = init.balance;
    app.levels = init.betLevels.length ? init.betLevels : [1];
    let idx = app.levels.findIndex(v => Math.abs(v - init.defaultBet) < 1e-9);
    if (app.client.kind === 'demo') {
      try { const saved = Number(localStorage.getItem('sitgs-bet')); const j = app.levels.indexOf(saved); if (j >= 0) idx = j; } catch (e) { /* */ }
    }
    app.betIdx = idx >= 0 ? idx : 0;
    if (init.round) { // resume an unfinished round at its own bet
      const b = init.round.amount / (COSTS[init.round.mode] || 1);
      const j = app.levels.findIndex(v => Math.abs(v - b) < 1e-9);
      if (j >= 0) app.betIdx = j;
    }
    app.ui.setBalance(app.balance);
    app.ui.setBet(app.bet, app.canDown(), app.canUp());
    app.ui.setWin(0);
  } else {
    setCurrency(params.currency || (social ? 'XGC' : 'USD'));
  }

  const loader = $('#loader');
  loader.classList.add('ready');
  loadLater();   // the rest starts downloading while the Tap to Start screen waits
  if (replay) $('#goBtn').textContent = T.play;
  await new Promise(res => ($('#goBtn').onclick = res));
  unlock();
  loader.remove();

  if (replay) return runReplay(replay);
  ambience('base');
  // a round left open on the RGS: Resume plays it from the start, Skip (bonus rounds) goes straight to its result
  if (init.round) {
    const r = init.round, mode = r.mode || 'base';
    const isBonus = r.events.some(e => e.type === 'freeSpinTrigger' || e.type === 'maxAttack') || (mode !== 'base' && !app.hunt[mode]);
    app.busy = true; app.ui.setBusy(true);
    const finish = () => { app.hud.resume(null); app.busy = false; app.ui.setBusy(false); };
    app.hud.resume({
      title: MODE_NAMES[mode] || 'Unfinished round', bet: app.bet,
      onresume: async () => { app.hud.resume(null); await app.playRound(r, app.bet, mode, false); finish(); },
      onskip: isBonus ? async () => {
        app.hud.resume(null);
        const win = r.payout ?? 0;
        if (r.payoutMultiplier > 0 || win > 0) {
          try { const end = await app.client.endRound(); app.balance = end.balance; } catch (e) { await app.showError(e); }
        }
        app.ui.setBalance(app.balance); app.ui.setWin(win);
        app.ui.winMsg(win > 0 ? `${T.win} <b>${money(win)}</b>` : '');
        finish();
      } : undefined,
    });
  }
}

// a Stake replay link: the HUD's replay mode (Start Replay, then the result, Replay again)
function runReplay(rep) {
  ambience('base');
  app.hud.replayLink({ events: rep.events, bet: rep.amount || 1, mode: rep.mode, win: rep.payout ?? (rep.amount || 1) * (rep.payoutMultiplier || 0) });
}

if (params.test) window.__sitgsTest = { app, errors: [] };
boot();

// ?fps=1, or the F key: a frame-rate readout in the corner, for checking smoothness on real hardware (off by
// default). Shows frames per second over the last second, the slowest frame in ms, and the share of frames that
// missed 30 fps. Long-press it to copy the last minute's readings. F again hides it.
let fpsEl = null;
function fpsMeter() {
  if (fpsEl) { fpsEl.hidden = !fpsEl.hidden; return; }
  const el = fpsEl = document.createElement('div');
  el.style.cssText = 'position:fixed;left:6px;top:6px;z-index:99999;font:600 13px/1.25 monospace;color:#cfff8a;'
    + 'background:rgba(0,0,0,.72);padding:5px 8px;border-radius:6px;pointer-events:auto;white-space:pre';
  document.body.appendChild(el);
  let last = performance.now(), frames = [], log = [];
  const tick = t => {
    frames.push(t - last); last = t;
    const sum = frames.reduce((a, b) => a + b, 0);
    if (sum >= 1000) {
      const fps = Math.round(frames.length * 1000 / sum), worst = Math.round(Math.max(...frames));
      const slow = Math.round(100 * frames.filter(f => f > 34).length / frames.length);
      el.textContent = `${fps} fps\nworst ${worst} ms\nslow ${slow}%`;
      el.style.color = fps >= 50 ? '#cfff8a' : fps >= 30 ? '#ffd25a' : '#ff7a6b';
      log.push(`${fps}/${worst}/${slow}`); if (log.length > 60) log.shift();
      frames = [];
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  let hold; el.addEventListener('pointerdown', () => { hold = setTimeout(() => navigator.clipboard?.writeText(log.join(' ')), 700); });
  el.addEventListener('pointerup', () => clearTimeout(hold));
}
if (new URLSearchParams(location.search).get('fps') === '1') fpsMeter();
window.addEventListener('keydown', e => { if ((e.key === 'f' || e.key === 'F') && !e.ctrlKey && !e.metaKey && !e.altKey && !/input|textarea/i.test(e.target?.tagName || '')) fpsMeter(); });
