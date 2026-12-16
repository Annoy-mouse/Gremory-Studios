"""Draws the SVG art for Stuck In: The Gas Station.

    python3 art/svg/make_art.py        (needs fontTools: pip install fonttools)

Writes art/svg/{symbols,cards,ui,scenes}/*.svg. Style: hand-drawn comic ink (a
noise displacement filter wobbles every line), bold dark outlines, bright neon
rims and effects on a night palette. Lettering is baked into outlines from
Bangers (art/fonts, SIL OFL) so the files don't depend on installed fonts.
Approval rules (READMEART.md): zombees grotesque-comic, never cute; every human
clearly adult; no real brands, logos or text other than our own.
"""
import math
import os
import random

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
FONT = TTFont(os.path.join(HERE, "..", "fonts", "Bangers.ttf"))

INK = "#160f1f"
ZG = "#9dff3a"        # zombee blight green
AMBER = "#ffb320"
WAX_D = "#d97b00"
NIGHT = "#0d1030"


# ---------------------------------------------------------------- primitives
def _a(kw):
    return " ".join(f'{k.rstrip("_").replace("_", "-")}="{v}"' for k, v in kw.items() if v is not None)


def P(d, fill="none", sw=10, stroke=INK, **kw):
    return (f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" '
            f'stroke-linejoin="round" stroke-linecap="round" {_a(kw)}/>')


def C(cx, cy, r, fill, sw=10, stroke=INK, **kw):
    return f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{r:.1f}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" {_a(kw)}/>'


def E(cx, cy, rx, ry, fill, sw=10, stroke=INK, **kw):
    return (f'<ellipse cx="{cx:.1f}" cy="{cy:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" fill="{fill}" '
            f'stroke="{stroke}" stroke-width="{sw}" {_a(kw)}/>')


def R(x, y, w, h, fill, rx=0, sw=10, stroke=INK, **kw):
    return (f'<rect x="{x:.1f}" y="{y:.1f}" width="{w:.1f}" height="{h:.1f}" rx="{rx}" fill="{fill}" '
            f'stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" {_a(kw)}/>')


def G(body, t=None, **kw):
    tr = f' transform="{t}"' if t else ""
    return f"<g{tr} {_a(kw)}>{''.join(body) if isinstance(body, list) else body}</g>"


def line2(d, color, w, ink=8):
    """A coloured stroke with an ink outline (for bars, handles, drips)."""
    return P(d, stroke=INK, sw=w + 2 * ink) + P(d, stroke=color, sw=w)


def poly(pts):
    return "M" + " L".join(f"{x:.1f},{y:.1f}" for x, y in pts) + " Z"


def star(cx, cy, r1, r2, n=5, rot=-90):
    pts = []
    for i in range(n * 2):
        r = r1 if i % 2 == 0 else r2
        a = math.radians(rot + i * 180 / n)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return poly(pts)


def burst(cx, cy, r1, r2, n, seed):
    rnd = random.Random(seed)
    pts = []
    for i in range(n * 2):
        r = (r1 if i % 2 == 0 else r2) * rnd.uniform(0.85, 1.12)
        a = 2 * math.pi * i / (n * 2) + rnd.uniform(-0.05, 0.05)
        pts.append((cx + r * math.cos(a), cy + r * math.sin(a)))
    return poly(pts)


def text(s, x, y, size, fill="#fff", sw=10, stroke=INK, anchor="middle", spacing=0.0, skew=-8, **kw):
    """Lettering as outlines (Bangers), ink stroke painted under the fill."""
    gs = FONT.getGlyphSet()
    cmap = FONT.getBestCmap()
    hmtx = FONT["hmtx"]
    k = size / FONT["head"].unitsPerEm
    names = [cmap.get(ord(c), "space") for c in s]
    width = sum(hmtx[n][0] for n in names) * k + spacing * (len(s) - 1)
    cur = x - width / 2 if anchor == "middle" else (x - width if anchor == "end" else x)
    pen = SVGPathPen(gs)
    sk = math.tan(math.radians(skew))
    for n in names:
        # baseline at y; skewed for a comic slant
        gs[n].draw(TransformPen(pen, (k, 0, -sk * k, -k, cur, y)))
        cur += hmtx[n][0] * k + spacing
    d = pen.getCommands()
    return (f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linejoin="round" '
            f'paint-order="stroke" {_a(kw)}/>')


# ---------------------------------------------------------------- shared defs
def defs(rim="#ff3df0", seed=3, wob=4.0, rimw=6, extra=""):
    return f"""<defs>
<filter id="hand" x="-25%" y="-25%" width="150%" height="150%" color-interpolation-filters="sRGB">
  <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="2" seed="{seed}" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="{wob}" xChannelSelector="R" yChannelSelector="G" result="w"/>
  <feMorphology in="w" operator="dilate" radius="{rimw}" result="d"/>
  <feMorphology in="w" operator="dilate" radius="{rimw + 3}" result="d2"/>
  <feFlood flood-color="{rim}"/><feComposite in2="d" operator="in" result="rim"/>
  <feFlood flood-color="{INK}"/><feComposite in2="d2" operator="in" result="outer"/>
  <feGaussianBlur in="rim" stdDeviation="{rimw * 2.2}" result="g"/>
  <feMerge><feMergeNode in="g"/><feMergeNode in="outer"/><feMergeNode in="rim"/><feMergeNode in="w"/></feMerge>
</filter>
<filter id="wob" x="-5%" y="-5%" width="110%" height="110%">
  <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="2" seed="{seed}" result="n"/>
  <feDisplacementMap in="SourceGraphic" in2="n" scale="{wob}" xChannelSelector="R" yChannelSelector="G"/>
</filter>
<filter id="neon" filterUnits="userSpaceOnUse" x="-3000" y="-3000" width="9000" height="9000">
  <feGaussianBlur in="SourceGraphic" stdDeviation="6" result="b1"/>
  <feGaussianBlur in="SourceGraphic" stdDeviation="16" result="b2"/>
  <feMerge><feMergeNode in="b2"/><feMergeNode in="b1"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
<filter id="soft"><feGaussianBlur stdDeviation="18"/></filter>
<pattern id="dots" width="11" height="11" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
  <circle cx="5.5" cy="5.5" r="2.4" fill="{INK}" fill-opacity=".32"/></pattern>
<pattern id="dotsL" width="12" height="12" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
  <circle cx="6" cy="6" r="2.2" fill="#fff" fill-opacity=".35"/></pattern>
<pattern id="hex" width="36" height="62.35" patternUnits="userSpaceOnUse">
  <path d="M18,0 L36,10.4 L36,31.2 L18,41.6 L0,31.2 L0,10.4 Z M18,41.6 L18,62.35" fill="none" stroke="{WAX_D}" stroke-width="3.5"/>
  <path d="M0,31.2 L0,62.35 M36,31.2 L36,62.35" fill="none" stroke="{WAX_D}" stroke-width="3.5"/></pattern>
<pattern id="mesh" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
  <path d="M0,0 L9,0 M0,0 L0,9" stroke="#1a1a22" stroke-width="1.6" stroke-opacity=".55"/></pattern>
{extra}
</defs>"""


def svg(w, h, body, d):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">'
            f"{d}{''.join(body) if isinstance(body, list) else body}</svg>\n")


# ---------------------------------------------------------------- zombee
def zombee(x, y, s=1.0, rot=0, flip=False, sw=6, eye=ZG):
    """A grotesque zombee facing right, about 150 x 110 at s=1. Slit eyes, torn wings,
    cracked carapace, mandibles and blight drool: never round eyes or a smile."""
    b = [
        # torn wings
        P("M-6,-14 C-20,-62 -58,-72 -64,-46 L-50,-42 L-60,-30 L-46,-26 C-34,-16 -20,-12 -6,-14Z",
          fill="#c7d6b8", sw=sw, fill_opacity=".9"),
        P("M4,-16 C2,-62 30,-78 44,-58 L32,-52 L42,-42 L30,-36 C24,-26 14,-18 4,-16Z",
          fill="#aebf9e", sw=sw, fill_opacity=".9"),
    ]
    for lx in (-12, 2, 16):
        b.append(P(f"M{lx},12 L{lx - 10},32 L{lx - 3},44", sw=sw))
    b += [
        P("M-6,-10 C-30,-24 -66,-16 -74,4 C-78,22 -52,36 -18,24 C-6,18 0,6 -6,-10Z", fill="#3a2c14", sw=sw),
        P("M-30,-17 C-39,0 -37,15 -30,27", stroke="#c6e03a", sw=sw * 1.7),
        P("M-53,-13 C-61,2 -59,17 -51,27", stroke="#c6e03a", sw=sw * 1.7),
        P("M-40,-4 L-44,6 L-38,10", stroke=INK, sw=sw * 0.5),
        P("M-74,4 L-94,9 L-74,15", fill=INK, sw=sw * 0.8),
        C(3, 0, 17, "#2a1f10", sw),
        P("M16,-15 C36,-26 56,-12 56,4 C56,21 39,27 22,21 C11,15 9,-7 16,-15Z", fill="#6a5628", sw=sw),
        P("M27,-20 L33,-9 L27,-1 L31,6", sw=sw * 0.55),
        P("M44,-14 L41,-6", sw=sw * 0.55),
        P("M31,-7 L52,-3 L35,4Z", fill=eye, sw=sw * 0.55),
        P("M29,-12 L54,-6", sw=sw * 1.1),
        P("M38,15 L43,29 L47,18 L52,28 L55,13", fill="#e8e0c0", sw=sw * 0.8),
        P("M47,26 C47,36 45,40 47,48", stroke=ZG, sw=sw * 1.1),
        C(47, 51, 4.5, ZG, sw * 0.5),
        P("M27,-21 L19,-42 L31,-52", sw=sw),
        P("M41,-20 L49,-40 L41,-50", sw=sw),
    ]
    fx = -1 if flip else 1
    return G(b, f"translate({x:.1f},{y:.1f}) rotate({rot:.1f}) scale({s * fx:.3f},{s:.3f})")


