# Gremory Rig

Gremory Studios' own 2D skeletal animation tool: a browser editor, a file format, and a small player every game can
load. You cut a character into parts, hang the parts on bones, and animate the bones and meshes. One drawing gives you
smooth idle, win, roar or sleep animations without drawing frame by frame. It's our own format and player, so nothing
here depends on Spine or its licence.

Plain ES modules, no build step and no dependencies. It works in plain HTML games (Zombee) and in the Svelte/PixiJS
games, and nothing changes in a game until that game imports it.

## Open the editor

```sh
node packages/gremory-rig/editor/server.mjs     # then open http://127.0.0.1:4848/editor/
```

Press **Example** to open the zombee. The example on its own, playing in a page:
<http://127.0.0.1:4848/examples/zombee/>.

### The fast way: import a parts sheet
1. Draw the character with the template's prompt ([prompts/](prompts/README.md)): a guide picture and a parts sheet.
2. **Import sheet** → pick the template and the sheet (and the guide). The pieces are cut out by the background
   colour and named in reading order; fix any name in the list, then **Build character**.
3. It comes out rigged, with the template's animations (for the bee: idle, blink, cheer, roar, cower, sleep, alert).
   Line the parts up over the guide in Setup mode with Move and Joint. The guide's opacity, size and position are in
   Properties when nothing is selected, and it is never exported to games.

### Build a character by hand (Setup mode)
1. **Add pictures**: one PNG or WebP per part, with a transparent background. Each becomes a part on the selected bone.
2. **+ Bone** adds a bone under the selected one. With the **Joint** tool, drag a bone's joint to where the part should
   pivot (shoulder, neck, wing root). Whatever hangs from it stays where it is.
3. Select a part, then pick its **Bone** in Properties. It stays where it is on screen and now moves with that bone.
4. **Draw order**: ▲ ▼ beside each part. **Anchor**, **placement** and **scale** are in Properties.
5. **Mesh**: give a part columns and rows, for example 3 x 3, so animations can bend it.

### Animate (Animate mode)
1. **+ New** makes a clip. Set its **Length** and **Loop**.
2. Move the playhead on the timeline, or use ← and → to step one frame at 24 fps.
3. Pose with **Move**, **Rotate** (Shift snaps to 15°) or **Scale** (Shift scales one way). Every change is a key. In
   Animate mode, dragging a part moves its bone.
4. **Bend**: drag a mesh's grid points to bend the part. Each drag keys the whole mesh at that time.
5. Click a key on the timeline to select it. Change its **Ease** (linear, in, out, inOut, sineInOut, backOut,
   elasticOut, bounceOut, step and more), drag it to retime it, or Delete it.
6. **+ Event** marks a moment (roar, flap, land) that the game hears, for a sound or an effect.
7. **Then … Preview** plays this clip, then cross-fades into another, to check how they join.

Keys: Space play/pause, V R S P M for the tools, K key the selection, F fit, O onion skin, B show or hide bones, Ctrl+C / Ctrl+V copy and
paste a pose (onto another bone, or the same bone at another time), Delete, Ctrl+Z / Ctrl+Y, Ctrl+S save.
Scroll to zoom; middle-drag or Alt-drag to pan; scroll the timeline to see more tracks.

### Save and export
- **Save** downloads one `.rig.json` with the pictures inside, to keep working on later (**Open** it again).
- **Export for game** downloads the `.rig.json` plus each picture as its own file. Keep them in one folder in the game.
- **Export frames** downloads the current clip as a PNG strip, for anywhere the player can't run.
- Your work is also kept in this browser between visits when it fits (large pictures may not).


### Legs sheet

The bee's prompt message 4 draws cleaner legs: three thighs, one shin for all six legs and a hooked foot. **Import
sheet** → *Legs sheet* replaces the open bee's legs; each foot gets its own joint at the shin's end, so it curls.
Import finds where each leg piece really starts and ends, so every joint pins to the drawing, not the picture's
centre.

### Extras sheet

A template can have more than one sheet. The bee's prompt has a third message for an **extras sheet**: pincers,
squinting eyes, blurred wings, venom, a sting flash, sweat, a snot bubble, buzz lines, a dust puff and toxic breath.
With the bee open, **Import sheet** offers *Extras sheet* and adds the pieces to it, keeping where you put
everything; the template's animations start using them. Sheets are cut by grid cell, so a piece drawn as several
strokes (sweat drops, motion lines) stays one piece.

## Use it in a game

```js
import { RigPlayer } from 'gremory-rig';            // or a relative path to packages/gremory-rig/src/index.js

const bee = await RigPlayer.create(canvas, 'assets/zombee/zombee.rig.json', { scale: 0.5 });
bee.play('idle');                                   // loops
bee.play('cheer', { then: 'idle' });                // once, then back to idle (cross-faded)
bee.play('cower', { mix: 0.3 });                    // cross-fade over 0.3 s
bee.on((e) => { if (e.type === 'event' && e.name === 'roar') sfx.roar(); });
```

