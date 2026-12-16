// Stage-level effects: splats, particles, screen shake, flying numbers, banners and the flapping zombees.
import { h, IMG, sp, rand, anim, wait } from './util.js';

let layer = null, stage = null;
export function initFx(stageEl) {
  stage = stageEl;
  layer = h('div', 'fx');
  stage.appendChild(layer);
}

// Centre of an element in stage (logical) coordinates.
export function centerOf(el) {
  const s = stage.getBoundingClientRect(), r = el.getBoundingClientRect();
  const k = s.width / stage.offsetWidth;
  return { x: (r.left - s.left + r.width / 2) / k, y: (r.top - s.top + r.height / 2) / k, w: r.width / k, h: r.height / k };
}

export function sprite(name, x, y, { size = 200, rot = 0, cls = '' } = {}) {
  const e = h('img', `fxs ${cls}`);
  e.src = IMG(name); e.alt = '';
  e.style.width = `${size}px`; e.style.left = `${x - size / 2}px`; e.style.top = `${y - size / 2}px`;
  e.style.transform = `rotate(${rot}deg)`;
  layer.appendChild(e);
  return e;
}

// A splat that pops in and fades.
export async function splat(name, x, y, size = 220, hold = 350) {
  const e = sprite(name, x, y, { size, rot: rand(-30, 30) });
  await anim(e, [
    { transform: `scale(0.2) rotate(${rand(-40, 40)}deg)`, opacity: 0 },
    { transform: 'scale(1.15)', opacity: 1, offset: 0.35 },
    { transform: 'scale(1)', opacity: 1, offset: 0.75 },
    { transform: 'scale(1.05)', opacity: 0 },
  ], { duration: 500 + hold, easing: 'ease-out' });
  e.remove();
}

export function burst(x, y, { n = 14, imgs = ['fx_splinters'], size = [40, 90], dist = [120, 320], dur = 800 } = {}) {
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), d = rand(...dist), s = rand(...size);
    const e = sprite(imgs[i % imgs.length], x, y, { size: s, rot: rand(0, 360) });
    anim(e, [
      { transform: `translate(0,0) rotate(0deg) scale(0.5)`, opacity: 1 },
      { transform: `translate(${Math.cos(a) * d}px, ${Math.sin(a) * d + 80}px) rotate(${rand(-360, 360)}deg) scale(1)`, opacity: 0 },
    ], { duration: dur * rand(0.7, 1.2), easing: 'cubic-bezier(.2,.7,.4,1)' }).then(() => e.remove());
  }
}

export function shake(el = stage, power = 12, ms = 380) {
  const k = [];
  for (let i = 0; i < 8; i++) k.push({ transform: `translate(${rand(-power, power)}px, ${rand(-power, power)}px)` });
  k.push({ transform: 'translate(0,0)' });
  const tgt = el === stage ? stage.querySelector('.world') || stage : el;
  return anim(tgt, k, { duration: ms, fill: 'none' });
}

export async function flyText(text, from, to, cls = 'flytext', ms = 650) {
  const e = h('div', cls, text);
  e.style.left = `${from.x}px`; e.style.top = `${from.y}px`;
  layer.appendChild(e);
  await anim(e, [
    { transform: 'translate(-50%,-50%) scale(0.6)', opacity: 0 },
    { transform: 'translate(-50%,-50%) scale(1.3)', opacity: 1, offset: 0.25 },
    { transform: `translate(calc(-50% + ${to.x - from.x}px), calc(-50% + ${to.y - from.y}px)) scale(0.9)`, opacity: 1 },
  ], { duration: ms, easing: 'cubic-bezier(.5,0,.3,1)' });
  e.remove();
}

export async function popText(text, x, y, cls = 'poptext', hold = 700) {
  const e = h('div', cls, text);
  e.style.left = `${x}px`; e.style.top = `${y}px`;
  layer.appendChild(e);
  await anim(e, [
    { transform: 'translate(-50%,-50%) scale(0.3)', opacity: 0 },
    { transform: 'translate(-50%,-50%) scale(1.2)', opacity: 1, offset: 0.2 },
    { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.8 },
    { transform: 'translate(-50%,-60%) scale(1)', opacity: 0 },
  ], { duration: 450 + hold });
  e.remove();
}

