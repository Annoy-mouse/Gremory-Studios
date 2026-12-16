// Background movement layered over the flat painted backgrounds: flickering lights, the gas station sign,
// glowing ooze, drifting clouds and dust, zombees in the distance; in the bonus, glowing windows, a flickering
// lantern and a swinging bulb. Positions are percentages of the stage, matched to each painting.
import { h } from './util.js';

// [x%, y%, size px, colour, kind]  kind: 'flick' (fluorescent), 'pulse' (slow glow), 'fire' (lantern)
const SETS = {
  base: {
    land: {
      glows: [[14, 3.5, 170, '255,240,200', 'flick'], [10.2, 18, 150, '255,240,200', 'flick'], [26.7, 18.3, 150, '255,240,200', 'flick'],
        [21.9, 72, 260, '166,255,58', 'pulse'], [75, 69, 240, '166,255,58', 'pulse'], [17.5, 93.5, 300, '166,255,58', 'pulse'], [79.5, 91, 300, '166,255,58', 'pulse']],
      sign: [75.3, 15.6, 9.6],
      sky: [0, 42],
    },
    port: {
      glows: [[16, 25.5, 130, '255,240,200', 'flick'], [28, 28.4, 120, '255,240,200', 'flick'], [7, 33.5, 110, '255,240,200', 'flick'],
        [26.4, 62.5, 260, '166,255,58', 'pulse'], [76.4, 61, 220, '166,255,58', 'pulse'], [15.3, 93.8, 320, '166,255,58', 'pulse'], [84.7, 90.6, 300, '166,255,58', 'pulse']],
      sign: [73.6, 30.4, 15.4],
      sky: [0, 36],
    },
  },
  bonus: {
    land: {
      glows: [[6, 42, 420, '166,255,58', 'pulse'], [17.5, 48, 300, '166,255,58', 'pulse'], [25.5, 44, 260, '166,255,58', 'pulse'], [90, 37, 340, '166,255,58', 'pulse'],
        [94.6, 72.5, 260, '255,170,60', 'fire']],
      bulb: [82, 18],
      sky: null,
    },
    port: {
      glows: [[5.5, 51.5, 360, '166,255,58', 'pulse'], [16.7, 47, 260, '166,255,58', 'pulse'], [96, 42, 300, '166,255,58', 'pulse'], [91.7, 78, 240, '255,170,60', 'fire']],
      bulb: [84, 8],
      sky: null,
    },
  },
};

const rnd = (a, b) => a + Math.random() * (b - a);
const pct = (el, x, y) => { el.style.left = `${x}%`; el.style.top = `${y}%`; };

function buildSet(kind, orient, S) {
  const set = h('div', `scset ${orient}`);
  if (S.sky) {
    for (let i = 0; i < 3; i++) {
      const c = h('div', 'cloud');
      c.style.top = `${S.sky[0] + rnd(2, S.sky[1] - 12)}%`;
      c.style.animationDuration = `${rnd(70, 110)}s`;
      c.style.animationDelay = `${-rnd(0, 100)}s`;
      c.style.width = `${rnd(26, 40)}%`;
      set.appendChild(c);
    }
    for (let i = 0; i < 4; i++) {
      const b = h('div', 'dbee'); const inner = h('i');
      b.appendChild(inner);
      b.style.top = `${S.sky[0] + rnd(4, S.sky[1] - 6)}%`;
      b.style.animationDuration = `${rnd(16, 28)}s`;
      b.style.animationDelay = `${-rnd(0, 28)}s`;
      if (i % 2) b.classList.add('rev');
      inner.style.animationDuration = `${rnd(1.4, 2.6)}s`;
      b.style.setProperty('--s', rnd(0.6, 1.1).toFixed(2));
      set.appendChild(b);
    }
  }
  S.glows.forEach(([x, y, size, col, k], i) => {
    const g = h('div', `glowspot ${k}`);
    pct(g, x, y);
    g.style.width = g.style.height = `${size}px`;
    g.style.background = `radial-gradient(circle, rgba(${col},.55), rgba(${col},.18) 40%, rgba(${col},0) 70%)`;
    g.style.animationDelay = `${-rnd(0, 6)}s`;
    if (k === 'flick') g.style.animationDuration = `${rnd(4, 9)}s`;
    set.appendChild(g);
  });
  if (S.sign) {
    const [x, y, w] = S.sign;
    const s = h('div', 'neonsign');
    pct(s, x, y); s.style.width = `${w}%`;
    s.innerHTML = '<span class="n1">G</span><span class="n2">A</span><span class="n3">S</span><small>OPEN 24H</small>';
    set.appendChild(s);
  }
  if (S.bulb) {
    const [x, len] = S.bulb;
    const b = h('div', 'bulb');
    b.style.left = `${x}%`; b.style.height = `${len}%`;
    b.innerHTML = '<i class="cord"></i><i class="lamp"></i><i class="cone"></i>';
    set.appendChild(b);
  }
  const motes = kind === 'bonus' ? 22 : 16;
  for (let i = 0; i < motes; i++) {
    const m = h('div', `mote${kind === 'base' && Math.random() < 0.5 ? ' spore' : ''}`);
    pct(m, rnd(0, 100), rnd(5, 95));
    m.style.animationDuration = `${rnd(9, 18)}s`;
    m.style.animationDelay = `${-rnd(0, 18)}s`;
    m.style.setProperty('--dx', `${rnd(-60, 60).toFixed(0)}px`);
    set.appendChild(m);
  }
  return set;
}

export function initScene(stage) {
  const world = stage.querySelector('.world');
  const after = world.querySelector('#bgBonus');
  ['base', 'bonus'].forEach(kind => {
    const layer = h('div', `scene sc-${kind}`);
    layer.setAttribute('aria-hidden', 'true');
    ['land', 'port'].forEach(o => layer.appendChild(buildSet(kind, o, SETS[kind][o])));
    after.insertAdjacentElement('afterend', layer);
  });
}
