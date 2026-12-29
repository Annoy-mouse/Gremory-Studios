// Background movement layered over the painted backgrounds, kept small and slow so it never pulls the eye
// from the reels. Base: zombees in the distance, the canopy strip light flickering with a moth, glowing
// ooze puddles and pollen. Bonus: a breathing hive, honey drips, a flickering light, the swinging bulb, moths by the
// lantern. Sprites are Jessica's Set 2 art (assets/img/fx/, keyed by art/tools/key_polish.py).
// Positions are percentages of the stage, matched to each painting. Anything matched to the default bonus
// painting carries .tied and hides when a bonus uses its own background (see ui.setBonusBg).
import { h, IMG } from './util.js';
import { sfx, setRain } from './audio.js';

// Sprite strips: [file, frames, cell width, cell height]
const FX = {
  cloud1: ['cloud1', 1, 420, 224], cloud2: ['cloud2', 1, 420, 219], cloud3: ['cloud3', 1, 420, 216],
  dbee: ['distant_bee', 3, 96, 94], neon: ['neon_bee', 2, 340, 312], fluoro: ['fluoro', 2, 336, 360],
  moth1: ['moth1', 2, 90, 67], moth2: ['moth2', 2, 90, 64], weed: ['tumbleweed', 1, 180, 173],
  sign: ['swing_sign', 1, 480, 520], drip: ['honey_drip', 4, 91, 220], hive: ['hive_breathe', 2, 262, 420],
  pollen: ['pollen', 8, 38, 40],
  // bonus background extras (art/tools/key_extras.py), each shown only in its own bonus background
  ex_lightning: ['ex_lightning', 3, 257, 310], ex_smoke: ['ex_smoke', 4, 375, 347], ex_flowers: ['ex_flowers', 3, 276, 254],
  ex_glassbee: ['ex_glassbee', 4, 407, 262], ex_queen: ['ex_queen', 3, 386, 244],
};
// [sprite, background it belongs to, x% (centre), y% (top), width px] per orientation. All sit outside the reels,
// the side panel and the bar: the right-hand column in landscape, the bands above and below the reels in portrait.
const EXTRAS = {
  land: [['ex_lightning', 'bg_day4', 88, 0, 150], ['ex_smoke', 'bg_beekeeper', 86, 66, 130], ['ex_flowers', 'bg_bloom', 85, 71, 124],
    ['ex_glassbee', 'bg_laststand', 85, 24, 190], ['ex_queen', 'bg_queen', 85, 30, 150]],
  // Day 4 tall: the strike's trunk sits on the top of the right-hand painted bolt (80% across, 7% down, Dec 16 redraw)
  port: [['ex_lightning', 'bg_day4', 73.2, 6.8, 170], ['ex_smoke', 'bg_beekeeper', 86, 60.4, 128], ['ex_flowers', 'bg_bloom', 9, 60.6, 118],
    ['ex_glassbee', 'bg_laststand', 76, 4.5, 190], ['ex_queen', 'bg_queen', 13, 7, 120]],
};
function spr(key, width, cls = '') {
  const [file, frames, cw, ch] = FX[key];
  const el = h('div', `spr ${cls}`);
  el.style.backgroundImage = `url(${IMG('fx/' + file)})`;
  el.style.backgroundSize = `${frames * 100}% 100%`;
  el.style.width = `${width}px`; el.style.height = `${Math.round(width * ch / cw)}px`;
  return el;
}
const frame = (el, i, n) => { el.style.backgroundPosition = `${n > 1 ? (i / (n - 1)) * 100 : 0}% 0`; };