// A flapping zombee: three registered frames (wings up, level, down) swapped on a timer.
const FRAMES = ['bee_up', 'bee_level', 'bee_down', 'bee_level'];
export function bee(parent, { size = 200, fps = 18, flip = false, cls = '', rig = false } = {}) {
  const wrap = h('div', `bee ${cls}`);
  wrap.style.width = `${size}px`; wrap.style.height = `${size * 0.957}px`;
  // rig: the mascot is built from Jessica's separate no-blast parts (Dec 16, art/tools/cut_bee_v2.py): the belly on its own layer behind
  // the body, swinging from the waist, the wing-flap frames drawn without a belly or jaw, the jaw that
  // snaps shut, and an ooze drip hanging from the stinger. All layers share the wing frames' canvas, so they line up.
  let host = wrap;
  if (rig) {
    const tw = h('div', 'tw'), body = h('div', 'rig');
    tw.appendChild(body); wrap.appendChild(tw); host = body;
    // the belly swings on its own wrapper, and the stinger's ooze drip rides on it, so the drop stays on the tip
    const bw = h('div', 'bellyw');
    const belly = h('img', 'belly'); belly.src = IMG('bee_belly'); belly.alt = ''; belly.draggable = false;
    bw.appendChild(h('div', 'drip')); bw.appendChild(belly); host.appendChild(bw); // drip behind, so the stinger covers its top
  }
  const names = rig ? ['bee_body_up', 'bee_body_level', 'bee_body_down'] : FRAMES.slice(0, 3);
  const imgs = names.map((f, i) => {
    const im = h('img'); im.src = IMG(f); im.alt = ''; im.draggable = false;
    if (i) im.style.opacity = 0;
    host.appendChild(im); return im;
  });
  if (rig) {
    // the lower jaw on its own layer, hinged at its back tab, gaping and snapping shut now and then;
    // the head and neck fur are drawn again on top so the jaw's back arm tucks in
    // the four near-side legs, each pinned at its hip, under the jaw (the jaw overlaps the front claw leg's top)
    for (const n of ['fa', 'fb', 'mid', 'hind']) {
      const im = h('img', 'leg ' + n); im.src = IMG(`bee_leg_${n}`); im.alt = ''; im.draggable = false; host.appendChild(im);
    }
    for (const n of ['jaw', 'head']) {
      const im = h('img', n); im.src = IMG(`bee_${n}`); im.alt = ''; im.draggable = false; host.appendChild(im);
    }
  }
  if (flip) wrap.style.transform = 'scaleX(-1)';
  let i = 0;
  const order = [0, 1, 2, 1];
  const t = setInterval(() => {
    if (!wrap.isConnected) { clearInterval(t); return; }
    i = (i + 1) % 4;
    imgs.forEach((im, k) => (im.style.opacity = k === order[i] ? 1 : 0));
  }, 1000 / fps);
  parent.appendChild(wrap);
  return wrap;
}

// A bee that flies across the stage along a wobbly path (decoration for breaches, overrun and the knock).
export async function beeFlight(from, to, { size = 160, ms = 1200, wobble = 60 } = {}) {
  const b = bee(layer, { size, flip: to.x > from.x, fps: 22 });
  b.style.left = `${from.x - size / 2}px`; b.style.top = `${from.y - size / 2}px`;
  const dx = to.x - from.x, dy = to.y - from.y, flip = to.x > from.x ? ' scaleX(-1)' : ''; // the art faces left
  const k = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10;
    k.push({ transform: `translate(${dx * t}px, ${dy * t + Math.sin(t * Math.PI * 3) * wobble}px)${flip}` });
  }
  await anim(b, k, { duration: ms, easing: 'linear' });
  b.remove();
}

