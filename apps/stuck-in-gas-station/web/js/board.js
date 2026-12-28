// The 5x4 reel window: spinning strips, landing with a bounce, symbol badges, Wax seals and win highlights.
// Book coordinates: reel 0-4, row 1-4 are visible (rows 0 and 5 are the padding rows the math sends).
import { h, IMG, sp, state, pick, anim, tsp } from './util.js';
import { sfx } from './audio.js';
import { PARTS_W } from './parts_meta.js';

export const REELS = 5, ROWS = 4;
const spinSpeed = () => tsp(15, 24, 34); // symbols a second while a reel spins
const BASE_FILL = ['H1', 'H2', 'H3', 'H4', 'L1', 'L1', 'L2', 'L2', 'L3', 'L3', 'L4', 'L4', 'W', 'S', 'F'];
const BONUS_FILL = ['H1', 'H2', 'H3', 'H4', 'L1', 'L2', 'L3', 'L4', 'L1', 'L2', 'L3', 'L4', 'W', 'Z', 'F'];
// 20 fixed lines, rows 0-3 from the top (from the math's game_config.py)
export const LINES = [
  null,
  [0, 0, 0, 0, 0], [1, 1, 1, 1, 1], [2, 2, 2, 2, 2], [3, 3, 3, 3, 3], [0, 1, 2, 1, 0],
  [3, 2, 1, 2, 3], [1, 0, 0, 0, 1], [2, 3, 3, 3, 2], [0, 1, 0, 1, 0], [3, 2, 3, 2, 3],
  [1, 2, 1, 2, 1], [2, 1, 2, 1, 2], [0, 0, 1, 0, 0], [3, 3, 2, 3, 3], [1, 1, 0, 1, 1],
  [2, 2, 3, 2, 2], [1, 1, 2, 1, 1], [2, 2, 1, 2, 2], [0, 1, 1, 1, 0], [3, 2, 2, 2, 3],
];

