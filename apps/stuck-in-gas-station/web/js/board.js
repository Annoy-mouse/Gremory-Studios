// The 5x4 reel window: spinning strips, landing with a bounce, symbol badges, Wax seals and win highlights.
// Book coordinates: reel 0-4, row 1-4 are visible (rows 0 and 5 are the padding rows the math sends).
import { h, IMG, sp, state, pick, anim } from './util.js';
import { sfx } from './audio.js';

export const REELS = 5, ROWS = 4;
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
export const SYM_ANIM = { H1: 3, H2: 3, H3: 2, H4: 3, L1: 3, L2: 3, L3: 3, L4: 3, S: 3, W: 3, F: 3, Z: 2 };

export function symEl(cell) {
  const name = typeof cell === 'string' ? cell : cell.name;
  const e = h('div', `sym s-${name}`);
  e.dataset.s = name;
  const img = h('img');
  img.src = IMG(`sym_${name}`); img.alt = ''; img.draggable = false;
  e.appendChild(img);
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
    for (let r = 0; r < REELS; r++) {
      const reel = h('div', 'reel');
      reel.style.left = `${r * 20}%`;
      const strip = h('div', 'strip');
      reel.appendChild(strip);
      const glow = h('div', 'antic');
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
      s.innerHTML = `<div class="honey"></div><img class="wax" src="${IMG('fx_wax')}" alt=""><div class="wildword">WILD</div><div class="sealmult"></div><div class="stickytag">STICKY</div>`;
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

  // Reels start spinning at once (before the server answers) with a short stagger.
  spinStart() {
    this.clearWins();
    this.reels.forEach((R, r) => {
      R.anim?.cancel();
      const loop = [];
      for (let i = 0; i < 8; i++) loop.push(fillerCell(this.bonus));
      const n = this.fillStrip(r, [...loop, ...loop.slice(0, 4)], [], 0);
      R.el.classList.add('spinning');
      const top = ((n - 4) / n) * 100;
      // a little lift first, then loop downwards
      R.anim = R.strip.animate(
        [{ transform: `translateY(-${top}%)` }, { transform: 'translateY(0%)' }],
        { duration: state.turbo ? 160 : 260, iterations: Infinity, delay: state.turbo ? 0 : r * 70, easing: 'linear' },
      );
    });
  }

  // Land every reel on `board` (book format). onLand(r) fires as each reel lands.
  async stop(board, { anticipation = [], onLand } = {}) {
    this.current = board;
    const quick = () => state.quick;
    const base = state.turbo ? 120 : 340;
    const gap = state.turbo ? 55 : 150;
    const anticOn = r => anticipation[r] > 0 && !state.turbo;
    // Tension: as soon as the reel before an anticipating reel lands, that reel glows, the landed Scatters
    // pulse, the rest of the board dims and a riser plays, so the slowdown reads as "one more could do it".
    const tease = r => {
      if (!anticOn(r) || quick()) return;
      this.win.classList.add('anticipating');
      this.reels[r].glow.classList.add('on');
      this.reels[r].el.classList.add('antreel');
      for (let p = 0; p < r; p++) this.reels[p].cells.forEach(c => { if (c?.dataset.s === 'S') c.classList.add('tease'); });
      sfx.anticRise?.(anticipation[r]);
    };
    const landed = (r, vis) => { tease(r + 1); onLand?.(r, vis); };
    let t = 0;
    const done = [];
    if (anticOn(0)) tease(0);
    for (let r = 0; r < REELS; r++) {
      const ant = anticOn(r);
      if (ant && !quick()) {
        t += 900 * Math.min(anticipation[r], 2);
      }
      const delay = quick() ? 0 : t;
      done.push(this.landReel(r, board[r], delay, base, ant && !quick(), landed));
      t += gap;
    }
    await Promise.all(done);
    this.win.classList.remove('anticipating');
    this.reels.forEach(R => R.el.classList.remove('antreel'));
    this.win.querySelectorAll('.tease').forEach(c => c.classList.remove('tease'));
  }

  landReel(r, col, delay, dur, ant, onLand) {
    const R = this.reels[r];
    return new Promise(res => {
      const go = () => {
        if (ant) R.glow.classList.add('on');
        const filler = [];
        for (let i = 0; i < (ant ? 14 : 6); i++) filler.push(fillerCell(this.bonus));
        const vis = col.slice(1, 5);
        // strip: [final 4, filler..., previous view 4]; animate from the bottom view up to the final 4
        const n = this.fillStrip(r, vis, [...filler, ...filler.slice(0, 4)], 0);
        R.anim?.cancel();
        const from = ((n - 4) / n) * 100;
        const bounce = 6 / n;
        const d = state.quick ? 90 : dur + (ant ? 900 : 0);
        R.anim = R.strip.animate(
          [
            { transform: `translateY(-${from}%)`, offset: 0 },
            { transform: `translateY(${bounce}%)`, offset: 0.85 },
            { transform: 'translateY(0%)', offset: 1 },
          ],
          { duration: d, easing: 'cubic-bezier(.2,.6,.35,1)', fill: 'forwards' },
        );
        R.anim.finished.catch(() => {}).then(() => {
          R.el.classList.remove('spinning');
          R.glow.classList.remove('on');
          R.strip.style.transform = 'translateY(0%)';
          R.anim?.cancel(); R.anim = null;
          sfx.reelStop(r);
          onLand?.(r, vis);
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
    s.classList.toggle('hotmult', mult >= 5);
    if (was && sticky) {
      // already sealed from an earlier spin: a quick pulse so the player sees it held
      await anim(s, [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }, { transform: 'scale(1)' }], { duration: 380 });
      return;
    }
    s.classList.add('on');
    if (spillFrom != null) s.classList.add('spill');
    sfx.wax();
    await anim(s, [
      { clipPath: 'inset(0 0 100% 0)', filter: 'brightness(1.8)' },
      { clipPath: 'inset(0 0 0% 0)', filter: 'brightness(1.1)', offset: 0.7 },
      { clipPath: 'inset(0 0 0% 0)', filter: 'brightness(1)' },
    ], { duration: 520, easing: 'cubic-bezier(.3,1.4,.5,1)' });
    s.classList.remove('spill');
  }
  unsealAll() {
    this.sealEls.forEach(s => {
      if (!s.classList.contains('on')) return;
      s.classList.add('melt');
      setTimeout(() => s.classList.remove('on', 'melt', 'sticky', 'hotmult'), sp(500));
    });
  }
  sealed(reel) { return this.sealEls[reel].classList.contains('on'); }
  sealEl(reel) { return this.sealEls[reel]; }
  // Base-game seals last one spin; the next spin melts them.
  clearSealsNow() { this.sealEls.forEach(s => s.classList.remove('on', 'melt', 'sticky', 'hotmult')); }

  // ---- wins -------------------------------------------------------------------------------------------------
  highlight(positions, cls = 'hit') {
    this.win.classList.add('dim');
    positions.forEach(p => {
      if (this.sealed(p.reel)) this.sealEls[p.reel].classList.add('hit');
      this.cell(p.reel, p.row)?.classList.add(cls);
    });
  }
  drawLine(lineIndex, color = '#ffd34d') {
    const L = LINES[lineIndex];
    if (!L) return;
    const pts = L.map((row, r) => `${r * 100 + 50},${row * 100 + 50}`);
    pts.unshift(`2,${L[0] * 100 + 50}`); pts.push(`498,${L[4] * 100 + 50}`);
    const ns = 'http://www.w3.org/2000/svg';
    const glow = document.createElementNS(ns, 'polyline');
    glow.setAttribute('points', pts.join(' ')); glow.setAttribute('class', 'lglow'); glow.style.stroke = color;
    const line = document.createElementNS(ns, 'polyline');
    line.setAttribute('points', pts.join(' ')); line.setAttribute('class', 'lmain'); line.style.stroke = color;
    this.svg.append(glow, line);
  }
  clearLines() { this.svg.innerHTML = ''; }
  clearWins() {
    this.clearLines();
    this.win.classList.remove('dim');
    this.win.querySelectorAll('.hit,.scat,.blocked').forEach(e => e.classList.remove('hit', 'scat', 'blocked'));
  }
}
