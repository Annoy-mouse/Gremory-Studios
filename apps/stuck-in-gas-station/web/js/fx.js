// Stage-level effects: splats, particles, screen shake, flying numbers, banners and the flapping zombees.
import { h, IMG, sp, rand, anim, wait } from './util.js';
import { sfx } from './audio.js';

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
export const ZB_STING = [0.413, 0.915], ZB_DROOL = [0.5, 0.47];   // where the stinger and the mouth are (share of the box, as shown facing left)

// The zombee puppet (Dec 28): Jessica's comic-ink mascot sheet cut into parts (art/tools/key_mascot2.py,
// assets/img/zb/pup). Wings, legs, head and belly move by CSS transform, so he stays smooth at any frame rate; the
// face swaps between calm, snarl, scared and the open-jawed roar. Same hooks as before:
//   classes on the wrapper (hype / watch / hiding / dozing / tell) pick the loop; wrap.play(clip) a one-shot:
//   'scared', 'tell', 'roar', 'cheer'; wrap.roar() the roar.
// Parts in a 600 x 574 box, authored facing right: [file, class, left, top, width, extra style]
const PUP = [
  ['wingL', 'pw wl', 70, 70, 220], ['wingR', 'pw wr', 310, 70, 221],
  ['leg1', 'lg', 318, 318, 52, '--r:-14deg;--o:50% 4%;--m:1;--dl:0s'], ['leg2', 'lg', 326, 352, 48, '--r:-6deg;--o:50% 4%;--m:1;--dl:-.9s'],
  ['leg3', 'lg', 318, 388, 54, '--r:4deg;--o:50% 4%;--m:1;--dl:-1.7s'],
  ['leg1', 'lg', 230, 318, 52, '--r:-14deg;--o:50% 4%;--m:-1;--dl:-.4s'], ['leg2', 'lg', 226, 352, 48, '--r:-6deg;--o:50% 4%;--m:-1;--dl:-1.3s'],
  ['leg3', 'lg', 228, 388, 54, '--r:4deg;--o:50% 4%;--m:-1;--dl:-2.1s'],
  ['tail', 'tl', 190, 292, 194], ['body', 'bd', 194, 225, 212],
];
const FACES = [['faceCalm', 'calm', 178, 80, 218], ['faceSnarl', 'snarl', 179, 65, 216], ['faceScared', 'scared', 183, 31, 208], ['head', 'roar', 176, 50, 222]];
const PUP_FILES = [...new Set([...PUP, ...FACES].map(p => p[0]))];
let pupReady = null;
export function zbLoad() {   // the puppet's parts (kept under the old name: main.js waits for it before the bee shows)
  pupReady = pupReady || Promise.all(PUP_FILES.map(f => new Promise(res => { const im = new Image(); im.onload = im.onerror = res; im.src = `assets/img/zb/pup/${f}.webp`; })));
  return pupReady;
}
export function zbLoadRest() { return zbLoad(); }
const pct = (l, t, w) => `left:${(l / 6).toFixed(2)}%;top:${(t / 5.74).toFixed(2)}%;width:${(w / 6).toFixed(2)}%;`;
function zbRig(wrap, host) {
  const zp = h('div', 'zp'), hd = h('div', 'hd');
  const img = ([f, cls, l, t, w, extra = '']) => { const im = h('img', cls); im.src = `assets/img/zb/pup/${f}.webp`; im.alt = ''; im.draggable = false; im.style.cssText = pct(l, t, w) + extra; return im; };
  PUP.forEach(p => zp.appendChild(img(p)));
  const faces = {};
  FACES.forEach(p => { const im = img([p[0], `fc ${p[1]}`, p[2], p[3], p[4]]); faces[p[1]] = im; hd.appendChild(im); });
  zp.appendChild(hd);
  const mir = h('div', 'zpm'); mir.appendChild(zp); host.appendChild(mir);   // the box's art faces left, like the old frames
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let shot = null, shotEnd = 0, shown = '', act = '', glance = 0, nextGlance = performance.now() + 6000 + Math.random() * 5000;
  const SHOT_MS = { scared: 900, tell: 800, roar: 900, cheer: 1700 };
  wrap.play = clip => { if (!SHOT_MS[clip]) return; shot = clip; shotEnd = performance.now() + SHOT_MS[clip]; };
  wrap.roar = () => wrap.play('roar');
  const tick = now => {
    if (!wrap.isConnected) return;
    if (shot && now > shotEnd) shot = null;
    const c = wrap.classList;
    let face = 'calm';
    if (shot) face = { scared: 'scared', tell: 'snarl', roar: 'roar', cheer: 'chomp' }[shot];
    else if (c.contains('hype')) face = 'chomp';
    else if (c.contains('hiding') || c.contains('tremble')) face = 'scared';
    else if (c.contains('tell')) face = 'snarl';
    else if (!c.contains('dozing')) {   // calm most of the time, with a little snarl now and then
      if (now > nextGlance) { glance = now + 700; nextGlance = now + 6000 + Math.random() * 6000; }
      if (now < glance) face = 'snarl';
    }
    if (face === 'chomp') face = Math.floor(now / 170) % 2 ? 'roar' : 'snarl';
    if (face !== shown) { for (const k in faces) faces[k].classList.toggle('on', k === face); shown = face; }
    const a = shot || '';
    if (a !== act) { if (act) zp.classList.remove('sh-' + act); if (a) zp.classList.add('sh-' + a); act = a; }
    if (!still) requestAnimationFrame(tick);
  };
  faces.calm.classList.add('on'); shown = 'calm';
  requestAnimationFrame(tick);
}

// A zombee: the puppet (zbRig) inside a twitch layer and the body sway (.rig). Every bee on the stage is the puppet
// now: the old three painted flap frames (bee_up / level / down) were retired with the comic-ink art (Dec 28).
export function bee(parent, { size = 200, fps = 18, flip = false, cls = '' } = {}) {
  const wrap = h('div', `bee ${cls} zbee`);
  wrap.style.width = `${size}px`; wrap.style.height = `${size * 0.957}px`;
  wrap.fps = fps; // kept for callers that set it; the wing beat is in CSS now
  if (flip) wrap.style.transform = 'scaleX(-1)';
  const tw = h('div', 'tw'), body = h('div', 'rig');
  tw.appendChild(body); wrap.appendChild(tw);
  zbRig(wrap, body);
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
      else if (mood === 'doze') { tx = x; ty = z.y1 + size * 0.12; pull = 0.5; damp = 2.2; slack = size * 0.15; }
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
      x = Math.min(Math.max(x, z.x0 - slack * (port(z) ? 0 : 1.6)), z.x1 + slack); y = Math.min(Math.max(y, z.y0 - slack * (port(z) ? 1.6 : 1)), z.y1 + slack);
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
    // small specks: mostly off the stinger, now and then a little drool from the jaw
    if (!still && t > nextDrip) { if (Math.random() < 0.75) drip(...sting()); else drip(); nextDrip = t + rand(0.6, 1.5); }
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