// Symbols with a hand-drawn win strip (art/tools/key_symanim.py): 384px frames side by side in fx/sa_<name>.
export const SYM_ANIM = {};   // Dec 28: every symbol now animates from parts (PARTS below); the drawn frame strips are gone
// Symbols animated from separate parts (art/tools/key_parts.py, assets/img/parts/<name>/): the pieces move by transform
// in CSS (.sym.hasp .pr), so the motion is smooth at any frame rate instead of stepping through drawn frames.
// fly: piece, start x/y (share of the cell from its centre), sideways travel dx, rise h, spin r (deg), delay d (share of the loop)
// fly: [piece, start x, start y (share of the cell from its centre), sideways travel dx, rise hh, spin/angle r (deg),
//        delay d (share of the loop), kind]. Kinds: fly (arc out and fall), toss (thrown clear), pop (bursts in place),
//        drip (runs down), puff (drifts out and grows), wave (radio ring), beam (flickers on and stays).
// s: size factor per piece kind, on top of the cut width in parts_meta.js. chomp: the open pose snaps shut and open again.
export const PARTS = {
  L1: { fly: [
    ['lid', 0, -0.38, 0.5, 0.3, 320, 0, 'toss'],
    ['bean1', -0.05, -0.34, -0.6, 0.24, -260, 0.02], ['bean2', 0.05, -0.34, 0.55, 0.28, 300, 0.04], ['bean3', 0, -0.34, -0.22, 0.32, 200, 0.06],
    ['bean4', -0.03, -0.32, -0.42, 0.18, -220, 0.09], ['bean5', 0.04, -0.32, 0.32, 0.2, 260, 0.11],
    ['ooze1', 0.24, -0.26, 0, 0.3, 0, 0.04, 'drip'], ['ooze2', -0.2, -0.36, 0, 0, 0, 0.1, 'pop'] ] },
  L2: { fly: [
    ['strip', 0, -0.36, 0.6, 0.22, 200, 0, 'toss'],
    ['chip1', -0.06, -0.3, -0.62, 0.22, -260, 0.02], ['chip2', 0.06, -0.3, 0.56, 0.26, 300, 0.04],
    ['chip3', 0, -0.3, -0.2, 0.3, 180, 0.06], ['chip4', -0.04, -0.28, -0.44, 0.16, -200, 0.09],
    ['chip5', 0.05, -0.28, 0.34, 0.18, 240, 0.11],
    ['crumb1', 0, -0.3, -0.7, 0.14, 400, 0.03], ['crumb2', 0.02, -0.3, 0.7, 0.16, -380, 0.05],
    ['crumb3', -0.02, -0.3, -0.3, 0.22, 300, 0.08], ['crumb4', 0.03, -0.3, 0.44, 0.24, -300, 0.1] ], s: { chip: 0.75 } },
  L3: { fly: [
    ['spark1', -0.34, -0.36, 0, 0, -15, 0, 'pop'], ['spark2', 0.36, -0.4, 0, 0, 20, 0.07, 'pop'],
    ['spark3', -0.4, 0.1, 0, 0, -30, 0.14, 'pop'], ['spark4', 0.4, 0.04, 0, 0, 25, 0.21, 'pop'] ], s: { spark: 0.6 } },
  L4: { chomp: true, fly: [] },
  H1: { fly: [
    ['cap', -0.24, -0.36, -0.45, 0.34, -320, 0, 'toss'],
    ['splash1', -0.26, -0.38, -0.5, 0.2, -40, 0.03], ['splash2', -0.24, -0.38, -0.15, 0.3, 20, 0.07], ['splash3', -0.22, -0.36, 0.3, 0.24, 60, 0.11],
    ['drop1', -0.3, -0.3, 0, 0.5, 0, 0.06, 'drip'], ['drop2', -0.2, -0.28, 0, 0.6, 0, 0.13, 'drip'], ['drop3', -0.36, -0.26, 0, 0.45, 0, 0.2, 'drip'] ],
    s: { splash: 0.75 } },
  H2: { fly: [
    ['spark1', -0.36, -0.38, 0, 0, 0, 0.02, 'pop'], ['spark2', -0.16, -0.44, 0, 0, 40, 0.08, 'pop'], ['spark3', -0.42, -0.18, 0, 0, -50, 0.14, 'pop'],
    ['splinter1', -0.3, -0.3, -0.5, 0.26, -260, 0.03], ['splinter2', -0.28, -0.3, 0.45, 0.3, 300, 0.06],
    ['ooze', -0.3, -0.28, 0.2, 0.4, 180, 0.1] ], s: { splinter: 0.6 } },
  H3: { fly: [
    ['beam', -0.3, 0.08, 0, 0, 160, 0, 'beam'],
    ['dust1', -0.42, 0.14, -0.1, 0.1, 0, 0.1, 'pop'], ['dust2', -0.55, 0.22, 0.05, 0.1, 0, 0.2, 'pop'], ['dust3', -0.36, 0.2, -0.05, 0.1, 0, 0.3, 'pop'] ],
    s: { beam: 0.7, dust: 1.6 } },
  H4: { fly: [
    ['cloud1', 0.12, -0.42, 0.3, 0.06, 0, 0, 'puff'], ['cloud2', 0.14, -0.4, 0.42, 0.12, 0, 0.12, 'puff'], ['cloud3', 0.12, -0.38, 0.36, -0.04, 0, 0.24, 'puff'],
    ['drop1', 0.2, -0.38, 0.4, 0.2, 0, 0.05], ['drop2', 0.18, -0.4, 0.55, 0.26, 0, 0.15], ['drop3', 0.22, -0.36, 0.3, 0.14, 0, 0.25] ],
    s: { cloud: 0.8, drop: 1.4 } },
  W: { fly: [
    ['drip1', -0.3, 0.32, 0, 0.3, 0, 0.02, 'drip'], ['drip2', -0.08, 0.34, 0, 0.36, 0, 0.1, 'drip'],
    ['drip3', 0.14, 0.33, 0, 0.3, 0, 0.18, 'drip'], ['drip4', 0.32, 0.3, 0, 0.26, 0, 0.26, 'drip'],
    ['chip1', -0.1, -0.3, -0.55, 0.2, -260, 0.03], ['chip2', 0.1, -0.3, 0.5, 0.24, 280, 0.06], ['chip3', 0, -0.32, 0.15, 0.3, 200, 0.09],
    ['spark1', 0.36, -0.36, 0, 0, 0, 0.05, 'pop'], ['spark2', -0.38, -0.3, 0, 0, 0, 0.15, 'pop'] ], s: { chip: 0.7, drip: 0.8 } },
  F: { fly: [
    ['pollen1', -0.04, -0.2, -0.4, 0.4, 0, 0.02], ['pollen2', 0.04, -0.2, 0.36, 0.46, 0, 0.06], ['pollen3', 0, -0.22, 0.1, 0.5, 0, 0.1],
    ['petal1', -0.24, -0.16, -0.45, 0.06, -200, 0.12], ['petal2', 0.24, -0.16, 0.45, 0.04, 220, 0.18] ], s: { petal: 0.6, pollen: 1.3 } },
  S: { fly: [
    ['wave1', 0.06, -0.38, 0.06, 0, 0, 0, 'wave'], ['wave2', 0.12, -0.38, 0.08, 0, 0, 0.1, 'wave'], ['wave3', 0.18, -0.38, 0.1, 0, 0, 0.2, 'wave'] ],
    s: { wave: 1.3 } },
  Z: { fly: [
    ['zbee', 0, 0, 0.6, 0.24, 20, 0.04], ['wing1', -0.1, -0.1, -0.55, 0.3, -300, 0.08],
    ['wing2', 0.1, -0.1, 0.4, 0.36, 260, 0.12], ['wing3', 0, -0.05, -0.2, 0.42, -200, 0.16] ], s: { zbee: 0.6, wing: 0.6 } },
};

