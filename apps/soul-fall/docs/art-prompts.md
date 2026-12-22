# Soul Fall: art still needed, with prompts

**Received Dec 22 2026** (sources in `art/fx/source/`, keyed by `art/fx/build_moment_fx.py`):
The Descent's title, its four gates, the floor breaking and its falling pieces (1, 2, 3), a glowing
cell frame (7), an Earth strip (5) and a cascade plaque (6). Later the same day: the cascade plaque
again with the right ladder (now in the game), a Black Soul (4) and the Heaven big-win backdrop (8).

**Still to paint:** 5 (Earth portal, again) and the Hell big-win backdrop (8).

Checked on 2026-12-22 against `src/assets/` and the pieces the game still draws in code. Each prompt is
written to match the art already in the game: the gold carved lettering and cracked lava stone of the
moment titles (`src/assets/momentfx/title_*.webp`) and the painterly look of the bonus cards.

Sizes come from `READMEART.md` (about 256 px per board cell). "Transparent" means a PNG with no
background. Most image tools can't paint true transparency: a **plain flat green background** works
best (the Dec 22 pieces came on green and cut out cleanly with `art/fx/build_moment_fx.py`). Where a
prompt below says black, ask for green instead.

If your tool takes a negative prompt, use this one for every piece unless the piece says otherwise:
`text, letters, numbers, words, watermark, signature, logo, frame, border, photo, 3d render, blurry, people, faces`.

## The Descent (needed before the mode ships)

### 1. "THE DESCENT" title banner (received)

Replaces `title_max_or_nothing` (shown when the mode starts). 1536 × 576, transparent.
Save as `src/assets/momentfx/title_the_descent.png` (or `.webp`).

```
Fantasy slot game title lettering that reads exactly "THE DESCENT", on a plain flat black background.
"THE" small, in polished ornate gold with fine engraved filigree and a soft holy glow, sitting above
the left of the main word. "DESCENT" large, in tall pointed gothic display capitals. The letters
change as they go: the first letters are carved gold with a warm halo, the middle letters darken into
weathered stone with gold edges, and the last letters are charred black stone split by glowing lava
cracks with embers. One continuous word, evenly spaced, all letters sharp and fully legible, centred,
with empty margin on every side. Matching the style of a premium fantasy slot logo, crisp edges, high
detail, no other text.
```

Negative prompt for this one: `extra letters, misspelling, frame, border, background scenery, watermark, signature, photo, blurry`.

Image tools often misspell lettering: check it reads THE DESCENT before sending it.

### 2. The four gate markers (received)

One marker on each prize row the soul falls past (1,000x, 5,000x, 25,000x, 100,000x). The prize
number is written over it by the game, so the picture has no numbers. 512 × 512 each, transparent,
each about one board cell. Four images that look like one set, getting grander from first to last.

```
A set of four small ornate Heaven gate emblems for a fantasy slot game, each on its own plain black
background, each centred and filling about 80% of a square image, front view, no perspective.
Gate 1: a simple arch of pale cream stone with a thin gold rim and a faint glow.
Gate 2: a carved white marble arch with gold inlay and small wings at the top.
Gate 3: a tall gold arch with feathered wings spread wide, a crown at the top, bright halo light.
Gate 4: a radiant golden gate of pure light with a large sunburst behind it, great white wings and
glowing gems, clearly the grandest of the four.
Every gate has an empty dark opening in the middle (a number will be written there). Painterly
fantasy style matching gold carved lettering, soft glow, crisp edges, no text, no numbers.
```

Paint them one at a time with the same prompt and only the "Gate N" line, if the tool won't make four
separate images. Save as `art/fx/source/descent_gate_1.png` … `descent_gate_4.png`.

### 3. The floor breaking (Hell) (received)

Plays where the soul drops into Hell: the cloud floor under it cracks and falls away. 1024 × 1024,
transparent. Two pieces from one prompt run twice:

```
Visual effect for a fantasy slot game, on a plain black background, viewed straight on: a round
platform of soft gold-lit cloud and pale stone shattering apart from the centre. Jagged cracks glowing
red and orange spread outward, chunks of cloud-stone break off and fly outwards, fire and embers
burst up through the hole in the middle, dark smoke at the edges. Centred, filling about 70% of the
square, nothing touching the edges. Painterly, dramatic, high contrast, no text.
```

Second run, the same prompt ending with: `only the falling debris pieces, separated with space
between them, no fire, no smoke` (the game spins those pieces as they fall).
Save as `art/fx/source/descent_floor_break.png` and `descent_floor_debris.png`.

## Pieces still drawn in code

These have a drop-in slot: save the file in `src/assets/art/` under the name given and the game uses it
with no code change.

### 4. Black Soul: not needed

The game has had a painted Black Soul since Dec 8 (`src/assets/souls/BLACK.png`, in the set's style:
wisps with a figure inside and a bold outline); `READMEART.md` was out of date. The cracked sphere
painted on Dec 22 doesn't match the set, so it isn't used. The prompt is kept below in case.


512 × 512 (shown at 256), the same size and framing as the other soul orbs in `src/assets/souls/`.

