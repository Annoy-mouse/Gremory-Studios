"""Backyard scene SVGs, drawn in the symbol art's style: thick dark-brown outlines, gold trim, glossy highlights.

Writes three files into the folder given on the command line:
  backyard.svg  sky, moon, hills, fence, snowy ground (no dog house, no tree)
  doghouse.svg  the dog house on its own
  tree.svg      the Christmas tree with unlit bulbs (the game lights them in code)
and returns the bulb positions in tree.svg coordinates (tree_lights.json).
"""
import json
import os
import sys

INK = '#2A1810'   # the outline colour of the symbol art
DEFS = """<defs>
  <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1236"/><stop offset="0.55" stop-color="#1f2a6e"/><stop offset="1" stop-color="#4b3a8c"/></linearGradient>
  <radialGradient id="moonglow"><stop offset="0" stop-color="#fff6d8" stop-opacity="0.5"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></radialGradient>
  <radialGradient id="moon" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#fffbe8"/><stop offset="1" stop-color="#f3d98a"/></radialGradient>
  <linearGradient id="snow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#cfdcf5"/></linearGradient>
  <linearGradient id="hillfar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8fa3dc"/><stop offset="1" stop-color="#6c7fc0"/></linearGradient>
  <linearGradient id="hillnear" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d6e1fa"/><stop offset="1" stop-color="#a9bbe8"/></linearGradient>
  <linearGradient id="wood" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#b9773f"/><stop offset="1" stop-color="#8a5229"/></linearGradient>
  <linearGradient id="red" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ef3346"/><stop offset="1" stop-color="#b3132a"/></linearGradient>
  <linearGradient id="roof" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9c1b2c"/><stop offset="1" stop-color="#6e0f1d"/></linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd768"/><stop offset="1" stop-color="#e3a128"/></linearGradient>
  <radialGradient id="door" cx="50%" cy="80%" r="80%"><stop offset="0" stop-color="#ffcf6b"/><stop offset="1" stop-color="#a8461a"/></radialGradient>
  <linearGradient id="pine" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2e9a55"/><stop offset="1" stop-color="#155c32"/></linearGradient>
</defs>"""


def rand(seed):
    state = [seed]

    def r():
        state[0] = (state[0] * 16807) % 2147483647
        return (state[0] - 1) / 2147483646

    return r


def flake(x, y, size, opacity, colour='#e8eeff'):
    """The snowflake used on the symbol frames: six arms with two pairs of branches."""
    arms = []
    for i in range(6):
        arms.append(f'<g transform="rotate({i * 60})"><path d="M0 0 V{-size}"/><path d="M0 {-size * 0.45} l{-size * 0.22} {-size * 0.2} M0 {-size * 0.45} l{size * 0.22} {-size * 0.2}"/>'
                    f'<path d="M0 {-size * 0.72} l{-size * 0.16} {-size * 0.15} M0 {-size * 0.72} l{size * 0.16} {-size * 0.15}"/></g>')
    return (f'<g transform="translate({x:.1f} {y:.1f})" stroke="{colour}" stroke-width="{max(2.5, size * 0.16):.1f}" stroke-linecap="round" '
            f'fill="none" opacity="{opacity:.2f}">{"".join(arms)}</g>')


