# Max-win animation: the Queen zombee

Plays once when a round hits the max win. 8 s, 24 fps, 512 × 512, transparent background. Cut from a magenta-screen clip with `../key_magenta.py`.

| File | Use |
|---|---|
| `queen-maxwin-stacked.mp4` (2.6 MB) | **Main file, works in every browser including iPhone Safari.** H.264, 512 × 1024: the picture on top, its transparency (white = solid) underneath. The game recombines them. |
| `queen-maxwin.webm` (3.6 MB) | VP9 with built-in transparency. Simpler to play, but iPhone Safari ignores the transparency, so use it only as a desktop fallback. |
| `queen-maxwin-poster.png` | First frame, for loading and reduced-motion. |

## Playing the stacked MP4 in PixiJS

Load the video as a texture, take the top half as the picture and the bottom half as a mask:

```ts
const video = Texture.from('queen-maxwin-stacked.mp4');            // muted, playsinline, no loop
const half = (y: number) => new Texture({ source: video.source, frame: new Rectangle(0, y, 512, 512) });
const picture = new Sprite(half(0));
const mask = new Sprite(half(512));
picture.mask = mask;                       // luminance mask: needs a filter or a MaskFilter reading the red channel
```

PixiJS masks use alpha, not brightness, so in practice add a small filter that copies the mask's red channel into the picture's alpha (about 10 lines of GLSL). The front-end plan (`docs/04-front-end-plan.md`) should list this with the max-win celebration.

## Known limits

- A few slime drips reach the bottom edge of the source video and are clipped there.
- Sound is not included; the max-win sting comes from the game's own audio.
