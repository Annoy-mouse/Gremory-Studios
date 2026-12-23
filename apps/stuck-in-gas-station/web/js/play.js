// Plays one round's book events in order: one handler per event type, each awaiting its animation.
import { state, wait, waitRaw, h, IMG, anim, countUp, $, tsp } from './util.js';
import { sfx, ambience, heartbeat } from './audio.js';
import { centerOf, splat, burst, shake, flyText, popText, popCount, banner, flash, beeFlight, bee, sprite, clearFx, shutters } from './fx.js';
import { T, money, MODE_NAMES } from './text.js';
import { bmHTML } from './bmfont.js';
import { oneShot } from './winfx.js';
import { weather } from './scene.js';
function oneShotOoze(host, c) { oneShot(host.querySelector('.fx') || host, 'ooze', 300, c.x, c.y + 40, 620); }

const DAY_MULTS = [1, 2, 3, 4, 6, 8, 10];
const CARD = { get_bonus: 'card_bonus', day_4_start: 'card_day4', beekeeper_bonus: 'card_shield', bloom_season: 'card_bloom', last_stand: 'card_laststand', max_mutation: 'card_max', swarm_spin: 'card_breach', base: 'card_bonus' };
// Scatter tiers (from the math's bonusTier event): which bonus a trigger opens, and how its banner reads.
const TIER_LADDER = [
  { n: 3, tier: 'basic', name: 'BASIC' }, { n: 4, tier: 'super', name: 'SUPER' },
  { n: 5, tier: 'epic', name: 'EPIC' }, { n: 6, tier: 'hidden', name: 'HIDDEN', secret: '???' },
];
const BONUS_BANNER = {
  week: { title: 'SURVIVE THE WEEK', sub: 'up to 7 Days' },
  day4: { title: 'SURVIVE THE WEEK', sub: 'from Day 4 · extra Blooms' },
  shield: { title: 'BEEKEEPER BONUS', sub: '1 Shield · a Bloom on half the spins' },
  bloom: { title: 'BLOOM SEASON', sub: '1 Shield · a Bloom on every spin' },
  queen: { title: 'HIVE QUEEN', sub: '2 Shields · the richest Blooms on every spin', cls: 'queen' },
  laststand: { title: 'LAST STAND', sub: '3 Shields · 3 to 5 Blooms on every spin', cls: 'laststand' },
};

export function tierOf(x) {
  if (x >= 15000) return { level: 10, name: 'MAX WIN' };
  if (x >= 100) return { level: 9, name: 'APOCALYPSE WIN' };
  if (x >= 50) return { level: 8, name: 'EPIC WIN' };
  if (x >= 30) return { level: 7, name: 'MEGA WIN' };
  if (x >= 15) return { level: 6, name: 'BIG WIN' };
  return { level: 0, name: '' };
}

export class Round {
  constructor({ board, ui, bet, mode, preSpun = false }) {
    this.board = board; this.ui = ui; this.bet = bet; this.mode = mode;
    this.preSpun = preSpun; // reels already spinning (we started them before the server answered)
    this.total = 0; this.bonusStart = 0; this.inBonus = false;
    this.day = 0; this.shields = 0; this.swarm = 0; this.limit = 3;
    this.lastSpinWin = 0;
  }
  amt(hundredths) { return (hundredths / 100) * this.bet; }

  get bee() { return this.ui.roamBee; }

  async run(events) {
    // the bee's tell: before the first reels stop he dives at the glass, but only when this round really holds a
    // bonus or a Swarm Breach (never a bluff, so the tell can be trusted)
    this.tellDue = ['base', 'swarm_spin'].includes(this.mode) && events.some(e => e.type === 'freeSpinTrigger' || e.type === 'breach');
    // a shower ends the moment he's needed: his warning, a bonus, or any bought feature
    if (this.tellDue || this.mode !== 'base' || events.some(e => e.type === 'freeSpinTrigger' || e.type === 'maxAttack')) weather.clear();
    weather.busy = true;   // no shower starts mid-round
    try {
      for (const e of events) {
        const fn = this[`on_${e.type}`];
        if (fn) await fn.call(this, e);
      }
    } finally { weather.busy = false; }
    return this.total;
  }