def swarm_cloud(cx, cy, rx, ry, n, seed, smin=0.12, smax=0.32, color="#07060c", eyes=True):
    """A distant swarm: dark specks with green eye glints."""
    rnd = random.Random(seed)
    out = [G([E(cx, cy, rx * 0.8, ry * 0.75, "#0a0a12", 0, stroke="none", opacity=".55"),
              E(cx, cy, rx * 0.5, ry * 0.45, ZG, 0, stroke="none", opacity=".08")], None, filter="url(#soft)")]
    for _ in range(n):
        a = rnd.uniform(0, 2 * math.pi)
        r = math.sqrt(rnd.random())
        x, y = cx + r * rx * math.cos(a), cy + r * ry * math.sin(a)
        s = rnd.uniform(smin, smax) * 40
        out.append(E(x, y, s, s * 0.6, color, sw=0, stroke="none"))
        if s > 9:
            out.append(P(f"M{x - s * 0.3:.1f},{y - s * 0.4:.1f} l{-s * 0.6:.1f},{-s * 0.9:.1f} "
                     f"M{x + s * 0.2:.1f},{y - s * 0.4:.1f} l{s * 0.5:.1f},{-s * 0.9:.1f}",
                     stroke="#8a9a80", sw=max(0.8, s * 0.12), opacity=".5"))
        if eyes and rnd.random() < 0.6:
            out.append(C(x + s * 0.5, y - s * 0.1, max(1.3, s * 0.18), ZG, sw=0, stroke="none"))
    return "".join(out)


# ---------------------------------------------------------------- symbols (512 x 512)
def sym_H1():
    """Fuel Can: battered red jerrycan, rag in the spout, blight dripping."""
    body = [
        line2("M168,160 L168,112 Q168,96 184,96 L292,96 Q308,96 308,112 L308,160", "#d8202a", 16, 9),
        line2("M224,160 L224,110 M252,160 L252,110", "#d8202a", 10, 7),
        R(128, 150, 248, 310, "#e8262c", rx=34),
        P("M300,150 L345,150 Q376,150 376,184 L376,426 Q376,460 345,460 L300,460Z", fill="url(#dots)", sw=0, stroke="none"),
        R(150, 176, 204, 258, "none", rx=20, sw=8, stroke="#9c1018"),
        P("M166,196 L338,414 M338,196 L166,414", stroke="#9c1018", sw=16),
        P("M166,190 L338,408 M338,190 L166,408", stroke="#ff6a5c", sw=5, opacity=".9"),
        P("M146,190 L146,400", stroke="#ffd0c8", sw=8, opacity=".9"),
        P("M196,350 q22,-14 44,0 M286,236 q16,-12 32,0", sw=6),
        # spout + rag
        G([R(-24, -40, 48, 70, "#c9d2da", rx=8), R(-30, -52, 60, 18, "#8a96a3", rx=5),
           P("M-6,-52 C-30,-90 -4,-110 -26,-150 C0,-130 24,-128 30,-100 C34,-80 14,-70 8,-52Z", fill="#f6ebd0", sw=8),
           P("M-14,-90 C-6,-100 6,-104 18,-102 M-18,-120 C-8,-122 2,-118 10,-112", stroke="#d33", sw=6)],
          "translate(330,150) rotate(34) scale(0.85)"),
        # blight drip
        line2("M150,176 C160,214 138,252 152,296 C158,318 144,332 150,352", ZG, 12, 7),
        C(150, 368, 10, ZG, 6),
        line2("M212,150 C216,170 206,182 212,200", ZG, 9, 6),
    ]
    return G(body, "rotate(-6 256 290)")


def sym_H2():
    """Crowbar: chipped orange and steel, wax on the claw, motion lines."""
    bar = "M132,438 L330,176 Q356,134 336,104 Q318,84 290,98"
    return G([
        P("M86,330 Q120,300 150,260 M70,280 Q104,250 128,214 M108,380 Q140,356 166,322", sw=8),
        P("M86,330 Q120,300 150,260 M70,280 Q104,250 128,214 M108,380 Q140,356 166,322", stroke="#fff", sw=3),
        P(bar, stroke=INK, sw=70), P(bar, stroke="#ff7a1a", sw=50),
        P("M132,438 L206,340", stroke="#b9c4ce", sw=50),
        P("M290,98 L270,84 M290,98 L276,118", stroke=INK, sw=44),
        P("M290,98 L272,86 M290,98 L278,114", stroke="#b9c4ce", sw=26),
        P("M146,412 L316,186 Q336,156 326,124", stroke="#ffd2a8", sw=9, opacity=".9"),
        P("M240,300 l14,-6 l-4,14z M276,254 l12,-4 l-2,12z M214,334 l10,-2 l-2,10z", fill="#b9c4ce", sw=4),
        P("M148,446 L118,456 L104,440", fill="#b9c4ce", sw=8),
        # wax smear on the claw
        P("M300,72 C330,60 372,72 376,104 C380,132 360,150 344,140 C350,160 330,172 320,154 "
          "C304,160 296,140 306,128 C286,118 284,86 300,72Z", fill=AMBER, sw=9),
        P("M300,72 C330,60 372,72 376,104 C380,132 360,150 344,140 C350,160 330,172 320,154 "
          "C304,160 296,140 306,128 C286,118 284,86 300,72Z", fill="url(#hex)", sw=0, stroke="none", opacity=".7"),
        P("M318,86 C332,80 350,84 358,96", stroke="#fff3c4", sw=6),
        line2("M352,148 C354,166 348,176 352,190", AMBER, 9, 6),
    ])


def sym_H3():
    """Flashlight: heavy yellow torch, beam cone, two zombees caught in it."""
    inner = [
        P("M124,-60 L330,-104 L330,104 L124,60Z", fill="#fff7a8", sw=0, stroke="none", opacity=".55"),
        P("M124,-34 L330,-52 L330,52 L124,34Z", fill="#ffffff", sw=0, stroke="none", opacity=".45"),
        P("M124,-60 L330,-104 M124,60 L330,104", stroke="#fff27a", sw=5, opacity=".8"),
        G(zombee(0, 0, 0.62, flip=True), "translate(262,-40) rotate(38)"),
        G(zombee(0, 0, 0.5, flip=True, eye="#d6ff5a"), "translate(300,48) rotate(48)"),
        R(-104, -36, 170, 72, "#ffd21a", rx=14),
        P("M-80,-36 L-80,36 M-62,-36 L-62,36 M-44,-36 L-44,36 M-26,-36 L-26,36", stroke="#c99a00", sw=7),
        R(-118, -30, 18, 60, "#3a3f4a", rx=6),
        P("M64,-38 L120,-64 L120,64 L64,38Z", fill="#ffd21a", sw=10),
        P("M64,8 L120,12 L120,64 L64,38Z", fill="url(#dots)", sw=0, stroke="none"),
        E(124, 0, 12, 64, "#fffbe0", sw=9),
        R(10, -50, 30, 16, "#ff3b3b", rx=5, sw=7),
        P("M-96,-24 L56,-24", stroke="#fff6b8", sw=7),
    ]
    return G(inner, "translate(140,372) rotate(-38)")


def skull_wings(cx, cy, s):
    return G([
        P("M-14,-6 C-50,-40 -92,-30 -96,-6 C-80,-4 -60,8 -40,6 C-30,4 -20,2 -14,-6Z", fill="#e6f4f1", sw=5),
        P("M14,-6 C50,-40 92,-30 96,-6 C80,-4 60,8 40,6 C30,4 20,2 14,-6Z", fill="#e6f4f1", sw=5),
        P("M-26,-10 C-26,-40 26,-40 26,-10 C26,4 18,8 16,14 L-16,14 C-18,8 -26,4 -26,-10Z", fill="#fff", sw=5),
        P("M-16,-14 l9,0 l-3,10z M7,-14 l9,0 l-6,10z", fill=INK, sw=2),
        P("M-12,14 L-12,24 L12,24 L12,14 M-4,14 L-4,24 M4,14 L4,24", fill="#fff", sw=4),
    ], f"translate({cx},{cy}) scale({s})")


