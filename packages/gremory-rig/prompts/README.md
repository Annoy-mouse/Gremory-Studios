# Art prompts for Gremory Rig

Each template has a prompt here that draws art the template can rig by itself:

| Template | Prompt | Fits |
|---|---|---|
| `bee` | [bee-parts.md](bee-parts.md) | bees, wasps, flies, moths and other bugs drawn front-on |

## The workflow, every time
1. **Guide**: one picture of the whole character in the template's rest pose, on flat magenta.
2. **Parts sheet**: the same character taken apart, in the template's order, at the same scale, on flat magenta.
3. **Import sheet** in the editor: check the names, build. It comes out rigged and animated.
4. Line the parts up over the guide (Setup mode: Move, Joint). Play each animation; adjust a key or two if needed.
5. **Save** (the working file) and **Export for game** (the rig file and pictures, for the game's assets folder).

## What makes a parts sheet rig well
These rules are in every template prompt; keep them when writing a new one.
- **Same scale**: drawn in the same chat right after the guide, "exactly the size it is on that character".
- **Fixed orientation**: every limb hangs straight down with its joint at the top, and wings point up and out with
  the root at a known corner. The template's anchors assume it.
- **Complete pieces**: nothing hidden is left blank, and every joint end is rounded and runs a little past the joint.
- **One side only** for pairs. The rig mirrors them, which keeps both sides identical.
- **Wide gaps, flat background**: the importer finds pieces by the background colour (magenta, green or white all
  work), so touching pieces come out as one.
- **Flat style**: one hard shadow shape per area. Gradients and glows smear when parts move against each other.

## Adding a template for a new kind of character
A template is a function in `src/template.js` with three things:
- a **parts list**: names in sheet order, each with where its joint is on the picture (`anchor`) and how it must
  be drawn
- an **assemble** function that places the bones from the parts' sizes
- **animations** written on the template's bone names, so every character built from it moves straight away

Then write its prompt here from `bee-parts.md`: keep the style, scale and cutting rules, and change the character,
pose and parts list. `test/template.test.mjs` checks that a prompt lists exactly the template's parts, in order.