  // ---- spin ------------------------------------------------------------------------------------------------
  async on_reveal(e) {
    const b = this.board;
    state.quick = false;
    b.clearWins();
    const free = e.gameType === 'freegame';
    if (!free) b.clearSealsNow();
    if (!this.preSpun) {
      b.spinStart();
      sfx.spin();
      await waitRaw(tsp(380, 120, 50));
    }
    this.preSpun = false;
    this.ui.setSpinning(true);
    if (!free && this.tellDue && !state.quick && this.bee?.tell) {
      this.tellDue = false;
      sfx.beeTell();
      await this.bee.tell(tsp(1100, 750, 500));
      this.bee.roar?.(700);
      shake(undefined, 6, 220);
    } else this.bee?.mood?.('watch', 2.2);
    let scat = 0;
    const antic = e.anticipation || [];
    await b.stop(e.board, {
      anticipation: antic,
      onLand: (r, vis) => {
        vis.forEach((c, i) => {
          const el = b.cell(r, i + 1);
          if (c.name === 'S') {
            // a Broadcast lands with a jolt and sends out one radio ring
            scat++; sfx.scatter(scat);
            el?.animate([{ transform: 'scale(1.3) translateY(-6%)' }, { transform: 'scale(.92) translateY(3%)', offset: 0.5 }, { transform: 'scale(1)' }], { duration: 360, easing: 'ease-out' });
            if (el) { el.classList.remove('ping'); void el.offsetWidth; el.classList.add('ping'); setTimeout(() => el.classList.remove('ping'), 800); }
          }
          if (c.name === 'F') { sfx.bloomLand(); el?.animate([{ transform: 'scale(0.6) rotate(-20deg)' }, { transform: 'scale(1)' }], { duration: 350, easing: 'cubic-bezier(.3,1.6,.5,1)' }); }
          if (c.name === 'Z') { sfx.swarmLand(); el?.animate([{ transform: 'translateX(-8px)' }, { transform: 'translateX(8px)' }, { transform: 'translateX(0)' }], { duration: 200, iterations: 2 }); }
          if (c.name === 'W') el?.animate([{ transform: 'scale(1.25)', filter: 'brightness(1.8)' }, { transform: 'scale(1)', filter: 'brightness(1)' }], { duration: 320 });
        });
      },
    });
    this.ui.setSpinning(false);
    this.lastSpinWin = 0;
  }

