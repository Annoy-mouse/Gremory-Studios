# Santa Paws bonus train: approved reference

- `scene.reference.js`: the studio's approved canvas renderer for the train (the handoff's `src/train/scene.js`).
  The game uses a native PixiJS port of it (`src/train/scene.ts`) with the same geometry, timings, easing and draw
  order, so nothing is re-uploaded to the GPU each frame. This file is the reference for the look; it is not loaded
  by the game.
- `original/parts.png` (kept out of git): the approved parts atlas (engine, wagon, gifts, wheel, rod). The game loads a lossless WebP copy
  (`src/assets/train/parts.webp`, the same pixels at half the size).
- `build_foreground.py`: cuts the gifts and snow the waiting wagons hide behind out of the village background (same
  pixels) with the approved feathered edge -> `src/assets/train/foreground.webp` + `foreground.json`.
