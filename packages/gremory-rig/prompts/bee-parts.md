# Bee parts sheet (template: `bee`)

Two pictures make one animated character:

1. **The guide**: the whole bee, front view, in its rest pose.
2. **The parts sheet**: the same bee taken apart, 20 pieces in a fixed order.

Then, in the Gremory Rig editor: **Import sheet** → template *Bee / bug* → choose the parts sheet, and the guide as the
guide picture → check the names → **Build character**. It comes out rigged, with idle, blink, cheer, roar, cower,
sleep and alert already animated. You then line the parts up over the guide (Move and Joint, a few minutes) and Save.

How to use the prompts: paste **Message 1** in a new chat (attach a picture whose style you like, for example the
current Zombee logo). When the guide is right, send **Message 2** in the same chat, so it draws the parts from the
bee it just made. If a sheet comes out wrong, say what to fix ("redo, the legs must hang straight down").

For another bee-like character (a wasp, a fly, a moth), change only the **CHARACTER** paragraph in both messages.

## Message 1: the guide

```
You are the lead artist on a comic-book slot game. Draw ONE character, front view, for an animator who will cut
it into parts and animate it.

CHARACTER
The Zombee: an adult rotting zombie bee, the mascot of "Zombee: Stuck In The Gas Station". Spooky but fun,
cartoon horror, never gory, clearly an adult (not cute, not baby-like). Fuzzy honey-gold chest with bald rotten
patches, a striped gold-and-black belly with a stitched-up seam, one glowing toxic-green eye bigger than the other,
a skull-like face with a dark open mouth and a lower jaw of crooked teeth, two curled antennae, four tattered
see-through wings (two big front ones, two small back ones), six thin brown jointed legs with claw feet, a short
steel-grey stinger. Goofy menace.

THE STYLE
- Classic cartoon comic-book ink, drawn by hand with a brush pen. A thick, bold black outline around the outside of
  every shape, medium lines inside for the main shapes, thin lines for small details. Lines swell and taper like real
  brush strokes, with a slight hand-drawn wobble. Not vector, not traced, not digital-clean.
- Simple flat colour, like a Saturday-morning cartoon or an indie horror comic. Each area is one flat colour with ONE
  simple darker shadow shape with a hard edge, and one small white shine where it is wet or shiny. No soft shading,
  no gradients, no painted texture, no 3D look.
- Bright, punchy colours: honey gold, toxic lime green, purple, steel blue-grey, with solid black for the darkest
  areas. Nothing muddy or washed out.
- Low detail, readable when small. Big simple shapes over lots of small marks.
- No text, letters, numbers, logos or brands.

THE POSE (exactly this; the animation starts from it)
- Straight front view, perfectly symmetrical left to right except for the eyes.
- Hovering in place, body upright, head straight on top of the chest.
- Mouth closed (jaw up), both eyes open.
- Wings spread out and up on both sides like a "V", front wings above the back wings.
- Legs hanging relaxed: the front pair angled out the most, the back pair hanging nearly straight down; every leg
  bends gently at the knee, feet pointing down.
- Stinger pointing straight down.

THE PICTURE
- Square, the bee filling about 80% of the height, centred.
- Flat pure magenta background (#FF00FF), one even colour, no shadow, no floor, no glow, nothing else in the picture.
```

## Message 2: the parts sheet

