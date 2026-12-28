// Zombee title logo (Dec 28): the comic-ink logo from the new art set, lettering and banner painted in one piece
// (assets/img/fx/logo_ink, 1814 x 786; art/tools/key_logo_frame.py). It sits in the same 1987 x 1358 box as the
// old painted backing so every layout that places the logo keeps working; the art fills the box's width.
import { IMG } from './util.js';

const W = 1987, H = 1358, LW = 1814, LH = 786;
export function logoSVG(sub = 'STUCK IN THE GAS STATION') {
  const w = W, h = Math.round(W * LH / LW), y = Math.round((H - h) / 2);
  return `<svg class="logo" viewBox="0 0 ${W} ${H}" role="img" aria-label="Zombee: ${sub}">
  <image href="${IMG('fx/logo_ink')}" x="0" y="${y}" width="${w}" height="${h}"/>
</svg>`;
}