def sym_H4():
    """Bug Spray: unbranded aerosol with a skull-and-wings hazard label, mid-spray."""
    return G([
        # spray cloud
        G([C(350, 116, 28, "#e6fffb", 6), C(386, 96, 32, "#e6fffb", 6), C(416, 128, 26, "#e6fffb", 6),
           C(430, 92, 20, "#e6fffb", 6), C(390, 138, 22, "#e6fffb", 6),
           C(368, 74, 6, "#2ef3e0", 3), C(440, 124, 5, "#2ef3e0", 3), C(404, 64, 4, "#2ef3e0", 3)], "rotate(-8 245 300)"),
        P("M318,124 L350,116", stroke="#2ef3e0", sw=8),
        # can
        P("M170,196 C170,160 210,150 245,150 C280,150 320,160 320,196 L320,428 C320,446 300,452 245,452 "
          "C190,452 170,446 170,428Z", fill="#19c9b8", sw=10),
        P("M276,196 C300,196 320,190 320,196 L320,428 C320,446 300,452 276,452Z", fill="url(#dots)", sw=0, stroke="none"),
        R(206, 110, 78, 46, "#f2f2f2", rx=10, sw=9),
        R(278, 116, 40, 18, "#1a1a22", rx=4, sw=6),
        P("M170,240 L320,240 L320,372 L170,372Z", fill="#fff8e0", sw=8),
        skull_wings(245, 300, 0.62),
        P("M182,210 L182,420", stroke="#bffff6", sw=8, opacity=".9"),
        P("M176,420 C200,432 290,432 314,420", sw=6),
        P("M200,392 q16,-10 32,0", sw=5),
    ], "rotate(8 245 300)")


def can(x, y, w, h, label, seed=0):
    lab_y, lab_h = y + h * 0.22, h * 0.56
    rnd = random.Random(seed)
    dx = rnd.uniform(0.3, 0.7) * w
    return "".join([
        R(x, y, w, h, "#cfd6dd", rx=10),
        R(x, lab_y, w, lab_h, label, rx=0, sw=8),
        R(x, lab_y + lab_h * 0.38, w, lab_h * 0.24, "#ffffff", sw=0, stroke="none", opacity=".85"),
        R(x + w * 0.72, lab_y, w * 0.28, lab_h, "url(#dots)", sw=0, stroke="none"),
        E(x + w / 2, y, w / 2, 14, "#e9edf1", sw=8),
        E(x + w / 2, y, w / 2 - 12, 7, "none", sw=4),
        P(f"M{x + 10},{y + 12} L{x + 10},{y + h - 12}", stroke="#fff", sw=6, opacity=".9"),
        P(f"M{x + dx - 18},{lab_y + lab_h * 0.75} q18,-12 36,0", sw=6),
    ])


def sym_L1():
    """Canned Food: three dented, unbranded tins with plain labels."""
    return G([can(108, 278, 140, 170, "#3d7bff", 1), can(264, 278, 140, 170, "#2ecc71", 2),
              can(186, 104, 140, 170, "#a64dff", 3)], "rotate(-3 256 280)")


def sym_L2():
    """Snacks: a crinkled chip bag and a candy bar with invented wrappers."""
    bag = ("M140,104 L160,90 L180,104 L200,90 L220,104 L240,90 L260,104 L280,90 L300,104 L320,90 L340,104 L360,90 "
           "C376,180 380,320 362,420 L342,434 L322,420 L302,434 L282,420 L262,434 L242,420 L222,434 L202,420 "
           "L182,434 L162,420 L142,434 C124,320 124,180 140,104Z")
    return G([
        P(bag, fill="#ff4fa3", sw=10),
        P("M150,190 C220,170 290,170 362,190 L366,252 C292,232 220,232 146,252Z", fill="#ffe14a", sw=7),
        P(star(256, 300, 52, 22), fill="#ffe14a", sw=7),
        P("M162,124 C150,220 150,330 164,404", stroke="#ffd0ea", sw=9),
        P("M300,130 C312,150 306,170 316,188 M220,370 C230,384 226,398 238,410", sw=5),
        P("M310,280 C330,300 360,300 368,280 L364,420 L330,420Z", fill="url(#dots)", sw=0, stroke="none"),
        G([R(-120, -40, 240, 80, "#2f6bff", rx=8),
           P("M-120,-40 L-150,-50 L-140,-20 L-152,0 L-140,20 L-150,50 L-120,40Z", fill="#d9e1ea", sw=8),
           P("M120,-40 L150,-50 L140,-20 L152,0 L140,20 L150,50 L120,40Z", fill="#d9e1ea", sw=8),
           P("M-60,-40 L-60,40 M60,-40 L60,40", stroke="#ffe14a", sw=10),
           P(star(0, 0, 26, 11), fill="#ffe14a", sw=6),
           P("M-110,-28 L110,-28", stroke="#9fc0ff", sw=6)],
          "translate(320,372) rotate(-14)"),
    ])


def battery(x, y, missing=False):
    if missing:
        return "".join([R(x - 6, y - 14, 62, 218, "#ffffff", rx=22, sw=5, stroke="#8a93a6", opacity=".6"),
                        P(f"M{x - 6},{y + 70} l18,-14 l10,18 l14,-16 l14,14 l12,-8", stroke="#8a93a6", sw=5)])
    return "".join([
        R(x - 6, y - 14, 62, 218, "#ffffff", rx=22, sw=5, stroke="#8a93a6", opacity=".55"),
        R(x + 15, y - 6, 20, 12, "#e0a64a", rx=3, sw=5),
        R(x, y + 4, 50, 182, "#232634", rx=10, sw=8),
        R(x, y + 4, 50, 54, "#b6ff4a", rx=8, sw=8),
        P(f"M{x + 25},{y + 18} L{x + 25},{y + 44} M{x + 12},{y + 31} L{x + 38},{y + 31}", stroke=INK, sw=7),
        P(f"M{x + 10},{y + 70} L{x + 10},{y + 176}", stroke="#8a90a8", sw=6),
    ])


def sym_L3():
    """Batteries: a blister pack with one missing, and a spark."""
    return G([
        R(100, 84, 312, 360, "#e9edf5", rx=22),
        R(100, 84, 312, 70, "#b6ff4a", rx=22),
        R(100, 130, 312, 24, "#b6ff4a", sw=0, stroke="none"),
        P("M100,154 L412,154", sw=8),
        E(256, 112, 30, 12, "#1a1a22", sw=6),
        battery(128, 200), battery(198, 200), battery(268, 200, missing=True), battery(338, 200),
        P("M300,214 L324,250 L304,256 L334,300 L312,304 L344,352", stroke=INK, sw=16),
        P("M300,214 L324,250 L304,256 L334,300 L312,304 L344,352", stroke="#ffe83a", sw=8),
        R(372, 150, 40, 290, "url(#dots)", sw=0, stroke="none"),
    ], "rotate(-4 256 264)")


def key(x, y, rot, color):
    return G([
        C(0, 0, 30, color, 9), C(0, 0, 9, "#1a1a22", 6),
        P("M0,28 L0,150 L18,150 L18,136 L8,136 L8,122 L22,122 L22,108 L8,108 L8,40", fill=color, sw=8),
        P("M-14,-14 A20,20 0 0 1 10,-22", stroke="#fff", sw=5),
    ], f"translate({x},{y}) rotate({rot})")


def sym_L4():
    """Keys: a ring of keys with a big plastic PUMP 4 fob."""
    return G([
        key(176, 196, 24, "#e3c24a"), key(206, 206, 6, "#c9d2da"), key(236, 200, -14, "#e3c24a"),
        P("M210,150 m-62,0 a62,62 0 1,0 124,0 a62,62 0 1,0 -124,0", stroke=INK, sw=26),
        P("M210,150 m-62,0 a62,62 0 1,0 124,0 a62,62 0 1,0 -124,0", stroke="#c9d2da", sw=12),
        G([P("M0,-20 L0,24", stroke=INK, sw=16), P("M0,-20 L0,24", stroke="#c9d2da", sw=6),
           R(-80, 20, 160, 190, "#9b5cff", rx=34),
           C(0, 44, 11, "#1a1a22", 6),
           R(20, 20, 60, 190, "url(#dots)", sw=0, stroke="none"),
           text("PUMP", 0, 120, 56, fill="#fff", sw=9, skew=-4),
           text("4", 0, 194, 76, fill="#ffe14a", sw=10, skew=-4)],
          "translate(330,190) rotate(-18)"),
    ])


