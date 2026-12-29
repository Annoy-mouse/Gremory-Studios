// The game's shell: balance / bet / win readouts, buttons, the bonus HUD and every overlay
// (Get Bonus menu, cost confirmation, autoplay panel, rules, menu, messages, big-win splash, bonus summary).
import { $, h, IMG, state, countUp, anim, wait, tsp } from './util.js';
import { T, money, mult, MODE_NAMES, MODE_BLURB, CARD_BLURB, SYMBOL_NAMES, social } from './text.js';
import { sfx, setMuted, isMuted, setTurbo } from './audio.js';
import { roamingBee, shake, flash } from './fx.js';
import { weather } from './scene.js';
import { burst } from './burst.js';
import { splats } from './winfx.js';
import { bmText, bmWidth, bmHTML } from './bmfont.js';
import { music } from './music.js';

// Big win steps, in multiples of the bet (same thresholds as tierOf in play.js)
const WIN_STEPS = [
  { x: 20, level: 6, name: 'BIG WIN' }, { x: 50, level: 7, name: 'MEGA WIN' }, { x: 150, level: 8, name: 'EPIC WIN' },
  { x: 500, level: 9, name: 'APOCALYPSE WIN' }, { x: 15000, level: 10, name: 'MAX WIN' },
];

const DAY_MULTS = [1, 2, 3, 4, 6, 8, 10];
const BUY_ORDER = ['get_bonus', 'day_4_start', 'beekeeper_bonus', 'bloom_season', 'last_stand', 'max_mutation', 'swarm_spin'];
// Bonus menu posters (the house style of Funguy / Storm Area 51): the background each feature plays on
// (tile_<mode>_land) behind a piece of the game's own art, the name, a volatility scale, one or two lines, the price
// and a pill button. vol: 1-5 from each mode's spread (README-MATH.md); hero: art pictures drawn over the scene.
const POSTER = {
  get_bonus: { vol: 4, hero: ['bee_cluster'], tint: '#ffb627' },
  day_4_start: { vol: 4, hero: ['sym_Z'], tint: '#9b8cff' },
  beekeeper_bonus: { vol: 3, hero: ['glow_shield'], tint: '#5fd8ff' },
  bloom_season: { vol: 2, hero: ['hero_bloom_season'], tint: '#ff8a3d' },
  last_stand: { vol: 2, hero: ['hero_last_stand'], tint: '#ff5a3a' },
  max_mutation: { vol: 5, hero: ['hive_queen'], tint: '#a6ff3a' },
  swarm_spin: { vol: 3, hero: ['sym_W'], tint: '#ffd84a' },
};
// the card art (card_*) still backs the bonus button and the feature banners in play.js.

// One background per bonus: <name>_land (1920x1080) and <name>_port (1080x1920) in assets/img. A layout uses a
// bonus's own picture once that file is listed in BG_READY, otherwise the shared bg_bonus.
const BONUS_BG = { week: 'bg_getbonus', day4: 'bg_day4', shield: 'bg_beekeeper', bloom: 'bg_bloom', queen: 'bg_queen', laststand: 'bg_laststand' };
const HUNT_ORDER = ['bonus_hunt_5', 'bonus_hunt_10', 'bonus_hunt_20', 'bonus_hunt_40'];
const MODE_KIND = { bonus_hunt_5: 'week', bonus_hunt_10: 'week', bonus_hunt_20: 'week', bonus_hunt_40: 'week', get_bonus: 'week', day_4_start: 'day4', beekeeper_bonus: 'shield', bloom_season: 'bloom', last_stand: 'laststand', max_mutation: 'queen', swarm_spin: 'week', base: 'week' };
const BG_READY = new Set(['bg_bonus', 'bg_getbonus', 'bg_day4', 'bg_beekeeper', 'bg_bloom', 'bg_laststand', 'bg_queen']
  .flatMap((n) => [`${n}_land`, `${n}_port`]));

export class UI {
  constructor(app) {
    this.app = app; // the controller in main.js
    this.stage = $('#stage');
    this.modalOpen = false;
    this.bigOpen = false;
    this.labels();
    this.bind();
    this.buildHud();
    $('#buyImg').src = IMG('card_bonus');
    $('#bgBase').src = IMG(this.stage.classList.contains('port') ? 'bg_base_port' : 'bg_base_land');
    this.bonusBg = 'bg_bonus'; this.showBonusBg();
    $('#bigwin .bwglow').src = IMG('glow_ring');
    // Mascot bee: wanders beside the reels (right of the board in landscape; in portrait the open ground under the
    // board, clear of the logo and above the HUD).
    // Portrait: the HUD sizes itself to the screen, so his floor is measured: the stinger stays above the balance,
    // win and bet labels, and he shrinks a little where the gap under the board is short (tablets).
    let floor = 1638, floorAt = -1e9;
    const hudTop = () => {
      const now = performance.now();
      if (now - floorAt > 500) {
        floorAt = now;
        const s = this.stage.getBoundingClientRect(), k = s.width / this.stage.offsetWidth || 1;
        const tops = [...document.querySelectorAll('.r-label')].map(e => e.getBoundingClientRect()).filter(r => r.width).map(r => (r.top - s.top) / k).filter(y => y > 1400 && y < 1800);
        if (tops.length) floor = Math.round(Math.min(...tops));
      }
      return floor;
    };
    const portZone = () => {
      const f = hudTop() - 36, size = Math.round(Math.max(220, Math.min(310, (f - 1340) / 0.92))), y1 = f - size * 0.48;
      return { x0: 200, x1: 880, y0: y1 - 25, y1, size };
    };
    this.roamBee = roamingBee($('.world'), () => this.stage.classList.contains('port')
      ? portZone()
      : { x0: 1625, x1: 1735, y0: 300, y1: 640, size: 330 });
    // poke him: one tap, he roars and loops round; three quick taps, he flinches away; five, he loses it and
    // shakes the screen. A hover gets a snarl.
    const rb = this.roamBee;
    let taps = [];
    rb.addEventListener('pointerdown', e => {
      if (weather.raining) return;   // he's gone while it rains
      e.stopPropagation();
      const now = performance.now(); taps = taps.filter(t => now - t < 2500); taps.push(now); rb.tapped?.();
      if (taps.length >= 5) { taps = []; rb.mood?.('excited', 2.4); rb.roar?.(1100); shake(undefined, 12, 450); flash('#a6ff3a', 200); sfx.swarmLand(); }
      else if (taps.length >= 3) { rb.mood?.('scared', 0.9); rb.play?.('scared'); sfx.meter?.(); }
      else { rb.mood?.('excited', 1.3); rb.roar?.(950); sfx.swarmLand(); }
    });
    rb.addEventListener('pointerenter', () => rb.roar?.(420));
    // (he no longer follows the pointer around: it kept him moving all the time)
    this.refreshSound();
  }

