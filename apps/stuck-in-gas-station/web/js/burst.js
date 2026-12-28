// Coin, honey and ooze bursts for the big win screens, drawn on one canvas so hundreds of pieces stay smooth.
// burst.start(host, level) begins a fountain; burst.boost(level) makes it heavier; burst.stop() lets it fall out.
import { state, IMG, tsp } from './util.js';

// Jessica's 6-frame coin (skull face, edge, honeycomb back); drawn coins stand in until it loads.
const coinImg = typeof Image !== 'undefined' ? new Image() : null;
if (coinImg) coinImg.src = IMG('fx/coin_spin');
const COIN_SEQ = [0, 1, 2, 3, 4, 5, 4, 3, 2, 1];

let cv = null, cx = null, parts = [], raf = 0, rate = 0, running = false, W = 1920, H = 1080, last = 0;
const GOLD = ['#ffd84a', '#ffe98a', '#ffb627'];
const OOZE = ['#a6ff3a', '#7fe02a', '#c8ff5a'];

function spawn(kind, x, y, vx, vy) {
  parts.push({ kind, x, y, vx, vy, r: kind === 'coin' ? 16 + Math.random() * 10 : 9 + Math.random() * 12,
    spin: Math.random() * 6.28, vs: 6 + Math.random() * 8, life: 0, col: (kind === 'coin' ? GOLD : OOZE)[Math.floor(Math.random() * 3)] });
}
function emit(dt) {
  const n = rate * dt;
  for (let i = 0; i < n; i++) {
    if (Math.random() > n - i) break;
    const side = Math.random();
    const ooze = false;   // (the green slime pieces mixed in were too busy)
    if (side < 0.5) spawn(ooze ? 'ooze' : 'coin', W / 2 + (Math.random() - 0.5) * 120, H + 20, (Math.random() - 0.5) * 900, -(H * 1.15 + Math.random() * H * 0.5));
    else {
      const left = side < 0.75;
      spawn(ooze ? 'ooze' : 'coin', left ? -20 : W + 20, H * 0.75, (left ? 1 : -1) * (500 + Math.random() * 700), -(H * 0.9 + Math.random() * H * 0.4));
    }
  }
}
function draw(p) {
  cx.save(); cx.translate(p.x, p.y);
  if (p.kind === 'coin' && coinImg && coinImg.complete && coinImg.naturalWidth) {
    const f = COIN_SEQ[Math.floor(((p.spin % 6.283) + 6.283) % 6.283 / 6.283 * 10) % 10];
    const cw = coinImg.naturalWidth / 6, ch = coinImg.naturalHeight, d = p.r * 2.4;
    cx.drawImage(coinImg, f * cw, 0, cw, ch, -d / 2, -d / 2, d, d * ch / cw);
  } else if (p.kind === 'coin') {
    const sx = Math.max(0.12, Math.abs(Math.cos(p.spin)));
    cx.scale(sx, 1);
    cx.fillStyle = '#7a4a00'; cx.beginPath(); cx.arc(0, 3, p.r, 0, 6.28); cx.fill();
    cx.fillStyle = p.col; cx.beginPath(); cx.arc(0, 0, p.r, 0, 6.28); cx.fill();
    cx.strokeStyle = '#120a14'; cx.lineWidth = 3; cx.stroke();
    cx.fillStyle = 'rgba(255,255,255,.7)'; cx.beginPath(); cx.arc(-p.r * 0.35, -p.r * 0.35, p.r * 0.25, 0, 6.28); cx.fill();
  } else {
    const st = Math.min(2.2, 1 + Math.abs(p.vy) / 900);
    cx.rotate(Math.atan2(p.vy, p.vx) - Math.PI / 2);
    cx.scale(1 / Math.sqrt(st), st);
    cx.fillStyle = p.col; cx.strokeStyle = '#120a14'; cx.lineWidth = 3;
    cx.beginPath(); cx.arc(0, 0, p.r, 0, 6.28); cx.fill(); cx.stroke();
    cx.fillStyle = 'rgba(255,255,255,.55)'; cx.beginPath(); cx.arc(-p.r * 0.3, -p.r * 0.3, p.r * 0.28, 0, 6.28); cx.fill();
  }
  cx.restore();
}
function frame(t) {
  const dt = Math.min(0.05, (t - last) / 1000 || 0.016); last = t;
  if (running) emit(dt);
  cx.clearRect(0, 0, W, H);
  const g = H * 1.6;
  parts = parts.filter(p => {
    p.vy += g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.spin += p.vs * dt; p.life += dt;
    if (p.y > H + 60 && p.vy > 0) return false;
    draw(p); return true;
  });
  if (running || parts.length) raf = requestAnimationFrame(frame);
  else { raf = 0; cv.style.display = 'none'; }
}
const RATE = { 6: 18, 7: 30, 8: 45, 9: 60, 10: 80 };   // Dec 28: about a third of before, coins only
export const burst = {
  start(host, level) {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    if (!cv) {
      cv = document.createElement('canvas'); cv.className = 'burst';
      cx = cv.getContext?.('2d');
      if (!cx) { cv = null; return; }
    }
    const stage = document.getElementById('stage');
    const port = stage?.classList.contains('port');
    W = port ? 1080 : 1920; H = port ? 1920 : 1080;
    cv.width = W; cv.height = H;
    if (cv.parentNode !== host) host.insertBefore(cv, host.firstChild.nextSibling);
    cv.style.display = 'block';
    rate = (RATE[level] || 45) * tsp(1, 0.6, 0.35);
    running = true;
    // an opening pop
    for (let i = 0; i < rate / 2; i++) spawn('coin', W / 2, H * 0.55, (Math.random() - 0.5) * 1800, -(400 + Math.random() * 1400));
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  },
  boost(level) {
    if (!cx || !running) return;
    rate = (RATE[level] || rate) * tsp(1, 0.6, 0.35);
    for (let i = 0; i < rate / 3; i++) spawn('coin', W / 2, H * 0.5, (Math.random() - 0.5) * 2000, -(500 + Math.random() * 1500));
  },
  stop() { running = false; },
};
