// Start-up and the round loop. One build serves three ways in:
//   RGS mode    ?sessionID=…&rgs_url=…  real money / coins through Engine's wallet API
//   Replay mode ?replay=true&game=…&version=…&mode=…&event=…&rgs_url=…  plays one recorded round, no wallet
//   Demo mode   no sessionID: draws real rounds sampled from the math's books, with fun coins only
import { $, IMG, state, waitRaw } from './util.js';
import { T, setSocial, setCurrency, money, MODE_NAMES, social } from './text.js';
import { params, RgsClient, DemoClient, fetchReplay, RgsError } from './net.js';
import { unlock, ambience, sfx } from './audio.js';
import { Board } from './board.js';
import { initFx, clearFx } from './fx.js';
import { UI } from './ui.js';
import { Round } from './play.js';
import { logoSVG } from './logo.js';
import { initScene } from './scene.js';
import { playIntro } from './intro.js';

// the Gremory Studios studio intro plays over the loader while assets load behind it
playIntro();

$('#loaderLogo').innerHTML = logoSVG();
$('#title').innerHTML = logoSVG();
// What the game is about, shown on the intro screen under the logo
$('#loaderFeat').innerHTML = [
  ['sym_S', '3 to 6 Broadcasts start 4 bonus tiers'],
  ['sym_W', 'Beeswax Wilds seal whole reels'],
  ['sym_F', 'Blooms multiply every win'],
  ['sym_Z', 'Survive 7 Days, win up to 15,000x'],
].map(([img, txt]) => `<div class="lf"><img src="${IMG(img)}" alt=""><span>${txt}</span></div>`).join('');

// From the math (game_config.py / the published index.json). Costs are multiples of the bet.
// Bet mode ids are the math's mode names (publish_files/index.json), the same names players see.
const NO_REELS = new Set(['max_mutation']);
const COSTS = { base: 1, get_bonus: 100, day_4_start: 125, beekeeper_bonus: 250, bloom_season: 500, last_stand: 1000, max_mutation: 1000, swarm_spin: 20,
  bonus_hunt_5: 2.7, bonus_hunt_10: 4.7, bonus_hunt_20: 8.8, bonus_hunt_40: 17 };
// Bonus Hunt steps (the slider): the published chance of a bonus per spin, as "about 1 in N" (math report, Dec 16)
const HUNT = { bonus_hunt_5: { x: 5, every: 61 }, bonus_hunt_10: { x: 10, every: 31 }, bonus_hunt_20: { x: 20, every: 15 }, bonus_hunt_40: { x: 40, every: 8 } };
const RTP = '96.30';
const PAYTABLE = { // 3, 4, 5 of a kind (Scatter: 3, 4, 5, 6), in multiples of the bet
  H1: [0.5, 2, 7.5], H2: [0.4, 1.5, 5], H3: [0.3, 1, 4], H4: [0.3, 0.8, 3],
  L1: [0.2, 0.4, 1.5], L2: [0.1, 0.3, 1.2], L3: [0.1, 0.2, 1], L4: [0.1, 0.2, 0.8], S: [1, 5, 25, 50],
};
const PRELOAD = [
  'sym_H1', 'sym_H2', 'sym_H3', 'sym_H4', 'sym_L1', 'sym_L2', 'sym_L3', 'sym_L4', 'sym_W', 'sym_F', 'sym_S', 'sym_Z',
  'bee_up', 'bee_level', 'bee_down', 'bee_body_up', 'bee_body_level', 'bee_body_down', 'bee_belly', 'bee_jaw', 'bee_head', 'bee_leg_fa', 'bee_leg_fb', 'bee_leg_mid', 'bee_leg_hind', 'ooze_drip', 'fx_wax', 'fx_splat', 'fx_slime', 'fx_splinters', 'fx_glass', 'fx_smoke', 'fx_burst', 'fx_explosion',
  'glow_shield', 'glow_ring', 'glow_search', 'glow_burst', 'card_bonus', 'card_day4', 'card_shield', 'card_bloom', 'card_breach', 'card_laststand', 'card_max', 'max_letters', 'hive_queen',
  ...Object.keys(COSTS).filter(m => m !== 'base' && !HUNT[m]).flatMap(m => [`tile_${m}_land`, `tile_${m}_port`]), 'fx/logo_backing',
  ...['lightning', 'smoke', 'flowers', 'glassbee', 'queen'].map(n => `fx/ex_${n}`),
  ...['H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4', 'S', 'W', 'F', 'Z'].map(n => `fx/sa_${n}`),
];

const app = {
  costs: COSTS, hunt: HUNT, rtp: RTP, paytable: PAYTABLE,
  feature: null,   // the Bonus Hunt step that is on (every spin plays that mode), or null
  get spinMode() { return this.feature || 'base'; },
  setFeature(m) {
    if (this.busy || this.auto) return;
    this.feature = m && HUNT[m] ? m : null;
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
  startAuto(cfg) { this.auto = cfg; this.ui.setBusy(this.busy); this.autoNext(); },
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
    await waitRaw(state.turbo ? 150 : 400);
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
    const r = new Round({ board: this.board, ui: this.ui, bet, mode, preSpun, cost: COSTS[mode] || 1 });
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
  stage.style.transform = `translate(-50%, -50%) scale(${k})`;
  stage.style.transformOrigin = 'center center';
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
  app.ui = new UI(app);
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
    $('#loader .lbar').style.display = 'none';
    return;
  }
  await pre;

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
  if (replay) $('#goBtn').textContent = T.play;
  await new Promise(res => ($('#goBtn').onclick = res));
  unlock();
  loader.remove();

  if (replay) return runReplay(replay);
  ambience('base');
  if (init.round) {
    app.busy = true; app.ui.setBusy(true);
    await app.playRound(init.round, app.bet, init.round.mode, false);
    app.busy = false; app.ui.setBusy(false);
  }
}

async function runReplay(rep) {
  const stage = $('#stage');
  stage.classList.add('replay');
  const bet = rep.amount || 1;
  const cost = COSTS[rep.mode] || 1;
  $('#replayHead').textContent = T.replayHead(MODE_NAMES[rep.mode] || rep.mode, money(bet), cost !== 1 ? money(bet * cost) : '');
  const btn = $('#replayBtn');
  btn.textContent = T.play;
  ambience('base');
  const go = async () => {
    btn.disabled = true;
    clearFx();
    const r = new Round({ board: app.board, ui: app.ui, bet, mode: rep.mode, cost: COSTS[rep.mode] || 1 });
    try { await r.run(rep.events); } catch (e) { /* keep the replay usable */ }
    btn.textContent = T.playAgain;
    btn.disabled = false;
  };
  btn.onclick = go;
}

if (params.test) window.__sitgsTest = { app, errors: [] };
boot();