// Radio waves for the Emergency Broadcast: three ink-edged arcs fanning out on each side of the radio. They sit
// in the symbol, hidden until it lands (.ping, once), waits on a bonus (.tease) or starts one (.trig).
function waves() {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'waves'); svg.setAttribute('viewBox', '0 0 200 200'); svg.setAttribute('aria-hidden', 'true');
  const arc = (r, side) => {
    const a = (40 * Math.PI) / 180, x = 100 + side * r * Math.cos(a), y1 = 92 - r * Math.sin(a), y2 = 92 + r * Math.sin(a);
    return `M${x.toFixed(1)} ${y1.toFixed(1)} A${r} ${r} 0 0 ${side > 0 ? 1 : 0} ${x.toFixed(1)} ${y2.toFixed(1)}`;
  };
  svg.innerHTML = [44, 58, 72].map((r, i) => `<g class="w w${i + 1}">${[-1, 1].map(sd => `<path class="wi" d="${arc(r, sd)}"/><path class="wg" d="${arc(r, sd)}"/>`).join('')}</g>`).join('');
  return svg;
}

export function symEl(cell) {
  const name = typeof cell === 'string' ? cell : cell.name;
  const e = h('div', `sym s-${name}`);
  e.dataset.s = name;
  // ambient sway (css .sym amb): each symbol gets its own speed and starting point so none move in step
  const fast = name === 'Z' || name === 'S';
  e.style.setProperty('--ad', `${(fast ? 1.1 + Math.random() * 0.6 : 2.4 + Math.random() * 1.8).toFixed(2)}s`);
  e.style.setProperty('--dl', `${(-Math.random() * 4).toFixed(2)}s`);
  const img = h('img');
  img.src = IMG(`sym_${name}`); img.alt = ''; img.draggable = false;
  e.appendChild(img);
  if (name === 'S') e.appendChild(waves());
  const pr = PARTS[name];
  if (pr) {
    e.classList.add('hasp');
    const box = h('div', 'pr');
    const P = n => IMG(`parts/${name}/${n}`);
    if (pr.chomp) box.classList.add('chomp');
    ['calm', 'open'].forEach((b, i) => { const im = h('img', `pb pb${i}`); im.src = P(b); im.alt = ''; box.appendChild(im); });
    pr.fly.forEach(([n, x, y, dx, hh, r, d, kind = 'fly']) => {
      const k = n.replace(/\d+$/, '');
      const im = h('img', `pf k-${kind}`); im.src = P(n); im.alt = '';
      const w = ((PARTS_W[name] || {})[n] || 0.2) * ((pr.s || {})[k] || 1);
      im.style.cssText = `--w:${w};--x:${x};--y:${y};--dx:${dx};--hh:${hh};--r:${r}deg;--d:${d}`;
      box.appendChild(im);
    });
    e.appendChild(box);
  }
  const n = SYM_ANIM[name];
  if (n) {
    e.classList.add('hasa', `sa${n}f`);
    const sa = h('i', 'sa');
    sa.style.backgroundImage = `url(${IMG(`fx/sa_${name}`)})`;
    e.appendChild(sa);
  }
  const m = typeof cell === 'object' ? cell.multiplier : null;
  if (m && (name === 'W' || name === 'F')) {
    const b = h('div', `badge ${name === 'F' ? 'bloom' : 'wax'}${m >= 10 ? ' hot' : ''}`, `x${m}`);
    e.appendChild(b);
  }
  return e;
}