def sym_W():
    """Beeswax Wild: amber honeycomb wax gumming two planks, WILD stamped, a blank
    multiplier badge on a nail (the game draws the number)."""
    plank = lambda rot, c: G([R(-200, -44, 400, 88, c, rx=6),
                              P("M-180,-18 C-100,-26 -20,-8 60,-20 C110,-26 150,-14 186,-20 M-170,16 C-60,8 40,26 180,12",
                                stroke="#6e3a12", sw=6),
                              C(-168, 0, 9, "#c9d2da", 5), C(168, 0, 9, "#c9d2da", 5)],
                             f"translate(256,250) rotate({rot})")
    wax = ("M142,196 C160,160 212,150 256,156 C312,150 364,164 372,206 C384,250 370,300 352,326 "
           "C340,344 326,330 318,352 C310,376 292,372 290,348 C276,356 246,360 226,348 C220,380 196,388 192,356 "
           "C176,350 150,336 144,306 C130,268 130,226 142,196Z")
    return "".join([
        plank(-24, "#b06a2e"), plank(24, "#c27a38"),
        P(wax, fill=AMBER, sw=11),
        P(wax, fill="url(#hex)", sw=0, stroke="none", opacity=".75"),
        P("M164,206 C180,182 220,174 252,176", stroke="#fff3c4", sw=9),
        line2("M318,352 C320,372 314,384 318,402", AMBER, 12, 7),
        line2("M192,356 C194,374 188,386 192,400", AMBER, 10, 7),
        text("WILD", 258, 290, 104, fill="#7a3200", sw=0, stroke="none", opacity=".9"),
        text("WILD", 254, 284, 104, fill="#fff1c8", sw=10, stroke="#7a3200"),
        # nail + blank badge
        C(372, 356, 10, "#c9d2da", 6),
        P("M372,356 L364,384 M372,356 L392,382", sw=5),
        C(380, 422, 48, "#ffe9b0", 10),
        C(380, 422, 36, "none", 5, stroke="#d99a2b"),
    ])


def sym_F():
    return G(_sym_F(), "translate(256,250) scale(1.16) translate(-256,-236)")


def _sym_F():
    """Blighted Bloom: wilted sunflower, blight veins, glowing pollen; blank face for the number."""
    petals = []
    cx, cy = 256, 214
    for i in range(14):
        a = i * 360 / 14
        droop = 18 if 40 < a < 140 else 0
        ln = 132 if 50 < a < 130 else 118
        petals.append(G([
            P(f"M0,-20 C28,-30 {ln - 30},-26 {ln},0 C{ln - 30},26 28,30 0,20Z", fill="#ffd21a", sw=8),
            P(f"M10,0 C40,-4 {ln - 40},6 {ln - 10},0", stroke="#5fae1e", sw=5),
            P(f"M{ln - 34},-12 C{ln - 20},-10 {ln - 8},-4 {ln},0 C{ln - 10},8 {ln - 24},12 {ln - 34},12Z",
              fill=ZG, sw=0, stroke="none", opacity=".7"),
        ], f"translate({cx},{cy}) rotate({a + droop})"))
    pollen = "".join(C(cx + 150 * math.cos(t), cy + 150 * math.sin(t) * 0.9, r, ZG, 3)
                     for t, r in [(-2.4, 7), (-1.2, 5), (-0.3, 8), (0.6, 5), (2.9, 6), (-1.9, 4), (3.6, 5)])
    return "".join([
        line2("M256,300 C250,350 266,384 256,440", "#4f8a1e", 18, 8),
        P("M258,372 C296,356 332,372 346,404 C312,414 278,400 258,372Z", fill="#4f8a1e", sw=8),
        P("M262,374 C296,378 322,390 340,402", stroke="#2f5a10", sw=5),
        C(310, 390, 7, "#7a5a1e", 0, stroke="none"), C(290, 382, 5, "#7a5a1e", 0, stroke="none"),
        G(petals, None, filter="url(#wob)"),
        C(cx, cy, 76, "#3a2410", 10),
        C(cx, cy, 62, "#4b3016", 0, stroke="none"),
        "".join(C(cx + 68 * math.cos(t / 3), cy + 68 * math.sin(t / 3), 4.5, "#c99a3a", 0, stroke="none") for t in range(19)),
        P("M206,184 C220,160 246,152 270,154", stroke="#8a6438", sw=6),
        G(pollen, None, filter="url(#neon)"),
    ])


def sym_S():
    """Emergency Broadcast: chunky countertop radio, red siren, static bursting out."""
    return "".join([
        # static
        P("M96,250 L60,232 L78,262 L36,256 L66,286 L30,298", stroke=INK, sw=16),
        P("M96,250 L60,232 L78,262 L36,256 L66,286 L30,298", stroke="#ffe83a", sw=7),
        P("M416,250 L452,232 L434,262 L476,256 L446,286 L482,298", stroke=INK, sw=16),
        P("M416,250 L452,232 L434,262 L476,256 L446,286 L482,298", stroke="#ffe83a", sw=7),
        # handle + antenna
        line2("M150,196 C150,140 362,140 362,196", "#b9c4ce", 14, 8),
        P("M372,200 L440,90", stroke=INK, sw=14), P("M372,200 L440,90", stroke="#c9d2da", sw=6),
        C(442, 86, 9, "#ff2e4d", 6),
        # siren
        R(214, 150, 84, 28, "#3a3f4a", rx=6, sw=8),
        P("M222,152 C222,92 290,92 290,152Z", fill="#ff2e4d", sw=10),
        P("M236,136 C236,116 248,106 260,104", stroke="#ffd0d6", sw=7),
        G([P("M256,82 L256,52 M214,96 L192,74 M298,96 L320,74", stroke="#ff2e4d", sw=9)], None, filter="url(#neon)"),
        # body
        R(92, 186, 328, 248, "#2340ff", rx=34),
        R(332, 186, 88, 248, "url(#dots)", rx=34, sw=0, stroke="none"),
        R(110, 204, 292, 212, "none", rx=22, sw=6, stroke="#7f95ff"),
        C(190, 310, 76, "#11173d", 9),
        "".join(C(190 + dx, 310 + dy, 7, "#3c4bb0", 0, stroke="none")
                for dx in range(-56, 57, 22) for dy in range(-56, 57, 22) if dx * dx + dy * dy < 62 * 62),
        R(286, 226, 106, 64, "#fff4c4", rx=8, sw=8),
        P("M298,262 L380,262 M300,246 L300,262 M318,250 L318,262 M336,246 L336,262 M354,250 L354,262 M372,246 L372,262",
          stroke=INK, sw=4),
        P("M344,238 L334,284", stroke="#ff2e4d", sw=6),
        C(312, 344, 26, "#c9d2da", 8), C(372, 344, 26, "#c9d2da", 8),
        P("M312,326 L312,342 M372,326 L372,342", sw=6),
        P("M110,212 L110,400", stroke="#9fb0ff", sw=8),
        R(118, 432, 50, 18, INK, rx=4, sw=0), R(344, 432, 50, 18, INK, rx=4, sw=0),
    ])


def sym_Z():
    """Zombee Swarm: a tight ball of zombees round one big skull-like bee face."""
    ring = []
    for i, a in enumerate(range(0, 360, 45)):
        t = math.radians(a - 100)
        ring.append(zombee(256 + 176 * math.cos(t), 262 + 168 * math.sin(t), 0.58, rot=a - 10,
                           flip=(i % 2 == 1), sw=6))
    face = [
        P("M180,150 L150,96 L172,90 L196,140 M332,150 L362,96 L340,90 L316,140", sw=12),
        P("M150,96 L136,80 M362,96 L376,80", sw=12),
        P("M150,200 C140,140 200,112 256,112 C312,112 372,140 362,200 C372,250 354,300 330,330 "
          "C310,356 290,368 256,370 C222,368 202,356 182,330 C158,300 140,250 150,200Z", fill="#6a5628", sw=12),
        P("M150,200 C140,140 200,112 256,112 C312,112 372,140 362,200 C372,250 354,300 330,330 "
          "C310,356 290,368 256,370 C222,368 202,356 182,330 C158,300 140,250 150,200Z", fill="url(#dots)", sw=0, stroke="none"),
        P("M236,116 L246,150 L232,170 L246,196 M300,128 L290,156 L304,176", sw=6, stroke="#2a1f10"),
        G([P("M236,116 L246,150 L232,170 L246,196 M300,128 L290,156 L304,176", stroke=ZG, sw=2.5)], None, filter="url(#neon)"),
        # sockets with slit pupils and a heavy V brow
        P("M170,206 C176,180 222,182 238,214 C232,244 190,250 172,232Z", fill="#0c0a10", sw=9),
        P("M342,206 C336,180 290,182 274,214 C280,244 322,250 340,232Z", fill="#0c0a10", sw=9),
        G([P("M188,214 L230,220 L196,228Z M324,214 L282,220 L316,228Z", fill=ZG, sw=0, stroke="none")], None, filter="url(#neon)"),
        P("M160,190 L250,214 M352,190 L262,214", sw=14),
        P("M248,250 L256,272 L264,250", sw=7),
        # mandibles and teeth
        P("M196,292 C210,330 236,344 256,344 C276,344 302,330 316,292 C292,306 220,306 196,292Z", fill="#1a120a", sw=10),
        P("M206,298 L216,318 L226,302 L238,326 L248,306 L256,330 L264,306 L274,326 L286,302 L296,318 L306,298",
          fill="#e8e0c0", sw=6),
        P("M196,292 L176,330 L198,322 M316,292 L336,330 L314,322", fill="#3a2c14", sw=9),
        line2("M244,340 C244,360 238,372 242,392", ZG, 10, 6),
        C(242, 400, 8, ZG, 5),
    ]
    wings = [P("M190,190 C110,120 60,150 70,200 L96,196 L80,226 L112,226 C140,236 170,226 190,210Z",
               fill="#aebf9e", sw=9, fill_opacity=".9"),
             P("M322,190 C402,120 452,150 442,200 L416,196 L432,226 L400,226 C372,236 342,226 322,210Z",
               fill="#aebf9e", sw=9, fill_opacity=".9")]
    return "".join([C(256, 262, 150, "#1c1a0e", 0, stroke="none", opacity=".9")] + wings + ring + face)