```
Now draw the SAME bee taken apart into separate pieces for animation, on ONE square sheet. Same style, same
outline thickness, same colours, and EXACTLY THE SAME SCALE as the bee you just drew: each piece must be the size
it is on that bee, so they fit back together.

LAYOUT: 5 rows of 4 pieces, in this exact order, left to right, top to bottom. Each piece alone in its own
space, centred in an invisible grid cell, with a wide gap of plain background all around it. Pieces never touch or
overlap. No labels, numbers, grid lines or arrows.

Row 1
 1. head: face on, WITHOUT the antennae and WITHOUT the lower jaw. The mouth is a wide dark open hole, ringed by
    lips, in the lower part of the face. Eyes
    left empty: the eye sockets are drawn as dark round holes.
 2. jaw: a row of crooked lower teeth on a strip of dark gum, exactly as wide as the mouth hole. Nothing else: no
    jaw bone, no mandibles, no pincers or prongs.
 3. eye-big: the bigger glowing green eye alone, round, with its black outline.
 4. eye-small: the smaller glowing green eye alone.
Row 2
 5. eye-big-shut: the bigger eye closed: a rotten eyelid with a curved line, same size and outline as eye-big.
 6. eye-small-shut: the smaller eye closed, same size as eye-small.
 7. antenna: ONE antenna standing straight up, its base at the bottom, the tip curling to the left.
 8. thorax: the fuzzy chest alone, a round shape, COMPLETE: no holes, gaps or sockets where the head, wings, legs or
    belly join; just fur all the way round.
Row 3
 9. abdomen: the striped belly with its stitched seam, hanging straight down, its top edge rounded (that is where it
    joins the chest). No stinger.
10. stinger: the stinger alone, pointing straight down, base at the top.
11. wing-fore: ONE big front wing, the bee's left wing as you see it on the picture: root at the bottom-right
    corner, tip reaching up and to the left.
12. wing-hind: ONE small back wing, drawn the same way: root at the bottom right, tip up and to the left.
Row 4
13. leg-front-upper: the thigh of a front leg alone, hanging straight down, the hip at the top.
14. leg-front-lower: the shin of a front leg with its claw foot, hanging straight down, the knee at the top.
15. leg-mid-upper: the thigh of a middle leg, hanging straight down.
16. leg-mid-lower: the shin and claw foot of a middle leg, hanging straight down.
Row 5
17. leg-back-upper: the thigh of a back leg, hanging straight down, a little longer than the others.
18. leg-back-lower: the shin and claw foot of a back leg, hanging straight down.
19. drool: one drip of toxic green drool hanging down, its top at the top.
20. brow: an angry stitched brow ridge that would sit across the top of both eyes, used when it roars.

RULES FOR CUTTING (important)
- Draw ONLY the bee's left-side pieces where there is a pair (antenna, wings, legs); they are mirrored for the
  right side. Do not draw a second copy.
- Every piece is complete, including the parts that are normally hidden under another piece. Each joint end (hip,
  knee, wing root, antenna base, top of the belly, jaw hinge) is a smooth ROUNDED end that runs a little past the
  joint, so nothing shows a gap when it bends.
- Every piece is fully outlined on all sides with the same thick black outline, including its joint ends.
- No cast shadows, no glow spilling onto the background, no motion lines, no extra props.
- Flat pure magenta background (#FF00FF), one even colour.
```

## Message 3: the extras sheet (optional)

More expression and effects: pincers, squinting eyes, blurred wings for fast buzzing, venom, a sting flash, sweat, a
snot bubble, buzz lines, a dust puff and toxic breath. Send it in the same chat after message 2 (or attach the guide
in a new chat). Then in the editor, with the bee open: **Import sheet** → Sheet: *Extras sheet* → **Build character**.
It is added to the open bee, keeping where you put everything, and the animations start using the new pieces.