function fillerCell(bonus) {
  const n = pick(bonus ? BONUS_FILL : BASE_FILL);
  if (n === 'W') return { name: 'W', multiplier: pick([1, 1, 2, 3, 5]) };
  if (n === 'F') return { name: 'F', multiplier: pick([2, 3, 5, 10]) };
  return { name: n };
}

export class Board {
  constructor(root) {
    this.root = root;
    this.bonus = false;
    this.reels = [];
    this.current = [];
    this.win = h('div', 'reelwin');
    root.appendChild(this.win);
    // win plates: a lit honeycomb cell behind each winning symbol (drawn under the reels, so the symbol sits on it)
    this.under = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.under.setAttribute('class', 'lines under');
    this.win.appendChild(this.under);
    for (let r = 0; r < REELS; r++) {
      const reel = h('div', 'reel');
      reel.style.left = `${r * 20}%`;
      const strip = h('div', 'strip');
      reel.appendChild(strip);
      const glow = h('div', 'antic', '<div class="antlabel ink">ONE MORE!</div>');
      reel.appendChild(glow);
      this.win.appendChild(reel);
      this.reels.push({ el: reel, strip, glow, anim: null, cells: [] });
    }
    this.seals = h('div', 'seals');
    this.win.appendChild(this.seals);
    this.sealEls = [];
    for (let r = 0; r < REELS; r++) {
      const s = h('div', 'seal');
      s.style.left = `${r * 20}%`;
      // Jessica's wax lock (fx/wax_lock.webp: pouring, locked, sticky); WILD on its crossbar, the multiplier on a plate
      s.innerHTML = `<div class="lockart" data-f="1"></div><div class="wildword">WILD</div><div class="sealmult"></div>`;
      this.seals.appendChild(s);
      this.sealEls.push(s);
    }
    this.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    this.svg.setAttribute('class', 'lines');
    this.svg.setAttribute('viewBox', '0 0 500 400');
    this.svg.setAttribute('preserveAspectRatio', 'none');
    this.win.appendChild(this.svg);
    this.fx = h('div', 'boardfx');
    this.win.appendChild(this.fx);
    const start = [];
    for (let r = 0; r < REELS; r++) start.push([0, 1, 2, 3, 4, 5].map(() => fillerCell(false)).map(c => (c.name === 'S' || c.name === 'F' ? { name: 'L1' } : c)));
    this.setBoard(start);
    this.startIdle();
  }

  // Idle life: besides the slow sway every symbol has (css amb), about once a second one resting symbol gives a small wiggle of its own (css .sym.idle), never
  // during a spin or a win, never under a wax lock, and not at all with reduced motion.
  startIdle() {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const tick = () => {
      this.idleT = setTimeout(tick, 450 + Math.random() * 750);
      if (document.hidden || this.win.classList.contains('dim')) return;
      if (this.reels.some(R => R.el.classList.contains('spinning'))) return;
      const r = Math.floor(Math.random() * REELS);
      if (this.sealed(r)) return;
      const e = this.reels[r].cells[Math.floor(Math.random() * ROWS)];
      if (!e || e.classList.contains('idle') || e.classList.contains('hit')) return;
      e.classList.add('idle');
      setTimeout(() => e.classList.remove('idle'), 1100);
    };
    this.idleT = setTimeout(tick, 1500);
  }

  setBonus(on) { this.bonus = on; this.root.classList.toggle('bonus', on); }

  // Show a board at once (start-up, resume).
  setBoard(board) {
    this.current = board;
    board.forEach((col, r) => this.fillStrip(r, col.slice(1, 5), [], 0));
  }

  fillStrip(r, visible, filler, offset) {
    const R = this.reels[r];
    R.strip.innerHTML = '';
    const cells = [...visible, ...filler];
    const els = cells.map(c => symEl(c));
    els.forEach(e => R.strip.appendChild(e));
    R.strip.style.height = `${cells.length * 25}%`;
    els.forEach(e => (e.style.height = `${100 / cells.length}%`));
    R.cells = els.slice(0, visible.length);
    R.strip.style.transform = `translateY(${-offset}%)`;
    return cells.length;
  }