// Big centred banner (Day cards, Overrun, Rescue). Resolves when it has gone.
export async function banner(html, { cls = '', hold = 1100, img = null } = {}) {
  const e = h('div', `banner ${cls}`);
  if (img) { const im = h('img', 'bannerimg'); im.src = IMG(img); im.alt = ''; e.appendChild(im); }
  e.appendChild(h('div', 'bannertext', html));
  layer.appendChild(e);
  await anim(e, [
    { transform: 'translate(-50%,-50%) scale(1.6) rotate(-4deg)', opacity: 0 },
    { transform: 'translate(-50%,-50%) scale(0.95) rotate(1deg)', opacity: 1, offset: 0.55 },
    { transform: 'translate(-50%,-50%) scale(1) rotate(0)', opacity: 1 },
  ], { duration: 420, easing: 'cubic-bezier(.3,1.3,.5,1)' });
  await wait(hold);
  await anim(e, [{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%,-50%) scale(0.9)' }], { duration: 260 });
  e.remove();
}

export function flash(color = '#fff', ms = 250) {
  const e = h('div', 'flash');
  e.style.background = color;
  layer.appendChild(e);
  anim(e, [{ opacity: 0.85 }, { opacity: 0 }], { duration: ms }).then(() => e.remove());
}

export function clearFx() { if (layer) layer.innerHTML = ''; }
export { sp };

// The base-game mascot: one bee that wanders around a zone beside the reels, flapping, bobbing and tilting,
// and turning to face the way it flies. zone() returns {x0, x1, y0, y1, size} in stage pixels (bee centre).
export function roamingBee(parent, zone) {
  const z0 = zone();
  const b = bee(parent, { size: z0.size, fps: 16, cls: 'roam', rig: true });
  const tw = b.querySelector('.tw');
  // each time the stinger drip lets go (end of its 5 frames), the drop falls on through the stage,
  // from the tip as the swinging belly holds it right now
  const bw = b.querySelector('.bellyw');
  const STING = [0.647, 1.04];
  const sting = () => {
    let [fx, fy] = STING;
    const m = bw && getComputedStyle(bw).transform;
    if (m && m !== 'none' && window.DOMMatrix) {
      const M = new DOMMatrix(m), ox = 0.557, oy = 0.467 * 0.957; // transform-origin, in units of the width
      const p = M.transformPoint({ x: fx - ox, y: fy * 0.957 - oy });
      fx = p.x + ox; fy = (p.y + oy) / 0.957;
    }
    return [fx, fy];
  };
  b.querySelector('.drip').addEventListener('animationiteration', () => drip(...sting(), true));
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let x = (z0.x0 + z0.x1) / 2, y = (z0.y0 + z0.y1) / 2, vx = 0, vy = 0, tx = x, ty = y, face = -1, size = z0.size;
  let last = performance.now(), nextPick = 0, t = 0, nextTwitch = rand(1.5, 4), nextDrip = 0.6, tilt = 0, bob = 0;
  const pick = z => { tx = rand(z.x0, z.x1); ty = rand(z.y0, z.y1); nextPick = t + rand(1.6, 3.4); };
  const step = now => {
    if (!b.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    const z = zone();
    if (z.size !== size) { size = z.size; b.style.width = `${size}px`; b.style.height = `${size * 0.957}px`; pick(z); x = Math.min(Math.max(x, z.x0), z.x1); y = Math.min(Math.max(y, z.y0), z.y1); }
    if (!still) {
      if (t > nextPick || Math.hypot(tx - x, ty - y) < 20) pick(z);
      // steer toward the target with a little damping, so it drifts rather than darts
      vx += (tx - x) * 2.2 * dt; vy += (ty - y) * 2.2 * dt;
      vx *= 1 - 1.6 * dt; vy *= 1 - 1.6 * dt;
      const sp = Math.hypot(vx, vy), max = size * 1.3;
      if (sp > max) { vx *= max / sp; vy *= max / sp; }
      x += vx * dt; y += vy * dt;
      x = Math.min(Math.max(x, z.x0), z.x1); y = Math.min(Math.max(y, z.y0), z.y1);
      if (Math.abs(vx) > 25) face = vx > 0 ? 1 : -1;
    }
    // two bob rhythms out of step with the wing flap, so the body never moves like a metronome
    bob = still ? 0 : Math.sin(t * 5.2) * size * 0.07 + Math.sin(t * 8.9 + 1.3) * size * 0.025;
    tilt = still ? 0 : Math.max(-18, Math.min(18, vy * 0.06 + vx * 0.03));
    if (!still && t > nextTwitch) { // a jerky zombie spasm now and then
      tw.classList.remove('twitch'); void tw.offsetWidth; tw.classList.add('twitch');
      nextTwitch = t + rand(1.8, 5);
    }
    // small specks: mostly off the stinger, now and then a little drool from the jaw
    if (!still && t > nextDrip) { if (Math.random() < 0.75) drip(...sting()); else drip(); nextDrip = t + rand(0.6, 1.5); }
    b.style.left = `${x - size / 2}px`; b.style.top = `${y + bob - size * 0.48}px`;
    b.style.transform = `rotate(${tilt}deg) scaleX(${face > 0 ? -1 : 1})`;
    requestAnimationFrame(step);
  };
  // green ooze falling from the bee: placed in the stage, at a point on the bee as it is drawn right now (default: the jaw)
  const drip = (fx = 0.27, fy = 0.56, big = false) => {
    if (!b.offsetParent && b.isConnected && getComputedStyle(b).display === 'none') return;
    // fx, fy: where on the frame (share of width and height; the art faces left). Small specks by default.
    let dx = (fx - 0.5) * size, dy = (fy - 0.5) * size * 0.957;
    if (face > 0) dx = -dx;
    const r = tilt * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r);
    const mx = x + dx * cos - dy * sin, my = y + bob + dx * sin + dy * cos;
    const d = h('div', 'ooze'), s0 = size * (big ? rand(0.045, 0.055) : rand(0.018, 0.03));
    d.style.width = `${s0}px`; d.style.height = `${s0 * 1.25}px`;
    d.style.left = `${mx - s0 / 2 + rand(-size * 0.03, size * 0.03)}px`; d.style.top = `${my}px`;
    if (!d.animate) return;
    parent.appendChild(d);
    const fall = size * rand(0.35, 0.7), drift = -vx * 0.12 + rand(-8, 8), ms = rand(650, 1100);
    const a = d.animate([
      { transform: 'translate(0,0) scale(.4,.6)', opacity: 0 },
      { transform: 'translate(0,2px) scale(1,1.5)', opacity: 1, offset: 0.18 },
      { transform: `translate(${drift * 0.5}px,${fall * 0.45}px) scale(.85,1.2)`, opacity: 1, offset: 0.6 },
      { transform: `translate(${drift}px,${fall}px) scale(.5,.7)`, opacity: 0 },
    ], { duration: ms, easing: 'cubic-bezier(.45,0,.9,.6)' });
    a.onfinish = () => d.remove();
  };
  pick(z0);
  requestAnimationFrame(step);
  return b;
}