```
A single glowing soul orb for a fantasy slot game, centred on a plain black background, filling about
84% of the square image: a sphere of swirling black and deep violet smoke with a dark core, thin
crimson lightning veins, a faint cold purple rim light, small wisps curling off its edge. Same style
and lighting as a set of jewel-like glowing soul orbs, painterly, crisp edge, no text.
```

### 5. Earth portal (`earth_portal.png`): second go

256 × 1792, transparent, one long strip: the Earth row between Heaven and Hell. The game turns it on
the upright board, so it must look right either way round.

The Dec 22 strip (`art/fx/source/earth_strip.jpg`) runs from Heaven at one end to Hell at the other.
In the game the Earth row's length runs *between* Heaven and Hell, not towards them: Heaven is along
one long side and Hell along the other. It is also about 1 : 3.6, and the row needs 1 : 7. It is kept:
it would suit The Descent (a soul falling from Heaven through Earth into Hell).

```
A long thin horizontal band, exactly 7 times as wide as it is tall, for a fantasy slot game, on a
plain black background, seen from above like a path: a strip of earth with soil, moss, small stones
and tangled roots running along its whole length, the same all the way along (no start and no end).
Along the TOP long edge, soft golden Heaven light and wisps of cream cloud. Along the BOTTOM long
edge, dark cracked stone with thin glowing lava lines. Calm in the middle so game pieces can sit on
it. Painterly, soft ends, no text.
```

The game turns this band upright on the sideways board.

### 6. Cascade multiplier plaque: done

Received with the right ladder on Dec 22 and placed in the game (`CascadePlaque.svelte`), above the
board in the base game. The prompts below are what made it.


**The math's ladder is ×1, ×2, ×3, ×5, ×8**, not x1 to x6 (`CASCADE_MULTS` in `math/soul/run.py`;
the rules text says the same). The Dec 22 strip and flaming plaque were painted x1 to x6, from an old
note in the game's code. The style is right: only the numbers change. Those two are not in the repo.

The game doesn't show this plaque yet (it was never placed on the screen); Claude places it once the
art is in. Two images:

```
A long ornate gold and dark bronze plaque for a fantasy slot game, on a plain flat green background,
front view: five arched slots in a row separated by small gold columns, each slot holding one carved
gold number, left to right exactly: "x1", "x2", "x3", "x5", "x8". The last slot slightly more ornate,
with a small blue gem above it. Scroll ends at both sides. Wide, about 4 times as wide as tall.
Painterly, crisp, no other text.
```

```
A single ornate plaque for a fantasy slot game, on a plain flat green background: a dark cracked
stone plate with a carved gold frame, gold wings and a blue gem at the top, the carved gold number
"x8" in the middle, the whole plaque wreathed in rising orange and red flames with glowing lava
cracks. Centred with margin. Painterly, crisp, no other text.
```

Check the numbers read x1 x2 x3 x5 x8 and x8 before sending.

### 7. Showpiece spotlight (heartbeat cell): received, placement to decide

A glowing gold cell frame came in on Dec 22 (`src/assets/momentfx/spotlight_frame.webp`). The
spotlight had its gold rings taken off on Dec 10 2026, so it isn't placed yet: it could go on the
spotlit cell, or mark the cell a soul lands on.


The board goes dark except one cell, which beats like a heart before a late Scatter lands.
512 × 512, transparent. The burst that follows already has art (`showpiece_burst.png`).

```
A soft round spotlight glow for a fantasy slot game, on a plain black background: a bright ring of
warm gold light with a slightly darker centre (a game piece sits there), fine light rays and small
sparks around the ring, fading smoothly to nothing at the edges. Centred, filling about 80% of the
square. No text.
```

Needs a small code change to use; send it to Claude.

## Win scenes (code is waiting for them)

### 8. Mega and Epic wins: a Heaven and a Hell version (Heaven received)

The Heaven one is in `art/fx/source/winscene_heaven.jpg`; both go in together once the Hell one is in.


The game already decides whether a big win was mostly a Heaven or a Hell win, but has no scene to
show. A backdrop behind the win banner. 2048 × 2048 JPG (it is cut to fit both a phone and a wide
screen, so keep the important parts in the middle 60%).

```
Heaven: a full-screen celebratory backdrop for a fantasy slot game big win: a burst of golden light
from the centre, opening clouds, great white wings at both sides, gold coins and white feathers
flying outward, sunbeams. The centre is a calm bright glow with nothing in it (the win banner goes
there). Painterly, rich gold and cream, no text.
```

```
Hell: a full-screen celebratory backdrop for a fantasy slot game big win: an eruption of fire from
the centre, cracked volcanic rock, black and red demon wings at both sides, gold coins and embers
flying outward. The centre is a calm deep glow with nothing in it (the win banner goes there).
Painterly, rich red, orange and black, no text.
```

These need code to show; send them to Claude.

### 9. Eternal Fortune animation

The Eternal Fortune and MAX WIN banners have art (`src/assets/wins/`), but they still play the sample
game's Epic Win animation and music. That needs an animator (Spine), not a single picture, so there is
no prompt here. A still version can be done with the backdrops in 8.