// [x%, y%, size px, colour, kind]  kind: 'pulse' (slow glow), 'fire' (lantern), 'flick' (fluorescent)
const SETS = {
  base: {   // Dec 28: matched to the new comic-ink base paintings (green puddles, the canopy strip light)
    land: {
      glows: [[15, 94, 300, '166,255,58', 'pulse'], [35, 80, 220, '166,255,58', 'pulse'], [63.5, 83.5, 240, '166,255,58', 'pulse'],
        [94, 90.6, 280, '166,255,58', 'pulse']],
      sky: [0, 30], moths: [],   // the canopy light sits behind the reels: no flicker
      // [cloud, y% (top), width px, opacity]
      clouds: [['cloud1', 1, 400, 0.55], ['cloud3', 15, 300, 0.45], ['cloud2', 5, 340, 0.5], ['cloud1', 20, 260, 0.4]],
      flutter: [[11, 47, 50], [86, 66, 54], [94, 47, 42], [50, 2.5, 42]],   // [x%, y%, width px]: the shop, the garage, the frame's lamps
    },
    port: {
      glows: [[9, 76.5, 260, '166,255,58', 'pulse'], [12, 97, 300, '166,255,58', 'pulse'], [94, 87.5, 280, '166,255,58', 'pulse'],
        [67.5, 67, 200, '166,255,58', 'pulse']],
      sky: [0, 24], moths: [],
      clouds: [['cloud1', 0.5, 380, 0.55], ['cloud3', 7, 300, 0.45], ['cloud2', 3.5, 330, 0.5]],
      flutter: [[57, 27.5, 46], [13, 74, 56], [84, 71.5, 50]],   // the canopy light, and the lot under the reels
    },
  },
  bonus: {
    land: {
      glows: [[6, 42, 420, '166,255,58', 'pulse'], [17.5, 48, 300, '166,255,58', 'pulse'], [25.5, 44, 260, '166,255,58', 'pulse'], [90, 37, 340, '166,255,58', 'pulse'],
        [94.6, 72.5, 260, '255,170,60', 'fire']],
      bulb: [80, 18], hive: [91.5, 0, 176], fluoro: [13, 0.5, 156],
      drips: [],   // (the honey drips hung from nothing: removed Dec 28)
      moths: [[94.6, 66], [13, 16]],
    },
    port: {
      glows: [[5.5, 51.5, 360, '166,255,58', 'pulse'], [16.7, 47, 260, '166,255,58', 'pulse'], [96, 42, 300, '166,255,58', 'pulse'], [91.7, 78, 240, '255,170,60', 'fire']],
      bulb: [64, 8], hive: [86, 0, 160], fluoro: [22, 0.3, 160],
      drips: [],
      moths: [[91.7, 74], [22, 9]],
    },
  },
};

const rnd = (a, b) => a + Math.random() * (b - a);
const at = (el, x, y) => { el.style.left = `${x}%`; el.style.top = `${y}%`; return el; };

