# Zombee: master art prompt

One prompt for every piece. Paste the **MASTER PROMPT** as it is, then replace the last line (`THIS SHEET:`) with one
entry from the **SHEET LIST**. One sheet per generation. Every piece then comes out in the same style, at the same
scale, and split into parts that can be animated in code.

## Transparent backgrounds

Most image generators can't save real transparency, even when they say "transparent PNG". So the prompt asks for a
**flat, pure magenta background (#FF00FF)**. Our tools remove it cleanly, including the soft edges. Rules that keep
the removal clean:

- Magenta must be one flat colour: no gradient, no floor shadow, no vignette, no texture.
- Nothing in the art itself may be pink or magenta. (The Blighted Bloom is purple and toxic green, not pink.)
- No glow, haze, smoke or light rays painted onto the magenta. We add glows in code.
- If your tool really can save a transparent PNG, use that instead and say "transparent background" in place of the
  magenta line.

---

## MASTER PROMPT

```
Hand-drawn comic book art for "Zombee: Stuck In The Gas Station", a horror-comedy slot game.

LOOK: like a page from a printed comic book, inked by hand with a brush pen and coloured flat.
- INK: real hand-inked line work with varied line weight. A heavy, confident black outer contour around
  every object; medium lines for big forms and folds; thin, tapered lines for small details that swell and
  thin like brush strokes. Lines get thicker on the shadow side (bottom right) and thinner on the lit side
  (top left). Slight hand-drawn wobble, no vector-perfect or traced lines. Solid black fills (spot blacks) for
  the deepest shadows and openings.
- COLOUR: flat, bright, saturated colour, like a comic printed in four colours. Each area is ONE flat colour
  plus at most ONE hard-edged shadow shape in a darker tone. One or two small white highlight shapes where
  metal or wet things shine. No gradients, no soft airbrush shading, no blending, no texture painting, no
  rendered or 3D look. Simple, bold and readable at a small size.
- PALETTE: vivid orange, warm red, honey gold, electric toxic lime green (#A6FF3A), deep violet, cool steel
  grey with white shine, black ink. Never dull, muddy or washed out.
- DETAIL: keep it simple. A few scuffs, dents and one or two toxic green ooze drips drawn as clean inked
  shapes, not painted grime. Fewer, bolder lines rather than many small marks.
- TONE: tense but fun, cartoonish, never gory. Any character is clearly an adult creature, never cute or
  baby-like. No text, letters, numbers, logos, brands or watermarks anywhere.

FOR ANIMATION:
- A sprite sheet: every element in its own cell of an even grid, with wide empty space between cells.
  Nothing touches or overlaps a neighbour, nothing is cut off by the cell or image edge.
- Every element at the SAME scale, SAME camera angle and SAME line weight as the others on the sheet.
- Parts meant to move (lids, wings, legs, jaws, caps, sparks) are drawn as SEPARATE pieces, each one complete:
  draw the area that would be hidden behind other parts too, so it can rotate without leaving a hole.
- The calm pose and the action pose are drawn the same size, in the same position in their cells.
- The action pose is the object only, with nothing spilling out of it. Everything that flies out is drawn
  as separate loose pieces, matching the exact shape of where they break off.
- No motion blur, no speed lines, no glow or halo, no drop shadow, no shadow on the ground.

BACKGROUND: one flat, pure magenta #FF00FF, perfectly even edge to edge. No magenta or pink anywhere in the
artwork itself. Very high resolution, PNG.

THIS SHEET: <paste one entry from the sheet list>
```

---

## SHEET LIST

Paste one of these after `THIS SHEET:`. The 12 symbols share one look: each sits inside an imaginary square, fills
about 80% of it, and has the same outline weight, so they read as one set on the reels.

### Symbols (one sheet per symbol: 12 sheets)

Each symbol sheet is a 4x2 grid, 1024x1024 per cell:
row 1 = the whole object calm, the whole object at full action, then 2 cells of loose parts;
row 2 = 4 cells of extra loose parts or effect pieces (sparks, splashes, debris), each drawn separately.

1. **H1 Fuel Can:** "Symbol: a dented red-and-rust metal jerry can of fuel. Calm: cap screwed on, upright.
   Action: cap popped off and flying, a splash of toxic green fuel arcing out. Loose parts: the cap, the handle,
   3 separate fuel splash shapes, 3 separate droplets."
2. **H2 Crowbar:** "Symbol: a heavy chipped steel crowbar, slightly bent, green ooze on the claw end. Calm: lying
   at a 45 degree angle. Action: raised mid-swing, angled 30 degrees further. Loose parts: the ooze glob, 3 metal
   spark shapes, 2 wood splinters."
3. **H3 Flashlight:** "Symbol: a chunky dented metal flashlight with a cracked lens. Calm: switched off, dark
   lens. Action: switched on, lens lit warm white. Loose parts: the lit lens disc on its own, the switch button,
   a beam cone shape in flat pale yellow (solid, not glowing), 3 dust motes."
4. **H4 Bug Spray:** "Symbol: a dented spray can of insect killer, plain label with a crossed-out bee icon.
   Calm: nozzle at rest. Action: nozzle pressed, can tilted. Loose parts: the nozzle cap, 3 separate puffy spray
   cloud shapes in flat pale green (solid shapes with an outline, no haze), 3 droplets."
5. **L1 Canned Food:** "Symbol: a dented tin can of beans, peeling plain label. Calm: lid sealed. Action: lid
   peeled half open, beans bubbling up. Loose parts: the lid on its own, 5 separate beans, 2 bubbles."
6. **L2 Snacks:** "Symbol: a crinkled foil bag of chips, plain stripes. Calm: sealed and upright. Action: bag
   torn open at the top, chips bursting out. Loose parts: the torn top strip, 6 separate chips."
7. **L3 Batteries:** "Symbol: two chunky batteries leaning together. Calm: no sparks. Action: crackling.
   Loose parts: each battery on its own, 4 separate zig-zag electric spark shapes in flat toxic green with an
   outline (solid, not glowing)."
8. **L4 Keys:** "Symbol: a ring of 3 old keys with a small fuzzy zombie-bee keychain charm. Calm: charm's mouth
   closed, keys hanging still. Action: charm's mouth wide open snarling, keys swung out. Loose parts: each key on
   its own, the ring, the charm body, the charm's open jaw."
9. **W Beeswax Wild:** "Symbol: a thick slab of dripping golden beeswax shaped like a hexagon shield. Calm:
   solid, few drips. Action: glowing-gold surface (painted lighter, no glow halo), heavy drips. Loose parts: 4
   separate honey drips of different lengths, 3 wax chips, a hexagon highlight shape."
10. **F Blighted Bloom:** "Symbol: a sickly mutant flower, purple petals with toxic green veins, on a thorny
    stem. Calm: bud tightly closed. Half open. Action: petals snapped fully open showing a toothy green centre.
    Loose parts: each of 5 petals on its own, the centre, the stem, 3 pollen specks."
11. **S Emergency Broadcast:** "Symbol: a beaten-up handheld emergency radio with an antenna. Calm: antenna down,
    dial dark. Action: antenna up, dial lit. Loose parts: the antenna, the dial on its own, 3 separate curved
    radio-wave arcs in flat toxic green with an outline."
12. **Z Zombee Swarm:** "Symbol: a tight cluster of 5 rotting zombie bees, glowing green eyes, tattered wings.
    Calm: huddled. Action: bursting outward. Loose parts: one single zombee on its own, its wing pair, 3 wing
    shapes at different flap angles."

### The zombee (1 sheet, 6x3 grid, 1024x1024 per cell)

13. "The mascot: one adult zombie bee, rotting fuzzy body, stitched belly, one eye bigger than the other, glowing
    green eyes, tattered wings, dangling dead legs, comic menace with goofy charm. Row 1: full body front, 3/4
    left, side left, 3/4 back, plus the head alone in 2 angles. Row 2, separate parts: head, jaw, thorax, abdomen
    with stinger, left wing, right wing. Row 3, separate parts: 3 legs (upper and lower), and 3 face expressions
    drawn as head-only (calm, snarling with mouth open, scared with eyes wide)."

### Base backgrounds (2 sheets, 3 layers each)

Same scene, a ruined roadside gas station at dusk: rusted canopy with a flickering strip light and a swinging OPEN
sign without letters, two old pumps, cracked lot with toxic green puddles, a boarded-up shop on the right with a
trash bin, a dead tree, a rusted sign on a pole with a plain bee silhouette, purple-orange sky. Keep the middle third
of the picture plain and low-detail: the reels sit there. Every object at realistic scale relative to the pumps
(a soda can is tiny next to a pump).

14. **Landscape, 3840x2160:** "Draw three separate full-size layers stacked top to bottom on one tall sheet,
    each 3840x2160: (1) the sky alone, filling its whole layer, no magenta; (2) the buildings, pumps, canopy, pole
    and tree on magenta; (3) foreground debris, weeds and puddles on magenta."
15. **Portrait, 2160x3840:** "The same scene composed for a tall phone screen, the reels sit in the middle third.
    Three separate layers side by side, each 2160x3840: sky alone, buildings on magenta, foreground on magenta."

---

## Sending them back

Send each sheet as the original PNG, full size (not a screenshot or a chat preview, which are compressed). I'll
remove the magenta, cut the parts, check the scale against the reels, and animate the parts in code.