  async on_breach(e) {
    const b = this.board;
    const bc = centerOf(b.win);
    this.bee?.mood?.('scared', 1.4);
    b.frame?.alarm();
    sfx.glass();
    const cr = h('div', 'cracks');
    b.fx.appendChild(cr);
    cr.animate([{ opacity: 0 }, { opacity: 0.9, offset: 0.1 }, { opacity: 0.9, offset: 0.7 }, { opacity: 0 }], { duration: tsp(1800, 900, 500), fill: 'forwards' }).finished.then(() => cr.remove());
    shake(undefined, 14, 420);
    burst(bc.x, bc.y - 100, { n: 16, imgs: ['fx_glass', 'fx_splinters'], size: [40, 110], dist: [200, 520] });
    popText(bmHTML('SWARM BREACH!', 'detailed'), bc.x, bc.y - bc.h / 2 + 40, 'poptext', 500);
    const fly = [];
    for (let i = 0; i < Math.min(3, e.positions.length); i++) fly.push(beeFlight({ x: bc.x - 900 + i * 60, y: bc.y - 300 + i * 80 }, { x: bc.x + 900, y: bc.y + 200 - i * 120 }, { size: 150, ms: 1100 }));
    await wait(350);
    for (let i = 0; i < e.positions.length; i++) {
      const p = e.positions[i];
      const el = b.cell(p.reel, p.row);
      if (!el) continue;
      const c = centerOf(el);
      // Jessica's breach cell (fx/cell_breach.webp): the riveted frame drops in dripping, splats over the grille,
      // flashes with lightning, and the Wild is underneath when it goes
      const fr = stripFx('cell_breach', 4, c.x, c.y, c.w * 1.06, 360 / 329);
      sfx.wax();
      if (fr) {
        fr.animate([{ transform: 'translate(-50%,-50%) scale(1.25)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }], { duration: tsp(120, 80, 60), fill: 'forwards' });
        await wait(tsp(110, 70, 50)); fr.dataset.f = '1';
        await wait(tsp(110, 70, 50)); fr.dataset.f = '2';
      } else { splat('fx_wax', c.x, c.y, c.w * 1.4, 120); await wait(140); }
      const m = (e.multipliers && e.multipliers[i]) || 1;
      const ne = b.replaceCell(p.reel, p.row, { name: 'W', multiplier: m, wild: true });
      ne?.animate([{ transform: 'scale(0.3)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 300 });
      fr?.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(1.1)' }], { duration: tsp(260, 160, 100), fill: 'forwards' }).finished.then(() => fr.remove());
    }
    await Promise.race([Promise.all(fly), wait(500)]);
  }

  async on_expandWild(e) {
    const b = this.board;
    const sticky = new Set(e.sticky || []);
    const spills = new Map((e.spills || []).map(s => [s.to, s.from]));
    const order = e.reels.map((r, i) => ({ r, m: e.multipliers[i] })).sort((a, z) => (spills.has(a.r) ? 1 : 0) - (spills.has(z.r) ? 1 : 0));
    for (const { r, m } of order) {
      if (spills.has(r)) {
        const from = spills.get(r);
        const a = centerOf(b.sealEl(from)), z = centerOf(b.sealEl(r));
        popText(bmHTML('WAX SPILL!', 'detailed'), z.x, z.y - z.h / 2 + 30, 'poptext small', 300);
        const blob = sprite('fx_wax', a.x, a.y, { size: a.w * 0.9 });
        await anim(blob, [
          { transform: 'translate(0,0) scale(.6) rotate(0)' },
          { transform: `translate(${(z.x - a.x) / 2}px, -120px) scale(1) rotate(90deg)`, offset: 0.5 },
          { transform: `translate(${z.x - a.x}px, 0) scale(.8) rotate(180deg)` },
        ], { duration: 420, easing: 'ease-in-out' });
        blob.remove();
        await b.seal(r, m, { sticky: false, spillFrom: from });
      } else if (sticky.has(r) && b.sealed(r)) {
        await b.seal(r, m, { sticky: true });
      } else {
        await b.seal(r, m, { sticky: this.inBonus });
        const c = centerOf(b.sealEl(r));
        burst(c.x, c.y - c.h * 0.3, { n: 6, imgs: ['fx_wax'], size: [30, 60], dist: [60, 160], dur: 600 });
      }
      if (!state.quick) await wait(120);
    }
    shake(undefined, 6, 220);
    for (const p of e.blockedHorde || []) {
      const el = b.cell(p.reel, p.row);
      el?.classList.add('blocked');
      const c = el ? centerOf(el) : null;
      if (c) popText(bmHTML('BLOCKED', 'detailed'), c.x, c.y, 'poptext small', 400);
    }
    if ((e.blockedHorde || []).length) await wait(500);
  }

  async on_winInfo(e) {
    const b = this.board;
    const wins = e.wins || [];
    if (!wins.length) return;
    sfx.win(Math.min(4, Math.ceil(wins.length / 3)));
    const top = [...wins].sort((a, z) => z.win - a.win)[0];
    b.frame?.surge(e.totalWin >= 300 ? 2600 : 1400);
    if (e.totalWin >= 300) this.bee?.mood?.('excited', e.totalWin >= 1500 ? 3 : 1.6); // 3x the play amount or more
    if (top?.symbol) sfx.sym(top.symbol);
    const all = wins.flatMap(w => w.positions);
    b.highlight(all);
    wins.forEach(w => w.meta?.lineIndex && b.drawLine(w.meta.lineIndex, w.positions));
    const bc = centerOf(b.win);
    this.lastSpinWin = e.totalWin;
    this.ui.winMsg(`${T.win} <b>${money(this.amt(e.totalWin))}</b>`);
    popCount(v => bmHTML(money(v), 'simple'), this.amt(e.totalWin), bc.x, bc.y, 'poptext win', 600, state.quick ? 120 : 450);
    await wait(state.quick ? 300 : 700);
    // walk through a few lines one by one so the player can read them
    if (!state.turbo && !state.quick && wins.length > 1 && wins.length <= 5) {
      for (const w of wins) {
        b.clearWins(); b.highlight(w.positions); if (w.meta?.lineIndex) b.drawLine(w.meta.lineIndex, w.positions);
        sfx.sym(w.symbol);
        const m = w.meta?.multiplier > 1 ? ` x${w.meta.multiplier}` : '';
        this.ui.winMsg(`${w.kind} × ${symName(w.symbol)}${m} = <b>${money(this.amt(w.win))}</b>`);
        await wait(520);
      }
      b.clearWins(); b.highlight(all); wins.forEach(w => w.meta?.lineIndex && b.drawLine(w.meta.lineIndex, w.positions));
      this.ui.winMsg(`${T.win} <b>${money(this.amt(e.totalWin))}</b>`);
    }
  }

  async on_bloomMultiplier(e) {
    const b = this.board;
    const bc = centerOf(b.win);
    sfx.bloom();
    const flights = e.blooms.map((bl, i) => {
      const el = b.cell(bl.reel, bl.row);
      if (!el) return null;
      el.classList.add('hit');
      const c = centerOf(el);
      return wait(i * 120).then(() => flyText(bmHTML(`X${bl.multiplier}`, 'simple'), c, bc, 'flytext mult', 650));
    });
    await Promise.all(flights);
    sfx.mult();
    flash('rgba(166,255,58,.35)', 300);
    popText(bmHTML(`X${e.multiplier}`, 'simple'), bc.x, bc.y - 60, 'poptext mult', 500);
    const from = this.amt(e.lineWin), to = this.amt(e.totalWin);
    const buzz = sfx.countStart();
    await countUp(from, to, 900, v => this.ui.winMsg(`${T.win} <b>${money(v)}</b>`));
    buzz?.();
    sfx.ding();
    this.lastSpinWin = e.totalWin;
    this.ui.popWin();
  }

  async on_setWin(e) {
    const x = e.amount / 100;
    const t = tierOf(x);
    if (t.level < 6) return;
    this.board.frame?.flash(4000);
    if (!this.inBonus) { await this.ui.bigWin(t, this.amt(e.amount), x); return; }
    // in the bonus, a short call-out instead of the full splash on every big spin
    const bc = centerOf(this.board.win);
    sfx.bigWin();
    await popText(bmHTML(t.name, 'detailed'), bc.x, bc.y - 140, 'poptext', 600);
  }

  async on_setTotalWin(e) {
    const from = this.total;
    this.total = e.amount;
    if (this.inBonus) this.ui.bonusWin(this.amt(e.amount - this.bonusStart));
    if (e.amount > from) {
      sfx.tally();
      await countUp(this.amt(from), this.amt(e.amount), 400, v => this.ui.setWin(v));
    } else this.ui.setWin(this.amt(e.amount));
  }

  async on_scatterWin(e) {
    const b = this.board;
    b.win.classList.add('dim');
    let n = 0;
    b.current.forEach((col, r) => col.slice(1, 5).forEach((c, i) => { if (c.name === 'S') { b.cell(r, i + 1)?.classList.add('scat'); n++; } }));
    sfx.scatter(Math.min(5, n)); setTimeout(() => sfx.sym('S'), 350);   // then the Broadcast's own win static
    const bc = centerOf(b.win);
    popText(`${e.count} BROADCASTS · <b>${money(this.amt(e.amount))}</b>`, bc.x, bc.y, 'poptext win', 700);
    this.ui.winMsg(`${T.win} <b>${money(this.amt(e.amount))}</b>`);
    await wait(900);
  }

  // Spun into a bonus: the Scatter count picks the tier. A ladder lights up one rung per Broadcast, then the
  // tier's own reveal. Bought bonuses skip the ladder (the player already chose).
  async on_bonusTier(e) {
    this.bonusKind = e.bonus;
    if (this.mode !== 'base' && this.mode !== 'swarm_spin' && !this.mode.startsWith('bonus_hunt')) return;   // spun into, not bought
    const stage = $('#stage .fx');
    const wrap = h('div', `tierreveal t-${e.tier}`);
    const rungs = TIER_LADDER.map(r => `<div class="rung" data-n="${r.n}"><b>${r.n}</b><span>${r.secret && r.tier !== e.tier ? r.secret : r.name}</span></div>`).join('');
    const title = { basic: 'BONUS!', super: 'SUPER BONUS!', epic: 'EPIC BONUS!', hidden: 'HIDDEN BONUS!' }[e.tier] || 'BONUS!';
    wrap.innerHTML = `<div class="ladder">${rungs}</div><div class="tiertitle bannertext">${title}${e.tier === 'hidden' ? '<small>Secret found: 6 Broadcasts</small>' : ''}</div>`;
    stage.appendChild(wrap);
    await anim(wrap, [{ opacity: 0 }, { opacity: 1 }], { duration: 220 });
    const rungEls = [...wrap.querySelectorAll('.rung')];
    for (const el of rungEls) {
      if (+el.dataset.n > e.scatters) break;
      el.classList.add('lit');
      sfx.rung(Math.min(5, +el.dataset.n - 2));
      await wait(tsp(260, 120, 60));
    }
    const c = centerOf(wrap);
    const t = wrap.querySelector('.tiertitle');
    t.classList.add('show');
    if (e.tier === 'basic') { sfx.alarm(); }
    if (e.tier === 'super') { sfx.alarm(); shake(undefined, 10, 360); burst(c.x, c.y, { n: 14, imgs: ['fx_wax'], size: [40, 100], dist: [160, 460] }); }
    if (e.tier === 'epic') {
      sfx.alarm(); flash('#c060ff', 420); shake(undefined, 16, 520);
      burst(c.x, c.y, { n: 20, imgs: ['fx_slime', 'fx_wax'], size: [50, 130], dist: [200, 620] });
      beeFlight({ x: c.x - 1000, y: c.y - 200 }, { x: c.x + 1000, y: c.y + 120 }, { size: 170, ms: 1100 });
    }
    if (e.tier === 'hidden') {
      sfx.glass(); flash('#fff', 300);
      const cr = h('div', 'cracks'); stage.appendChild(cr);
      cr.animate([{ opacity: 0 }, { opacity: 0.95, offset: 0.1 }, { opacity: 0.95, offset: 0.8 }, { opacity: 0 }], { duration: 2600, fill: 'forwards' }).finished.then(() => cr.remove());
      shake(undefined, 22, 800);
      await wait(250); flash('#ffd23a', 500); sfx.alarm();
      burst(c.x, c.y, { n: 28, imgs: ['fx_burst', 'fx_slime', 'fx_wax', 'fx_glass'], size: [60, 160], dist: [240, 760], dur: 1100 });
      for (let i = 0; i < 5; i++) beeFlight({ x: c.x - 1100, y: c.y - 360 + i * 170 }, { x: c.x + 1100, y: c.y + 300 - i * 150 }, { size: 160 + i * 10, ms: 1000 + i * 120 });
    }
    await wait({ basic: 900, super: 1200, epic: 1500, hidden: 2400 }[e.tier] || 900);
    await anim(wrap, [{ opacity: 1 }, { opacity: 0 }], { duration: 260 });
    wrap.remove();
  }

  async on_freeSpinTrigger(e) {
    const b = this.board;
    this.bee?.mood?.('excited', 3);
    this.bee?.roar?.(1200);
    b.frame?.flash(3500);
    for (const p of e.positions) {
      const el = b.cell(p.reel, p.row);
      if (!el) continue;
      // each Broadcast that started the bonus jumps and blasts out its radio waves (no stock starburst)
      el.classList.add('trig');
      el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.28) rotate(-6deg)', offset: 0.3 }, { transform: 'scale(1.12) rotate(4deg)', offset: 0.65 }, { transform: 'scale(1)' }], { duration: 700, easing: 'ease-out' });
      setTimeout(() => el.classList.remove('trig'), 1900);
    }
    // with her trigger sound, hold for its rise so the bonus screen flashes on the slam (about 2 s in)
    const hers = sfx.bonusTrigger();
    await wait(hers && !state.turbo ? 2000 : tsp(900, 900, 450));
    // the steel shutters slam over the station, the scene switches to the bonus behind them, and they tear open
    const sh = await shutters();
    sfx.slam(); shake(undefined, 12, 260);
    this.inBonus = true;
    this.bonusStart = this.total;
    this.ui.enterBonus(e.totalFs, this.mode, this.bonusKind);
    b.setBonus(true);
    b.clearWins();
    ambience('bonus');
    await wait(tsp(380, 220, 120));
    sfx.bonusIntro();
    sh.open();
    const bb = BONUS_BANNER[this.bonusKind] || { title: 'SURVIVE THE WEEK', sub: 'up to 7 Days' };
    // the feature's cover art is for the buy menu only; on screen the banner is just its title
    await banner(`${bmHTML(bb.title, 'detailed')}<small>${e.totalFs} free spins · ${bb.sub}</small>`, { cls: bb.cls || '', hold: 1500 });
  }

  async on_dayStart(e) {
    this.board.unsealAll();
    this.day = e.day; this.swarm = 0; this.bee?.calm?.();
    this.ui.setDay(e.day, e.multiplier);
    this.ui.setMeter(0, this.limit);
    heartbeat(0);
    sfx.day();
    const extra = e.day === 4 ? '<small>The swarm grows</small>' : e.day === 6 ? '<small>The swarm grows again</small>' : `<small>x${e.multiplier} on every win · ${e.spins} spins</small>`;
    await banner(`${bmHTML(`DAY ${e.day}  X${e.multiplier}`, 'detailed')}${extra}`, { hold: 900 });
  }

  async on_knock(e) {
    // Jessica's door panels (fx/knock.webp, 8 cells): 0 still, 1-2 the first knocks, 3 the padlock snaps; 4 the door
    // holds, 5 blown open (a survivor's Shield hangs in it), 6 a zombee bursts through (7, the empty doorway, is unused).
    // The outcome comes from the round's result.
    const stage = $('#stage .fx');
    const scene = h('div', 'knock');
    scene.innerHTML = `<div class="door" style="--f:0"><div class="ktext bannertext">KNOCK KNOCK…</div></div>`;
    stage.appendChild(scene);
    const door = scene.querySelector('.door'), txt = scene.querySelector('.ktext');
    const show = f => door.style.setProperty('--f', String(f));
    await anim(door, [{ opacity: 0, transform: 'scale(.6) rotate(-3deg)' }, { opacity: 1, transform: 'scale(1.04) rotate(1deg)', offset: .7 }, { opacity: 1, transform: 'scale(1)' }], { duration: tsp(380, 240, 140), easing: 'cubic-bezier(.3,1.3,.5,1)' });
    await waitRaw(tsp(300, 160, 90));
    const shut = e.outcome !== 'survivor' && e.outcome !== 'zombie';
    this.bee?.mood?.('hide', 20);   // he cowers in the corner until the door decides
    for (const f of [1, 2, shut ? 2 : 3]) { show(f); sfx.knock(); shake(door, f === 3 ? 18 : 10, 220); await waitRaw(tsp(440, 220, 120)); show(f === 3 ? 3 : 0); await waitRaw(tsp(80, 50, 30)); }
    sfx.door();
    const c = centerOf(door);
    if (e.outcome === 'survivor') {
      show(5); shake(door, 14, 300);
      txt.innerHTML = 'A SURVIVOR GETS IN!<small>+1 Shield</small>'; txt.style.color = 'var(--toxic)';
      // no survivor art: the Shield they bring hangs in the blown-open doorway until the scene fades
      const sh = sprite('glow_shield', c.x, c.y - 40, { size: 340 });
      sh.animate([{ opacity: 0, transform: 'scale(.2)' }, { opacity: 1, transform: 'scale(1.12)', offset: .6 }, { opacity: 1, transform: 'scale(1)' }], { duration: 520, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'forwards' });
      sh.animate([{ filter: 'brightness(1)' }, { filter: 'brightness(1.35)' }], { duration: 600, delay: 520, direction: 'alternate', iterations: Infinity });
      scene.addEventListener('knockdone', () => sh.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' }).finished.then(() => sh.remove()), { once: true });
      this.shields++; this.ui.setShields(this.shields, true);
      this.bee?.calm?.(); this.bee?.mood?.('scared', 1.4);
      sfx.shield();
    } else if (e.outcome === 'zombie') {
      show(6); shake(door, 22, 500); flash('#a6ff3a', 200);
      txt.innerHTML = 'A ZOMBEE GETS IN!<small>The Swarm meter starts at 1</small>'; txt.style.color = 'var(--blood)';
      splat('fx_splat', c.x, c.y + 260, 300, 500);
      beeFlight({ x: c.x, y: c.y }, { x: c.x + 1100, y: c.y - 400 }, { size: 220, ms: 1000 });
      sfx.swarmLand();
      this.swarm = 1; this.ui.setMeter(1, this.limit); heartbeat(1);
      this.bee?.calm?.(); this.bee?.mood?.('excited', 2.6);   // the zombee stays in the doorway until the scene fades
    } else {
      show(4); shake(door, 6, 200);
      txt.innerHTML = 'THE DOOR HOLDS<small>Nothing gets in</small>';
      this.bee?.calm?.();
    }
    await wait(1500);
    scene.dispatchEvent(new Event('knockdone'));
    await anim(scene, [{ opacity: 1 }, { opacity: 0 }], { duration: 300 });
    scene.remove();
  }


  on_updateFreeSpin(e) { this.ui.setSpins(e.amount, e.total); }

  async on_hordeUpdate(e) {
    const b = this.board;
    const flights = [];
    for (const p of e.landed || []) {
      const el = b.cell(p.reel, p.row);
      if (!el) continue;
      el.classList.add('scat');
      b.win.classList.add('dim');
      const c = centerOf(el);
      flights.push(flyText('+1', c, this.ui.meterPos(), 'flytext', 600));
    }
    sfx.meter();
    await Promise.all(flights);
    this.swarm = e.count; this.limit = e.limit;
    this.ui.setMeter(Math.min(e.count, e.limit), e.limit);
    heartbeat(Math.min(e.count, 3));
    if (e.count >= e.limit - 1 && e.count < e.limit) { popText('ONE MORE AND THEY’RE IN!', centerOf(b.win).x, centerOf(b.win).y, 'poptext small', 500); this.bee?.mood?.('frenzy', 90); }
    else if ((e.landed || []).length) this.bee?.mood?.('excited', 1.2); // another zombee got closer: he loves it
    await wait(300);
  }

  async on_shieldGained(e) { this.shields = Number.isFinite(e?.shields) ? e.shields : this.shields + 1; this.ui.setShields(this.shields, true); sfx.shield(); await wait(500); }

  async on_shieldUsed(e) {
    sfx.shield();
    const bc = centerOf(this.board.win);
    sprite('glow_shield', bc.x, bc.y, { size: 700 }).animate([{ opacity: 0, transform: 'scale(.3)' }, { opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(1.3)' }], { duration: 1300, fill: 'forwards' });
    this.shields = e.shields; this.ui.setShields(this.shields);
    this.bee?.calm?.(); this.bee?.blast?.(); // the Shield blasts him off the glass
    this.swarm = 0; this.ui.setMeter(0, this.limit); heartbeat(0);
    await banner('THE SHIELD HOLDS!<small>Swarm meter emptied</small>', { cls: 'green', hold: 900 });
  }

  async on_overrun(e) {
    const bc = centerOf(this.board.win);
    sfx.overrun();
    // Jessica's swarm stages (fx/swarm_stages.webp): a few zombees, the swarm, the Queen with her swarm; then the comb
    // wall bursts in over the whole screen (fx/swarm_break_land / _port, the reels show through its hole) while the
    // OVERRUN banner plays, and fades away after it. (The strip's 4th, square cell isn't used.)
    const st = stripFx('swarm_stages', 4, bc.x, bc.y, Math.min(bc.w, bc.h) * 1.05, 669 / 660, 'swarmstage');
    if (st) {
      st.animate([{ transform: 'translate(-50%,-50%) scale(.45)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(.8)', opacity: 1 }], { duration: tsp(360, 220, 120), easing: 'cubic-bezier(.3,1.4,.5,1)', fill: 'forwards' });
      await wait(tsp(420, 260, 140)); st.dataset.f = '1'; shake(undefined, 10, 300);
      st.animate([{ transform: 'translate(-50%,-50%) scale(.8)' }, { transform: 'translate(-50%,-50%) scale(.95)' }], { duration: tsp(400, 240, 120), fill: 'forwards' });
      await wait(tsp(420, 260, 140)); st.dataset.f = '2'; this.bee?.roar?.(900); flash('#a6ff3a', 260);
      st.animate([{ transform: 'translate(-50%,-50%) scale(.95)' }, { transform: 'translate(-50%,-50%) scale(1.05)' }], { duration: tsp(560, 320, 160), fill: 'forwards' });
      await wait(tsp(600, 360, 180)); shake(undefined, 18, 700);
      st.animate([{ transform: 'translate(-50%,-50%) scale(1.05)', opacity: 1 }, { transform: 'translate(-50%,-50%) scale(1.5)', opacity: 0 }], { duration: tsp(500, 320, 180), fill: 'forwards' }).finished.then(() => st.remove());
    } else shake(undefined, 18, 700);
    const brk = h('div', 'swarmbreak');
    brk.style.backgroundImage = `url(${IMG($('#stage').classList.contains('port') ? 'fx/swarm_break_port' : 'fx/swarm_break_land')})`;
    $('#stage').appendChild(brk);   // its own layer under .fx (z 40, which clips to the stage) so it covers the whole screen
    brk.animate([{ opacity: 0, scale: '1.25' }, { opacity: 1, scale: '.98', offset: .7 }, { opacity: 1, scale: '1' }], { duration: tsp(380, 240, 140), easing: 'cubic-bezier(.3,1.2,.5,1)', fill: 'forwards' });
    splat('fx_splat', bc.x - 200, bc.y, 500, 900);
    splat('fx_slime', bc.x + 220, bc.y + 60, 420, 900);
    this.ui.loseDay(e.day);
    this.bee?.calm?.(); this.bee?.mood?.('excited', 4);  // they're in: he celebrates
    await banner(`OVERRUN!<small>The swarm broke in on Day ${e.day}</small>`, { cls: 'red', hold: 1300 });
    brk.animate([{ opacity: 1 }, { opacity: 0, scale: '1.06' }], { duration: tsp(420, 260, 140), fill: 'forwards' }).finished.then(() => brk.remove());
    heartbeat(0);
  }

  async on_daySurvived(e) {
    sfx.dawn();
    this.ui.surviveDay(e.day);
    this.bee?.calm?.(); this.bee?.roar?.(900);   // the player made it through the night: he snarls
    heartbeat(0);
    await banner(`DAY ${e.day} SURVIVED<small>You made it through the night.</small>`, { cls: 'green', hold: 700 });
  }

  async on_rescue(e) {
    const bc = centerOf(this.board.win);
    sfx.heli();
    this.bee?.mood?.('hide', 3.2);   // the helicopter: he hides
    const s = sprite('glow_search', bc.x, bc.y - 200, { size: 900 });
    s.animate([{ transform: 'translateX(-600px) rotate(-20deg)', opacity: 0 }, { transform: 'translateX(0) rotate(0)', opacity: 0.9, offset: 0.5 }, { transform: 'translateX(500px) rotate(15deg)', opacity: 0 }], { duration: 2400, fill: 'forwards' }).finished.then(() => s.remove());
    await banner(`RESCUE!<small>The helicopter doubles your bonus win</small>`, { cls: 'green', hold: 900 });
    const before = this.amt(e.bonusWin), after = this.amt(e.bonusWin + e.rescueWin);
    const buzz = sfx.countStart();
    await countUp(before, after, 1200, v => this.ui.bonusWin(v));
    buzz?.();
    sfx.ding();
  }

  async on_freeSpinEnd(e) {
    // freeSpinEnd carries only the free spins' win; the plaque says "Total paid", so it counts to the whole
    // round's total (the trigger spin's win included), which is what the bar and the book's payout show.
    const paid = Math.max(this.total, e.amount);
    await this.ui.bonusSummary(this.amt(paid), tierOf(paid / 100));
    this.inBonus = false;
    this.bee?.calm?.();
    this.board.unsealAll();
    this.board.setBonus(false);
    this.ui.exitBonus();
    ambience('base');
    heartbeat(0);
  }

  // ---- MAX Mutation (mode "max_mutation"): 15,000x or nothing ---------------------------------------------------
  // Jessica's art: four states per letter tile (max_letters.webp, column = M/A/X, row = intact, cracked, shatter,
  // broken) and the Hive Queen. The existing zombee flyers attack one letter at a time; a hit cracks a tile (it
  // holds) or shatters it (the round ends there). All three holding: the Queen slams in and the max win counts up.
  async on_maxAttack(e) {
    const stage = $('#stage');
    clearFx();
    const show = h('div', 'maxshow');
    const row = h('div', 'maxrow');
    const tiles = (e.letters || ['M', 'A', 'X']).map((_, i) => {
      const t = h('div', 'maxtile');
      t.style.setProperty('--col', i);
      t.dataset.state = '0';
      row.appendChild(t);
      return t;
    });
    const msg = h('div', 'maxmsg ink', 'ALL THREE MUST HOLD');
    show.append(msg, row);
    stage.appendChild(show);
    this.maxShow = show;
    sfx.bonusIntro();
    await anim(show, [{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
    await Promise.all(tiles.map((t, i) => anim(t, [
      { transform: 'translateY(-700px) rotate(-8deg)', opacity: 0 },
      { transform: 'translateY(20px) rotate(2deg)', opacity: 1, offset: 0.7 },
      { transform: 'translateY(0) rotate(0)', opacity: 1 },
    ], { duration: 520, delay: i * 140, easing: 'cubic-bezier(.3,1.2,.5,1)' }).then(() => sfx.slam())));
    await wait(450);
    const broken = e.broken ?? null;
    const setState = (t, s) => { t.dataset.state = String(s); };
    for (let i = 0; i < tiles.length; i++) {
      const t = tiles[i];
      const c = centerOf(t);
      msg.innerHTML = `THE SWARM ATTACKS THE ${['M', 'A', 'X'][i]}`;
      sfx.swarmLand();
      // two or three zombees dive in from the side, staggered; the hit lands as the first one arrives
      const n = 2 + (i === 2 ? 1 : 0);
      const flights = [];
      for (let k = 0; k < n; k++) {
        const side = (i + k) % 2 ? -1 : 1;
        const from = { x: c.x + side * 1100, y: c.y - 300 - k * 120 };
        flights.push(wait(k * 160).then(() => beeFlight(from, { x: c.x, y: c.y }, { size: 220 - k * 30, ms: 900, wobble: 70 })));
      }
      await wait(880);
      shake(t, 26, 420);
      if (i === broken) {
        setState(t, 2);
        sfx.glass();
        burst(c.x, c.y, { n: 16, imgs: ['fx_glass', 'fx_slime'], size: [40, 100], dist: [160, 420], dur: 900 });
        oneShotOoze(stage, c);
        shake(undefined, 18, 500);
        await wait(520);
        setState(t, 3);
        t.classList.add('broke');
        await Promise.all(flights);
        msg.innerHTML = `THE ${['M', 'A', 'X'][i]} BROKE`;
        anim(msg, [{ transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 300 });
        await wait(1300);
        await anim(show, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 });
        show.remove(); this.maxShow = null;
        return;
      }
      setState(t, 1);
      sfx.wax();
      t.classList.add('held');
      await Promise.all(flights);
      msg.innerHTML = `THE ${['M', 'A', 'X'][i]} HOLDS`;
      await wait(i === 2 ? 300 : 650);
    }
    // all three held: the Hive Queen
    msg.innerHTML = 'THE HIVE QUEEN RISES';
    flash('#a6ff3a', 600);
    sfx.wincap();
    const q = h('div', 'maxqueen');
    const qi = h('img', 'mqimg'); qi.src = IMG('hive_queen'); qi.alt = '';
    q.appendChild(qi);
    show.appendChild(q);
    show.classList.add('mutated');
    await anim(q, [
      { transform: 'translate(-50%,-50%) scale(0.15)', opacity: 0 },
      { transform: 'translate(-50%,-50%) scale(1.18)', opacity: 1, offset: 0.6 },
      { transform: 'translate(-50%,-50%) scale(1)', opacity: 1 },
    ], { duration: 650, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    shake(undefined, 28, 700);
    q.classList.add('alive');
    this.maxDrips = setInterval(() => {
      const r = qi.getBoundingClientRect(); if (!r.width) return;
      const qc = centerOf(qi);
      const d = sprite('ooze_drip', qc.x + (Math.random() - 0.5) * qc.w * 0.5, qc.y + qc.h * (0.05 + Math.random() * 0.3), { size: 40 + Math.random() * 30 });
      anim(d, [{ transform: 'translateY(0) scaleY(.6)', opacity: 1 }, { transform: `translateY(${300 + Math.random() * 200}px) scaleY(1.2)`, opacity: 0 }], { duration: 1400, easing: 'ease-in' }).then(() => d.remove());
    }, 260);
    stage.classList.add('maxq');
    await wait(2000);   // let the Queen be seen on her own before the max win plaque counts up over her
  }

  endMaxShow() {
    clearInterval(this.maxDrips); this.maxDrips = null;
    $('#stage').classList.remove('maxq');
    const s = this.maxShow; this.maxShow = null;
    if (s) anim(s, [{ opacity: 1 }, { opacity: 0 }], { duration: 400 }).then(() => s.remove());
  }

  async on_wincap(e) {
    sfx.wincap();
    flash('#ffd84a', 500);
    await banner(`MAX WIN!<small>${(e.amount / 100).toLocaleString('en-US')}x reached, the round ends here</small>`, { cls: 'green', hold: 1600 });
  }

  async on_finalWin(e) {
    if (this.maxShow) this.endMaxShow();
    this.total = e.amount;
    this.ui.setWin(this.amt(e.amount));
    if (e.amount > 0) this.ui.winMsg(`${T.totalWin} <b>${money(this.amt(e.amount))}</b>`);
  }
}

// A frame strip from assets/img/fx shown centred at (x, y) in stage pixels: w wide, h = w * aspect; data-f picks
// the frame (CSS .stripfx). Returns null with reduced motion, so callers fall back.
function stripFx(name, frames, x, y, w, aspect, cls = '') {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null;
  const host = $('#stage .fx');
  if (!host) return null;
  const e = h('div', `stripfx ${cls}`);
  Object.assign(e.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${w * aspect}px`, backgroundImage: `url(${IMG(`fx/${name}`)})`, backgroundSize: `${frames * 100}% 100%` });
  e.style.setProperty('--n', frames - 1);
  e.dataset.f = '0';
  host.appendChild(e);
  return e;
}

import { SYMBOL_NAMES } from './text.js';
function symName(s) { return SYMBOL_NAMES[s] || s; }
export { DAY_MULTS, CARD, clearFx, bee, MODE_NAMES };