function buildSet(kind, orient, S) {
  const set = h('div', `scset ${orient}`);
  const add = (el, tied = true) => { if (tied) el.classList.add('tied'); set.appendChild(el); return el; };
  if (S.sky) {
    // Far-off zombees sit in a layer masked to the painted sky (sky_mask_<orient>.webp, cut from
    // the base background by art/tools/make_sky_mask.py), so they never drift over the canopy, sign or shop.
    // Dec 29: a little cloud movement is back at Jessica's ask (taken out Dec 17): fewer, dusk-coloured, very slow.
    const sky = add(h('div', `skylayer ${orient}`));
    const addSky = el => { sky.appendChild(el); return el; };
    const start = rnd(0, 1);
    (S.clouds || []).forEach(([key, y, w, o], i, all) => {   // spread along the sky, all with the same wind
      const lane = addSky(h('div', 'cloudlane')), dur = rnd(170, 210);
      lane.style.top = `${y}%`; lane.style.opacity = o;
      lane.style.animationDuration = `${dur.toFixed(0)}s`; lane.style.animationDelay = `${(-dur * ((start + i / all.length) % 1)).toFixed(1)}s`;
      lane.style.transform = `translateX(${Math.round(i / all.length * 100)}%)`;   // where it rests with reduced motion
      lane.appendChild(spr(key, w, 'cloud'));
    });
    for (let i = 0; i < 3; i++) {   // zombees crossing far away, 3 wing frames
      const lane = addSky(h('div', 'dbee' + (i % 2 ? ' rev' : '')));
      lane.style.top = `${S.sky[0] + rnd(3, S.sky[1] - 4)}%`;
      lane.style.animationDuration = `${rnd(22, 34)}s`; lane.style.animationDelay = `${-rnd(0, 34)}s`;
      const b = spr('dbee', Math.round(rnd(26, 40)), 'flap3');
      b.style.animationDuration = `${rnd(0.16, 0.24).toFixed(2)}s, ${rnd(1.6, 2.6).toFixed(1)}s`;
      lane.appendChild(b);
    }
  }
  S.glows.forEach(([x, y, size, col, k]) => {
    const g = add(at(h('div', `glowspot ${k}`), x, y));
    g.style.width = g.style.height = `${size}px`;
    g.style.background = `radial-gradient(circle, rgba(${col},.55), rgba(${col},.18) 40%, rgba(${col},0) 70%)`;
    g.style.animationDelay = `${-rnd(0, 6)}s`;
  });
  if (S.neon) {   // the neon bee on the blank gas station sign: tubes from the art, glow in CSS
    const [x, y, w] = S.neon;
    add(at(spr('neon', w, 'neon'), x, y));
  }
  if (S.fluoro) {   // hanging shop light, flickers between its lit and dead frames; the light cone is CSS
    const [x, y, w] = S.fluoro;
    const f = add(at(h('div', 'fluoro'), x, y));
    f.appendChild(h('i', 'fcone'));
    f.appendChild(spr('fluoro', w, 'ftube'));
    f.style.animationDelay = f.firstChild.style.animationDelay = f.lastChild.style.animationDelay = `${-rnd(0, 9).toFixed(1)}s`;
  }
  if (S.sign) {   // swinging sign, pivots at the chain tops
    const [x, y, w, txt] = S.sign;
    const s = add(at(spr('sign', w, 'swing'), x, y));
    s.innerHTML = `<b>${txt}</b>`;
  }
  if (S.hive) {   // the hive breathes: two frames, slow
    const [x, y, w] = S.hive;
    add(at(spr('hive', w, 'hive'), x, y));
  }
  (S.drips || []).forEach(([x, y, w], i) => {
    const d = add(at(spr('drip', w, 'drip4'), x, y));
    d.style.animationDuration = `${rnd(3.2, 4.6).toFixed(1)}s`; d.style.animationDelay = `${-i * 1.3}s`;
  });
  if (S.bulb) {
    const [x, len] = S.bulb;
    const b = add(h('div', 'bulb'));
    b.style.left = `${x}%`; b.style.height = `${len}%`;
    b.innerHTML = '<i class="cord"></i><i class="lamp"></i><i class="cone"></i>';
  }
  (S.moths || []).forEach(([x, y], i) => {   // a moth circling each light
    const orbit = add(at(h('div', 'mothorbit'), x, y));
    orbit.style.animationDuration = `${rnd(5, 8).toFixed(1)}s`; orbit.style.animationDelay = `${-rnd(0, 8).toFixed(1)}s`;
    if (i % 2) orbit.style.animationDirection = 'reverse';
    const m = spr(i % 2 ? 'moth2' : 'moth1', 30, 'flap2');
    orbit.appendChild(m);
  });
  (S.flutter || []).forEach(([x, y, w], i) => {   // moths wandering about one spot, never in a neat circle
    const path = add(at(h('div', `mothfly${i % 2 ? ' b' : ''}`), x, y));
    path.style.animationDuration = `${rnd(11, 16).toFixed(1)}s`; path.style.animationDelay = `${-rnd(0, 16).toFixed(1)}s`;
    const m = spr(i % 2 ? 'moth2' : 'moth1', w, 'flap2');
    m.style.animationDuration = `${rnd(0.15, 0.22).toFixed(2)}s`;
    path.appendChild(m);
  });
  if (S.weed != null) {   // a tumbleweed rolls across the lot every so often
    const lane = add(h('div', 'weedlane'), false);
    lane.style.top = `${S.weed}%`;
    lane.style.animationDelay = `${-rnd(0, 30).toFixed(0)}s`;
    lane.appendChild(spr('weed', orient === 'land' ? 74 : 92, 'weed'));
  }
  if (kind === 'bonus') (EXTRAS[orient] || []).forEach(([key, bg, x, y, w]) => {
    const e = add(at(spr(key, w, `ex ${key}`), x, y), false);
    e.dataset.bg = bg;
  });
  if (kind === 'bonus') set.appendChild(h('div', 'lightning'));   // Day 4's storm: flashes over its painted bolts
  if (kind === 'base') rain(add(h('canvas', 'rain'), false), orient);
  const motes = kind === 'bonus' ? 20 : 14;
  for (let i = 0; i < motes; i++) {   // drifting pollen specks (Set 2 sheet) and glowing spores
    const pollen = Math.random() < 0.6;
    const m = add(at(pollen ? spr('pollen', Math.round(rnd(9, 15)), 'mote') : h('div', 'mote spore'), rnd(0, 100), rnd(5, 95)), false);
    if (pollen) frame(m, Math.floor(rnd(0, 8)), 8);
    m.style.animationDuration = `${rnd(10, 20).toFixed(1)}s`;
    m.style.animationDelay = `${-rnd(0, 20).toFixed(1)}s`;
    m.style.setProperty('--dx', `${rnd(-60, 60).toFixed(0)}px`);
  }
  return set;
}

