// The board frame (Dec 28): the comic-ink hazard frame from the new art set (art/tools/key_logo_frame.py), fitted
// to the 5x4 board, with its moving parts on top of it:
//   drips - green drops swell along the top beam and fall over the reels, and drip off the bottom beam
//   glow  - a toxic green glow round the inside of the frame, breathing slowly
//   lamps - the two bulbs in the top lamp housing glow; red and fast while a bonus is close (anticipation)
// Reactions: surge() on a win (the drips speed up and the lamps flare), flash() on a big win or a bonus trigger,
// alarm() on a breach (lamps red, the frame shakes). Anticipation and the bonus are picked up by CSS.
import { h } from './util.js';

const ART = n => `assets/img/frame/${n}.webp`;
const FW = 1799, FH = 1508;                 // the frame picture (art/tools/key_logo_frame.py)
const WIN = { x0: 114, x1: 1686, y0: 183, y1: 1379 };  // its window
const OVERLAP = 8;                          // how far the frame's inner edge sits over the board's edge (board px)
// where drops form (frame px): along the top beam's inner edge, over the reels, and off the bottom beam
const TIPS = [[232, 196], [1562, 206], [232, 196], [1562, 206], [470, 186], [690, 186], [1110, 186], [1330, 186],
  [270, 1432], [1562, 1500], [700, 1482], [1100, 1482]];   // the painted drips come up twice as often
const LAMPS = [[766, 122], [1031, 122]];    // the two bulbs in the top lamp housing

export function boardFrame(board) {
  const el = h('div', 'bframe');
  const win = `left:${WIN.x0 / FW * 100}%;top:${WIN.y0 / FH * 100}%;width:${(WIN.x1 - WIN.x0) / FW * 100}%;height:${(WIN.y1 - WIN.y0) / FH * 100}%`;
  el.innerHTML = `<i class="fr-tox" style="${win}"></i><img class="fr-art" src="${ART('frame')}" alt="" draggable="false">`
    + LAMPS.map(([x, y], i) => `<i class="fr-glow" style="left:${x / FW * 100}%;top:${y / FH * 100}%;animation-delay:${-i * 0.7}s"></i>`).join('')
    + '<div class="fr-drips"></div>';
  board.appendChild(el);
  const drips = el.querySelector('.fr-drips');
  let k = 1;

  const place = () => {
    const bw = board.offsetWidth, bh = board.offsetHeight;
    if (!bw || !bh) return;
    const sx = (bw - 2 * OVERLAP) / (WIN.x1 - WIN.x0), sy = (bh - 2 * OVERLAP) / (WIN.y1 - WIN.y0);
    k = sx;
    Object.assign(el.style, {
      left: `${OVERLAP - WIN.x0 * sx}px`, top: `${OVERLAP - WIN.y0 * sy}px`,
      width: `${FW * sx}px`, height: `${FH * sy}px`,
    });
    el.style.setProperty('--k', sx.toFixed(4));
  };
  place();
  new ResizeObserver(place).observe(board);

  let surgeUntil = 0;
  const drop = () => {
    if (document.hidden || !el.isConnected) return;
    const [tx, ty] = TIPS[Math.floor(Math.random() * TIPS.length)];
    const d = h('i', 'fr-drop');
    d.style.left = `${(tx / FW) * 100}%`;
    d.style.top = `${(ty / FH) * 100}%`;
    drips.appendChild(d);
    const fall = (140 + Math.random() * 160) * k;
    const swell = 700 + Math.random() * 700;
    d.animate([
      { transform: 'translate(-50%, -30%) scale(.2, .25)', opacity: 0 },
      { transform: 'translate(-50%, -10%) scale(.8, .9)', opacity: 1, offset: 0.35 },
      { transform: 'translate(-50%, 10%) scale(.85, 1.25)', opacity: 1, offset: 0.48, easing: 'cubic-bezier(.55,0,.9,.5)' },
      { transform: `translate(-50%, calc(10% + ${fall}px)) scale(.7, 1.1)`, opacity: 0.85, offset: 0.92 },
      { transform: `translate(-50%, calc(10% + ${fall * 1.08}px)) scale(.9, .5)`, opacity: 0 },
    ], { duration: swell + 900, easing: 'linear' }).finished.then(() => d.remove(), () => d.remove());
  };
  const tick = () => {
    drop();
    const fast = performance.now() < surgeUntil;
    setTimeout(tick, (fast ? 260 : 900) + Math.random() * (fast ? 340 : 1500));
  };
  setTimeout(tick, 800);

  const pulse = (cls, ms) => {
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    clearTimeout(el[`_t_${cls}`]);
    el[`_t_${cls}`] = setTimeout(() => el.classList.remove(cls), ms);
  };
  return {
    el,
    /** a win: the tubes rush and the drips speed up */
    surge(ms = 1600) { surgeUntil = performance.now() + ms; pulse('surge', ms); },
    /** a big win or a bonus trigger: the whole frame lights up once, then surges */
    flash(ms = 2600) { pulse('flash', 900); this.surge(ms); },
    /** a breach: the sign goes red and the frame shakes */
    alarm(ms = 1500) { pulse('alarm', ms); },
  };
}
