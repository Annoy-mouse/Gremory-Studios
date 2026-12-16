// Bitmap fonts cut from Jessica's letter sheets (art/tools/key_font.py).
//   'detailed': display words (ZOMBEE, BIG/MEGA/EPIC WIN, bonus names)
//   'simple'  : numbers that count up (win totals, multipliers)
// 1em is the cap height; drips hang below the line. A character the sheet doesn't have (lowercase is drawn as
// capitals, so that means things like € or ·) falls back to the game's normal font, so text never goes missing.
import { FONTS } from './fontmetrics.js';
import { IMG } from './util.js';

const TRACK = { simple: 0.03, detailed: 0.06 };          // letters overlap a little: their outlines touch
const ALIAS = { '×': 'X', '–': '-', '—': '-', '’': "'", '‘': "'", '“': '"', '”': '"' };

const glyphOf = (f, ch) => f.glyphs[ALIAS[ch] ?? ch.toUpperCase()];
const esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);

// Width of a string in em (cap heights), for fitting it to a box.
export function bmWidth(text, font = 'simple') {
  const f = FONTS[font], tr = TRACK[font];
  let w = 0;
  for (const ch of String(text)) {
    const g = ch === ' ' ? null : glyphOf(f, ch);
    w += g ? g[2] / f.cap - tr : ch === ' ' ? f.space / f.cap : 0.6;
  }
  return Math.max(0.5, w + tr);
}

// HTML for a string. Wrap it in an element whose font-size is the cap height you want.
export function bmHTML(text, font = 'simple') {
  const f = FONTS[font], c = f.cap, tr = TRACK[font], url = IMG(`font/${font}`);
  let out = '';
  for (const ch of String(text)) {
    if (ch === ' ') { out += `<i class="bsp" style="width:${(f.space / c).toFixed(3)}em"></i>`; continue; }
    const g = glyphOf(f, ch);
    if (!g) { out += `<span class="bmx">${esc(ch)}</span>`; continue; }
    const [x, y, w, h, oy] = g;
    out += `<i style="width:${(w / c).toFixed(3)}em;height:${(h / c).toFixed(3)}em;margin:${(oy / c).toFixed(3)}em ${(-tr).toFixed(3)}em 0 0;`
      + `background-image:url(${url});background-size:${(f.w / c).toFixed(3)}em ${(f.h / c).toFixed(3)}em;background-position:${(-x / c).toFixed(3)}em ${(-y / c).toFixed(3)}em"></i>`;
  }
  return `<span class="bm bm-${font}" role="img" aria-label="${esc(String(text))}">${out}</span>`;
}

// Draw text into an element (skips the work when the text hasn't changed, so count-ups stay cheap).
export function bmText(el, text, font = 'simple') {
  if (!el) return;
  const key = `${font}|${text}`;
  if (el.dataset.bm === key && el.firstElementChild?.classList.contains('bm')) return;
  el.dataset.bm = key;
  el.innerHTML = bmHTML(text, font);
}

// The same lettering as SVG, for the logo: each glyph is a nested <svg> window onto the atlas.
// (cx, baseY) is the centre of the cap line's bottom; the text scales to capH, shrinking to fit maxW.
export function bmSVG(text, font, cx, baseY, capH, maxW) {
  const f = FONTS[font], tr = TRACK[font];
  const s = Math.min(capH, maxW / bmWidth(text, font)) / f.cap;
  let x = cx - (bmWidth(text, font) * f.cap * s) / 2, out = '';
  const top = baseY - f.cap * s, href = IMG(`font/${font}`);
  for (const ch of String(text)) {
    if (ch === ' ') { x += f.space * s; continue; }
    const g = glyphOf(f, ch);
    if (!g) continue;
    const [gx, gy, w, h, oy] = g;
    out += `<svg x="${(x).toFixed(1)}" y="${(top + oy * s).toFixed(1)}" width="${(w * s).toFixed(1)}" height="${(h * s).toFixed(1)}" viewBox="${gx} ${gy} ${w} ${h}"><image href="${href}" width="${f.w}" height="${f.h}"/></svg>`;
    x += (w - tr * f.cap) * s;
  }
  return out;
}