SYMBOLS = {
    "H1": (sym_H1, "#ff4d5e"), "H2": (sym_H2, "#ff9a2e"), "H3": (sym_H3, "#ffe83a"), "H4": (sym_H4, "#2ef3e0"),
    "L1": (sym_L1, "#6fa8ff"), "L2": (sym_L2, "#ff6fd0"), "L3": (sym_L3, "#b6ff4a"), "L4": (sym_L4, "#c48bff"),
    "W": (sym_W, AMBER), "F": (sym_F, ZG), "S": (sym_S, "#ff2e4d"), "Z": (sym_Z, ZG),
}


# ---------------------------------------------------------------- scene pieces
def night_sky(w, h, seed, top="#060821", mid="#1a1050", low="#3b1460"):
    rnd = random.Random(seed)
    stars = "".join(C(rnd.uniform(0, w), rnd.uniform(0, h * 0.5), rnd.uniform(1, 2.6), "#fff", 0, stroke="none",
                      opacity=f"{rnd.uniform(.3, .9):.2f}") for _ in range(int(w * h / 9000)))
    clouds = "".join(E(rnd.uniform(0, w), rnd.uniform(h * 0.05, h * 0.35), rnd.uniform(160, 360), rnd.uniform(30, 60),
                       "#2a1d66", 0, stroke="none", opacity=".7") for _ in range(7))
    return (f'<linearGradient id="sky{seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="{top}"/>'
            f'<stop offset=".55" stop-color="{mid}"/><stop offset="1" stop-color="{low}"/></linearGradient>'
            f'<rect width="{w}" height="{h}" fill="url(#sky{seed})"/>{stars}'
            f'<g filter="url(#soft)">{clouds}</g>')


def rain(w, h, n, seed, color="#9fd8ff", op=".35", ln=(30, 70), ang=12):
    rnd = random.Random(seed)
    dx = math.tan(math.radians(ang))
    d = []
    for _ in range(n):
        x, y, l = rnd.uniform(-50, w), rnd.uniform(-50, h), rnd.uniform(*ln)
        d.append(f"M{x:.0f},{y:.0f} l{-l * dx:.0f},{l:.0f}")
    return P(" ".join(d), stroke=color, sw=2.2, opacity=op)


def droplets(w, h, n, seed):
    rnd = random.Random(seed)
    out = []
    for _ in range(n):
        x, y, r = rnd.uniform(0, w), rnd.uniform(0, h), rnd.uniform(3, 11)
        out.append(E(x, y, r * 0.8, r, "#bfe6ff", 1.5, stroke="#ffffff", opacity=".22"))
        out.append(C(x - r * 0.3, y - r * 0.4, r * 0.25, "#fff", 0, stroke="none", opacity=".6"))
        if r > 8:
            out.append(P(f"M{x:.0f},{y + r:.0f} C{x + 2:.0f},{y + r + 30:.0f} {x - 3:.0f},{y + r + 50:.0f} "
                         f"{x:.0f},{y + r + 80:.0f}", stroke="#cdeeff", sw=2.5, opacity=".25"))
    return "".join(out)


def neon_tube(d, color, w=10):
    return G([P(d, stroke=color, sw=w * 2.4, opacity=".35"), P(d, stroke=color, sw=w),
              P(d, stroke="#ffffff", sw=w * 0.35, opacity=".8")], None, filter="url(#neon)")


def pump(x, y, s=1.0, color="#ff3df0"):
    return G([
        R(-70, 0, 140, 260, "#2b2f4a", rx=14, sw=8),
        R(-52, 24, 104, 70, "#0f1a2a", rx=8, sw=6),
        P("M-40,44 L40,44 M-40,62 L20,62 M-40,80 L30,80", stroke="#58f0ff", sw=6, opacity=".85"),
        R(-52, 112, 104, 40, color, rx=6, sw=6),
        R(-86, 250, 172, 28, "#1b1e33", rx=6, sw=8),
        P("M70,130 C120,140 120,220 96,250", stroke=INK, sw=12),
        R(64, 110, 24, 44, "#c9d2da", rx=4, sw=6),
        text("4", 0, 146, 40, fill="#fff", sw=6),
    ], f"translate({x},{y}) scale({s})")


def station(x, y, s=1.0, sign=True, lit=True):
    """Generic 24-hour station: canopy, store, invented sign. No real brand."""
    win = "#ffe9a0" if lit else "#2a2350"
    return G([
        # store
        R(520, 120, 520, 300, "#22264a", sw=10),
        R(560, 190, 200, 170, win, sw=9),
        R(800, 190, 200, 170, win, sw=9),
        P("M660,190 L660,360 M900,190 L900,360", sw=8),
        R(560, 190, 200, 170, "url(#mesh)", sw=0, stroke="none", opacity=".25"),
        G([R(560, 190, 440, 170, "#ffd36a", sw=0, stroke="none", opacity=".5")], None, filter="url(#soft)"),
        R(520, 96, 520, 40, "#2f3462", sw=10),
        neon_tube("M524,134 L1036,134", "#58f0ff", 6),
        neon_tube("M524,418 L1036,418", "#ff3df0", 5),
        # canopy
        R(-40, 0, 560, 70, "#2f3462", sw=10),
        neon_tube("M-36,66 L516,66", "#ff3df0", 9),
        neon_tube("M-36,4 L516,4", "#58f0ff", 6),
        R(30, 70, 34, 330, "#3a3f6a", sw=8), R(420, 70, 34, 330, "#3a3f6a", sw=8),
        pump(150, 150, 0.95, "#ff3df0"), pump(320, 150, 0.95, "#58f0ff"),
        R(-80, 400, 1160, 24, "#151830", sw=8),
    ], f"translate({x},{y}) scale({s})")


def open24(x, y, s=1.0, flicker=True):
    """Invented neon sign: OPEN 24, one tube flickering."""
    return G([
        R(-150, -64, 300, 128, "#140a28", rx=20, sw=10),
        G([text("OPEN", -40, 22, 70, fill="#ff3df0", sw=0, stroke="none")], None, filter="url(#neon)"),
        G([text("24", 92, 22, 70, fill="#58f0ff", sw=0, stroke="none", opacity=".55" if flicker else "1")],
          None, filter="url(#neon)"),
    ], f"translate({x},{y}) scale({s})")


def survivor(x, y, s=1.0, wave=True):
    """Adult survivor (40s): work jacket with hi-vis stripe, stubble beard, lined face,
    adult proportions (head about 1/7.5 of height). About 520 tall at s=1."""
    arm = ("M-54,-300 C-90,-360 -110,-420 -100,-470" if wave else "M-54,-300 C-80,-240 -84,-190 -80,-150")
    return G([
        # legs and boots
        P("M-30,-150 L-38,-20 M26,-150 L34,-20", stroke=INK, sw=52), P("M-30,-150 L-38,-20 M26,-150 L34,-20", stroke="#2c3a6a", sw=36),
        P("M-62,-6 L-18,-6 L-20,-28 L-56,-28Z M10,-6 L60,-6 L56,-28 L18,-28Z", fill="#3a2414", sw=8),
        # arms
        P(arm, stroke=INK, sw=42), P(arm, stroke="#5d6a2e", sw=28),
        C(-100, -478, 17, "#d9a47e", 7) if wave else C(-80, -142, 15, "#d9a47e", 7),
        P("M54,-300 C80,-240 84,-190 80,-150", stroke=INK, sw=42), P("M54,-300 C80,-240 84,-190 80,-150", stroke="#5d6a2e", sw=28),
        C(80, -142, 15, "#d9a47e", 7),
        # torso: work jacket
        P("M-60,-330 C-30,-346 30,-346 60,-330 L66,-160 C30,-148 -30,-148 -66,-160Z", fill="#5d6a2e", sw=10),
        P("M-64,-226 L66,-226", stroke="#ff9a2e", sw=14), P("M-64,-226 L66,-226", stroke="#fff3c4", sw=4),
        P("M0,-340 L0,-156", sw=6), R(18, -300, 30, 26, "#4c5724", rx=3, sw=5),
        # neck and head (square jaw, stubble, brow lines, crow's feet, receding hair)
        R(-14, -362, 28, 24, "#c99472", sw=7),
        P("M-34,-392 C-36,-440 34,-444 34,-396 C36,-366 22,-352 0,-350 C-22,-352 -36,-366 -34,-392Z", fill="#d9a47e", sw=8),
        P("M-32,-388 C-30,-360 -16,-352 0,-350 C16,-352 30,-360 32,-388 C20,-372 -20,-372 -32,-388Z", fill="#7a5a44", sw=0, stroke="none", opacity=".75"),
        P("M-34,-404 C-36,-446 30,-450 36,-410 C24,-424 -12,-430 -34,-404Z", fill="#4a3424", sw=7),
        P("M-22,-402 L-8,-398 M8,-398 L22,-402", sw=5), P("M-18,-392 l4,0 M12,-392 l4,0", sw=5),
        P("M-30,-392 l-5,-3 M30,-392 l5,-3 M-12,-418 L12,-418", sw=2.5),
        P("M0,-392 L-4,-378 L3,-376", sw=3.5), P("M-10,-366 C-4,-362 6,-362 12,-366", sw=4),
    ], f"translate({x},{y}) scale({s})")