  // Reels start spinning at once (before the server answers): each one lifts a little, then drops into a steady,
  // readable spin (no blur), one after another from the left.
  spinStart() {
    this.clearWins();
    const V = spinSpeed();
    this.reels.forEach((R, r) => {
      R.anim?.cancel(); R.wind?.cancel();
      const loop = [];
      for (let i = 0; i < 8; i++) loop.push(fillerCell(this.bonus));
      const n = this.fillStrip(r, [...loop, ...loop.slice(0, 4)], [], 0);
      const cell = 100 / n, top = (n - 4) * cell;
      R.strip.style.transform = `translateY(-${top}%)`;
      R.wind = R.strip.animate([
        { transform: `translateY(-${top}%)`, easing: 'cubic-bezier(.2,.8,.4,1)' },
        { transform: `translateY(-${top + cell * 0.3}%)`, offset: 0.45, easing: 'cubic-bezier(.6,0,1,.6)' },
        { transform: `translateY(-${top - cell * 0.35}%)` },
      ], { duration: tsp(230, 140, 90), delay: r * tsp(70, 30, 15), fill: 'forwards' });
      R.wind.finished.then(() => {
        R.el.classList.add('spinning');
        R.anim = R.strip.animate(
          [{ transform: `translateY(-${top}%)` }, { transform: 'translateY(0%)' }],
          // picks up where the wind-up left the strip (0.35 of a symbol into the loop of 8)
          { duration: (8 / V) * 1000, iterations: Infinity, iterationStart: 0.35 / 8, easing: 'linear' },
        );
        R.wind = null;
      }, () => {});
    });
  }

  // Land every reel on `board` (book format). onLand(r) fires as each reel lands.
  async stop(board, { anticipation = [], onLand } = {}) {
    this.current = board;
    const quick = () => state.quick;
    const gap = tsp(150, 70, 30);
    const anticOn = r => anticipation[r] > 0 && !state.turbo;
    // Tension: as the reel before an anticipating reel lands, that reel slows to a crawl inside a framed radio
    // scanner, the Broadcasts already down send out radio rings, the rest of the board dims and a riser plays.
    const tease = r => {
      if (!anticOn(r) || quick()) return;
      const R = this.reels[r];
      this.win.classList.add('anticipating');
      R.glow.classList.add('on');
      R.el.classList.add('antreel');
      R.anim?.updatePlaybackRate?.(0.4);
      for (let p = 0; p < r; p++) this.reels[p].cells.forEach(c => { if (c?.dataset.s === 'S') c.classList.add('tease'); });
      // the tag says what the next Broadcast is worth: the bonus itself, then each better tier
      const down = this.win.querySelectorAll('.sym.tease').length;
      const lab = R.glow.querySelector('.antlabel');
      if (lab) lab.textContent = down < 3 ? 'ONE MORE!' : down === 3 ? 'SUPER?' : down === 4 ? 'EPIC?' : '???';
      sfx.anticRise?.(anticipation[r]);
    };
    const landed = (r, vis) => { tease(r + 1); onLand?.(r, vis); };
    let t = 0;
    const done = [];
    if (anticOn(0)) tease(0);
    for (let r = 0; r < REELS; r++) {
      const ant = anticOn(r);
      if (ant && !quick()) t += 700 * Math.min(anticipation[r], 2);
      done.push(this.landReel(r, board[r], quick() ? 0 : t, ant && !quick(), landed));
      t += gap;
    }
    // a slam (spin pressed again) hurries every reel still moving
    const iv = setInterval(() => { if (quick()) this.reels.forEach(R => R.anim?.updatePlaybackRate?.(4)); }, 40);
    await Promise.all(done);
    clearInterval(iv);
    this.win.classList.remove('anticipating');
    this.reels.forEach(R => { R.el.classList.remove('antreel'); R.glow.classList.remove('on'); });
    this.win.querySelectorAll('.tease').forEach(c => c.classList.remove('tease'));
  }

