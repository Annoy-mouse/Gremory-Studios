# Christmas tree Scatter

The Scatter (`S`) is a freestanding cartoon Christmas tree with a gold-rimmed red **S**, made from layered Blender
renders, assembled in PixiJS, animated with GSAP and given its own synthesised Christmas sounds. It never cracks or
breaks: it lights up. It only plays states; every game decision comes from the game.

Preview everything in Storybook: **SCATTER → Christmas tree** (single tree, board at game size, mobile). Click
*Tap to enable sound* first.

## Files

| Path | What |
|---|---|
| `art/scatter/render_tree.py` | Blender scene: boughs, snow, garland, lights, baubles, candy canes, pot, star, the S. `--mode preview` renders one image, `--mode layers` the art layers + `layout.json` (bulb and bauble positions) |
| `art/scatter/build_atlas.py` | packs the layers into `assets/scatter_hd.webp` (desktop) and `scatter_sd.webp` (mobile); cuts each bauble into its own sprite; writes the paytable picture `src/assets/paytable/S.png` |
| `art/scatter/make_sounds.py` | synthesises the 8 cues (math-sdk Python, needs numpy); WAVs go to `art/scatter/sounds/` |
| `art/scatter/encode_sounds.py` | encodes the sprite to `.ogg` + `.mp3` with Blender's built-in ffmpeg |
| `ScatterTree.ts` | the tree: layers, idle, `land`, `anticipate`, `calm`, `celebrate`, `reset` |
| `group.ts` | several trees at once: celebration with golden comets between trees, anticipation, calm |
| `audio.ts` | the sound sprite (Howler), follows the game's sound-effect volume and mute; manages the anticipation loop |
| `game.ts` | the game hooks (below) |
| `config.ts` | timings and sizes |

Rebuild after changing the art:

```bash
"C:/Program Files/Blender Foundation/Blender 5.3/blender.exe" -b --factory-startup --python art/scatter/render_tree.py -- --look S --mode layers --out art/scatter/masters/S --size 1024 --samples 128
python art/scatter/build_atlas.py
```

Rebuild the sounds: `math-sdk/env/Scripts/python.exe art/scatter/make_sounds.py`, then
`blender -b --factory-startup --python art/scatter/encode_sounds.py`.

## In the game

| Game event | Tree |
|---|---|
| a Scatter lands (reel drop) | `land(order)`: order = Scatters landed so far this spin (the game's `scatterCounter`). 1st: small bounce + chime; 2nd: harder bounce, stays lit, stronger chime; 3rd+: the magical impact chime |
| the reels anticipate (`Anticipations.svelte`; the game anticipates only when another Scatter can still land) | every landed tree anticipates; the anticipation intro + loop replace `sfx_anticipation` |
| the reveal ends (`bookEventHandlerMap` `reveal`) | fewer than 3 Scatters on the real grid: the trees calm down, soft resolve chime if there was anticipation; 3+: they keep glowing |
| `freeSpinTrigger` / `freeSpinRetrigger` animate the Scatters (`win`) | all trees celebrate together (`celebrateTrees`, level = number of trees); the bonus flourish replaces `sfx_scatter_win_v2`; the game's free-spins intro follows when they have settled |
| `explosion` | Scatters never break: completes immediately |

Nothing here reads or changes the maths, the reel outcome or the timing of the reels.

## Celebration stages (`CELEBRATE` in config.ts)

confirm 0 s → awaken 0.2 s → buildup 0.5 s → grand 0.85 s → settle 1.35 s → end ~1.85 s. More Scatters (4, 5, 6)
add particles, longer light patterns and an extra light sweep; the art is the same.

## Sounds

Original and synthesised (no samples): celesta, orchestral bells, crystal chimes, sleigh bells, warm strings, a light
room; all in D major. `scatter_land_1/2/3`, `scatter_anticipation_start`, `scatter_anticipation_loop` (seamless,
150 bpm), `scatter_anticipation_resolve`, `scatter_bonus_trigger`, `scatter_tree_magic`. A sound designer can replace
any cue: keep the sprite names and lengths in `assets/audio/scatter_sounds.json`.

**Anticipation sleigh bells:** `assets/audio/anticipation_sleigh.mp3` is the studio's own sleigh-bell recording. Its steady middle (0.35–4.5 s) loops under the anticipation music while the reels snow (`components/SnowAnticipation.svelte`), and fades out when the anticipation ends. To use a different recording, replace the file and adjust the `loop` range in `audio.ts`. The synthesised `scatter_sleigh_loop` stays in the sprite as a spare.

## Quality

Uses the frost quality profiles (`ultra`, `high`, `mobile`, `low`): mobile and low load the small atlas and fewer
particles; low has no idle snow, sparkles or light sweeps.