```
Now draw 12 EXTRA pieces for the SAME bee, on ONE square sheet. Same style, same outline thickness, same colours,
and EXACTLY THE SAME SCALE as the bee you drew first: each piece is the size it would be on that bee.
(If you can't see that bee in this chat, match the attached picture exactly.)

LAYOUT: 3 rows of 4 pieces, in this exact order, left to right, top to bottom. Each piece alone in its own space,
centred in an invisible grid cell, with a wide gap of plain background all around it. Pieces never touch or overlap.
No labels, numbers, grid lines or arrows.

Row 1
 1. mandible: ONE pincer, the bee's left one as seen on the picture: a curved, hooked mandible like a beetle's
    pincer, brown and rotten, with a few jagged inner teeth. Its rounded root (hinge) at the TOP, curving down and
    to the right, the sharp hooked tip pointing right. It sits beside the mouth and the two tips nearly meet under
    the chin.
 2. eye-big-squint: the bigger glowing green eye half closed by an angry, droopy rotten eyelid across the top
    half. Same size and outline as the open eye.
 3. eye-small-squint: the smaller eye, half closed the same way.
 4. wing-fore-blur: the big front wing again, same shape and size, as if buzzing fast: faded, softer and more
    see-through, with 2 or 3 thin curved motion streaks inside its outline. Root at the bottom right, tip up and to
    the left.
Row 2
 5. wing-hind-blur: the small back wing buzzing fast, drawn the same way as piece 4.
 6. venom: a fat drop of glowing toxic-green venom hanging down, its top at the top (it drips from the stinger).
 7. sting-burst: a jagged comic-book impact burst, 8 spiky points, toxic lime green with a white centre and a
    thick black outline. No text inside.
 8. sweat: two blue-white sweat drops, side by side, cartoon style.
Row 3
 9. snot-bubble: a round shiny green snot bubble, see-through, for when he snores.
10. buzz-lines: three short curved motion lines, black ink, fanned out, as one piece.
11. puff: a small round cartoon dust cloud, pale grey-purple with a black outline.
12. toxic-breath: a curling cloud of toxic green breath, puffy, with a black outline, wider at one end.

RULES
- Every piece is complete and fully outlined on all sides with the same thick black outline.
- No cast shadows, no glow spilling onto the background, no extra props.
- Flat pure magenta background (#FF00FF), one even colour.
```

## Message 4: the legs sheet (optional)

Cleaner legs in joints: three thighs, one shin used for all six legs, and a hooked foot on its own joint so it can
curl. In the editor, with the bee open: **Import sheet** → Sheet: *Legs sheet* → **Build character**. The bee's legs
are replaced and everything else stays where you put it.

```
Now draw the SAME bee's legs again as 6 separate pieces, on ONE square sheet. Same style, outline, colours and
scale as the bee. Each piece hangs straight down with a round ball joint at its top.

LAYOUT: 2 rows of 3 pieces, in this exact order, left to right, top to bottom. Each piece alone in its own space,
centred in an invisible grid cell, with a wide gap all around it. No labels, numbers or grid lines.

Row 1
 1. leg-front-upper: a thigh: ball joint at the top, a long tapering segment with 2 small bristles, a flat end at
    the bottom where the knee joins.
 2. leg-mid-upper: the same thigh again.
 3. leg-back-upper: the same thigh, a little longer.
Row 2
 4. leg-lower: a shin: ball joint at the top, then 4 or 5 short beaded segments getting thinner, ending in a round
    tip. NO foot or claw on it.
 5. foot: a hooked claw foot: a small ball joint at the top right, then a curved claw sweeping down and to the
    left to a sharp point.
 6. foot-mirror: the same claw foot facing the other way.

RULES
- Every piece complete and fully outlined with the same thick black outline. No shadows, no glow.
- Flat pure magenta background (#FF00FF), one even colour.
```

## If it goes wrong

| Problem | Say |
|---|---|
| Pieces touch or overlap | "redo with much wider gaps; no piece may touch another" |
| Pieces at different sizes | "redo, every piece exactly the size it is on the guide bee" |
| Legs drawn bent or at an angle | "redo, every leg piece hanging straight down, joint at the top" |
| Two copies of a paired piece | "redo, only the bee's left antenna, wings and legs, once each" |
| Jaw drawn with prongs or a jaw bone | "redo the jaw: only a row of teeth on a strip of gum, as wide as the mouth" |
| Holes or sockets on the chest | "redo, the chest is a complete round fur shape with no holes" |
| Soft shading or gradients | "redo, flat colour with one hard-edged shadow shape, no gradients" |
| Two pincers drawn | "redo, draw only ONE mandible, the left one" |
| Wrong order | No need to redo: fix the names in the Import sheet dialog |

The importer finds the pieces by the background, so the order only sets the names it suggests. Any wrong name can
be picked from the list before building.