  // One reel runs on at full speed into its stop, eases down a fraction past it and settles back. The landing
  // (sound, squash, onLand) fires at the bottom of that overshoot, not after the settle.
  landReel(r, col, delay, ant, onLand) {
    const R = this.reels[r];
    return new Promise(res => {
      const go = () => {
        R.wind?.cancel(); R.wind = null;
        const fast = state.quick;
        const V = fast ? 40 : spinSpeed() * (ant ? 0.4 : 1);
        const k = fast ? 4 : ant ? 9 : tsp(7, 5, 4);
        const filler = [];
        for (let i = 0; i < k; i++) filler.push(fillerCell(this.bonus));
        const vis = col.slice(1, 5);
        const n = this.fillStrip(r, vis, filler, 0);
        const cell = 100 / n;
        R.anim?.cancel();
        const t1 = ((k - 0.6) / V) * 1000;
        const t2 = fast ? 60 : ant ? 320 : tsp(170, 110, 80);
        const t3 = fast ? 50 : tsp(160, 100, 70);
        const T = t1 + t2 + t3;
        R.anim = R.strip.animate([
          { transform: `translateY(-${k * cell}%)`, offset: 0, easing: 'linear' },
          { transform: `translateY(-${0.6 * cell}%)`, offset: t1 / T, easing: 'cubic-bezier(.25,.75,.5,1)' },
          { transform: `translateY(${(ant ? 0.2 : 0.14) * cell}%)`, offset: (t1 + t2) / T, easing: 'cubic-bezier(.4,0,.4,1)' },
          { transform: 'translateY(0%)', offset: 1 },
        ], { duration: T, fill: 'forwards' });
        const A = R.anim;
        let hit = false;
        const land = () => {
          if (hit) return; hit = true;
          R.el.classList.remove('spinning');
          R.glow.classList.remove('on');
          R.el.classList.remove('landed'); void R.el.offsetWidth; R.el.classList.add('landed');
          setTimeout(() => R.el.classList.remove('landed'), 320);
          sfx.reelStop(r);
          onLand?.(r, vis);
        };
        const watch = () => { if (hit || A !== R.anim) return; if ((A.currentTime ?? 0) >= t1 + t2 * 0.85) land(); else requestAnimationFrame(watch); };
        requestAnimationFrame(watch);
        A.finished.catch(() => {}).then(() => {
          land();
          R.strip.style.transform = 'translateY(0%)';
          A.cancel(); if (R.anim === A) R.anim = null;
          res();
        });
      };
      if (delay > 0) {
        const tick = setTimeout(go, delay);
        const iv = setInterval(() => { if (state.quick) { clearTimeout(tick); clearInterval(iv); go(); } }, 30);
        setTimeout(() => clearInterval(iv), delay + 10);
      } else go();
    });
  }

  cell(reel, row) { return this.reels[reel]?.cells[row - 1]; }

  // Swap one visible cell (Breach turns symbols into Wilds).
  replaceCell(reel, row, cell) {
    const R = this.reels[reel];
    const old = R.cells[row - 1];
    if (!old) return null;
    const e = symEl(cell);
    e.style.height = old.style.height;
    old.replaceWith(e);
    R.cells[row - 1] = e;
    this.current[reel][row] = cell;
    return e;
  }