// The weather (base game): dry spells with the zombee out, and showers of toxic green rain while he's gone.
// weather.clear() ends a shower at once; the game calls it whenever he's needed (his warning, a bonus, a big win).
export const weather = { raining: false, busy: false, k: 0, clear() {} };   // busy: a round is playing (js/play.js)
function weatherCycle(stage) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;   // no rain, he stays
  let timer = 0;
  const set = on => { weather.raining = on; stage.classList.toggle('raining', on); setRain(on); };
  const dry = () => { set(false); clearTimeout(timer); timer = setTimeout(wet, rnd(30000, 50000)); };
  const wet = () => {
    if (document.hidden || stage.classList.contains('inbonus') || weather.busy) { timer = setTimeout(wet, 4000); return; }
    set(true); timer = setTimeout(dry, rnd(18000, 28000));
  };
  weather.clear = () => { if (weather.raining) dry(); };
  weather.start = () => { clearTimeout(timer); wet(); };   // (tests)
  timer = setTimeout(wet, rnd(30000, 50000));
}

// Night rain over the base scene, drawn on one canvas: three depths of slanted streaks (far ones short, faint and
// slow; near ones longer, brighter, quicker) and small splashes on the ground. Draws only while its scene and
// orientation are showing, never in the bonus, never with reduced motion.
function rain(cv, orient) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { cv.remove(); return; }
  const W = orient === 'land' ? 1920 : 1080, H = orient === 'land' ? 1080 : 1920, ground = H * (orient === 'land' ? 0.8 : 0.86);
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d'), stage = document.getElementById('stage');
  const LAYERS = [ // count, length, speed px/s, width, alpha
    [110, 24, 950, 1.4, 0.24], [70, 40, 1350, 1.8, 0.36], [30, 64, 1850, 2.4, 0.5]];
  const slant = 0.18;  // wind from the left
  const drops = LAYERS.flatMap(([n, len, v, w, a], d) => Array.from({ length: n }, () => ({ x: rnd(-200, W), y: rnd(-H, H), len, v: v * rnd(0.85, 1.15), w, a, d })));
  const splashes = [];
  let last = performance.now(), cleared = false;
  const tick = now => {
    if (!cv.isConnected) return;
    requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (document.hidden || stage.classList.contains('inbonus') || !cv.getClientRects().length) return;
    weather.k = Math.max(0, Math.min(1, weather.k + (weather.raining ? dt / 1.5 : -dt / 2)));   // 1.5 s in, 2 s out
    // dry: clear once and then leave the canvas alone (clearing a full-stage canvas every frame made the browser
    // upload it again each frame for nothing)
    if (!weather.k) { if (!cleared) { ctx.clearRect(0, 0, W, H); cleared = true; } return; }
    ctx.clearRect(0, 0, W, H); cleared = false;
    ctx.globalAlpha = weather.k;
    ctx.lineCap = 'round';
    for (const p of drops) {
      p.y += p.v * dt; p.x += p.v * slant * dt;
      const floor = p.d >= 1 ? ground + rnd(0, H - ground) : H;
      if (p.y > floor || p.x > W + 50) {
        if (p.d >= 1 && p.y > ground && splashes.length < 40) splashes.push({ x: p.x, y: p.y, t: 0 });
        p.y = rnd(-120, -20); p.x = rnd(-200, W);
      }
      ctx.strokeStyle = `rgba(166,255,58,${p.a})`; ctx.lineWidth = p.w;   // toxic green
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.len * slant, p.y - p.len); ctx.stroke();
    }
    for (let i = splashes.length - 1; i >= 0; i--) {   // a little ring that widens and fades
      const s = splashes[i]; s.t += dt;
      if (s.t > 0.35) { splashes.splice(i, 1); continue; }
      const k = s.t / 0.35;
      ctx.strokeStyle = `rgba(190,255,110,${0.5 * (1 - k)})`; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, 4 + k * 14, 1.5 + k * 4, 0, 0, Math.PI * 2); ctx.stroke();
    }
  };
  requestAnimationFrame(tick);
}

// The station's power stutters every 14-28 s in the base game: the lot dims and blinks twice (#stage.brownout).
function brownouts(stage) {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const next = () => setTimeout(() => {
    if (!document.hidden && !stage.classList.contains('inbonus')) {
      stage.classList.remove('brownout'); void stage.offsetWidth; stage.classList.add('brownout'); sfx.brownout();
      setTimeout(() => stage.classList.remove('brownout'), 900);
    }
    next();
  }, rnd(14000, 28000));
  next();
}

export function initScene(stage) {
  brownouts(stage);
  weatherCycle(stage);
  const world = stage.querySelector('.world');
  const after = world.querySelector('#bgBonus');
  ['bonus', 'base'].forEach(kind => {
    const layer = h('div', `scene sc-${kind}`);
    layer.setAttribute('aria-hidden', 'true');
    ['land', 'port'].forEach(o => layer.appendChild(buildSet(kind, o, SETS[kind][o])));
    after.insertAdjacentElement('afterend', layer);
  });
}