def backyard():
    r = rand(5)
    stars = ''.join(f'<circle cx="{r() * 1600:.1f}" cy="{150 + r() * 330:.1f}" r="{1 + r() * 2:.2f}" fill="#fff4cc" opacity="{0.45 + r() * 0.5:.2f}"/>' for _ in range(55))
    flakes = ''.join(flake(r() * 1600, 150 + r() * 420, 10 + r() * 22, 0.18 + r() * 0.2) for _ in range(22))
    posts = ''.join(f'<path d="M{i * 104 + 10} 712 V588 L{i * 104 + 32} 562 L{i * 104 + 54} 588 V712 Z"/>' for i in range(16))
    caps = ''.join(f'<path d="M{i * 104 + 6} 590 Q{i * 104 + 10} 562 {i * 104 + 32} 556 Q{i * 104 + 54} 562 {i * 104 + 58} 590 Q{i * 104 + 32} 600 {i * 104 + 6} 590 Z"/>' for i in range(16))
    shines = ''.join(f'<path d="M{i * 104 + 18} 700 V600"/>' for i in range(16))
    pines = ''
    for x, h in ((80, 210), (190, 160), (1420, 190), (1530, 240), (650, 120), (980, 140)):
        pines += (f'<path d="M{x} {660 - h} L{x + h * 0.32} {660 - h * 0.45} H{x + h * 0.16} L{x + h * 0.42} 660 H{x - h * 0.42} '
                  f'L{x - h * 0.16} {660 - h * 0.45} H{x - h * 0.32} Z"/>')
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" width="1600" height="900">{DEFS}
<rect width="1600" height="900" fill="url(#sky)"/>{stars}{flakes}
<circle cx="260" cy="230" r="170" fill="url(#moonglow)"/>
<circle cx="260" cy="230" r="66" fill="url(#moon)" stroke="{INK}" stroke-width="8"/>
<circle cx="238" cy="212" r="11" fill="#ead08a"/><circle cx="286" cy="252" r="15" fill="#ead08a"/><circle cx="292" cy="206" r="7" fill="#ead08a"/>
<path d="M222 190 Q232 178 248 176" stroke="#fff" stroke-width="7" stroke-linecap="round" fill="none" opacity="0.8"/>
<path d="M0 640 Q 250 560 520 615 T 1050 595 T 1600 605 V 900 H 0 Z" fill="url(#hillfar)" stroke="{INK}" stroke-width="7" stroke-linejoin="round"/>
<g fill="#4f6aa8" stroke="{INK}" stroke-width="6" stroke-linejoin="round">{pines}</g>
<path d="M0 690 Q 300 625 640 676 T 1250 655 T 1600 675 V 900 H 0 Z" fill="url(#hillnear)" stroke="{INK}" stroke-width="7" stroke-linejoin="round"/>
<g fill="url(#wood)" stroke="{INK}" stroke-width="7" stroke-linejoin="round">{posts}
<rect x="-10" y="616" width="1620" height="20" rx="6"/><rect x="-10" y="666" width="1620" height="20" rx="6"/></g>
<g stroke="#e0a066" stroke-width="5" stroke-linecap="round" opacity="0.6">{shines}</g>
<g fill="#ffffff" stroke="{INK}" stroke-width="5" stroke-linejoin="round">{caps}</g>
<path d="M-10 728 Q 400 686 800 722 T 1610 712 V 910 H -10 Z" fill="url(#snow)" stroke="{INK}" stroke-width="8" stroke-linejoin="round"/>
<path d="M60 744 Q 400 712 760 738" stroke="#fff" stroke-width="9" stroke-linecap="round" fill="none"/>
<path d="M-10 846 Q 300 806 620 840 T 1200 834 T 1610 824 V 910 H -10 Z" fill="#ffffff" stroke="#b7c6ea" stroke-width="5"/>
</svg>"""


def doghouse():
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="215 425 420 360" width="420" height="360">{DEFS}
<g stroke="{INK}" stroke-width="9" stroke-linejoin="round" stroke-linecap="round">
<rect x="270" y="560" width="300" height="208" rx="10" fill="url(#red)"/>
<path d="M286 580 V748" stroke="#ff7b88" stroke-width="7" opacity="0.7"/>
<path d="M 245 578 L 420 444 L 595 578 Z" fill="url(#roof)"/>
<path d="M 238 584 Q 300 552 330 570 Q 380 532 420 550 Q 470 530 520 564 Q 570 550 602 584 L 420 440 Z" fill="#ffffff"/>
<path d="M 268 570 L 420 456" stroke="#ffffff" stroke-width="6" opacity="0.8"/>
<path d="M 358 768 V 684 A 62 62 0 0 1 482 684 V 768 Z" fill="url(#door)"/>
<path d="M 354 690 A 66 66 0 0 1 486 690" fill="none" stroke="url(#gold)" stroke-width="10"/>
<g transform="translate(420 612)" fill="url(#gold)" stroke-width="6"><path d="M-50 -24 a14 14 0 1 0 0 24 a14 14 0 1 0 0 24 h100 a14 14 0 1 0 0 -24 a14 14 0 1 0 0 -24 Z" transform="translate(0 -12)"/></g>
<circle cx="420" cy="506" r="24" fill="none" stroke="{INK}" stroke-width="20"/>
<circle cx="420" cy="506" r="24" fill="none" stroke="#2e9a55" stroke-width="10"/>
<circle cx="420" cy="530" r="9" fill="#ef3346" stroke-width="5"/>
</g></svg>"""