def helicopter(x, y, s=1.0):
    """Generic rescue helicopter, no markings beyond our own colours."""
    return G([
        E(0, -112, 300, 10, "#ffffff", 0, stroke="none", opacity=".35"),
        P("M-300,-112 L300,-112", stroke="#fff", sw=4, opacity=".7"),
        R(-8, -112, 16, 34, "#3a3f4a", sw=6),
        P("M-150,-40 C-150,-90 -60,-84 20,-84 C100,-84 150,-60 150,-10 C150,30 90,40 0,40 C-90,40 -150,20 -150,-40Z",
          fill="#ff7a1a", sw=10),
        P("M60,-76 C110,-74 140,-50 142,-14 L70,-14Z", fill="#9fe6ff", sw=8),
        P("M80,-66 C104,-60 120,-46 126,-30", stroke="#fff", sw=5),
        P("M-150,-30 L-330,-50 L-330,-20 L-150,0Z", fill="#ff7a1a", sw=9),
        P("M-330,-80 L-330,10", sw=10), C(-330, -36, 34, "#ffffff", 0, stroke="none", opacity=".3"),
        P("M-90,-20 L40,-20", stroke="#fff3c4", sw=14), P("M-90,-20 L40,-20", stroke=INK, sw=3),
        P("M-90,40 L-90,70 M60,40 L60,70 M-130,72 L110,72", sw=10),
        C(120, 22, 12, "#fff6c0", 5),
    ], f"translate({x},{y}) scale({s})")


def beekeeper_portrait(cx, cy, s=1.0):
    """Adult beekeeper (50s): weathered face, grey beard, forehead lines, patched veil."""
    face = [
        # shoulders: patched suit
        P("M-210,330 C-200,210 -120,170 0,170 C120,170 200,210 210,330Z", fill="#f2efe6", sw=12),
        R(-150, 230, 60, 50, "#e0c87a", rx=4, sw=7), P("M-150,240 l60,0 M-150,270 l60,0", stroke="#9a7a2a", sw=3, stroke_dasharray="6 6"),
        R(90, 250, 54, 46, "#9fb0d8", rx=4, sw=7),
        P("M-40,170 L-30,330 M40,170 L30,330", sw=6),
        # head
        P("M-78,-20 C-84,-110 84,-112 80,-22 C84,40 54,96 0,102 C-54,96 -84,40 -78,-20Z", fill="#c99472", sw=10),
        # grey beard and moustache
        P("M-76,10 C-70,80 -30,118 0,120 C30,118 70,80 76,10 C60,46 30,52 0,48 C-30,52 -60,46 -76,10Z", fill="#d6d6d6", sw=8),
        P("M-34,30 C-20,20 20,20 34,30 C24,40 -24,40 -34,30Z", fill="#bdbdbd", sw=6),
        P("M-60,40 l-4,22 M-40,60 l-2,22 M40,60 l2,22 M60,40 l4,22 M0,70 l0,26", stroke="#8a8a8a", sw=3),
        # eyes, heavy brows, crow's feet, forehead lines, bags
        P("M-54,-34 C-42,-46 -22,-44 -14,-34 M54,-34 C42,-46 22,-44 14,-34", sw=11, stroke="#e6e6e6"),
        P("M-54,-34 C-42,-46 -22,-44 -14,-34 M54,-34 C42,-46 22,-44 14,-34", sw=3),
        P("M-48,-18 C-40,-26 -26,-26 -20,-18 C-28,-14 -40,-14 -48,-18Z M48,-18 C40,-26 26,-26 20,-18 C28,-14 40,-14 48,-18Z",
          fill="#fff", sw=4),
        C(-34, -19, 5, INK, 0, stroke="none"), C(34, -19, 5, INK, 0, stroke="none"),
        P("M-48,-6 C-40,0 -28,0 -20,-6 M48,-6 C40,0 28,0 20,-6", sw=3),
        P("M-60,-22 l-12,-6 M-60,-16 l-12,2 M60,-22 l12,-6 M60,-16 l12,2", sw=3),
        P("M-40,-64 C-14,-70 14,-70 40,-64 M-34,-78 C-12,-82 12,-82 34,-78", sw=3),
        P("M0,-24 L-8,12 L6,14", sw=4),
        P("M-80,-10 C-96,-14 -96,20 -78,18 M80,-10 C96,-14 96,20 78,18", fill="#c99472", sw=7),
    ]
    hood = [
        # wide-brim hat and veil
        P("M-150,-70 C-170,-140 170,-140 150,-70 C120,-60 -120,-60 -150,-70Z", fill="#f2efe6", sw=10),
        P("M-94,-90 C-100,-170 100,-170 94,-90Z", fill="#f2efe6", sw=10),
        P("M-90,-110 C-30,-124 30,-124 90,-110", stroke="#d8cfa8", sw=12),
        P("M-140,-66 L-176,220 C-60,250 60,250 176,220 L140,-66Z", fill="url(#mesh)", sw=8, stroke="#3a3a44"),
        P("M-140,-66 L-176,220 C-60,250 60,250 176,220 L140,-66Z", fill="#1b1d2a", sw=0, stroke="none", opacity=".12"),
        P("M-176,220 C-60,250 60,250 176,220", stroke="#f2efe6", sw=16),
        P("M-176,220 C-60,250 60,250 176,220", sw=4),
    ]
    return G(face + hood, f"translate({cx},{cy}) scale({s})")


def sunflower(x, y, s, rot=0, droop=0):
    petals = "".join(G([P("M0,-12 C20,-18 60,-14 80,0 C60,14 20,18 0,12Z", fill="#ffd21a", sw=6),
                        P("M8,0 L62,0", stroke="#5fae1e", sw=4)], f"rotate({i * 30 + (droop if 30 < i * 30 < 150 else 0)})")
                     for i in range(12))
    return G([line2("M0,40 C-10,120 10,200 0,320", "#4f8a1e", 12, 6), petals, C(0, 0, 40, "#3a2410", 8),
              C(0, 0, 4, ZG, 0, stroke="none")], f"translate({x},{y}) rotate({rot}) scale({s})")


def cracks(cx, cy, n, r, seed, sw=6, color="#e9f6ff"):
    rnd = random.Random(seed)
    d = []
    for i in range(n):
        a = 2 * math.pi * i / n + rnd.uniform(-0.2, 0.2)
        x, y = cx, cy
        for _ in range(4):
            a += rnd.uniform(-0.35, 0.35)
            l = r / 4 * rnd.uniform(0.7, 1.3)
            nx, ny = x + l * math.cos(a), y + l * math.sin(a)
            d.append(f"M{x:.0f},{y:.0f} L{nx:.0f},{ny:.0f}")
            x, y = nx, ny
    rings = "".join(P(f"M{cx + rr:.0f},{cy:.0f} " + " ".join(
        f"L{cx + rr * math.cos(t) * rnd.uniform(.9, 1.1):.0f},{cy + rr * math.sin(t) * rnd.uniform(.9, 1.1):.0f}"
        for t in [k * math.pi / 6 for k in range(1, 13)]), stroke=color, sw=sw * 0.6, opacity=".8")
        for rr in (r * 0.25, r * 0.55))
    return P(" ".join(d), stroke=INK, sw=sw * 2) + P(" ".join(d), stroke=color, sw=sw) + rings


# ---------------------------------------------------------------- feature cards (600 x 800)
def card(title, rim, art_body, seed, sub=None):
    bg = (f'<linearGradient id="cbg{seed}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b0c2a"/>'
          f'<stop offset="1" stop-color="#2a0f4a"/></linearGradient>')
    body = [
        R(18, 18, 564, 764, f"url(#cbg{seed})", rx=36, sw=0, stroke="none"),
        G(art_body, None, filter="url(#wob)"),
        rain(600, 800, 70, seed, op=".22"),
        R(18, 18, 564, 764, "none", rx=36, sw=26, stroke=INK),
        G([R(18, 18, 564, 764, "none", rx=36, sw=8, stroke=rim)], None, filter="url(#neon)"),
        P("M30,630 L570,612 L570,742 C570,756 560,766 546,766 L54,766 C40,766 30,756 30,742Z", fill="#120a22", sw=10),
        text(title, 300, 712, 84 if len(title) < 12 else 68, fill="#fff", sw=12),
    ]
    if sub:
        body.append(text(sub, 300, 754, 30, fill=rim, sw=6, skew=0))
    return svg(600, 800, body, defs(rim, seed, wob=3.0))


