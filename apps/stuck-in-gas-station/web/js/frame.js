// The board frame: Rias's hazard frame (biohazard sign, slime tubes, stripe beams), fitted to the 5x4 board
// (art/frame: one stripe period taken out of each beam run), with its moving parts on top of it:
//   tubes   - slime flowing up the two side tubes, with bubbles
//   goo     - a wet glint that runs along the slime now and then
//   drips   - drops swell on the painted drip tips and fall
//   sign    - the biohazard sign blinks a warning; red and fast while a bonus is close (anticipation)
//   leds    - the status lights on the side modules tick; the corner lamps and radiation badges pulse
// Reactions: surge() on a win (tubes rush), flash() on a big win or a bonus trigger, alarm() on a breach.
// Anticipation and the bonus are picked up by CSS from the board's own classes.
import { h } from './util.js';

const ART = n => `assets/img/frame/${n}.webp`;
const FW = 1388, FH = 1024;                 // the frame picture
const WIN = { x0: 178, x1: 1209, y0: 111, y1: 900 };  // its window
const OVERLAP = 8;                          // how far the frame's inner edge sits over the board's edge (board px)
// painted drip tips (frame px): top beam hangs over the reels, bottom beam drips off the board
const TIPS = [[361, 157], [429, 122], [616, 170], [769, 168], [835, 142], [970, 147], [1030, 172], [1175, 161],
  [128, 1001], [176, 1015], [584, 1001], [815, 1002], [1212, 1007]];

export function boardFrame(board) {
  const el = h('div', 'bframe');
  // Each moving layer covers only the parts of the frame its mask uses (the two side tubes, the lamps...), not the
  // whole frame picture: full-size masked, blended layers made the browser composite the frame many times over each
  // frame, which is what made the screen stutter on slower devices. WINS are frame px (x0, y0, x1, y1).
  const W2 = (L, R) => [L, R];
  const WINS = {
    tube: W2([86, 229, 190, 741], [1195, 229, 1302, 772]),
    bub: W2([86, 229, 190, 741], [1195, 229, 1302, 772]),
    sign: [[612, 0, 787, 118]],
    leds: W2([69, 146, 149, 827], [1240, 148, 1325, 827]),
    bulbs: W2([93, 873, 177, 940], [1211, 873, 1295, 957]),
    rad: W2([91, 449, 172, 521], [1216, 449, 1297, 521]),
  };
  const INNER = { tube: '<b></b>', bub: '<b class="b1"></b><b class="b2"></b><b class="b3"></b>' };
  const win = (n, [x0, y0, x1, y1]) => {
    const w = x1 - x0, hh = y1 - y0, pc = v => `${(v * 100).toFixed(3)}%`;
    const ms = `${pc(FW / w)} ${pc(FH / hh)}`, mp = `${pc(x0 / (FW - w))} ${pc(y0 / (FH - hh))}`;
    return `<i class="fr-l fr-${n} fr-w" style="left:${pc(x0 / FW)};top:${pc(y0 / FH)};width:${pc(w / FW)};height:${pc(hh / FH)};`
      + `-webkit-mask-size:${ms};mask-size:${ms};-webkit-mask-position:${mp};mask-position:${mp}">${INNER[n] || ''}</i>`;
  };
  el.innerHTML = `<img class="fr-art" src="${ART('frame')}" alt="" draggable="false">`
    + ['tube', 'bub'].flatMap(n => WINS[n].map(r => win(n, r))).join('')
    + '<i class="fr-l fr-goo"><b></b></i>'
    + ['sign', 'leds', 'bulbs', 'rad'].flatMap(n => WINS[n].map(r => win(n, r))).join('')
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
