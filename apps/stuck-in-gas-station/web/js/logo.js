// Zombee title logo: Jessica's painted backing (wooden plate, zombie bee, hanging rusty banner) with the
// lettering drawn on top in SVG, so it stays sharp at any size.
// PLACEHOLDER LETTERING: "ZOMBEE" and the subtitle are set in Bangers until Jessica sends her hand lettering.
// To swap it in, drop her lettering into the backing art (or add an <image> here) and remove the two <text> groups.
import { IMG } from './util.js';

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
  </defs>
  <image href="${IMG('fx/logo_backing')}" x="0" y="0" width="${W}" height="${H}"/>
  <g font-family="Bangers, Impact, sans-serif" font-size="400" text-anchor="middle" stroke-linejoin="round">
    <text x="1032" y="842" textLength="1180" lengthAdjust="spacingAndGlyphs" fill="#120a14" stroke="#120a14" stroke-width="44" transform="translate(0 14)">ZOMBEE</text>
    <text x="1032" y="842" textLength="1180" lengthAdjust="spacingAndGlyphs" fill="#120a14" stroke="#120a14" stroke-width="22">ZOMBEE</text>
    <text x="1032" y="842" textLength="1180" lengthAdjust="spacingAndGlyphs" fill="url(#${id}g)">ZOMBEE</text>
    <text x="1032" y="842" textLength="1180" lengthAdjust="spacingAndGlyphs" fill="none" stroke="#fff8c8" stroke-opacity=".7" stroke-width="5" transform="translate(-5 -6)">ZOMBEE</text>
  </g>
  <g font-family="Bangers, Impact, sans-serif" font-size="128" text-anchor="middle">
    <text x="1031" y="1262" textLength="870" lengthAdjust="spacingAndGlyphs" fill="#fff0c0" fill-opacity=".35" transform="translate(3 4)">${sub}</text>
    <text x="1031" y="1262" textLength="870" lengthAdjust="spacingAndGlyphs" fill="#2a1406">${sub}</text>
  </g>
</svg>`;
}
