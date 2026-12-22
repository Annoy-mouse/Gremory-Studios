# Soul Fall: art still needed, with prompts

Checked on 2026-12-22 against `src/assets/` and the pieces the game still draws in code. Each prompt is
written to match the art already in the game: the gold carved lettering and cracked lava stone of the
moment titles (`src/assets/momentfx/title_*.webp`) and the painterly look of the bonus cards.

Sizes come from `READMEART.md` (about 256 px per board cell). "Transparent" means a PNG with no
background. Most image tools can't paint true transparency: ask for a plain black background instead
(the prompts say so where it matters), and Claude can cut it out.

If your tool takes a negative prompt, use this one for every piece unless the piece says otherwise:
`text, letters, numbers, words, watermark, signature, logo, frame, border, photo, 3d render, blurry, people, faces`.

## The Descent (needed before the mode ships)

### 1. "THE DESCENT" title banner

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

### 2. The four gate markers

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

### 3. The floor breaking (Hell)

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

### 4. Black Soul (`soul_black.png`)

512 × 512 (shown at 256), the same size and framing as the other soul orbs in `src/assets/souls/`.

```
A single glowing soul orb for a fantasy slot game, centred on a plain black background, filling about
84% of the square image: a sphere of swirling black and deep violet smoke with a dark core, thin
crimson lightning veins, a faint cold purple rim light, small wisps curling off its edge. Same style
and lighting as a set of jewel-like glowing soul orbs, painterly, crisp edge, no text.
```

### 5. Earth portal (`earth_portal.png`)

256 × 1792, transparent, one long strip: the Earth row between Heaven and Hell. The game turns it on
the upright board, so it must look right either way round (no up or down in it).

```
A long thin vertical strip, 1 to 7 ratio, for a fantasy slot game, on a plain black background: a
glowing rift between two worlds, a seam of soft green and earthy gold light with drifting dust,
roots and small stones along both edges, gold light bleeding in from one side and red ember light
from the other, symmetrical along its length so it can be turned around. Calm in the middle so game
pieces can sit on it. Painterly, no text, no hard edges at the ends.
```

### 6. Cascade multiplier plaque

The plate on the top bar showing x1 to x6 (the game writes the number). About 2.2 : 1. Paint
1024 × 464, transparent. Two images: the plain plate and its flaming x6 version.

```
A small ornate nameplate for a fantasy slot game, on a plain black background, front view: a dark
obsidian plate with a carved gold trim, small gold wings at each end, an empty dark centre for a
number. Wide shape, about twice as wide as tall, centred with margin around it. Painterly, crisp,
no text, no numbers.
```

For the x6 version, add: `the plate is wreathed in rising red and orange flames, the gold trim glowing
white hot`. These need a small code change to use (not a drop-in slot yet); send them to Claude.

### 7. Showpiece spotlight (heartbeat cell)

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

### 8. Mega and Epic wins: a Heaven and a Hell version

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