def card_bonus():
    radio = G(sym_S(), "translate(60,140) scale(0.94)")
    seal = [P("M240,382 C230,350 268,330 300,340 C334,330 370,352 360,384 C372,414 340,440 304,432 "
              "C270,444 236,418 240,382Z", fill=AMBER, sw=10),
            P("M240,382 C230,350 268,330 300,340 C334,330 370,352 360,384 C372,414 340,440 304,432 "
              "C270,444 236,418 240,382Z", fill="url(#hex)", sw=0, stroke="none", opacity=".7"),
            text("DAY 1", 300, 402, 46, fill="#7a3200", sw=0, stroke="none"),
            line2("M262,432 C264,460 256,474 262,496", AMBER, 10, 6)]
    return card("GET BONUS", "#ff2e4d", [radio] + seal, 11, "SURVIVE THE WEEK FROM DAY 1")


def card_day4():
    art = [
        R(150, 110, 300, 480, "#3a2a1c", sw=12),
        R(176, 136, 248, 440, "#5a3a22", sw=10),
        R(200, 164, 200, 160, "#4a301c", sw=7), R(200, 350, 200, 196, "#4a301c", sw=7),
        C(388, 360, 12, "#e3c24a", 6),
        P("M176,578 L424,578", stroke="#fff2a0", sw=16),
        G([P("M150,590 L450,590 L560,640 L40,640Z", fill="#ffe680", sw=0, stroke="none", opacity=".55")], None, filter="url(#soft)"),
        P("M176,578 L424,578", stroke="#fff8d0", sw=6),
        text("KNOCK", 470, 210, 60, fill="#ffe83a", sw=10, skew=-14),
        text("KNOCK", 120, 330, 52, fill="#ffe83a", sw=9, skew=10),
        text("KNOCK", 486, 450, 44, fill="#ffe83a", sw=8, skew=-10),
        P(burst(300, 80, 70, 46, 12, 4), fill="#ff3df0", sw=8),
        text("DAY 4", 300, 96, 46, fill="#fff", sw=8),
        R(176, 136, 248, 440, "url(#dots)", sw=0, stroke="none", opacity=".6"),
    ]
    return card("DAY 4 START", "#ffe83a", art, 12, "START ON X4 WITH THE KNOCK")


def card_beekeeper():
    shield = [P("M470,120 L540,146 C540,220 510,260 470,282 C430,260 400,220 400,146Z", fill="#58f0ff", sw=10),
              P("M470,148 L516,166 C516,214 498,240 470,256Z", fill="#ffffff", sw=0, stroke="none", opacity=".5")]
    return card("BEEKEEPER", "#58f0ff", [beekeeper_portrait(290, 340, 1.05)] + shield, 13, "START WITH A SHIELD")


def card_bloom():
    rnd = random.Random(5)
    flowers = [sunflower(rnd.uniform(60, 540), rnd.uniform(360, 520), rnd.uniform(0.45, 0.7),
                         rnd.uniform(-20, 20), 18) for _ in range(7)]
    pollen = "".join(C(rnd.uniform(40, 560), rnd.uniform(60, 560), rnd.uniform(3, 8), ZG, 0, stroke="none") for _ in range(40))
    return card("BLOOM SEASON", ZG, [
        C(440, 150, 70, "#e9f6c8", 0, stroke="none", opacity=".8"),
        G(pollen, None, filter="url(#neon)"),
        sunflower(300, 250, 1.5, -6, 20),
    ] + flowers, 14, "A BLOOM ON EVERY SPIN")


def card_breach():
    art = [
        '<clipPath id="win15"><rect x="70" y="90" width="460" height="500"/></clipPath>',
        R(70, 90, 460, 500, "#1d3a6a", sw=12),
        R(70, 90, 460, 500, "url(#dotsL)", sw=0, stroke="none", opacity=".3"),
        G([cracks(300, 330, 14, 300, 6, 7)], None, clip_path="url(#win15)"),
        P(poly([(260, 300), (340, 290), (360, 360), (290, 390), (240, 350)]), fill="#060810", sw=8),
        zombee(310, 330, 1.6, rot=-12, flip=False, sw=7),
        zombee(150, 200, 0.8, rot=20, flip=True),
        zombee(450, 470, 0.9, rot=-30),
        P("M120,560 L150,520 L170,570 M430,140 L470,110 L480,160 M500,560 L540,600", fill="#e9f6ff", sw=6),
        P(burst(140, 600, 54, 34, 10, 7), fill="#ff3df0", sw=7),
    ]
    return card("SWARM SPIN", "#ff3df0", art, 15, "GUARANTEED SWARM BREACH")


# ---------------------------------------------------------------- background, frame, scenes
def background(w, h, seed):
    land = w > h
    horizon = h * (0.62 if land else 0.58)
    sx, ss = (w * 0.5 - 520 * (w / 1920), w / 1920) if land else (w * 0.06, w / 1180)
    return svg(w, h, [
        night_sky(w, int(horizon) + 40, seed),
        C(w * 0.68, h * 0.13, min(w, h) * 0.06, "#f3f0d8", 10, opacity=".9"),
        swarm_cloud(w * 0.2, h * 0.17, w * 0.16, h * 0.08, 260, seed + 1),
        f'<rect y="{horizon:.0f}" width="{w}" height="{h - horizon:.0f}" fill="#120f2c"/>',
        G(station(0, 0, ss), f"translate({sx:.0f},{horizon - 424 * ss:.0f})", filter="url(#wob)"),
        open24(w * (0.86 if land else 0.78), horizon - 380 * ss, ss * 1.1),
        # wet forecourt reflections
        G([R(sx + 60 * ss, horizon + 20, 420 * ss, 26, "#ff3df0", rx=13, sw=0, stroke="none", opacity=".25"),
           R(sx + 600 * ss, horizon + 50, 380 * ss, 20, "#ffe9a0", rx=10, sw=0, stroke="none", opacity=".18"),
           R(sx + 20 * ss, horizon + 90, 520 * ss, 16, "#58f0ff", rx=8, sw=0, stroke="none", opacity=".18")],
          None, filter="url(#soft)"),
        rain(w, h, int(w * h / 4500), seed + 2),
        # neon streaks reflected in the wet forecourt
        G([P(f"M{sx + x * ss:.0f},{horizon + 30:.0f} L{sx + x * ss:.0f},{horizon + 30 + l * ss:.0f}",
             stroke=c, sw=26 * ss, opacity=".45") for x, l, c in
           [(40, 260, "#ff3df0"), (150, 200, "#ff3df0"), (320, 230, "#58f0ff"), (470, 180, "#ff3df0"),
            (620, 280, "#ffd36a"), (760, 220, "#ffd36a"), (900, 260, "#ffd36a"), (1000, 160, "#58f0ff")]],
          None, filter="url(#soft)"),
        droplets(w, h, int(w * h / 14000), seed + 3),
        P(f"M0,0 L{w},0 L{w},{h} L0,{h}Z M40,40 L40,{h - 40} L{w - 40},{h - 40} L{w - 40},40Z",
          fill="#0a0814", sw=10, fill_rule="evenodd"),
        G([R(40, 40, w - 80, h - 80, "none", sw=6, stroke="#ff3df0", rx=6)], None, filter="url(#neon)", opacity=".8"),
        # a vignette keeps the reel area calm
        f'<radialGradient id="vig"><stop offset=".55" stop-color="#000" stop-opacity="0"/>'
        f'<stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient>'
        f'<rect width="{w}" height="{h}" fill="url(#vig)"/>',
    ], defs("#ff3df0", seed, wob=5))


