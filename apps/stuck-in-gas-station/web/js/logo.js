// Zombee title logo, drawn in SVG so it stays sharp at any size.
// PLACEHOLDER: a stand-in for Jessica's hand-lettered logo. Swap in her artwork by replacing logoSVG()
// with an <img> of her lettering (or the SVG she exports); nothing else depends on its insides.
let n = 0;
export function logoSVG(sub = 'STUCK IN: THE GAS STATION') {
  const id = `lg${++n}`;
  // Ooze drips hanging off the word: [x, length, width]
  const drips = [[236, 30, 18], [352, 18, 13], [470, 34, 20], [592, 16, 13], [702, 28, 17], [772, 14, 12]];
  const dripPaths = drips.map(([x, l, w], i) =>
    `<path class="drip" style="animation-delay:${(i * 0.7) % 3.1}s" d="M${x - w / 2} 186 v${l} a${w / 2} ${w / 2} 0 0 0 ${w} 0 V186 Z"/>`).join('');
  return `<svg class="logo" viewBox="0 0 1000 300" role="img" aria-label="Zombee: ${sub}">
  <defs>
    <linearGradient id="${id}g" gradientUnits="userSpaceOnUse" x1="0" y1="70" x2="0" y2="206">
      <stop offset="0" stop-color="#fff3a0"/><stop offset=".45" stop-color="#ffd84a"/><stop offset=".75" stop-color="#ffab1f"/><stop offset="1" stop-color="#e2700c"/>
    </linearGradient>
    <linearGradient id="${id}o" gradientUnits="userSpaceOnUse" x1="0" y1="190" x2="0" y2="290"><stop offset="0" stop-color="#c8ff5a"/><stop offset="1" stop-color="#5cc21a"/></linearGradient>
  </defs>
  <g font-family="Bangers, Impact, sans-serif" font-size="200" text-anchor="middle" letter-spacing="8" stroke-linejoin="round">
    <text x="500" y="206" fill="#120a14" stroke="#120a14" stroke-width="34" transform="translate(0 10)">ZOMBEE</text>
    <text x="500" y="206" fill="#120a14" stroke="#120a14" stroke-width="16">ZOMBEE</text>
  </g>
  <g class="drips" fill="url(#${id}o)" stroke="#120a14" stroke-width="6">${dripPaths}</g>
  <g font-family="Bangers, Impact, sans-serif" font-size="200" text-anchor="middle" letter-spacing="8">
    <text x="500" y="206" fill="url(#${id}g)">ZOMBEE</text>
    <text x="500" y="206" fill="none" stroke="#fff8c8" stroke-opacity=".7" stroke-width="3" transform="translate(-3 -4)">ZOMBEE</text>
  </g>
  <g class="lbee" transform="translate(880 70)">
    <ellipse class="wing" cx="-6" cy="-20" rx="16" ry="24" fill="#e9fbff" fill-opacity=".8" stroke="#120a14" stroke-width="4"/>
    <ellipse cx="0" cy="0" rx="30" ry="20" fill="#ffd84a" stroke="#120a14" stroke-width="5"/>
    <path d="M-8 -18 v36 M8 -18 v36" stroke="#120a14" stroke-width="8"/>
    <circle cx="27" cy="-4" r="11" fill="#a6ff3a" stroke="#120a14" stroke-width="4"/><circle cx="30" cy="-6" r="3" fill="#120a14"/>
  </g>
  <g transform="translate(500 262)">
    <rect x="-330" y="-30" width="660" height="56" rx="10" fill="#120a14" transform="skewX(-8)"/>
    <rect x="-322" y="-24" width="644" height="44" rx="7" fill="#2b1840" stroke="#a6ff3a" stroke-width="3" transform="skewX(-8)"/>
    <text y="12" font-family="Bangers, Impact, sans-serif" font-size="38" letter-spacing="3" text-anchor="middle" fill="#a6ff3a">${sub}</text>
  </g>
</svg>`;
}
