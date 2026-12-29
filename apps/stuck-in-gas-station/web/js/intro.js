// Gremory Studios studio intro, ported from the studio's shared package (XAkenoX/gremory-engine, branch
// gremory-intro, packages/gremory-intro/src/GremoryIntro.svelte, Nov 20 2026) to plain JS with the same parts,
// timings and sound. The logo builds itself piece by piece, then fades into the loader while assets load behind it.
//   0.25-1.6  GREMORY one letter at a time, then STUDIOS
//   1.55-1.9  the rules draw out and the diamond pops in
//   1.9       the logo glides into place as the G emblem and horns rise in
//   2.35      the wings fly in and flap
//   3.05-3.4  the crown drops and lands with a clink
//   3.8       one light sweep, 4.95-5.6 fade out
// Tap skips after 1 s. Reduced motion gets a 1.8 s fade. If the browser holds sound until a tap, it shows TAP TO START.
const TOTAL_MS = 5600, OUT_MS = 650, SKIP_AFTER_MS = 1000, AUDIO_VOLUME = 0.8;
const SRC = 'assets/img/intro/', SFX = 'assets/audio/gremory-intro-sfx.mp3';

// [name, kind, order in its group, box in the 900x871 logo as left/top/width/height %]
const PARTS = [
  ['g', 'word', 0, 0.556, 66.475, 20.333, 23.192], ['r1', 'word', 1, 19.778, 69.805, 13.889, 15.844],
  ['e', 'word', 2, 33.667, 69.805, 10.444, 16.188], ['m', 'word', 3, 43.333, 69.805, 17.444, 13.777],
  ['o', 'word', 4, 59.556, 69.575, 14.556, 14.351], ['r2', 'word', 5, 73.333, 69.805, 19.0, 17.566],
  ['y', 'word', 6, 83.889, 69.805, 15.556, 17.336],
  ['s1', 'studio', 0, 24.111, 86.797, 4.111, 5.511], ['t', 'studio', 1, 31.778, 86.797, 4.333, 5.396],
  ['u', 'studio', 2, 39.778, 86.797, 4.667, 5.511], ['d', 'studio', 3, 48.444, 86.797, 4.889, 5.396],
  ['i', 'studio', 4, 57.111, 86.797, 1.667, 5.396], ['o2', 'studio', 5, 62.778, 86.797, 5.333, 5.511],
  ['s2', 'studio', 6, 72.0, 86.797, 4.222, 5.511],
  ['rule_l', 'rule_l', 0, 7.222, 94.374, 36.556, 2.181], ['rule_r', 'rule_r', 0, 55.444, 94.374, 36.667, 2.181],
  ['diamond', 'diamond', 0, 46.333, 92.652, 6.667, 6.774],
  ['wing_l', 'wing_l', 0, 6.556, 25.947, 24.333, 33.065], ['wing_r', 'wing_r', 0, 68.667, 25.947, 23.778, 33.18],
  ['horns', 'emblem', 0, 24.111, 4.363, 50.889, 25.947], ['emblem', 'emblem', 0, 27.222, 19.173, 45.667, 49.713],
  ['crown', 'crown', 0, 37.333, 0.574, 24.667, 20.436],
];

/** Plays the intro over `parent`; resolves when it has faded out. */
export function playIntro(parent = document.body) {
  return new Promise((resolve) => {
    const el = document.createElement('div');
    el.className = 'gintro';
    el.setAttribute('role', 'img');
    el.setAttribute('aria-label', 'Gremory Studios');
    el.style.setProperty('--out', OUT_MS + 'ms');
    el.innerHTML = `<div class="vignette"></div><div class="stage"><div class="underglow"></div><div class="logo">${
      PARTS.map(([n, k, i, l, t, w, h]) => `<img class="part ${k}" src="${SRC}${n}.webp" alt="" draggable="false" style="left:${l}%;top:${t}%;width:${w}%;height:${h}%;--i:${i}">`).join('')
    }<div class="shine" style="--logo:url(${new URL(SRC + 'gremory-logo.webp', document.baseURI).href})"></div></div></div>
<svg class="grain" aria-hidden="true"><filter id="gl-grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/></filter><rect width="100%" height="100%" filter="url(#gl-grain)"/></svg>`;
    parent.appendChild(el);

    const reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const timers = [];
    let ctx, gain, buffer, source, startedAt = 0, running = false, waiting = false, leaving = false, canSkip = false, soundDue = false, tap;

    const playAudio = () => {
      soundDue = true;
      if (!ctx || !gain || !buffer || source || leaving || ctx.state !== 'running') return;
      const offset = (performance.now() - startedAt) / 1000;
      if (offset < 0 || offset >= buffer.duration) return;
      source = ctx.createBufferSource(); source.buffer = buffer; source.connect(gain); source.start(0, offset);
    };
    const start = () => {
      if (running) return;
      running = true; waiting = false; tap?.remove();
      el.classList.add('running');
      startedAt = performance.now();
      timers.push(setTimeout(playAudio, 0));
      timers.push(setTimeout(() => (canSkip = true), SKIP_AFTER_MS));
      timers.push(setTimeout(finish, (reduced ? 1800 : TOTAL_MS) - OUT_MS));
    };
    const unlockAndStart = () => { if (!ctx) return start(); ctx.resume().catch(() => {}).finally(start); };
    function finish() {
      if (leaving) return;
      leaving = true;
      el.classList.add('leaving');
      if (ctx && gain) { const t = ctx.currentTime; gain.gain.cancelScheduledValues(t); gain.gain.setValueAtTime(gain.gain.value, t); gain.gain.linearRampToValueAtTime(0, t + OUT_MS / 1000); }
      timers.push(setTimeout(() => {
        window.removeEventListener('keydown', onKey);
        timers.forEach(clearTimeout);
        try { source?.stop(); } catch {}
        ctx?.close().catch(() => {});
        el.remove();
        resolve();
      }, OUT_MS));
    }
    const onKey = (e) => { if (waiting && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); unlockAndStart(); } };
    el.addEventListener('click', () => { if (waiting) return unlockAndStart(); if (canSkip) finish(); });
    window.addEventListener('keydown', onKey);

    try {
      ctx = new AudioContext();
      gain = ctx.createGain(); gain.gain.value = AUDIO_VOLUME; gain.connect(ctx.destination);
      fetch(SFX).then((r) => r.arrayBuffer()).then((b) => ctx.decodeAudioData(b))
        .then((b) => { buffer = b; if (soundDue) playAudio(); }).catch(() => {});
    } catch { ctx = undefined; }
    if (!ctx || ctx.state === 'running') start();
    else {
      waiting = true;
      tap = document.createElement('div');
      tap.className = 'tap'; tap.setAttribute('role', 'button'); tap.tabIndex = 0; tap.textContent = 'TAP TO START';
      el.appendChild(tap);
    }
  });
}
