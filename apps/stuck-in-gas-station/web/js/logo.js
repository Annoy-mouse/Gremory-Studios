// Zombee title logo: Jessica's painted backing (wooden plate, zombie bee, hanging rusty banner) with the
// lettering on top: "ZOMBEE" in her detailed letters (js/bmfont.js), the subtitle in Bangers on the banner.
import { IMG } from './util.js';
import { bmSVG } from './bmfont.js';

// Coordinates are in the trimmed backing's own pixels (assets/img/fx/logo_backing, 1987 x 1358 master).
const W = 1987, H = 1358;
let n = 0;
export function logoSVG(sub = 'STUCK IN: THE GAS STATION') {
  const id = `lg${++n}`;
  return `<svg class="logo" viewBox="0 0 ${W} ${H}" role="img" aria-label="Zombee: ${sub}">
  <defs>
    <linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="545" x2="0" y2="845">
      <stop offset="0" stop-color="#fff3a0"/><stop offset=".45" stop-color="#ffd84a"/><stop offset=".75" stop-color="#ffab1f"/><stop offset="1" stop-color="#e2700c"/>
    </linearGradient>
    <filter id="${id}s" x="-10%" y="-15%" width="120%" height="140%">
      <feMorphology in="SourceAlpha" operator="dilate" radius="9" result="d"/>
      <feGaussianBlur in="d" stdDeviation="5"/><feOffset dy="12" result="b"/>
      <feFlood flood-color="#120a14" flood-opacity=".92"/><feComposite in2="b" operator="in"/>
      <feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
  </defs>
  <image href="${IMG('fx/logo_backing')}" x="0" y="0" width="${W}" height="${H}"/>
  <g filter="url(#${id}s)">${bmSVG('ZOMBEE', 'detailed', 1040, 850, 300, 1480)}</g>
  <g font-family="Bangers, Impact, sans-serif" font-size="128" text-anchor="middle">
    <text x="1031" y="1262" textLength="870" lengthAdjust="spacingAndGlyphs" fill="#fff0c0" fill-opacity=".35" transform="translate(3 4)">${sub}</text>
    <text x="1031" y="1262" textLength="870" lengthAdjust="spacingAndGlyphs" fill="#2a1406">${sub}</text>
  </g>
</svg>`;
}