`RigPlayer` runs its own frame loop. Pass `{ autoStart: false }` and call `bee.tick(dt)` to drive it from the game's
loop instead. The rig's origin (0, 0) is drawn at `bee.origin`, by default the canvas's bottom centre.

**PixiJS games**: draw the player into a canvas and use it as a texture (`Texture.from(canvas)`, then call
`texture.source.update()` each frame). A native PixiJS renderer is on the list below.

**Lower level**: `solve(rig, pose)` gives every part's matrix, picture, alpha and mesh, so any renderer can draw it.
`Playback` handles clips, cross-fades, queues and events without drawing anything.

## The file format (`format: "gremory-rig"`, `version: 1`)

```jsonc
{
  "format": "gremory-rig", "version": 1, "name": "zombee",
  "images": { "body": { "src": "bee_body.webp", "w": 364, "h": 494 } },
  "bones": [ { "id": "root", "parent": null, "x": 0, "y": 0, "rot": 0, "sx": 1, "sy": 1 },
             { "id": "body", "parent": "root", "x": 0, "y": -395 } ],
  "slots": [ { "id": "body", "bone": "body", "image": "body", "anchor": [0.5, 0.3], "sx": 1.09, "sy": 1.09,
               "alpha": 1, "mesh": { "cols": 3, "rows": 4 } } ],
  "animations": {
    "idle": { "duration": 2.4, "loop": true,
              "tracks": { "bone.body.rot": [ { "t": 0, "v": 0, "ease": "sineInOut" }, { "t": 1.2, "v": 2 } ],
                          "slot.body.mesh": [ { "t": 0, "v": [0, 0, ...] } ] },
              "events": [ { "t": 1.2, "name": "breath" } ] }
  }
}
```

- **Units** are rig pixels, with y pointing down and rotations in degrees, clockwise. Bones are relative to their parent.
- **Draw order** is the order of `slots` (an optional `order` number overrides it).
- **Tracks** (`bone.<id>.<prop>`):
  - `x`, `y` and `rot` are added to the setup pose.
  - `sx` and `sy` multiply it.
  - `slot.<id>.alpha` replaces the part's opacity.
  - `slot.<id>.image` swaps the picture (stepped), for example eyes open or shut.
  - `slot.<id>.mesh` offsets every grid point, in picture pixels: `[dx0, dy0, dx1, dy1, …]`, row by row.
- **Keys** have `t` (seconds), `v` and `ease`, which applies from that key to the next. `ease` is a name or a CSS-style
  cubic-bezier `[x1, y1, x2, y2]`.

## Layout

| Path | What it is |
|---|---|
| `src/core.js` | the format, easing, bone maths, sampling, blending, `Playback` (no DOM; runs in Node) |
| `src/template.js` | templates: a skeleton, part placement and ready animations per kind of character (`bee`) |
| `src/sheet.js` | cutting a parts sheet into pieces in the browser (background key, piece finding) |
| `prompts/` | the art prompts that match each template, and how to write new ones |
| `src/canvas.js` | loading pictures, drawing poses and meshes on a 2D canvas, `RigPlayer` |
| `editor/` | the editor page and its local server (127.0.0.1 only; it never writes files) |
| `examples/zombee/` | the first zombee rig from Zombee's three current pictures, and a demo page |
| `examples/zombee2/` | the Zombee rebuilt from the bee prompt (source pictures in `source/`), fitted to its guide by `build.mjs`; demo page, `?guide` shows the guide behind |
| `test/` | `node --test packages/gremory-rig/test/core.test.mjs packages/gremory-rig/test/template.test.mjs` |

## Status

**Done (v0.1):**
- bones, parts, draw order, anchors
- the setup and animate modes, with Move, Rotate, Scale, Joint and Bend
- keys with 11 easing presets plus cubic-bezier curves
- picture swaps, opacity, mesh bending, events
- cross-fades, queued clips (`then`), playback speed
- onion skin, copy and paste of poses
- undo and redo, autosave, Save and Open, Export for game, Export frames
- Import sheet with the `bee` template and its prompt; a guide picture to line parts up against
- the canvas player, tests, the zombee example

**Next:**
- more templates: a person (arms, legs, head) and a four-legged creature
- snap to guide: line the parts up over the guide automatically
- weighted meshes, where a mesh follows two or more bones (for smooth bends along a tail or an arm)
- IK: drag a hand and the arm follows
- a curve editor for eases
- skins: one rig, different art per title
- a native PixiJS renderer and a Storybook story
- WebM video export
