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

// Each light-up effect over the frame (slime flow and bubbles in the tubes, LEDs, bulbs, radiation lamps, warning
// sign) is drawn only in small windows over the parts its mask covers, [x0, y0, x1, y1] as fractions of the frame
// (measured from the masks in assets/img/frame). Full-frame layers repainted the whole frame every frame and held
// the game near 20 fps on a 1280x720 screen; the windows cover 1-6% of it each. The mask is sized and placed so
// each window shows exactly its part of the full mask.
const WINDOWS = {"tube": [[0.058, 0.2157, 0.1449, 0.4118], [0.8623, 0.2157, 0.9493, 0.4118], [0.058, 0.5686, 0.1377, 0.7353], [0.8623, 0.5784, 0.9493, 0.7647]], "bub": [[0.058, 0.2157, 0.1449, 0.4118], [0.8623, 0.2157, 0.9493, 0.4118], [0.058, 0.5686, 0.1377, 0.7353], [0.8623, 0.5784, 0.9493, 0.7647]], "leds": [[0.0507, 0.1373, 0.087, 0.2157], [0.9203, 0.1373, 0.9638, 0.2059], [0.0725, 0.5098, 0.1159, 0.5686], [0.8913, 0.5098, 0.9348, 0.5686], [0.0435, 0.7647, 0.0797, 0.8235], [0.9275, 0.7647, 0.9638, 0.8235]], "bulbs": [[0.058, 0.8431, 0.1377, 0.9314], [0.8696, 0.8431, 0.942, 0.951]], "rad": [[0.058, 0.4314, 0.1304, 0.5196], [0.8768, 0.4314, 0.9493, 0.5196]], "sign": [[0.4348, 0.0, 0.5797, 0.1275]]};
const windowStyle = ([x0, y0, x1, y1]) => {
  const w = x1 - x0, hh = y1 - y0, px = w < 1 ? x0 / (1 - w) * 100 : 0, py = hh < 1 ? y0 / (1 - hh) * 100 : 0;
  const size = `${100 / w}% ${100 / hh}%`, pos = `${px}% ${py}%`;
  return `inset:auto;left:${x0 * 100}%;top:${y0 * 100}%;width:${w * 100}%;height:${hh * 100}%;`
    + `-webkit-mask-size:${size};mask-size:${size};-webkit-mask-position:${pos};mask-position:${pos}`;
};

export function boardFrame(board) {
  const el = h('div', 'bframe');
  el.innerHTML = `<img class="fr-art" src="${ART('frame')}" alt="" draggable="false">`
    + '<i class="fr-l fr-goo"></i>'
    + Object.entries(WINDOWS).flatMap(([n, rs]) => rs.map(r => `<i class="fr-l fr-${n}" style="${windowStyle(r)}"></i>`)).join('')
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