  labels() {
    $('#balK').textContent = T.balance; $('#betK').textContent = T.bet; $('#winK').textContent = T.win;
    $('#spinLbl').textContent = T.spin; $('#buyLbl').textContent = T.bonusBtn;
    $('#betUp').setAttribute('aria-label', T.betUp); $('#betDown').setAttribute('aria-label', T.betDown);
    $('#autoBtn').setAttribute('aria-label', T.autoplay); $('#turboBtn').setAttribute('aria-label', T.turbo);
  }

  setLayout(port) {
    this.stage.classList.toggle('port', port); this.stage.classList.toggle('land', !port);
    $('#bgBase').src = IMG(port ? 'bg_base_port' : 'bg_base_land');
    this.showBonusBg();
  }
  // Which bonus background to show: the bonus's own once it exists, otherwise the shared one.
  setBonusBg(kind) {
    this.bonusBg = BONUS_BG[kind] || 'bg_bonus';
    this.showBonusBg();
  }
  // Set and decode the bonus background before the shutters slam, so the switch doesn't stall a frame (Dec 28)
  prepBonusBg(kind, mode) {
    this.setBonusBg(kind || MODE_KIND[mode]);   // resolved the same way enterBonus does
    const im = $('#bgBonus');
    return (im.decode ? im.decode() : Promise.resolve()).catch(() => {});
  }
  showBonusBg() {
    const o = this.stage.classList.contains('port') ? 'port' : 'land';
    const name = BG_READY.has(`${this.bonusBg}_${o}`) ? this.bonusBg : 'bg_bonus';
    $('#bgBonus').src = IMG(`${name}_${o}`);
    this.stage.classList.toggle('custombg', name !== 'bg_bonus'); // hides scenery matched to bg_bonus
    this.stage.dataset.bonusbg = name;                             // per-background touches in CSS (Day 4 lightning)
  }

