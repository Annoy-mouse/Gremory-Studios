// Win-screen sprite effects from Jessica's Set 1 art (assets/img/fx/): sparkle bursts on each tier-up, ooze and
// honey splats as the plaque lands, and a swarm crossing the screen on the bigger tiers.
import { IMG } from './util.js';

const FX = { // [file, frames, cell w, cell h]
  sparkle: ['sparkle_burst', 6, 336, 360], ooze: ['ooze_splash', 6, 300, 258], honey: ['honey_splat', 6, 300, 286],
  swarm: ['swarm', 4, 320, 277],
};
const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function sprite(key, w) {
  const [file, frames, cw, ch] = FX[key];
  const el = document.createElement('div');
  el.className = 'wfx';
  el.style.backgroundImage = `url(${IMG('fx/' + file)})`;
  el.style.backgroundSize = `${frames * 100}% 100%`;
  el.style.width = `${w}px`; el.style.height = `${Math.round(w * ch / cw)}px`;
  return el;
}

// Play a strip once at (x, y) in stage pixels (centre), then remove it.
export function oneShot(host, key, w, x, y, ms = 560, delay = 0) {
  if (reduced() || !host) return;
  const frames = FX[key][1];
  const el = sprite(key, w);
  el.style.left = `${x}px`; el.style.top = `${y}px`;
  el.style.opacity = '0';
  host.appendChild(el);
  const a = el.animate?.([{ backgroundPosition: '0% 0', opacity: 1 }, { backgroundPosition: '100% 0', opacity: 1 }],
    { duration: ms, delay, easing: `steps(${frames - 1}, jump-none)`, fill: 'forwards' });
  if (!a) { el.remove(); return; }
  a.finished.then(() => el.remove(), () => el.remove());
}

// A few sparkle bursts around a box (the plaque), staggered.
export function sparkles(host, box, n = 3) {
  for (let i = 0; i < n; i++) {
    const x = box.x + box.w * (0.1 + Math.random() * 0.8), y = box.y + box.h * (0.05 + Math.random() * 0.6);
    oneShot(host, 'sparkle', 150 + Math.random() * 120, x, y, 520, i * 120);
  }
}

// Ooze on one side, honey on the other, where the plaque lands.
export function splats(host, box) {
  oneShot(host, 'ooze', 240, box.x + box.w * 0.18, box.y + box.h * 0.92, 620);
  oneShot(host, 'honey', 240, box.x + box.w * 0.82, box.y + box.h * 0.92, 620, 90);
}

// The swarm crosses the screen once, wings flapping.
export function swarmPass(host, W, H) {
  if (reduced() || !host) return;
  const el = sprite('swarm', 300);
  el.classList.add('wswarm');
  el.style.left = '0px'; el.style.top = `${H * (0.12 + Math.random() * 0.2)}px`;
  host.appendChild(el);
  el.animate?.([{ backgroundPosition: '0% 0' }, { backgroundPosition: '100% 0' }], { duration: 240, iterations: Infinity, easing: 'steps(3, jump-none)' });
  const rev = Math.random() < 0.5;
  const a = el.animate?.([{ transform: `translateX(${rev ? W + 320 : -340}px) scaleX(${rev ? -1 : 1})` },
    { transform: `translate(${rev ? -340 : W + 320}px, ${H * 0.08}px) scaleX(${rev ? -1 : 1})` }], { duration: 2300, easing: 'ease-in-out', fill: 'forwards' });
  if (!a) { el.remove(); return; }
  a.finished.then(() => el.remove(), () => el.remove());
}
