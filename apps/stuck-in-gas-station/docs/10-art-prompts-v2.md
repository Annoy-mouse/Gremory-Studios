# Zombee v2: art prompts for every piece

Why a v2: the review rejected the game twice for "poor animations" and "low quality assets". v2 art is made to be
animated in pieces (Spine skeletons and code), not flipped frame by frame, so every animated thing comes as a
**parts sheet**: the same object taken apart, each piece separate, so it can bend, swing and squash smoothly.

## How to use these

1. **Paste the STYLE block first, then the piece's prompt.** Every prompt below assumes STYLE is in front of it.
2. **Make the 12 symbols in one session**, and attach `sym_H1` (the first one you're happy with) as a style
   reference for the rest. Do the same for each group (backgrounds, characters, UI).
3. **Transparent PNG wherever the tool allows it.** If it can't, use flat pure magenta #FF00FF, nothing touching
   the edges, and no shadow or glow on the background.
4. **No glows, beams, light rays, motion blur, smoke, sparks or speed lines in the art.** The game draws all of
   those in code now. (Painted glows over magenta were the main source of the halos and pink fringes.)
5. **Parts sheets:** every part on its own, laid out in a grid with clear space around each, nothing overlapping,
   all at the same scale, flat-lit front view unless stated. Hidden areas of a part (where it tucks under another
   part) must be painted in, not left blank: the part will move and show them.
6. Sizes are the minimum; bigger is fine. Keep PNG; never JPEG.

## STYLE (paste before every prompt)

> Premium comic-book slot game art. Bold black ink outlines, consistent line weight, clean cel shading with two
> tone steps and hard-edged shadows, light halftone texture in the shadows only. Night palette: deep violet
> #2A1E3D and indigo shadows, hazard yellow #F5B800, toxic lime green #A6FF3A for anything infected, honey amber
> #F2A20C, rusted orange and gunmetal. Key light from the upper left, a toxic green rim light from below. Crisp,
> sharp, high detail, clean edges, no blur, no painterly smudging, no text unless the prompt asks for it, no
> logos, no brands, no real products. Grotesque-comic, never cute: no big baby eyes, no chibi proportions, nothing
> aimed at children.

---

## 1. Symbols (12)

Each symbol needs **two images**: A, the finished symbol in its calm state, and B, its parts sheet.
- A: 1024x1024, the object centred, filling about 80% of the square, slight three-quarter view.
- B: 2048x2048 parts sheet of exactly that object.

The win animation is then built from the parts (lid pops, liquid sloshes, beam fires), so A is the calm state:
lid closed, light off, mouth shut.

### H1 Fuel Can
A: A battered red metal jerry can, dented, chipped paint, rusty seams, a green biohazard sticker half peeled off,
screw cap closed, a drip of toxic green fuel frozen on its spout.
B: Parts: can body (cap removed), screw cap, handle, spout, three separate toxic green fuel blobs of different
sizes, a fuel splash shape (flat, for the burst).

### H2 Crowbar
A: A heavy steel crowbar, worn grip tape on the handle, nicks along the bar, green slime on the claw end.
B: Parts: crowbar in two pieces split at the middle of the shaft (so it can flex), the claw tip, the grip tape
loose end, three slime drips.

### H3 Flashlight
A: A rugged black-and-yellow metal flashlight, scuffed, a crack in the glass, switched off (the lens dark).
B: Parts: body, lens ring, lens glass dark, lens glass lit (bright warm white, the bulb visible, still no beam),
the switch in up and down positions, a dangling wrist strap.

### H4 Bug Spray
A: A dented aerosol can of bug spray, hazard yellow with black stripes and a bee crossed out on the label (no
words), the nozzle cap on.
B: Parts: can body, nozzle cap, nozzle button pressed and unpressed, a dent overlay, label peel corner.

### L1 Canned Food
A: A dented tin can, faded label with a picture of beans (no words), the lid sealed.
B: Parts: can body without lid, the lid on its own, the lid half peeled up, three beans, a bent pull ring.

### L2 Snacks
A: A crinkled foil snack bag, yellow and green, sealed and puffed, a zig-zag seal top, a picture of crisps on the
front (no words).
B: Parts: bag body sealed, bag top seal on its own, bag torn open (the top ripped), six separate crisps, two foil
shreds.

### L3 Batteries
A: Two chunky cylindrical batteries side by side, gunmetal with hazard yellow bands, slightly corroded terminals.
B: Parts: left battery, right battery, two caps, three corrosion crust bits, a small rubber band that holds them.

### L4 Keys
A: A ring of four keys on a keychain whose fob is a small zombee head, mouth closed, mean-eyed, grotesque.
B: Parts: key ring, each key separately (4), the fob head with jaw closed, the fob's jaw on its own (open), the
fob's eyes open and shut, a small chain link.

### W Beeswax Wild
A: A thick dripping lump of golden beeswax in a rough honeycomb shape, with the word WILD carved into it in chunky
comic letters, wax runs dripping off the bottom.
B: Parts: the wax lump without letters, the word WILD as its own piece, four wax drips of different lengths, a
honeycomb cell cap, three wax blobs.

### F Blighted Bloom
A: An infected flower bud, closed tight, sickly purple petals with toxic green veins, a thorny stem, spores
clinging to it.
B: Parts: stem with leaves, each of six petals separately (open shape), the closed bud as one piece, the open
flower's centre (a glowing green pistil cluster), four spore puffs.

### S Emergency Broadcast (Scatter)
A: A chunky vintage emergency radio, olive metal case, round speaker grille, a bent antenna, a red warning light
(off), a dial.
B: Parts: case, speaker grille, antenna in three segments, warning light off and on, dial knob, two radio wave
arcs (flat shapes, toxic green).

### Z Zombee Swarm
A: A tight cluster of five zombie bees, rotting, torn wings, glowing green eyes, snarling mandibles, packed
together in an angry ball.
B: Parts: one single zombee (wings separate) drawn from the side, the same from the front, and from behind; a
separate left wing and right wing; mandibles open and shut. (The swarm is assembled from these in code.)

---

## 2. The zombee (the character)

The most important piece: reviewers flagged animation twice, and he's always on screen.

### 2A Turnaround (reference, not used in game)
4096x2048. The zombee character in four views side by side: front, three-quarter, side, back. A man-sized
zombie bee: grey-yellow rotting fuzz, exposed ribs on the thorax, one torn wing and one intact wing, six legs,
glowing toxic green eyes, a dripping jaw with mandibles, a cracked stinger. Clearly adult, menacing and funny,
never cute. Same pose in every view: hovering, legs dangling.

### 2B Parts sheet (used for the rig)
4096x4096, three-quarter view, matching the turnaround. Separate parts:
head (no jaw), jaw, left and right mandible, eyes open, eyes half shut, eyes shut, angry brow, antenna left and
right (each in two segments), thorax, abdomen (in two segments), stinger, left forewing, left hindwing, right
forewing (torn), right hindwing, six legs each in an upper and lower piece, three drool strands of different
lengths, a slime splat.

### 2C Expressions
2048x1024. The head only, eight times: neutral, snarling, roaring (jaw wide), scared, cheering, dozing, zapped
(eyes spiralling), frenzied. Same size and position in each.

---

## 3. Hive Queen

### 3A Hive Queen full figure
2048x2048. The queen of the zombee swarm, twice his size, a cracked golden crown fused to her head, regal and
terrifying, rotting purple-and-gold body, four huge veined wings, glowing green eyes, an egg sac, dripping
honey. Front three-quarter view, hovering. Clearly adult.

### 3B Hive Queen parts sheet
4096x4096. Parts: head, crown, jaw, eyes open/shut, thorax, abdomen in three segments, egg sac, four wings
separately, six legs upper and lower, two antennae, three honey drips.

---

## 4. Backgrounds

Each scene comes in **three layers** so it can move with depth (sky drifts, foreground sways): 1 sky, 2 the
scene, 3 foreground. Landscape 3840x2160 and portrait 2160x3840 for each. Leave the middle clear for the reels:
landscape a central area about 55% wide and 75% tall; portrait the middle 60% of the height.

### 4A Base game: the gas station at night
- Layer 1 sky: a stormy night sky over a highway, violet clouds, a sickly green moon behind them. No ground.
- Layer 2 scene (transparent sky): a run-down 24-hour roadside gas station, boarded windows, a flickering canopy
  with tube lights, two old fuel pumps on the left, a store front with smashed glass and a barricaded door on the
  right, a broken sign pole (no words or brand), honeycomb growing in the corners, puddles.
- Layer 3 foreground (transparent elsewhere): weeds, a tipped trash can, broken glass, a dropped bag of snacks,
  along the bottom and edges only.

### 4B Survive the Week (the bonus)
Same three layers, the same station from inside the store: shelves pushed against the window, planks across the
glass, zombee silhouettes pressing on the far side, a wall calendar, emergency lanterns, honeycomb oozing through
the vents.

### 4C to 4H bonus variants
Same three-layer rules and the same store interior as 4B, changed for each bonus:
- 4C Get Bonus: dawn starting to show through the planks.
- 4D Day 4 Start: deeper in the night, a door at the back with heavy fists denting it.
- 4E Beekeeper Bonus: a survivor's beekeeper suit and smoker hanging by the door, a blue protective glow on the
  barricade (paint the suit and smoker only; the glow is done in code).
- 4F Bloom Season: blighted purple flowers bursting through the floor tiles and shelves.
- 4G Last Stand: everything on fire-orange alarm light, the barricade half broken, shell casings on the floor.
- 4H Hive Queen: the whole room crusted in honeycomb, a giant hive mass on the ceiling.

---

## 5. Reel frame and Wild reel

### 5A Reel frame parts
4096x4096 parts sheet, front view: a heavy steel reel frame for a 5x4 grid, riveted gunmetal with hazard stripes
along the top and bottom bars, green glass tubes of toxic slime up both sides, a biohazard badge top centre.
Separate parts: top bar, bottom bar, left pillar, right pillar, four corner pieces, the biohazard badge, a
stretch of hazard stripe that tiles, a slime tube that tiles vertically, three slime drips, two bolts.

### 5B Reel backing
2048x2048: one reel column's back panel: a dark recessed steel channel with a faint honeycomb pattern, tileable
top to bottom.

### 5C Wax lock (an expanded Wild reel)
2048x4096 parts sheet: a full-height steel reel cover filled with golden wax. Parts: the steel frame (empty
inside), a tileable column of honeycomb wax (top to bottom), a top wax cap, a crossbar plate reading WILD, a
small blank multiplier plate in amber, the same in orange, and in toxic green, a chain and a padlock (for Sticky
Wax), four wax drips.

---

## 6. Logo

4096x2048 parts sheet: the game logo, ZOMBEE in chunky dripping honey-gold letters with green slime, on a
honeycomb sign board, with a wooden plaque underneath reading "STUCK IN: THE GAS STATION", a zombee perched on
top. Parts: each letter of ZOMBEE separately (Z, O, M, B, E, E), the honeycomb board, the plaque with its text,
the perched zombee (wings separate), four honey drips.

---

## 7. Events

### 7A Day 4 knock: the door
4096x4096 parts sheet, front view: a battered steel back door of a store. Parts: the door slab, three planks
nailed across it, nails (four), a padlock closed, the padlock open, the shackle snapped, a dent overlay, the door
frame, the door blown open (seen at an angle), splinters (five).

### 7B Survivor's Shield
2048x2048: a riot shield made from a stop-sign-shaped steel sheet and duct tape (no words), with a beekeeper's
mesh over it, held up. Parts: shield, the hand and arm holding it (an adult survivor's gloved hand), tape strips.

### 7C Overrun: the comb wall
4096x4096 parts sheet: a wall of honeycomb crawling with zombees that bursts through glass. Parts: the comb wall
in eight jagged pieces that fit together, the hole's broken edge, twelve glass shards of different sizes, five
single zombees climbing (side views), honey splats.

### 7D Rescue helicopter
4096x2048 parts sheet, side view facing left: a battered olive military-style rescue helicopter (original
design, no markings), hazard-striped tail. Parts: fuselage with the side door open, main rotor blade (one blade,
straight, the rotor is assembled in code), rotor hub, tail rotor (one blade), the skids, a rope ladder in four
segments, the searchlight housing (no beam).

### 7E MAX Mutation letters
3072x1024: the letters M, A and X separately, each a huge riveted steel letter with hazard stripes. Then each
letter again cracked, and again broken in three pieces.

### 7F Swarm meter
1024x1024 sheet: the swarm meter's slot as an empty steel socket, the same with a zombee in it, the same glowing
red (paint the red as solid colour, no glow).

---

## 8. Win celebrations

### 8A Win plaques
Five plaques, each 2048x1024 as a parts sheet: a cracked steel plate wrapped in honeycomb and slime, with the
title as its own piece:
BIG WIN (honey gold), MEGA WIN (gold and orange), EPIC WIN (toxic green), APOCALYPSE WIN (red and black, the
plate on fire-cracked), MAX WIN (gold and the Hive Queen's purple, crowned). Parts each: the plate, the title
lettering, two honeycomb chunks, two slime drips.

### 8B Coin
1024x1024: a gold coin with a bee stamped on it, in 8 rotation steps from face-on to edge-on, side by side.

### 8C Particles
2048x2048 sheet, each small and separate: a honey drop, a slime drop, a wax chunk, a pollen grain, a glass
shard, a wood splinter, a spore, a torn wing scrap, a leaf, a petal. All flat and crisp. (Motion, glow and trails
are done in code.)

---

## 9. Bonus menu

### 9A Bonus cards (7)
Each 1536x2048 portrait, a full painted scene for the bonus menu card, no text (the game writes the name and
price):
- Get Bonus: the gas station under siege at night, a Day 1 calendar page.
- Day 4 Start: the back door bulging under knocking.
- Beekeeper Bonus: a survivor in a beekeeper suit with a smoker facing the swarm (adult, face hidden by the mesh).
- Bloom Season: the store floor erupting with blighted flowers.
- Last Stand: three shields braced against a cracking barricade.
- MAX Mutation: the M, A and X letters under attack by the swarm.
- Swarm Spin: the swarm pouring over the reels.

### 9B Bonus menu tiles (7)
Each in two shapes, landscape 2048x1024 and portrait 1024x1536: the same seven scenes cropped for a menu tile,
the subject on the left (landscape) or top (portrait), the rest calm for text.

### 9C Bonus Hunt slider
1024x1024 sheet: a steel slider knob with a zombee face embossed on it, the slider track (tileable), and the
track's two end caps.

---

## 10. Number font

2048x2048 sheet: the digits 0 to 9, a comma, a full stop, the letter x, a plus sign and a minus sign, in chunky
honey-gold comic lettering with a black outline and a slime drip, all the same height, evenly spaced in a grid.
Then the same set in plain white with a black outline. (No currency symbols: amounts are written by the game so
social mode can show GC and SC.)

---

## Not needed

The Gremory Studios intro, the Game Info screenshots and clips (recorded from the game), and all glows, beams,
light rays, smoke and sparkle (drawn in code).