def frame():
    """Reel frame for 5 x 4 cells of 200 px: boarded window, wax drips, neon trim,
    a blank day-counter plate and three Swarm meter sockets. Transparent window."""
    W, H = 1160, 1040
    x0, y0, rw, rh = 80, 160, 1000, 800
    rnd = random.Random(21)
    drips = "".join(P(f"M{x - 16},{y0 - 4} C{x - 10},{y0 + l * 0.5} {x - 14},{y0 + l} {x},{y0 + l + 10} "
                      f"C{x + 14},{y0 + l} {x + 10},{y0 + l * 0.5} {x + 16},{y0 - 4}Z", fill=AMBER, sw=7)
                    + P(f"M{x - 6},{y0 + 6} L{x - 6},{y0 + l * 0.7}", stroke="#fff3c4", sw=4)
                    for x, l in [(rnd.uniform(x0 + 30, x0 + rw - 30), rnd.uniform(24, 70)) for _ in range(9)])
    planks = [
        G([R(-130, -34, 260, 68, "#b06a2e", rx=6, sw=10),
           P("M-110,-10 C-50,-18 0,-2 60,-12 C90,-16 110,-8 120,-12 M-100,14 C-30,8 40,22 110,10", stroke="#6e3a12", sw=5),
           C(-104, 0, 8, "#c9d2da", 5), C(104, 0, 8, "#c9d2da", 5)], f"translate({x},{y}) rotate({r})")
        for x, y, r in [(110, 190, -38), (1050, 190, 38), (110, 930, 38), (1050, 930, -38)]
    ]
    pips = "".join(G([C(0, 0, 24, "#120a22", 8), C(0, 0, 12, "#2a3a14", 0, stroke="none")],
                     f"translate({x},{78})") for x in (930, 990, 1050))
    body = [
        P(f"M0,120 L{W},120 L{W},{H} L0,{H}Z M{x0},{y0} L{x0},{y0 + rh} L{x0 + rw},{y0 + rh} L{x0 + rw},{y0}Z",
          fill="#5a3a22", sw=12, fill_rule="evenodd"),
        P(f"M0,120 L{W},120 L{W},{H} L0,{H}Z M{x0},{y0} L{x0},{y0 + rh} L{x0 + rw},{y0 + rh} L{x0 + rw},{y0}Z",
          fill="url(#dots)", sw=0, stroke="none", fill_rule="evenodd"),
        P(f"M20,140 C300,132 700,148 {W - 20},138 M20,{H - 20} C400,{H - 26} 800,{H - 14} {W - 20},{H - 22}", stroke="#3a2414", sw=5),
        "".join(P(f"M{x0 + i * 200},{y0} L{x0 + i * 200},{y0 + rh}", stroke="#ffffff", sw=2, opacity=".12") for i in range(1, 5)),
        G([R(x0 - 6, y0 - 6, rw + 12, rh + 12, "none", rx=8, sw=8, stroke="#58f0ff")], None, filter="url(#neon)"),
        drips,
        *planks,
        # day counter plate (game draws DAY n and the multiplier)
        P("M330,20 L830,20 L860,70 L830,124 L330,124 L300,70Z", fill="#1a1034", sw=12),
        G([P("M330,20 L830,20 L860,70 L830,124 L330,124 L300,70Z", fill="none", stroke="#ff3df0", sw=6)], None, filter="url(#neon)"),
        text("SWARM", 990, 40, 30, fill=ZG, sw=6, skew=0),
        pips,
    ]
    return svg(W, H, body, defs("#58f0ff", 21, wob=4))


def scene_overrun():
    w, h = 1920, 1080
    rnd = random.Random(31)
    bees = "".join(zombee(rnd.uniform(200, 1800), rnd.uniform(160, 960), rnd.uniform(0.6, 1.5),
                          rnd.uniform(-40, 40), rnd.random() < 0.4) for _ in range(26))
    shards = "".join(P(poly([(x, y), (x + rnd.uniform(20, 70), y + rnd.uniform(-30, 30)),
                             (x + rnd.uniform(-20, 40), y + rnd.uniform(30, 90))]),
                       fill="#cfeeff", sw=5, opacity=".85") for x, y in
                     [(rnd.uniform(100, 1800), rnd.uniform(80, 1000)) for _ in range(30)])
    body = [
        '<radialGradient id="ov" cx=".5" cy=".45" r=".7"><stop offset="0" stop-color="#3a6a10"/>'
        '<stop offset=".5" stop-color="#1a2a0a"/><stop offset="1" stop-color="#05060a"/></radialGradient>',
        R(0, 0, w, h, "url(#ov)", sw=0, stroke="none"),
        G([C(960, 480, 360, ZG, 0, stroke="none", opacity=".25")], None, filter="url(#soft)"),
        swarm_cloud(960, 500, 900, 480, 900, 32, 0.2, 0.55),
        G([cracks(960, 470, 22, 900, 33, 9)], None, filter="url(#wob)"),
        G(bees, None, filter="url(#wob)"),
        shards,
        # falling planks
        G([R(-220, -40, 440, 80, "#b06a2e", rx=6, sw=10), C(-190, 0, 9, "#c9d2da", 5), C(190, 0, 9, "#c9d2da", 5)],
          "translate(330,860) rotate(28)"),
        G([R(-220, -40, 440, 80, "#c27a38", rx=6, sw=10), C(-190, 0, 9, "#c9d2da", 5), C(190, 0, 9, "#c9d2da", 5)],
          "translate(1600,820) rotate(-34)"),
        # red alarm light wash
        G([C(1780, 90, 220, "#ff2e4d", 0, stroke="none", opacity=".45")], None, filter="url(#soft)"),
        P(burst(960, 520, 520, 380, 18, 34), fill="#ff2e4d", sw=16),
        P(burst(960, 520, 470, 330, 18, 35), fill="#ffe83a", sw=0, stroke="none", opacity=".9"),
        text("OVERRUN!", 960, 590, 230, fill="#ff2e4d", sw=22),
        text("DAY", 860, 700, 70, fill="#fff", sw=10), R(920, 640, 130, 80, "none", sw=6, stroke="#ffffff",
                                                         stroke_dasharray="10 8", rx=10),
    ]
    return svg(w, h, body, defs(ZG, 31, wob=6))


def scene_rescue():
    w, h = 1920, 1080
    rnd = random.Random(41)
    scatter = "".join(zombee(rnd.uniform(60, 700), rnd.uniform(200, 760), rnd.uniform(0.35, 0.7),
                             rnd.uniform(-160, -110), True) for _ in range(12))
    wash = "".join(P(f"M{x:.0f},{y:.0f} C{x - 120:.0f},{y + 10:.0f} {x - 220:.0f},{y - 20:.0f} {x - 320:.0f},{y:.0f}",
                     stroke="#ffffff", sw=5, opacity=".6") for x, y in
                   [(rnd.uniform(700, 1300), rnd.uniform(380, 820)) for _ in range(16)])
    body = [
        '<linearGradient id="dawn" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3a2a8a"/>'
        '<stop offset=".4" stop-color="#ff6fae"/><stop offset=".72" stop-color="#ffb347"/>'
        '<stop offset="1" stop-color="#ffe9a0"/></linearGradient>',
        R(0, 0, w, h, "url(#dawn)", sw=0, stroke="none"),
        G([C(960, 820, 240, "#fff3b0", 0, stroke="none")], None, filter="url(#soft)"),
        C(960, 820, 170, "#fff7cc", 10),
        "".join(P(f"M960,820 L{960 + 1400 * math.cos(math.radians(a)):.0f},{820 + 1400 * math.sin(math.radians(a)):.0f}",
                  stroke="#fff6c0", sw=34, opacity=".22") for a in range(190, 351, 16)),
        swarm_cloud(250, 300, 260, 150, 260, 42, 0.12, 0.3),
        G(scatter, None, filter="url(#wob)"),
        wash,
        # searchlight from the helicopter to the roof
        P("M1390,330 L1180,760 L1500,760Z", fill="#fffbe0", sw=0, stroke="none", opacity=".45"),
        G([station(0, 0, 0.92, lit=False)], "translate(520,620)", filter="url(#wob)"),
        P("M0,1010 L1920,1010 L1920,1080 L0,1080Z", fill="#3a1e4a", sw=10),
        G([survivor(0, 0, 0.42)], "translate(1340,712)", filter="url(#wob)"),
        G([helicopter(0, 0, 1.15)], "translate(1420,250) rotate(-6)", filter="url(#wob)"),
        text("RESCUE!", 520, 250, 210, fill="#ffe83a", sw=20, skew=-12),
    ]
    return svg(w, h, body, defs("#ffe83a", 41, wob=6))


# ---------------------------------------------------------------- write
def write(path, content):
    full = os.path.join(HERE, path)
    os.makedirs(os.path.dirname(full), exist_ok=True)
    with open(full, "w") as f:
        f.write(content)
    return path


def main():
    out = []
    for i, (sid, (fn, rim)) in enumerate(SYMBOLS.items()):
        body = G(fn(), None, filter="url(#hand)")
        out.append(write(f"symbols/{sid}.svg", svg(512, 512, body, defs(rim, 7 + i, wob=4.0, rimw=6))))
    out.append(write("cards/bonus.svg", card_bonus()))
    out.append(write("cards/day4.svg", card_day4()))
    out.append(write("cards/shield.svg", card_beekeeper()))
    out.append(write("cards/bloom.svg", card_bloom()))
    out.append(write("cards/breach.svg", card_breach()))
    out.append(write("ui/background-landscape.svg", background(1920, 1080, 51)))
    out.append(write("ui/background-portrait.svg", background(1080, 1920, 52)))
    out.append(write("ui/frame.svg", frame()))
    out.append(write("scenes/overrun.svg", scene_overrun()))
    out.append(write("scenes/rescue.svg", scene_rescue()))
    for p in out:
        print(f"{os.path.getsize(os.path.join(HERE, p)) // 1024:5d} KB  {p}")


if __name__ == "__main__":
    main()