  bind() {
    const A = this.app;
    $('#spinBtn').onclick = () => { sfx.click(); A.spinPressed(); };
    $('#betUp').onclick = () => { sfx.click(); A.changeBet(1); };
    $('#betDown').onclick = () => { sfx.click(); A.changeBet(-1); };
    // with a Bonus Hunt step on, the tag reads OFF and a tap switches it off (as in the house HUD)
    $('#buyBtn').onclick = () => { sfx.click(); if (!A.canStart()) return; if (A.feature) A.setFeature(null); else this.openBuy(); };
    $('#autoBtn').onclick = () => { sfx.click(); if (A.auto) A.stopAuto(); else if (A.canStart()) this.openAuto(); };
    $('#turboBtn').onclick = () => { sfx.click(); state.turbo = !state.turbo; setTurbo(state.turbo); $('#turboBtn').classList.toggle('on', state.turbo); try { localStorage.setItem('sitgs-turbo', state.turbo ? '1' : '0'); } catch (e) { /* */ } };
    $('#soundBtn').onclick = () => { setMuted(!isMuted()); this.refreshSound(); sfx.click(); };
    $('#infoBtn').onclick = () => { sfx.click(); this.openRules(); };
    $('#menuBtn').onclick = () => { sfx.click(); this.openMenu(); };
    $('#bigwin').onclick = () => { state.skipCount = true; };
    $('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && this.closable) this.close(); });
    window.addEventListener('keydown', e => {
      if (e.code !== 'Space' && e.key !== ' ') return;
      e.preventDefault();
      if (e.repeat) return;
      if (this.modalOpen) return; // nothing happens with a menu open
      if (document.querySelector('.hud-panel')) return; // or a HUD panel (menu, bonus, resume, replay)
      if (this.bigOpen) { state.skipCount = true; return; }
      if (this.stage.classList.contains('replay')) return;
      A.spinPressed();
    });
    try { const lv = Number(localStorage.getItem('sitgs-turbo')) || 0; if (lv) { state.turboLevel = lv === 2 ? 2 : 1; state.turbo = true; setTurbo(true); } } catch (e) { /* */ }
  }

  refreshSound() {
    const m = isMuted();
    $('#soundBtn').classList.toggle('on', !m);
    $('#soundBtn .mx').style.display = m ? '' : 'none';
    $('#soundBtn .w1').style.display = m ? 'none' : '';
    $('#soundBtn .w2').style.display = m ? 'none' : '';
  }

  // ---- readouts ----
  setBalance(v) { $('#balV').textContent = money(v); }
  // the bet shown is the price of one spin: with a Bonus Hunt step on, the base bet times its cost (TOTAL BET, in gold)
  setBet(v, canDown, canUp) {
    const A = this.app, f = A.feature;
    $('#betV').textContent = money(f ? v * A.costs[f] : v);
    $('#betK').textContent = f ? T.totalBet : T.bet;
    $('#betStat').classList.toggle('boosted', !!f);
    $('#betDown').disabled = !canDown; $('#betUp').disabled = !canUp;
  }
  setFeature(f) {
    const word = f ? T.offTag : T.bonusBtn;
    const rot = f ? '-8 6 -6' : '-9 6 -5 8 -6', dy = f ? '0 -3 4' : '0 -3 4 -4 3';
    document.querySelectorAll('#buyBtn .tag text').forEach(t => { t.textContent = word; t.setAttribute('rotate', rot); t.setAttribute('dy', dy); });
    $('#buyBtn').classList.toggle('off', !!f);
    $('#buyBtn').setAttribute('aria-label', f ? `${T.huntOff}: ${MODE_NAMES[f]}` : T.buyTitle);
    $('#buyLbl').textContent = word;
  }
  setWin(v) { $('#winV').textContent = money(v); const r = $('#replayWin'); if (r) r.innerHTML = `${T.win} <b>${money(v)}</b>`; }
  winMsg(html) { $('#winMsg').innerHTML = html; }
  popWin() { const w = $('#winbar'); w.classList.remove('pop'); void w.offsetWidth; w.classList.add('pop'); }
  setBusy(busy) {
    const auto = !!this.app.auto;
    $('#betUp').disabled = busy || auto || !this.app.canUp(); $('#betDown').disabled = busy || auto || !this.app.canDown();
    $('#buyBtn').disabled = busy || auto;
    $('#autoBtn').disabled = busy && !auto;
    $('#autoBtn').classList.toggle('on', auto);
    $('#spinBtn').classList.toggle('stop', auto);
    $('#spinLbl').textContent = auto ? T.stop : T.spin;
    $('#autoN').textContent = auto && this.app.auto.left < 1e6 ? T.autoLeft(this.app.auto.left) : '';
  }
  setSpinning(on) { this.spinning = on; $('#spinBtn').classList.toggle('playing', !!on); }

  // ---- bonus HUD ----
  buildHud() {
    const days = $('#days');
    days.innerHTML = '';
    DAY_MULTS.forEach((m, i) => { const c = h('div', 'daycell', `<b>${i + 1}</b><i>x${m}</i>`); days.appendChild(c); });
    const meter = $('#meter');
    meter.innerHTML = '';
    for (let i = 0; i < 3; i++) { const s = h('div', 'mslot'); s.innerHTML = `<img src="${IMG('sym_Z')}" alt="">`; meter.appendChild(s); }
  }
  enterBonus(totalFs, mode, kind) {
    this.setBonusBg(kind || MODE_KIND[mode]);
    this.stage.classList.add('inbonus');
    [...$('#days').children].forEach(c => c.classList.remove('done', 'now', 'lost'));
    this.setMeter(0, 3); this.setShields(0); this.setSpins(0, totalFs); this.bonusWin(0);
    this.bonusMode = mode;
  }
  exitBonus() { this.stage.classList.remove('inbonus'); }
  setDay(day, m) {
    $('#dayNow').textContent = day; bmText($('#dayMult'), `X${m}`, 'simple');
    [...$('#days').children].forEach((c, i) => { c.classList.toggle('now', i === day - 1); if (i < day - 1 && !c.classList.contains('lost')) c.classList.add('done'); });
  }
  surviveDay(day) { const c = $('#days').children[day - 1]; c?.classList.remove('now'); c?.classList.add('done'); }
  loseDay(day) { const c = $('#days').children[day - 1]; c?.classList.remove('now'); c?.classList.add('lost'); }
  setMeter(n, limit) {
    [...$('#meter').children].forEach((s, i) => s.classList.toggle('full', i < n));
    $('#meter').classList.toggle('danger', n >= limit - 1);
  }
  meterPos() {
    const s = this.stage.getBoundingClientRect(), r = $('#meter').getBoundingClientRect(), k = s.width / this.stage.offsetWidth;
    return { x: (r.left - s.left + r.width / 2) / k, y: (r.top - s.top + r.height / 2) / k };
  }
  setShields(n, gained) {
    const el = $('#shields');
    el.innerHTML = n ? '' : '<span class="none">none</span>';
    for (let i = 0; i < n; i++) { const im = h('img'); im.src = IMG('glow_shield'); im.alt = 'Shield'; el.appendChild(im); }
    if (gained && el.lastChild) el.lastChild.animate([{ transform: 'scale(2.4)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 500, easing: 'cubic-bezier(.3,1.5,.5,1)' });
  }
  // spins played so far, counting up (no "of 21": the bonus can end early on an Overrun, and "14 / 21" reads like
  // spins the player was owed)
  setSpins(a) { $('#fsLeft').textContent = `${a}`; }
  bonusWin(v) { bmText($('#bonusWin'), money(v), 'simple'); }

  // ---- big win & bonus summary ----
  // The win screen starts at BIG WIN and climbs to MEGA, EPIC and beyond as the counter passes each step.
  // Win plaques (Jessica's art): BIG on the wooden sign, MEGA on the winged panel, EPIC and up on the riveted
  // metal panel; APOCALYPSE adds the honeycomb frame behind it, MAX adds the Hive Queen crown.
  plaqueBox() { const p = $('#bwPlaque'); return { x: p.offsetLeft, y: p.offsetTop, w: p.offsetWidth, h: p.offsetHeight }; }
  // Size lettering (Jessica's bitmap fonts) to fill about 90% of the plaque's panel, capped at maxCqw.
  // .bm draws its cap at .78em, so the em size is the width budget over .78 x the text's width in caps.
  fitText(el, text, maxCqw, font = 'detailed') {
    el.style.setProperty('--fit', `${Math.min(maxCqw, 90 / (0.78 * bmWidth(text, font))).toFixed(2)}cqw`);
  }
  setPlaque(level, first) {
    const kind = level >= 8 ? 'epic' : level === 7 ? 'mega' : 'big';
    const pl = $('#bwPlaque');
    if (!first && pl.dataset.kind === kind) return;
    pl.dataset.kind = kind;
    pl.className = `bwplaque p-${kind}`;
    $('#bwPImg').src = IMG(`fx/plaque_${kind}`);
    const host = $('#bigwin'), box = this.plaqueBox();
    if (first) {
      anim(pl, [{ transform: 'translateY(-120%) rotate(-10deg)' }, { transform: 'translateY(4%) rotate(3deg)', offset: 0.7 }, { transform: 'translateY(0) rotate(0)' }], { duration: 520, easing: 'cubic-bezier(.3,1.3,.5,1)' });
      setTimeout(() => splats(host, box), 380);
    } else {
      anim(pl, [{ transform: 'scale(.86)' }, { transform: 'scale(1.06)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    }
    // (Dec 28: the sparkles and the swarm that flew across the plaque are gone: too much over the amount)
  }
  // Keep the final amount on the plaque. A tap closes it early, but not in the first 800ms after the count lands:
  // a quick double tap (the first skips the count) would otherwise close it before the total could be read.
  holdResult(o, ms) {
    return new Promise(res => {
      const t0 = performance.now();
      const t = setTimeout(res, Math.max(ms, 800));
      o.onclick = () => { if (performance.now() - t0 < 800) return; clearTimeout(t); res(); };
    });
  }
  async bigWin(tier, amount, x = 0) {
    const o = $('#bigwin');
    this.roamBee?.mood?.('excited', 5);   // he cheers (the cheer clip plays for any excited mood of 2.4 s or more)
    $('#bwHex').src = IMG('fx/hex_win_frame'); $('#bwCrown').src = IMG('fx/hive_queen_crown');
    this.fitText($('#bwAmount'), money(amount), 17, 'simple');
    const bet = x > 0 ? amount / x : 0;
    const steps = WIN_STEPS.filter(s => s.x <= Math.max(x, 20) && s.level <= tier.level);
    let at = 0;
    const show = (s, pop) => {
      o.className = `overlay on l${s.level}`;
      bmText($('#bwTitle'), s.name, 'detailed');
      this.fitText($('#bwTitle'), s.name, 20);
      this.setPlaque(s.level, !pop);
      anim($('#bwTitle'), [{ transform: 'rotate(-4deg) scale(.2)' }, { transform: 'rotate(-4deg) scale(1.2)' }, { transform: 'rotate(-4deg) scale(1)' }], { duration: pop ? 420 : 500, easing: 'cubic-bezier(.3,1.5,.5,1)' });
    };
    show(steps[0] || tier, false);
    this.bigOpen = true;
    state.skipCount = false;
    weather.clear();   // he comes back to cheer
    if (!music.stinger()) sfx.bigWin();
    burst.start(o, (steps[0] || tier).level);
    o.onclick = () => { state.skipCount = true; };
    let last = 0;
    const buzz = sfx.countStart();   // her count-up buzz; the synth ticks only if it isn't loaded
    await countUp(0, amount, 2800 + (steps.length - 1) * 1700, (v, k) => {
      bmText($('#bwAmount'), money(v), 'simple');
      if (!buzz && k - last > 0.06) { sfx.tick(); last = k; }
      while (bet > 0 && at + 1 < steps.length && v >= steps[at + 1].x * bet) {
        at++; show(steps[at], true); sfx.tierUp(at); burst.boost(steps[at].level);
      }
    });
    buzz?.();
    if (at < steps.length - 1) { at = steps.length - 1; show(steps[at], true); burst.boost(steps[at].level); }
    sfx.ding();
    await this.holdResult(o, tsp(2000, 900, 500));
    o.onclick = () => { state.skipCount = true; };
    state.skipCount = false;
    burst.stop();
    await anim(o, [{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'none' });
    o.className = 'overlay';
    this.bigOpen = false;
  }
  async bonusSummary(amount, tier) {
    const lbl = social ? T.totalPaid : T.totalPaid;
    const o = $('#bigwin');
    const lv = Math.max(tier.level, 6);
    o.className = `overlay on l${lv}`;
    $('#bwHex').src = IMG('fx/hex_win_frame'); $('#bwCrown').src = IMG('fx/hive_queen_crown');
    const t = $('#bwTitle'); delete t.dataset.bm;
    t.innerHTML = `${bmHTML('SURVIVE THE WEEK', 'detailed')}<br><span style="font-size:.5em;color:var(--paper)">${lbl}</span>`;
    this.fitText(t, 'SURVIVE THE WEEK', 18);
    this.fitText($('#bwAmount'), money(amount), 17, 'simple');
    this.setPlaque(lv, true);
    this.bigOpen = true; state.skipCount = false;
    weather.clear();
    if (!(tier.level >= 6 && amount > 0 && music.stinger())) sfx.bigWin();
    if (amount > 0) burst.start(o, Math.max(tier.level, 6));
    const buzz = amount > 0 ? sfx.countStart() : null;
    await countUp(0, amount, amount > 0 ? 2800 : 10, v => bmText($('#bwAmount'), money(v), 'simple'));
    buzz?.();
    if (amount > 0) sfx.ding();
    await this.holdResult(o, tsp(2200, 900, 500));
    o.onclick = () => { state.skipCount = true; };
    state.skipCount = false;
    burst.stop();
    await anim(o, [{ opacity: 1 }, { opacity: 0 }], { duration: 250, fill: 'none' });
    o.className = 'overlay'; this.bigOpen = false;
  }

  // ---- overlays ----
  open(html, cls, closable = true) {
    const d = $('#dialog');
    d.className = `dialog ${cls || ''}`;
    d.style.transform = '';
    $('#modal').classList.toggle('buyon', cls === 'buy');
    d.innerHTML = (closable ? `<button class="xbtn" aria-label="${T.close}">×</button>` : '') + html;
    if (closable) d.querySelector('.xbtn').onclick = () => { sfx.click(); this.close(); };
    $('#modal').classList.add('on');
    this.modalOpen = true; this.closable = closable;
    return d;
  }
  close() {
    $('#modal').classList.remove('on'); this.modalOpen = false;
    // a message closed any way (OK, the X, Esc, a tap outside) lets whatever waits on it carry on
    const r = this.msgDone; this.msgDone = null; r?.();
  }

  message(text, { closable = true, button = null } = {}) {
    const d = this.open(`<p>${text}</p>${button ? `<div class="btnrow"><button class="cta" id="msgOk">${button}</button></div>` : ''}`, 'msgbox', closable);
    this.msgDone?.(); this.msgDone = null;
    return new Promise(res => { const b = d.querySelector('#msgOk'); if (b) { this.msgDone = res; b.onclick = () => this.close(); } else res(); });
  }

  openBuy() {
    const A = this.app;
    const marks = v => `<div class="vol" aria-label="volatility ${v} of 5">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= v ? 'on' : ''}"></i>`).join('')}</div>`;
    const cards = BUY_ORDER.map(m => {
      const P = POSTER[m], cost = A.costs[m];
      const hero = P.hero.map((n, k) => `<img class="hero h${k}" src="${IMG(n)}" alt="">`).join('');
      return `<div class="poster m-${m}" data-mode="${m}" style="--tint:${P.tint}">
        <div class="scene"><img class="bgart" src="${IMG(`tile_${m}_land`)}" alt=""><div class="heroes n${P.hero.length}">${hero}</div></div>
        <div class="pinfo">
          <div class="pn ink">${MODE_NAMES[m]}</div>
          ${marks(P.vol)}
          <div class="pb">${CARD_BLURB[m]}</div>
          <div class="pp" data-cost="${cost}"></div>
          <div class="px">${T.xBet(cost)}</div>
          <div class="pact"><button class="pill buy">${T.bmBuy}</button>
            <div class="pconfirm" hidden><button class="pill no">${T.bmCancel}</button><button class="pill yes">${T.bmConfirm}</button></div></div>
        </div></div>`;
    }).join('');
    const d = this.open(`<div class="bmbet"><button class="bmstep" id="bmDown" aria-label="${T.betDown}">−</button>
        <div class="bmbetv"><span>${T.bet || 'BET'}</span><b id="bmBet"></b></div>
        <button class="bmstep" id="bmUp" aria-label="${T.betUp}">+</button></div>
      <div class="posters">${cards}</div>${this.huntBar()}`, 'buy');
    const refresh = () => {
      d.querySelector('#bmBet').textContent = money(A.bet);
      d.querySelector('#bmDown').disabled = !A.canDown();
      d.querySelector('#bmUp').disabled = !A.canUp();
      d.querySelectorAll('.poster').forEach(c => {
        const price = A.bet * A.costs[c.dataset.mode];
        const pp = c.querySelector('.pp');
        pp.textContent = money(price);
        pp.style.fontSize = `${Math.min(52, Math.round(330 / Math.max(5, pp.textContent.length)))}px`;
        const short = A.balance + 1e-9 < price, buy = c.querySelector('.buy');
        buy.disabled = short; buy.textContent = short ? T.bmShort : T.bmBuy;
        c.classList.toggle('short', short);
      });
      if (d.querySelector('#huntRange')) d.querySelector('#huntRange').oninput?.({ quiet: true });
    };
    const unconfirm = () => d.querySelectorAll('.poster').forEach(c => {
      c.classList.remove('asking'); c.querySelector('.pconfirm').hidden = true; c.querySelector('.buy').hidden = false;
    });
    d.querySelector('#bmDown').onclick = () => { sfx.click(); unconfirm(); A.changeBet(-1); refresh(); };
    d.querySelector('#bmUp').onclick = () => { sfx.click(); unconfirm(); A.changeBet(1); refresh(); };
    d.querySelectorAll('.poster').forEach(c => {
      const mode = c.dataset.mode;
      c.querySelector('.buy').onclick = () => {
        sfx.click(); unconfirm();
        c.classList.add('asking'); c.querySelector('.buy').hidden = true; c.querySelector('.pconfirm').hidden = false;
      };
      c.querySelector('.no').onclick = () => { sfx.click(); unconfirm(); };
      c.querySelector('.yes').onclick = () => { sfx.click(); this.close(); A.play(mode); };
    });
    this.wireHunt(d);
    refresh();
    this.fitBuy(d);
  }
  // The menu never scrolls: it is laid out at its design size and scaled down as a whole when the stage is shorter
  fitBuy(d) {
    const inner = d;
    inner.style.transform = '';
    const st = $('#stage'), H = st.offsetHeight, W = st.offsetWidth;
    const k = Math.min(1, (H - 40) / inner.offsetHeight, (W - 40) / inner.offsetWidth);
    inner.style.transform = k < 1 ? `scale(${k.toFixed(4)})` : '';
  }

  // ---- Bonus Hunt: one bar with a slider over its four steps (5x, 10x, 20x, 40x as likely); the price and the
  // chance follow the slider; Turn on asks to confirm (each step costs more than 2x the bet), Turn off ends it.
  huntBar() {
    const A = this.app;
    const i = Math.max(0, HUNT_ORDER.indexOf(A.feature));
    const ticks = HUNT_ORDER.map((m, k) => `<button class="htick" data-k="${k}" style="--k:${k}">${T.huntStep(A.hunt[m].x)}</button>`).join('');
    return `<div class="huntbar" style="--n:${HUNT_ORDER.length}">
      <img class="hicon" src="${IMG('hunt_icon')}" alt="" onerror="this.remove()">
      <div class="hmain">
        <div class="hhead"><span class="bn ink">${T.huntTitle}</span><div class="vol" aria-label="volatility 4 of 5">${[1, 2, 3, 4, 5].map(k => `<i class="${k <= 4 ? 'on' : ''}"></i>`).join('')}</div><span class="hblurb">${T.huntBlurb}</span></div>
        <div class="hslider" style="--at:${i / (HUNT_ORDER.length - 1)}">
          <div class="hrail"><div class="hfill"></div></div>
          <div class="hknob" style="background-image:url(${IMG('hunt_knob')})"></div>
          <input type="range" id="huntRange" min="0" max="${HUNT_ORDER.length - 1}" step="1" value="${i}" aria-label="${T.huntTitle}">
          <div class="hticks">${ticks}</div>
        </div>
      </div>
      <div class="hside">
        <div class="hlikely" id="huntLikely"></div>
        <div class="hodds" id="huntOdds"></div>
        <div class="bp" id="huntPrice"></div>
        <div class="hbtns"><button class="cta alt" id="huntOffBtn" hidden>${T.huntOff}</button><button class="cta" id="huntGo"></button></div>
      </div>
    </div>`;
  }
  wireHunt(d) {
    const A = this.app, r = d.querySelector('#huntRange');
    if (!r) return;
    const sl = d.querySelector('.hslider');
    const show = () => {
      const m = HUNT_ORDER[+r.value], h = A.hunt[m], cost = A.costs[m], price = A.bet * cost;
      sl.style.setProperty('--at', (+r.value) / (HUNT_ORDER.length - 1));
      d.querySelectorAll('.htick').forEach(t => t.classList.toggle('sel', +t.dataset.k === +r.value));
      d.querySelector('#huntLikely').textContent = T.huntLikely(h.x);
      d.querySelector('#huntOdds').textContent = h.every ? T.huntOdds(h.every) : '';
      d.querySelector('#huntPrice').textContent = T.huntPrice(cost, money(price));
      const go = d.querySelector('#huntGo'), on = A.feature === m;
      go.textContent = on ? T.huntIsOn : A.feature ? T.huntSwitch(MODE_NAMES[m]) : T.huntActivate;
      go.disabled = on || A.balance + 1e-9 < price;
      d.querySelector('#huntOffBtn').hidden = !A.feature;
    };
    // the coin handle turns over once (her six frames) each time it moves a step, the way it rolls along
    const knob = d.querySelector('.hknob');
    let last = +r.value, roll = null;
    const turn = dir => {
      clearInterval(roll);
      let f = 0;
      roll = setInterval(() => {
        f++;
        const k = dir > 0 ? f % 6 : (6 - f % 6) % 6;
        knob.style.backgroundPositionX = `${k * 20}%`;
        if (f >= 6) { clearInterval(roll); knob.style.backgroundPositionX = '0%'; }
      }, 45);
    };
    r.oninput = (e) => { if (e?.quiet) { show(); return; } if (+r.value !== last) { turn(+r.value - last); last = +r.value; sfx.click(); } show(); };
    d.querySelectorAll('.htick').forEach(t => (t.onclick = () => { r.value = t.dataset.k; r.oninput(); }));
    d.querySelector('#huntGo').onclick = () => { sfx.click(); this.confirmHunt(HUNT_ORDER[+r.value]); };
    d.querySelector('#huntOffBtn').onclick = () => { sfx.click(); A.setFeature(null); this.close(); };
    show();
  }
  confirmHunt(mode) {
    const A = this.app;
    const price = money(A.bet * A.costs[mode]);
    const d = this.open(`<img class="hconf" src="${IMG('hunt_icon')}" alt="" onerror="this.remove()"><h2 class="ink">${MODE_NAMES[mode]}</h2><p>${T.huntConfirm(MODE_NAMES[mode], price)}</p>
      <div class="btnrow"><button class="cta alt" id="cNo">${T.confirmNo}</button><button class="cta" id="cYes">${T.confirmYes}</button></div>`, 'confirm');
    d.querySelector('#cNo').onclick = () => { sfx.click(); this.openBuy(); };
    d.querySelector('#cYes').onclick = () => { sfx.click(); this.close(); A.setFeature(mode); };
  }

  confirmBuy(mode) {
    const A = this.app;
    const price = money(A.bet * A.costs[mode]);
    const d = this.open(`<img class="m-${mode} tl" src="${IMG(`tile_${mode}_land`)}" alt=""><img class="m-${mode} tp" src="${IMG(`tile_${mode}_port`)}" alt=""><h2 class="ink">${MODE_NAMES[mode]}</h2><p>${T.confirm(MODE_NAMES[mode], price)}</p>
      <div class="btnrow"><button class="cta alt" id="cNo">${T.confirmNo}</button><button class="cta" id="cYes">${T.confirmYes}</button></div>`, 'confirm');
    d.querySelector('#cNo').onclick = () => { sfx.click(); this.openBuy(); };
    d.querySelector('#cYes').onclick = () => { sfx.click(); this.close(); A.play(mode); };
  }

  openAuto() {
    const counts = [10, 25, 50, 100, 500];
    let n = 25;
    const wins = [0, 10, 50, 100, 500, 1000];
    const d = this.open(`<h2 class="ink">${T.autoTitle}</h2>
      <div style="font-size:34px;text-align:center">${T.autoCount}</div>
      <div class="opts">${counts.map(c => `<button class="chip${c === n ? ' sel' : ''}" data-n="${c}">${c}</button>`).join('')}</div>
      <label><input type="checkbox" id="aBonus" checked> ${T.autoStopBonus}</label>
      <label>${T.autoStopWin} <select id="aWin">${wins.map(w => `<option value="${w}">${w ? `${w}x` : 'off'}</option>`).join('')}</select></label>
      <div class="btnrow"><button class="cta" id="aStart">${T.autoStart}</button></div>`, 'autop');
    d.querySelectorAll('.chip').forEach(c => (c.onclick = () => { sfx.click(); n = +c.dataset.n; d.querySelectorAll('.chip').forEach(x => x.classList.toggle('sel', x === c)); }));
    d.querySelector('#aStart').onclick = () => {
      sfx.click();
      const cfg = { left: n, stopOnBonus: d.querySelector('#aBonus').checked, stopOnWin: +d.querySelector('#aWin').value };
      this.close();
      this.app.startAuto(cfg);
    };
  }

  openMenu() {
    const A = this.app;
    const d = this.open(`<h2 class="ink">${T.menu}</h2>
      <div class="btnrow" style="flex-direction:column;align-items:center;gap:22px">
        <button class="cta alt" id="mSound">${T.sound}: ${isMuted() ? 'OFF' : 'ON'}</button>
        <button class="cta alt" id="mMusic">MUSIC: ${music.enabled ? 'ON' : 'OFF'}</button>
        <button class="cta alt" id="mTurbo">${T.turbo}: ${state.turbo ? 'ON' : 'OFF'}</button>
        <button class="cta alt" id="mRules">${T.rules}</button>
        ${A.client?.kind === 'demo' ? '<button class="cta alt" id="mReset">Reset demo balance</button>' : ''}
      </div>`, 'msgbox');
    d.querySelector('#mSound').onclick = () => { $('#soundBtn').click(); this.openMenu(); };
    d.querySelector('#mMusic').onclick = () => { music.setEnabled(!music.enabled); sfx.click(); this.openMenu(); };
    d.querySelector('#mTurbo').onclick = () => { $('#turboBtn').click(); this.openMenu(); };
    d.querySelector('#mRules').onclick = () => this.openRules();
    const r = d.querySelector('#mReset');
    if (r) r.onclick = () => { A.resetDemo(); this.close(); };
  }

  openRules() {
    const A = this.app;
    const bet = A.bet;
    const P = social ? 'win' : 'pay';
    const PAYS = A.paytable;
    const item = s => {
      const p = PAYS[s];
      const vals = p ? p.map((v, i) => `${i + 3} × ${money(v * bet)}`).join('<br>') : '';
      return `<div class="payitem"><img src="${IMG(`sym_${s}`)}" alt=""><div><div class="pn">${SYMBOL_NAMES[s]}</div><div class="pv">${vals}</div></div></div>`;
    };
    const costRows = ['base', ...HUNT_ORDER, ...BUY_ORDER].map(m => `<tr><td>${MODE_NAMES[m]}</td><td>${A.costs[m]}x</td><td>${money(A.costs[m] * bet)}</td><td>${A.rtp}%</td><td>15,000x</td></tr>`).join('');
    const betW = social ? 'play amount' : 'bet';
    const html = `<h2 class="ink">${T.rules} · ${T.paytable}</h2>
<p><b>Zombee: Stuck In: The Gas Station.</b> Day 1. You're stuck in a gas station. The bees have turned. Survive the week.</p>
<p>5 reels, 4 rows, 20 fixed lines. Wins ${P} left to right on adjacent reels, starting from the leftmost reel. Only the highest win on each line is counted; wins on different lines are added together. Values below are at the current ${betW} of ${money(bet)}.</p>
<h3>${T.paytable}</h3>
<div class="paygrid">${['H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4', 'S'].map(item).join('')}</div>
<p>Emergency Broadcast is the Scatter: 3, 4, 5 or 6 anywhere ${P === 'pay' ? 'pay' : 'win'} ${PAYS.S.map(v => `${v}x`).join(', ')} the total ${betW} and start a bonus. The more Broadcasts, the better the bonus (see Bonus tiers). Reel 3 can show two Broadcasts at once, so 6 can land.</p>
<h3>Beeswax Wild</h3>
<img class="ruleimg" src="${IMG('sym_W')}" alt="">
<p>Substitutes for every paying symbol (not the Emergency Broadcast, Blighted Bloom or Zombee Swarm). It has no win of its own. Each Wild carries a multiplier: x1, x2, x3 or x5 in the base game; x1, x2, x3, x5 or x10 in Survive the Week. On a winning line the multipliers of all its Wilds are added together.</p>
<p><b>Expanding Wax.</b> A Beeswax Wild that lands seals its whole reel (reels 2, 3 and 4 in the base game, every reel in Survive the Week). The sealed reel takes the highest multiplier of the Wilds that landed on it. Emergency Broadcasts and Blooms keep their place.</p>
<p><b>Wax Spill (base game).</b> When a Wild seals reel 2, 3 or 4, the wax can spill onto one neighbouring reel and seal it too, with the same multiplier (or that reel's own higher Wild).</p>
<p><b>Sticky Wax (Survive the Week).</b> A sealed reel stays sealed for the rest of that Day and keeps its multiplier; a higher Wild landing on it later raises it. Sticky Wax keeps blocking Swarms. All Wax melts when a new Day starts.</p>
<h3>Blighted Bloom</h3>
<img class="ruleimg" src="${IMG('sym_F')}" alt="">
<p>Lands on any reel and has no win of its own. Each Bloom carries a multiplier: x2, x3, x5, x10 or x25 in the base game; x2, x3, x5, x10, x25, x50 or x100 in Survive the Week and every bonus mode. If the spin has a line win, all Blooms on screen are added together and multiply the spin's total line win. With no line win, Blooms do nothing.</p>
<h3>Swarm Breach</h3>
<p>On any base-game spin, zombees can smash through the glass and turn 3 to 6 random symbols into Beeswax Wilds, each with its own multiplier, for that spin only. Breach Wilds don't expand. Emergency Broadcasts and Blooms are never turned.</p>
<h3>How a spin's win is worked out</h3>
<p>1. Each winning line: symbol value × the sum of the Wild multipliers on the line (x1 if none). 2. In Survive the Week, every line win is also multiplied by the Day multiplier. 3. If the spin has any line win, the total is multiplied by the sum of all Blooms on screen. 4. Scatter wins are added separately and are not multiplied.</p>
<h3>Survive the Week</h3>
<img class="ruleimg" src="${IMG('sym_Z')}" alt="">
<p>3 or more Emergency Broadcasts start the bonus at Day 1. Each Day is 3 free spins, for up to 7 Days (21 free spins), at the ${betW} that started it.</p>
<h3>Bonus tiers</h3>
<table><tr><th>Broadcasts</th><th>Tier</th><th>Bonus</th></tr>
<tr><td>3</td><td>Basic</td><td>Survive the Week</td></tr>
<tr><td>4</td><td>Super</td><td>Beekeeper Bonus: Survive the Week with 1 Shield from the start and a Blighted Bloom on about half the free spins</td></tr>
<tr><td>5</td><td>Epic</td><td>Bloom Season: 1 Shield from the start and a Blighted Bloom on every free spin, with bigger Bloom values</td></tr>
<tr><td>6</td><td>Hidden</td><td>Hive Queen: 2 Shields from the start and a Blighted Bloom on every free spin, with the biggest Bloom values</td></tr></table>
<p>Every tier is still 7 Days with the same Day multipliers, Swarm meter, Knock at the Door and Rescue Helicopter.</p>
<table><tr><th>Day</th>${DAY_MULTS.map((m, i) => `<td>${i + 1}</td>`).join('')}</tr><tr><th>Multiplier</th>${DAY_MULTS.map(m => `<td>x${m}</td>`).join('')}</tr></table>
<ul>
<li><b>The swarm grows:</b> Zombee Swarms appear more often from Day 4 and again from Day 6.</li>
<li><b>Swarm meter:</b> every Swarm that lands adds 1. A Swarm on a reel sealed by Wax is blocked and doesn't count. The meter empties at the start of each Day.</li>
<li><b>Overrun:</b> when the meter reaches 3 in one Day, the bonus ends after that spin's wins.</li>
<li><b>Day 4, Knock at the Door:</b> the round's result decides; there is no choice. The door stays shut (nothing changes), a survivor comes in (you gain a Shield), or a zombee gets in (Day 4 starts with 1 on the meter).</li>
<li><b>Shield:</b> when the meter would reach 3, a Shield is used instead and the meter empties. Each Shield works once.</li>
<li><b>Rescue Helicopter:</b> survive all 7 Days and everything won in the free spins is doubled.</li>
<li>Survive the Week cannot be retriggered. Nothing carries over between rounds.</li>
</ul>
<h3>${T.buyTitle}</h3>
<p><b>${T.huntTitle}:</b> the slider at the top of the bonus menu. Each step plays normal spins with every bonus more likely: ${HUNT_ORDER.map(m => `${MODE_NAMES[m]} at ${A.costs[m]}x the ${social ? 'play amount' : 'bet'} per spin${A.hunt[m].every ? ` (a bonus about every ${A.hunt[m].every} spins)` : ''}`).join(', ')}. It stays on, autoplay included, until you switch it off with the OFF tag or Turn off; while it is on the ${social ? 'play amount' : 'bet'} shows the full amount of each spin. Each step asks you to confirm first.</p>
<p>Every bonus mode is a single round that plays out completely. A confirmation showing its ${social ? 'amount' : 'cost'} appears first. Survive the Week and Day 4 Start show 3 Emergency Broadcasts, Beekeeper Bonus shows 4 and Bloom Season shows 5 and Last Stand shows 6; their Scatter win counts as normal. Last Stand gives 3 Shields from the start and 3 to 5 Blighted Blooms on every free spin, from its own table (x2 to x100). Hive Queen can only be reached with 6 Broadcasts on a spin.</p>
<table><tr><th>Mode</th><th>${social ? 'Play amount' : 'Cost'}</th><th>At ${money(bet)}</th><th>RTP</th><th>Max win</th></tr>${costRows}</table>
<p>${BUY_ORDER.map(m => `<b>${MODE_NAMES[m]}:</b> ${MODE_BLURB[m]}`).join('<br>')}</p>
<p>The maximum win is 15,000x the ${betW} in every mode. A round that reaches it ends at once.</p>
<p>Win celebrations are for show only and don't change any result: BIG WIN from 20x the ${betW}, MEGA WIN from 50x, EPIC WIN from 150x, APOCALYPSE WIN from 500x and MAX WIN at 15,000x.</p>
<h3>How to play</h3>
<table>
<tr><td>SPIN or the space bar</td><td>Plays one round at the current ${betW}. Press again while the reels spin to stop them faster.</td></tr>
<tr><td>− / +</td><td>Lowers or raises the ${betW} through the available levels.</td></tr>
<tr><td>Autoplay</td><td>Opens the autoplay panel: choose the number of rounds and stop conditions, then press Start. Press SPIN (STOP) or Autoplay to stop.</td></tr>
<tr><td>Turbo</td><td>Plays animations faster. Wins and multipliers are still shown.</td></tr>
<tr><td>${T.buyTitle}</td><td>Opens the bonus menu with every bonus mode and its ${social ? 'amount' : 'cost'}; each asks you to confirm.</td></tr>
<tr><td>Sound</td><td>Turns all sound on or off.</td></tr>
<tr><td>Music</td><td>Turns the background music on or off (in the menu).</td></tr>
<tr><td>ⓘ / Menu</td><td>These rules; sound, turbo and rules.</td></tr>
</table>
<p style="font-size:22px;color:#a99bbb">Malfunction voids all wins and plays. A consistent internet connection is required. In the event of a disconnection, reload the game to finish any uncompleted rounds. The expected return is calculated over many plays. The game display is not representative of any physical device and is for illustrative purposes only. Winnings are settled according to the amount received from the Remote Game Server and not from events within the web browser. © 2026 Gremory Studios.</p>`;
    this.open(html, 'rules');
  }
}
export { mult, wait };