def tree():
    """Three tiers like the Scatter symbol's tree: green with a gold rim, a scalloped hem, garlands of bulbs."""
    cx = 1180
    tiers = [(372, 528, 100), (452, 648, 152), (552, 770, 198)]   # top, bottom, half-width at the hem
    colours = ['#ff4d4d', '#ffd23f', '#4dc3ff', '#7dff7a', '#ff8af0']

    def tier_path(top, bottom, half, inset=0.0):
        h = half - inset
        n = max(3, round(h * 2 / 62))
        w = h * 2 / n
        d = f'M{cx - 18 + inset * 0.3:.1f} {top + 14 + inset:.1f} Q{cx} {top - 4 + inset:.1f} {cx + 18 - inset * 0.3:.1f} {top + 14 + inset:.1f} '
        d += f'L{cx + h:.1f} {bottom - 16 - inset * 0.4:.1f} Q{cx + h + 8:.1f} {bottom - inset * 0.4:.1f} {cx + h - 4:.1f} {bottom + 4 - inset * 0.4:.1f} '
        for k in range(n):
            x_end = cx + h - (k + 1) * w
            d += f'Q{x_end + w / 2:.1f} {bottom + 22 - inset * 0.4:.1f} {x_end:.1f} {bottom + 4 - inset * 0.4:.1f} '
        d += f'Q{cx - h - 8:.1f} {bottom - inset * 0.4:.1f} {cx - h:.1f} {bottom - 16 - inset * 0.4:.1f} Z'
        return d

    body, garlands, lights = '', '', []
    for i, (top, bottom, half) in enumerate(tiers):
        body += f'<path d="{tier_path(top, bottom, half)}" fill="url(#gold)" stroke="{INK}" stroke-width="10" stroke-linejoin="round"/>'
        body += f'<path d="{tier_path(top, bottom, half, 9)}" fill="url(#pine)"/>'
        body += f'<path d="M{cx - 24} {top + 40} L{cx - half * 0.62:.1f} {bottom - 20}" stroke="#7fd39a" stroke-width="12" stroke-linecap="round" opacity="0.45"/>'
        # one garland per tier, sagging from left to right; bulbs evenly along it
        y0, x0, x1 = bottom - 58, cx - half * 0.72, cx + half * 0.72
        sag = 26
        garlands += f'<path d="M{x0:.1f} {y0 - 16:.1f} Q{cx:.1f} {y0 + sag * 2 - 16:.1f} {x1:.1f} {y0 - 30:.1f}" fill="none" stroke="#f2b632" stroke-width="7" stroke-dasharray="1 13" stroke-linecap="round"/>'
        count = (5, 8, 11)[i]
        for k in range(count):
            t = (k + 0.5) / count
            x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t ** 2 * x1
            y = (1 - t) ** 2 * (y0 - 16) + 2 * (1 - t) * t * (y0 + sag * 2 - 16) + t ** 2 * (y0 - 30) + 10
            lights.append((x, y, colours[len(lights) % len(colours)]))
    bulbs = ''.join(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="10" fill="{c}" opacity="0.6" stroke="{INK}" stroke-width="4"/>'
                    f'<circle cx="{x - 3:.1f}" cy="{y - 3:.1f}" r="3" fill="#fff" opacity="0.7"/>' for x, y, c in lights)
    star = ('M1180 296 l17 34 l37 5 l-27 26 l7 37 l-34 -18 l-34 18 l7 -37 l-27 -26 l37 -5 Z')
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="960 290 440 545" width="440" height="545">{DEFS}
<rect x="1156" y="760" width="48" height="58" rx="6" fill="url(#wood)" stroke="{INK}" stroke-width="9"/>
{body}{garlands}{bulbs}
<path d="{star}" fill="url(#gold)" stroke="{INK}" stroke-width="9" stroke-linejoin="round"/>
<path d="M1180 318 l7 15 l16 2 l-12 11 l3 16 l-14 -8 l-14 8 l3 -16 l-12 -11 l16 -2 Z" fill="#fff3c4"/>
<g stroke="{INK}" stroke-width="7" stroke-linejoin="round">
<rect x="1014" y="756" width="88" height="66" rx="8" fill="url(#red)"/><rect x="1050" y="756" width="16" height="66" fill="url(#gold)"/>
<rect x="1252" y="738" width="104" height="84" rx="8" fill="#2e9a55"/><rect x="1296" y="738" width="16" height="84" fill="url(#gold)"/><rect x="1252" y="772" width="104" height="16" fill="url(#gold)"/>
</g></svg>"""
    pos = [{'x': round(x - 960, 1), 'y': round(y - 290, 1), 'color': c} for x, y, c in lights]
    pos.append({'x': 220, 'y': 52, 'color': '#ffe28a', 'star': True})
    return svg, pos


if __name__ == '__main__':
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    open(os.path.join(out, 'backyard.svg'), 'w').write(backyard())
    open(os.path.join(out, 'doghouse.svg'), 'w').write(doghouse())
    svg, pos = tree()
    open(os.path.join(out, 'tree.svg'), 'w').write(svg)
    json.dump(pos, open(os.path.join(out, 'tree_lights.json'), 'w'), indent=1)
