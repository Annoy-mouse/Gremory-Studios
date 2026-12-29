// Small helpers shared by every module.
export const state = { turbo: false, turboLevel: 0, quick: false };
// a time for each speed: normal, turbo, super turbo (turboLevel 2, the HUD's second turbo press)
export const tsp = (normal, turbo, superTurbo) => (state.turboLevel === 2 ? superTurbo : state.turbo ? turbo : normal);
// Speed factor: turbo plays animations ~2x faster; "quick" (slam-stop) skips the rest of the current reveal.
export const sp = ms => (state.turboLevel === 2 ? ms * 0.22 : state.turbo ? ms * 0.45 : ms);
export const wait = ms => new Promise(r => setTimeout(r, sp(ms)));
export const waitRaw = ms => new Promise(r => setTimeout(r, ms));
export function h(tag, cls, html) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (html != null) e.innerHTML = html;
  return e;
}
export const $ = (s, root = document) => root.querySelector(s);
export const $$ = (s, root = document) => [...root.querySelectorAll(s)];
export const IMG = n => `assets/img/${n}.webp`;
export const rand = (a, b) => a + Math.random() * (b - a);
export const pick = arr => arr[(Math.random() * arr.length) | 0];
export function anim(el, frames, opts) {
  const a = el.animate(frames, { fill: 'forwards', ...opts, duration: sp(opts.duration ?? 300), delay: sp(opts.delay ?? 0) });
  return a.finished.catch(() => {});
}
// Count a number up on screen (used by the win counter and big-win splash).
export function countUp(from, to, ms, onStep) {
  return new Promise(res => {
    const t0 = performance.now(), d = Math.max(1, sp(ms));
    const step = t => {
      const k = Math.max(0, Math.min(1, (t - t0) / d));   // a frame stamped before t0 made the count dip below its start
      const e = 0.45 * k + 0.55 * (1 - (1 - k) * (1 - k));   // a steady roll that eases in to the total, no rush then crawl
      onStep(from + (to - from) * e, k);
      if (k < 1 && !state.skipCount) requestAnimationFrame(step); else { onStep(to, 1); res(); }
    };
    requestAnimationFrame(step);
  });
}