  // ---- Wax seals --------------------------------------------------------------------------------------------
  async seal(reel, mult, { sticky = false, spillFrom = null } = {}) {
    const s = this.sealEls[reel];
    const was = s.classList.contains('on');
    s.querySelector('.sealmult').textContent = `x${mult}`;
    s.classList.toggle('sticky', !!sticky);
    s.classList.toggle('hotmult', mult >= 5 && mult < 10);
    s.classList.toggle('megamult', mult >= 10);
    const art = s.querySelector('.lockart');
    if (was && sticky) {
      art.dataset.f = '2';
      // already sealed from an earlier spin: a quick pulse so the player sees it held
      await anim(s, [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 380 });
      return;
    }
    s.classList.add('on');
    art.dataset.f = '0';   // pouring while it drops in
    if (spillFrom != null) s.classList.add('spill');
    sfx.wax();
    await anim(s, [
      { clipPath: 'inset(0 0 100% 0)', filter: 'brightness(1.8)' },
      { clipPath: 'inset(0 0 0% 0)', filter: 'brightness(1.1)', offset: 0.7 },
      { clipPath: 'inset(0 0 0% 0)', filter: 'brightness(1)' },
    ], { duration: 520, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    art.dataset.f = sticky ? '2' : '1';
    s.classList.remove('spill');
  }
  unsealAll() {
    this.sealEls.forEach(s => {
      if (!s.classList.contains('on')) return;
      s.classList.add('melt');
      setTimeout(() => s.classList.remove('on', 'melt', 'sticky', 'hotmult', 'megamult'), sp(500));
    });
  }
  sealed(reel) { return this.sealEls[reel].classList.contains('on'); }
  sealEl(reel) { return this.sealEls[reel]; }
  // Base-game seals last one spin; the next spin melts them.
  clearSealsNow() { this.sealEls.forEach(s => s.classList.remove('on', 'melt', 'sticky', 'hotmult', 'megamult')); }

  // ---- wins -------------------------------------------------------------------------------------------------
  highlight(positions, cls = 'hit') {
    this.win.classList.add('dim');
    positions.forEach(p => {
      if (this.sealed(p.reel)) this.sealEls[p.reel].classList.add('hit');
      this.cell(p.reel, p.row)?.classList.add(cls);
      // the reel rises over the gold win lines, so the winning symbol's animation plays on top of its frame
      this.reels[p.reel]?.el.classList.add('wintop');
    });
  }
  // A win line in the game's own look: a rope of honey with an ink edge and a light top, a shine running along it
  // and drips hanging off it, drawn on from the left. Each winning symbol sits on a lit honeycomb plate inside a
  // honeycomb frame, and the line passes behind the frame, so the symbol stays clear.
  drawLine(lineIndex, positions = []) {
    const L = LINES[lineIndex];
    if (!L) return;
    const W = this.win.offsetWidth, H = this.win.offsetHeight, cw = W / REELS, ch = H / ROWS;
    for (const sv of [this.svg, this.under]) { sv.setAttribute('viewBox', `0 0 ${W} ${H}`); sv.setAttribute('preserveAspectRatio', 'none'); }
    const ns = 'http://www.w3.org/2000/svg';
    const el = (tag, attrs) => { const e = document.createElementNS(ns, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); return e; };
    const pts = L.map((row, r) => [cw * (r + 0.5), ch * (row + 0.5)]);
    pts.unshift([0, pts[0][1]]); pts.push([W, pts[pts.length - 1][1]]);
    const d = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
    const rad = Math.min(cw, ch) * 0.5;
    const hex = (x, y, k) => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + (i * Math.PI) / 3; return `${(x + Math.cos(a) * rad * k).toFixed(1)},${(y + Math.sin(a) * rad * k).toFixed(1)}`; }).join(' ');
    // one cut-out shared by every line on show, so no line ever crosses a framed winning symbol
    let mask = this.svg.querySelector('mask');
    if (!mask) {
      const defs = el('defs', {});
      mask = el('mask', { id: 'lwmask', maskUnits: 'userSpaceOnUse', x: 0, y: 0, width: W, height: H });
      mask.append(el('rect', { x: 0, y: 0, width: W, height: H, fill: '#fff' }));
      defs.append(mask); this.svg.append(defs);
    }
    const cells = positions.filter(p => L[p.reel] === p.row - 1);
    // a thin strand of honey: dark outline, deep amber body, a gold core and a wet highlight
    const sw = Math.max(7, ch * 0.062);
    cells.forEach(p => {
      const x = cw * (p.reel + 0.5), y = ch * (p.row - 0.5);
      mask.append(el('polygon', { points: hex(x, y, 0.88), fill: '#000' }));
      // the plate under the symbol: dark honey with a lighter inner cell
      this.under.append(el('polygon', { points: hex(x, y, 0.86), class: 'lw-plate' }), el('polygon', { points: hex(x, y, 0.62), class: 'lw-plate2' }));
    });
    const g = el('g', { class: 'wline' });
    const line = el('g', { mask: 'url(#lwmask)' });
    // a drip: a neck that thins, then a heavy bulb, stretching slowly; every so often a drop falls from it
    const seed = (a, b) => ((Math.sin(lineIndex * 12.9898 + a * 78.233 + b * 3.17) * 43758.5453) % 1 + 1) % 1;
    const drip = (x, y, len, w, i) => {
      const n = w * 0.3, r = w * 0.4, yb = y + len - r * 1.25;
      const dd = `M${x - w / 2} ${y} C${x - w / 2} ${y + len * 0.35} ${x - n} ${y + len * 0.3} ${x - n} ${yb} A${r} ${r} 0 1 0 ${x + n} ${yb} C${x + n} ${y + len * 0.3} ${x + w / 2} ${y + len * 0.35} ${x + w / 2} ${y} Z`;
      const dg = el('g', { class: 'lw-drip' });
      dg.style.transformOrigin = `${x}px ${y}px`; dg.style.animationDelay = `${(-i * 0.53).toFixed(2)}s`; dg.style.animationDuration = `${(1.6 + seed(i, 2) * 1.2).toFixed(2)}s`;
      dg.append(el('path', { d: dd, class: 'lw-drip-ink', 'stroke-width': 3 }), el('path', { d: dd, class: 'lw-drip-honey' }),
        el('ellipse', { cx: x - n * 0.6, cy: yb - r * 0.1, rx: r * 0.22, ry: r * 0.4, class: 'lw-drip-hi' }));
      const drop = el('circle', { cx: x, cy: y + len, r: r * 0.6, class: 'lw-drop' });
      drop.style.transformOrigin = `${x}px ${y + len}px`; drop.style.animationDelay = `${(seed(i, 5) * 2.4).toFixed(2)}s`;
      return [dg, drop];
    };
    const drips = el('g', {});
    let di = 0;
    // on the line: one drip in each gap between two reels (the middle of a segment is never under a frame)
    for (let r = 1; r < pts.length - 2; r++) {
      if (seed(r, 1) < 0.3) continue;
      const [x1, y1] = pts[r], [x2, y2] = pts[r + 1];
      drips.append(...drip((x1 + x2) / 2, (y1 + y2) / 2 + sw * 0.2, sw * (2.4 + seed(r, 3) * 2.4), sw * 1.05, di++));
    }
    line.append(
      drips,
      el('path', { d, class: 'lw-ink', 'stroke-width': sw + 5 }),
      el('path', { d, class: 'lw-honey', 'stroke-width': sw }),
      el('path', { d, class: 'lw-core', 'stroke-width': sw * 0.5 }),
      Object.assign(el('path', { d, class: 'lw-hi', 'stroke-width': sw * 0.24, transform: `translate(0 ${(-sw * 0.2).toFixed(1)})` })),
      el('path', { d, class: 'lw-shine', 'stroke-width': sw * 0.24, pathLength: 1000, transform: `translate(0 ${(-sw * 0.2).toFixed(1)})` }),
    );
    g.append(line);
    const runs = el('g', {});
    cells.forEach(p => {
      const x = cw * (p.reel + 0.5), y = ch * (p.row - 0.5), k = 0.88, R = rad * k;
      g.append(el('polygon', { points: hex(x, y, k), class: 'lw-cell-ink', 'stroke-width': sw * 0.75 + 5 }));
      g.append(el('polygon', { points: hex(x, y, k), class: 'lw-cell', 'stroke-width': sw * 0.75 }));
      g.append(el('polygon', { points: hex(x, y, k), class: 'lw-cell-hi', 'stroke-width': sw * 0.2, transform: `translate(0 ${(-sw * 0.14).toFixed(1)})` }));
      // honey runs off the frame: from points along its two lower edges (bottom tip to the lower corners),
      // drawn over every frame so the frame below never hides them
      const cx = R * Math.cos(Math.PI / 6), cy = R * 0.5;
      const spots = [[-0.62, seed(p.reel, p.row * 3)], [0.2, seed(p.reel * 5, p.row)], [0.7, seed(p.row, p.reel * 7)]];
      spots.forEach(([t, s0], j) => {
        if (j && s0 < 0.4) return;
        const side = t < 0 ? -1 : 1, u = Math.abs(t);   // u: 0 at the tip, 1 at the corner
        const ex = x + side * cx * u, ey = y + R - (R - cy) * u;
        runs.append(...drip(ex, ey + sw * 0.15, sw * (1.9 + s0 * 2.4), sw * (0.8 + s0 * 0.35), di++));
      });
    });
    g.append(runs);
    this.svg.append(g);
    const dur = state.turbo ? 160 : 380;
    for (const n of [g, ...this.under.querySelectorAll('polygon:not(.on)')]) {
      n.classList?.add('on');
      n.animate([{ clipPath: `inset(0 ${W}px 0 0)` }, { clipPath: 'inset(0 0px 0 0)' }], { duration: dur, easing: 'cubic-bezier(.3,.6,.4,1)' });
    }
  }
  clearLines() { this.svg.innerHTML = ''; this.under.innerHTML = ''; }
  clearWins() {
    this.clearLines();
    this.win.classList.remove('dim');
    this.win.querySelectorAll('.hit,.scat,.blocked').forEach(e => e.classList.remove('hit', 'scat', 'blocked'));
    this.reels.forEach(R => R.el.classList.remove('wintop'));
  }
}
