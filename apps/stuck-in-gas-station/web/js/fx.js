// Stage-level effects: splats, particles, screen shake, flying numbers, banners and the flapping zombees.
import { h, IMG, sp, rand, anim, wait } from './util.js';
import { sfx } from './audio.js';
import { loadRig, drawPose } from './rig/canvas.js';
import { Playback, solve } from './rig/core.js';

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

// The Rescue helicopter (assets/img/fx/heli.webp, a strip of 8 frames 439x353: 0-3 flying, 4-7 with the
// rope ladder down; art/tools/key_heli.py). Dec 28: the drawn frames don't line up with each other, and swapping
// them every 70 ms made it judder. Now one steady frame (1) flies a smooth eased path with a gentle hover sway, and
// the ladder frame (5, drawn in the same pose) cross-fades in over the reels. Resolves when it has gone.
export function helicopter(x, y, { width = 720, stageW = 1920 } = {}) {
  const FW = 439, FH = 353, N = 8;
  const w = width, hgt = Math.round(w * FH / FW);
  const e = h('div', 'fxheli');
  Object.assign(e.style, { width: `${w}px`, height: `${hgt}px`, left: `${x - w / 2}px`, top: `${y - hgt / 2}px` });
  const fr = (i, cls) => { const d = h('i', cls); Object.assign(d.style, { backgroundImage: `url(${IMG('fx/heli')})`, backgroundSize: `${N * 100}% 100%`, backgroundPosition: `${i * 100 / (N - 1)}% 0` }); return d; };
  const fly = fr(1, 'hf'), lad = fr(5, 'hf hl');
  const sway = h('div', 'hsway'); sway.append(fly, lad); e.appendChild(sway);
  layer.appendChild(e);
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const inX = stageW - x + w, outX = -(x + w);
  const a = e.animate(still
    ? [{ opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.85 }, { opacity: 0 }]
    : [{ transform: `translate(${inX}px, -120px) rotate(-7deg)`, easing: 'cubic-bezier(.25,.6,.35,1)' },
       { transform: 'translate(0, 0) rotate(3deg)', offset: 0.3, easing: 'ease-in-out' },
       { transform: 'translate(0, 0) rotate(0deg)', offset: 0.42, easing: 'linear' },
       { transform: 'translate(0, 0) rotate(0deg)', offset: 0.68, easing: 'cubic-bezier(.55,0,.8,.5)' },
       { transform: `translate(${outX}px, -160px) rotate(-8deg)` }],
    { duration: 3800, fill: 'forwards' });
  // the ladder drops while it hovers, and is pulled up before it leaves
  lad.animate([{ opacity: 0 }, { opacity: 0, offset: 0.32 }, { opacity: 1, offset: 0.42 }, { opacity: 1, offset: 0.64 }, { opacity: 0, offset: 0.72 }, { opacity: 0 }], { duration: 3800, fill: 'forwards' });
  return a.finished.catch(() => {}).then(() => e.remove());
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

// A win amount that counts up from 0 while it pops in (fmt(v) gives the HTML for a value), then holds and fades.
export async function popCount(fmt, to, x, y, cls = 'poptext', hold = 700, ms = 450) {
  const e = h('div', cls, fmt(0));
  e.style.left = `${x}px`; e.style.top = `${y}px`;
  layer.appendChild(e);
  const t0 = performance.now(), run = sp(ms);
  const tick = () => {
    if (!e.isConnected) return;
    const k = Math.min(1, (performance.now() - t0) / run);
    e.innerHTML = fmt(k < 1 ? to * (1 - Math.pow(1 - k, 3)) : to);
    if (k < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  await anim(e, [
    { transform: 'translate(-50%,-50%) scale(0.4)', opacity: 0 },
    { transform: 'translate(-50%,-50%) scale(1.15)', opacity: 1, offset: 0.12 },
    { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.22 },
    { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.85 },
    { transform: 'translate(-50%,-58%) scale(1)', opacity: 0 },
  ], { duration: run + 450 + hold });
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

// Points on the bee's frame (share of width, height; the frame faces left): the stinger tip and the jaw's drool.
export const ZB_STING = [0.5, 0.985], ZB_DROOL = [0.5, 0.39];   // where the stinger and the mouth are (share of the box)

// The zombee (Dec 29): a jointed rig made in Gremory Rig (packages/gremory-rig, branch tools/gremory-rig), copied in
// by art/tools/import_rig.py: the player in js/rig/, the character in assets/img/zb/rig/. Each bee is one canvas.
//   wrap.loop(name, speed)  what he does until told otherwise: 'idle', 'cower', 'sleep'
//   wrap.play(clip)         a one-shot, then back to the loop: 'scared', 'tell', 'roar', 'cheer'
const ZB_CLIP = { scared: 'alert', tell: 'sting', roar: 'roar', cheer: 'cheer' };
// Where the rig sits in the bee's 600 x 574 box, and how far the canvas reaches past the box (leaps, wide wings).
const ZB = { scale: 0.3177, ox: 300, oy: 584, l: 100, r: 100, t: 95, b: 130 };
let rigReady = null, rigData = null;
export function zbLoad() {   // main.js waits for it before the bee shows
  rigReady = rigReady || loadRig('assets/img/zb/rig/zombee.rig.json').then(d => { rigData = d; }, e => { rigReady = null; throw e; });
  return rigReady;
}
export function zbLoadRest() { return zbLoad().catch(() => {}); }
const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// one frame loop draws every bee on the stage, and stops when there are none
const bees = new Set();
let beeRaf = 0, beeLast = 0;
function beeFrame(now) {
  const dt = Math.min(0.1, Math.max(0, now - beeLast) / 1000); beeLast = now;
  const k = (stage.getBoundingClientRect().width / stage.offsetWidth || 1) * Math.min(2, window.devicePixelRatio || 1);
  for (const b of bees) { if (b.wrap.isConnected) b.draw(dt, k); else bees.delete(b); }
  beeRaf = bees.size ? requestAnimationFrame(beeFrame) : 0;
}
function zbRig(wrap, host) {
  const cv = h('canvas', 'zp'), ctx = cv.getContext('2d'), still = reduced();
  const W = 600 + ZB.l + ZB.r, H = 574 + ZB.t + ZB.b;
  cv.style.cssText = `left:${-ZB.l / 6}%;top:${-ZB.t / 5.74}%;width:${W / 6}%;height:${H / 5.74}%;`;
  host.appendChild(cv);
  let pb = null, loop = 'idle', speed = 1, shot = null, drawn = 0;
  const resume = mix => { shot = null; pb?.play(loop, { speed, mix }); };
  wrap.loop = (name, sp = 1) => {
    if (name === loop && sp === speed) return;
    const same = name === loop; loop = name; speed = sp;
    if (shot || !pb) return;
    if (same) pb.cur.speed = sp; else resume(0.3);   // a new speed carries on from the same moment
  };
  wrap.play = clip => {
    if (still || !pb || !ZB_CLIP[clip]) return;
    shot = clip; pb.play(ZB_CLIP[clip], { loop: false, mix: 0.12 });
  };
  wrap.roar = () => wrap.play('roar');
  const draw = (dt, k) => {
    if (!rigData) return;
    if (!pb) { pb = new Playback(rigData.rig); pb.on(e => { if (e.type === 'end') resume(0.2); }); resume(0); if (!still) pb.cur.time = rand(0, pb.cur.anim.duration); }
    const box = wrap.offsetWidth;
    if (!still) pb.update(dt);
    if (!box) return;   // hidden (portrait bonus)
    const u = box / 600 * k, w = Math.round(W * u), ht = Math.round(H * u);
    if (cv.width !== w || cv.height !== ht) { cv.width = w; cv.height = ht; drawn = 0; }
    if (still && drawn) return;
    drawn = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, w, ht);
    ctx.imageSmoothingQuality = 'high';
    drawPose(ctx, solve(rigData.rig, pb.pose()), rigData.textures, [ZB.scale * u, 0, 0, ZB.scale * u, (ZB.ox + ZB.l) * u, (ZB.oy + ZB.t) * u]);
  };
  bees.add({ wrap, draw });
  if (!beeRaf) { beeLast = performance.now(); beeRaf = requestAnimationFrame(beeFrame); }
}

// A zombee: the rig (zbRig) inside a twitch layer and a body layer (.rig). Every bee on the stage is this one.
export function bee(parent, { size = 200, fps = 18, flip = false, cls = '' } = {}) {
  const wrap = h('div', `bee ${cls} zbee`);
  wrap.style.width = `${size}px`; wrap.style.height = `${size * 0.957}px`;
  wrap.fps = fps; // kept for callers that set it; the rig has its own timing
  if (flip) wrap.style.transform = 'scaleX(-1)';
  const tw = h('div', 'tw'), body = h('div', 'rig');
  tw.appendChild(body); wrap.appendChild(tw);
  zbRig(wrap, body);
  parent.appendChild(wrap);
  return wrap;
}

// A bee that flies across the stage along a curved, wobbly path, leaning the way it goes (breaches, overrun, the
// knock, MAX). curve: how far the path bows to one side, as a share of its length. delay: ms before it sets off.
export async function beeFlight(from, to, { size = 160, ms = 1200, wobble = 60, curve = 0, delay = 0 } = {}) {
  const right = to.x > from.x, b = bee(layer, { size, flip: right, fps: 22 });
  b.style.left = `${from.x - size / 2}px`; b.style.top = `${from.y - size / 2}px`;
  b.loop('idle', rand(1.3, 1.9));
  const dx = to.x - from.x, dy = to.y - from.y, len = Math.hypot(dx, dy) || 1, nx = -dy / len, ny = dx / len;
  const at = t => { const off = 4 * t * (1 - t) * curve * len / 2 + Math.sin(t * Math.PI * 3) * wobble; return [dx * t + nx * off, dy * t + ny * off]; };
  const k = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18, [x, y] = at(t), [x0, y0] = at(Math.max(0, t - 0.06)), [x1, y1] = at(Math.min(1, t + 0.06));
    const lean = 55 * (x1 - x0) / (Math.hypot(x1 - x0, y1 - y0) || 1);   // head first when going sideways, upright going up or down
    k.push({ transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) rotate(${lean.toFixed(1)}deg)${right ? ' scaleX(-1)' : ''}` });   // the art faces left
  }
  await anim(b, k, { duration: ms, delay, easing: 'linear' });
  b.remove();
}

// The point just off the stage's edge, going out from c at an angle (radians; 0 = right, y points down).
export function offstage(c, angle, size = 200) {
  const w = stage.offsetWidth || 1920, ht = stage.offsetHeight || 1080, cos = Math.cos(angle), sin = Math.sin(angle), m = size * 0.75;
  const tx = cos > 0 ? (w + m - c.x) / cos : cos < 0 ? (-m - c.x) / cos : Infinity, ty = sin > 0 ? (ht + m - c.y) / sin : sin < 0 ? (-m - c.y) / sin : Infinity;
  const r = Math.min(tx, ty);
  return { x: c.x + cos * r, y: c.y + sin * r };
}

// A swarm: n bees in from every side of the stage at once, crossing near c and out the far side, each with its own
// size, speed, curve and start. Resolves when the last one has gone.
export function swarmFlight(c, n, { size = 160, ms = 1100 } = {}) {
  const turn = rand(0, Math.PI * 2);
  return Promise.all(Array.from({ length: n }, (_, i) => {
    const s = size * rand(0.7, 1.3), a = turn + (i + rand(-0.25, 0.25)) / n * Math.PI * 2, out = a + Math.PI + rand(-0.6, 0.6);
    return beeFlight(offstage(c, a, s), offstage(c, out, s), { size: s, ms: ms * rand(0.85, 1.15), wobble: rand(15, 45), curve: rand(0.15, 0.4) * (i % 2 ? 1 : -1), delay: i * ms * 0.04 });
  }));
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

// A burst of light over the stage. Dec 24: a glow from the middle that lightens the scene (screen blend) and falls off
// toward the edges, easing out, instead of a flat sheet of colour at 85% that washed the whole screen out.
export function flash(color = '#fff', ms = 250) {
  const e = h('div', 'flash');
  e.style.setProperty('--fc', color);
  layer.appendChild(e);
  anim(e, [{ opacity: 0.9 }, { opacity: 0.55, offset: 0.35 }, { opacity: 0 }], { duration: ms * 1.3, easing: 'ease-out' }).then(() => e.remove());
}

// Steel shutters: two hazard-striped doors slam shut over the whole stage (resolves once closed, so the caller can
// swap the scene behind them), then open() tears them apart. Reduced motion: a short fade instead.
export function shutters() {
  const e = h('div', 'shutters');
  e.innerHTML = '<div class="sh top"><i></i></div><div class="sh bot"><i></i></div>';
  layer.appendChild(e);
  const red = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [t, b] = e.children;
  const close = red ? anim(e, [{ opacity: 0 }, { opacity: 1 }], { duration: 200 })
    : Promise.all([anim(t, [{ transform: 'translateY(-102%)' }, { transform: 'translateY(0)' }], { duration: sp(260), easing: 'cubic-bezier(.6,0,.9,.6)', fill: 'forwards' }),
      anim(b, [{ transform: 'translateY(102%)' }, { transform: 'translateY(0)' }], { duration: sp(260), easing: 'cubic-bezier(.6,0,.9,.6)', fill: 'forwards' })]);
  return close.then(() => ({
    open: () => (red ? anim(e, [{ opacity: 1 }, { opacity: 0 }], { duration: 250 })
      : Promise.all([anim(t, [{ transform: 'translateY(0)' }, { transform: 'translateY(4%)', offset: .25 }, { transform: 'translateY(-104%)' }], { duration: sp(560), easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' }),
        anim(b, [{ transform: 'translateY(0)' }, { transform: 'translateY(-4%)', offset: .25 }, { transform: 'translateY(104%)' }], { duration: sp(560), easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' })])
    ).then(() => e.remove()),
  }));
}

export function clearFx() { if (layer) layer.innerHTML = ''; }
export { sp };

// The base-game mascot: one bee that wanders around a zone beside the reels, flapping, bobbing and tilting,
// and turning to face the way it flies. zone() returns {x0, x1, y0, y1, size} in stage pixels (bee centre).
export function roamingBee(parent, zone) {
  const z0 = zone();
  const b = bee(parent, { size: z0.size, fps: 18, cls: 'roam' });
  const tw = b.querySelector('.tw');
  const sting = () => ZB_STING;
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let x = (z0.x0 + z0.x1) / 2, y = (z0.y0 + z0.y1) / 2, vx = 0, vy = 0, tx = x, ty = y, face = -1, size = z0.size;
  let last = performance.now(), nextPick = 0, t = 0, nextTwitch = rand(1.5, 4), nextDrip = 0.6, tilt = 0, bob = 0;
  // idle: a slow drift to a new spot every 5-9 s (it used to re-pick every 2-3 s and never settled)
  const pick = z => {   // Dec 28: short moves near the middle of his patch, and long rests between them
    const cx = (z.x0 + z.x1) / 2, cy = (z.y0 + z.y1) / 2, hw = (z.x1 - z.x0) * 0.22, hh = (z.y1 - z.y0) * 0.22;
    tx = rand(cx - hw, cx + hw); ty = rand(cy - hh, cy + hh); nextPick = t + rand(10, 16); };
  // ---- moods: what the game is doing decides what he does --------------------------------------------------
  //   watch:   drifts to the glass beside the board and hovers there, facing the reels, while they spin
  //   excited: fast loops, chomping and buzzing (wins, a bonus starting, the swarm getting in)
  //   scared:  recoils away from the board with a spasm (Beeswax sealing reels)
  //   tell:    freezes, trembles, then dives at the glass. Only played when the round really holds a feature
  //   frenzy:  one Swarm hit from an Overrun: pressed to the glass, shaking and banging, until calm() (bonus)
  //   hide:    cowers in the far corner, smaller and trembling (the knock, the rescue helicopter)
  //   doze:    nothing has happened for a while: slow wings, sinks, Zzz; anything at all wakes him with a start
  // Calm by default: slow drifting and hovering. The big moves (loops, dives) are kept for big moments.
  let mood = 'idle', moodT = 0, moodEnd = 0, cx = 0, cy = 0, lastAct = 0, nextBang = 0, sc = 1, lookX = 0, lookY = 0, lookT = -9;
  const zzz = h('div', 'zzz', '<i>z</i><i>z</i><i>Z</i>'); parent.appendChild(zzz);
  const port = z => z.x1 - z.x0 > (z.y1 - z.y0) * 3; // portrait: a strip under the board; landscape: a column right of it
  const glass = z => (port(z) ? { x: (z.x0 + z.x1) / 2 + Math.sin(t * 0.35) * (z.x1 - z.x0) * 0.15, y: z.y0 + size * 0.22 } : { x: z.x0 - size * 0.02, y: (z.y0 + z.y1) / 2 + Math.sin(t * 0.45) * size * 0.2 });
  const setClass = () => {
    b.classList.toggle('hype', mood === 'excited' || mood === 'frenzy'); b.classList.toggle('tell', mood === 'tell' && t - moodT < 0.5); b.classList.toggle('watch', mood === 'watch');
    b.classList.toggle('tremble', mood === 'hide' || mood === 'frenzy'); b.classList.toggle('dozing', mood === 'doze'); b.classList.toggle('hiding', mood === 'hide'); zzz.classList.toggle('on', mood === 'doze');
    if (mood === 'hide') b.loop('cower'); else if (mood === 'doze') b.loop('sleep'); else b.loop('idle', mood === 'excited' || mood === 'frenzy' ? 1.7 : 1);
  };
  let snoreT = 0;
  const startle = () => { if (mood === 'doze') { mood = 'idle'; b.play?.('scared'); tw.classList.remove('twitch'); void tw.offsetWidth; tw.classList.add('twitch'); } };
  b.mood = (m, sec = 1.5) => {
    if (still) return;
    lastAct = t;
    if (mood === 'tell' && m !== 'tell' && t < moodEnd) return; // a tell always plays out
    if (mood === 'frenzy' && t < moodEnd && (m === 'watch' || m === 'excited')) return; // the frenzy holds until calm()
    startle();
    mood = m; moodT = t; moodEnd = t + sec; cx = x; cy = y;
    b.fps = { excited: 24, tell: 26, scared: 22, watch: 18, frenzy: 26, hide: 20 }[m] || 18;
    if (m === 'scared' || m === 'excited') { tw.classList.remove('twitch'); void tw.offsetWidth; tw.classList.add('twitch'); }
    if (m === 'scared' || m === 'tell') b.play?.(m);
    if (m === 'excited' && sec >= 2.4) { b.play?.('cheer'); sfx.zbCheer(); }   // a big moment: legs up, slime, a loop-the-loop
    if (m === 'hide') sfx.zbCower();
    if (m === 'frenzy') sfx.zbFrenzy();
    setClass();
  };
  b.blast = () => { b.mood('scared', 1.8); b.play?.('blast'); sfx.zbBlast(); };   // a Shield's blue flash knocks him spinning
  // the tell: resolves when he has hit the glass, so the reels can wait for it
  b.calm = () => { if (mood !== 'tell') moodEnd = Math.min(moodEnd, t); };
  b.poke = () => { lastAct = t; startle(); };
  b.tapped = () => sfx.zbPoke();   // a player's tap (ui.js), not the pointer passing by
  // the pointer, in stage pixels: idle, he drifts toward it now and then (and it wakes him)
  b.look = (px, py) => { lookX = px; lookY = py; if (t - lookT > 0.4) b.poke(); lookT = t; };
  b.tell = (ms = 1100) => { b.mood('tell', ms / 1000 + 0.6); return new Promise(r => setTimeout(r, ms)); };
  const step = now => {
    if (!b.isConnected) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    const z = zone();
    if (z.size !== size) { size = z.size; b.style.width = `${size}px`; b.style.height = `${size * 0.957}px`; pick(z); x = Math.min(Math.max(x, z.x0), z.x1); y = Math.min(Math.max(y, z.y0), z.y1); }
    if (mood !== 'idle' && mood !== 'doze' && t > moodEnd) { mood = 'idle'; b.fps = 18; setClass(); pick(z); }
    if (!still && mood === 'idle' && t - lastAct > 16) { mood = 'doze'; moodT = t; snoreT = t + 1.5; b.fps = 5; setClass(); }
    if (mood === 'doze' && t > snoreT) { snoreT = t + 3.6; sfx.zbSnore(); }   // a snore every breath of the doze loop
    if (!still) {
      let pull = 0.6, damp = 2.4, max = size * 0.22, slack = 0;   // idle: a slow, heavy drift
      const mt = t - moodT, g = glass(z);
      if (mood === 'idle') { if (t > nextPick) pick(z); }   // (he no longer follows the pointer)
      else if (mood === 'doze') { tx = x; ty = z.y1 + (port(z) ? 0 : size * 0.12); pull = 0.5; damp = 2.2; slack = size * 0.15; }
      else if (mood === 'frenzy') { // at the glass, juddering and banging on it
        tx = g.x + (port(z) ? Math.sin(mt * 9) * size * 0.25 : -size * 0.08); ty = g.y + Math.sin(mt * 21) * size * 0.07; pull = 8; damp = 3; max = size * 3; slack = size * 0.35;
        if (t > nextBang) { b.play?.(Math.random() < 0.6 ? 'scared' : 'roar'); vx += (port(z) ? 0 : -size * 1.6); vy += port(z) ? -size * 1.6 : 0; nextBang = t + rand(0.8, 1.5); }
      } else if (mood === 'hide') { // the far corner of his zone, away from the board
        tx = port(z) ? (x < (z.x0 + z.x1) / 2 ? z.x0 - size * 0.25 : z.x1 + size * 0.25) : z.x1 + size * 0.28; ty = z.y1 + size * 0.15; pull = 7; damp = 3; max = size * 4; slack = size * 0.45;
      }
      else if (mood === 'watch') { tx = g.x; ty = g.y; pull = 1.5; damp = 2.6; max = size * 0.8; slack = size * 0.1; }
      else if (mood === 'excited') { // loops round where he was
        const R = size * 0.34; tx = cx + Math.cos(mt * 4.6) * R; ty = cy + Math.sin(mt * 4.6) * R * 0.75; pull = 5; damp = 3; max = size * 2.2; slack = size * 0.3;
      } else if (mood === 'scared') { // straight away from the board
        tx = port(z) ? x + (x < (z.x0 + z.x1) / 2 ? -1 : 1) * size : z.x1; ty = port(z) ? z.y1 : y + (mt < 0.2 ? -size * 0.4 : 0); pull = 10; damp = 3; max = size * 4;
      } else if (mood === 'tell') {
        if (mt < 0.5) { tx = x; ty = y; vx *= 0.2; vy *= 0.2; } // freeze, trembling (the .tell class)
        else { tx = g.x - (port(z) ? 0 : size * 0.12); ty = port(z) ? g.y - size * 0.35 : g.y; pull = 14; damp = 4; max = size * 6; slack = size * 0.4; }
        setClass();
      }
      // steer toward the target with a little damping, so it drifts rather than darts
      vx += (tx - x) * pull * dt; vy += (ty - y) * pull * dt;
      vx *= 1 - Math.min(0.9, damp * dt); vy *= 1 - Math.min(0.9, damp * dt);
      const sp = Math.hypot(vx, vy);
      if (sp > max) { vx *= max / sp; vy *= max / sp; }
      x += vx * dt; y += vy * dt;
      x = Math.min(Math.max(x, z.x0 - slack * (port(z) ? 0 : 1.6)), z.x1 + Math.min(slack, size * (port(z) ? 0.12 : 0.06)));   // (landscape: his wings stay on the screen) y = Math.min(Math.max(y, z.y0 - slack * (port(z) ? 1.6 : 1)), z.y1 + (port(z) ? (mood === 'hide' ? size * 0.1 : 0) : slack));   // (portrait: never down over the balance, win and bet; hiding he is smaller, so he can sit lower)
      if (mood === 'watch' || mood === 'frenzy' || (mood === 'tell' && !port(z))) face = port(z) ? face : -1; // the art faces left: the reels
      else if (mood === 'hide') face = port(z) ? (x < (z.x0 + z.x1) / 2 ? 1 : -1) : -1; // peeking back at the board
      else if (Math.abs(vx) > size * 0.12) face = vx > 0 ? 1 : -1;   // turns only when really travelling, not on every wobble
    }
    // two bob rhythms out of step with the wing flap, so the body never moves like a metronome
    const slow = mood === 'doze' ? 0.35 : 1;
    bob = still ? 0 : Math.sin(t * 2.2 * slow) * size * 0.018 + Math.sin(t * 3.7 * slow + 1.3) * size * 0.006;
    sc += ((mood === 'hide' ? 0.74 : 1) - sc) * Math.min(1, dt * 6);
    tilt += ((mood === 'doze' ? 8 * -face : still ? 0 : Math.max(-4, Math.min(4, vy * 0.02 + vx * 0.01))) - tilt) * Math.min(1, dt * 3);   // eased, so it never snaps (dozing too)
    // (the random spasm every few seconds is gone: it read as jerky; he still twitches when startled or hyped)
    // small specks off the stinger (his face is closed now, so no drool)
    if (!still && t > nextDrip) { drip(...sting()); nextDrip = t + rand(0.6, 1.5); }
    // placed with a transform, not left/top: sub-pixel smooth and no layout every frame
    b.style.transform = `translate3d(${x - size / 2}px, ${y + bob - size * 0.48}px, 0) rotate(${tilt}deg) scale(${sc}) scaleX(${face > 0 ? -1 : 1})`;
    if (mood === 'doze') { zzz.style.left = `${x + face * size * 0.28}px`; zzz.style.top = `${y + bob - size * 0.62}px`; }
    requestAnimationFrame(step);
  };
  // green ooze falling from the bee: placed in the stage, at a point on the bee as it is drawn right now (default: the jaw)
  const drip = (fx = ZB_DROOL[0], fy = ZB_DROOL[1], big = false) => {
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

// The Overrun: zombees pour in from every side until they cover the screen, hover in a churning mass, then scatter
// when scatter() is called. Every bee is one of six wing-flap frames of the rig bee, drawn once, so the whole swarm is
// a single canvas over the stage however many fly. Returns { done, scatter }.
let swarmFrames = null;
function bakeSwarm() {
  if (swarmFrames || !rigData) return swarmFrames;
  const pb = new Playback(rigData.rig), PX = 220, W = 600 + ZB.l + ZB.r, H = 574 + ZB.t + ZB.b, u = PX / 600;
  pb.play('idle', { loop: true, mix: 0 });
  swarmFrames = Array.from({ length: 6 }, (_, i) => {
    const c = document.createElement('canvas'); c.width = Math.round(W * u); c.height = Math.round(H * u);
    pb.cur.time = i * 0.2 / 6; pb.update(0);
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high';
    drawPose(g, solve(rigData.rig, pb.pose()), rigData.textures, [ZB.scale * u, 0, 0, ZB.scale * u, (ZB.ox + ZB.l) * u, (ZB.oy + ZB.t) * u]);
    return c;
  });
  return swarmFrames;
}
export function swarmFill({ inMs = 1500, outMs = 750 } = {}) {
  const frames = bakeSwarm(), W = stage.offsetWidth || 1920, Ht = stage.offsetHeight || 1080;
  const cv = h('canvas', 'swarmfill'); cv.width = W; cv.height = Ht;
  stage.appendChild(cv);
  const g = cv.getContext('2d'), still = reduced(), t0 = performance.now();
  // targets on a jittered grid so the mass covers the screen with no holes; bigger bees nearer (drawn last)
  const cell = 128, cols = Math.ceil(W / cell) + 1, rows = Math.ceil(Ht / cell) + 1, bs = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const tx = (c - 0.5 + rand(0, 1)) * cell, ty = (r - 0.5 + rand(0, 1)) * cell, a = Math.atan2(ty - Ht / 2, tx - W / 2) + rand(-0.5, 0.5);
    const from = offstage({ x: W / 2, y: Ht / 2 }, a + Math.PI + rand(-0.4, 0.4), 260), out = offstage({ x: tx, y: ty }, a + rand(-0.5, 0.5), 260);
    bs.push({ tx, ty, from, out, s: rand(170, 300), d: rand(0, inMs * 0.55), f: rand(0, 6), fr: rand(26, 34), ph: rand(0, 6.3), rr: rand(6, 16), lean: 0 });
  }
  bs.sort((a, b) => a.s - b.s);
  let sc = null, raf = 0, end;
  const done = new Promise(res => { end = res; });
  const ease = t => 1 - (1 - t) ** 3, easeIn = t => t * t;
  const tick = now => {
    const t = now - t0; g.clearRect(0, 0, W, Ht);
    let alive = 0;
    for (const b of bs) {
      let x, y, k;
      const hx = b.tx + Math.cos(t / 260 + b.ph) * b.rr, hy = b.ty + Math.sin(t / 210 + b.ph * 1.3) * b.rr;   // churning hover
      if (still) { x = b.tx; y = b.ty; }
      else if (t < b.d) continue;
      else if ((k = (t - b.d) / (inMs * 0.45)) < 1) { const e = ease(k); x = b.from.x + (hx - b.from.x) * e; y = b.from.y + (hy - b.from.y) * e; }
      else { x = hx; y = hy; }
      if (sc !== null) {
        const q = (now - sc - b.d * 0.3) / outMs;
        if (q > 0) { if (q >= 1) continue; const e = easeIn(q); x += (b.out.x - x) * e; y += (b.out.y - y) * e; }
      }
      alive++;
      const vx = x - (b.px ?? x); b.px = x; b.lean += (Math.max(-28, Math.min(28, vx * 1.5)) - b.lean) * 0.2;
      const img = frames ? frames[Math.floor(b.f + t / 1000 * b.fr) % 6] : null;
      if (!img) continue;
      const w = b.s, hh = w * img.height / img.width;
      g.setTransform(1, 0, 0, 1, x, y); g.rotate(b.lean * Math.PI / 180);
      g.drawImage(img, -w / 2, -hh / 2, w, hh);
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (sc !== null && !alive) { cv.remove(); end(); return; }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  if (still) cv.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300 });
  return { done, scatter: () => { if (sc === null) sc = performance.now(); if (still) { cancelAnimationFrame(raf); cv.remove(); end(); } } };
}
