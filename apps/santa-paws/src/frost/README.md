# Frost symbols

Layered Christmas symbols for Santa Paws: Blender-rendered art layers, drawn by PixiJS 8 and animated with GSAP 3 (with its `Physics2DPlugin` for the flying pieces). The four low symbols are candy canes: **A** (red, L1), **K** (green, L2), **Q** (blue, L3) and **J** (gold, L4).

## Preview

```bash
pnpm run storybook --filter=santa-paws
```

Open **FROST SYMBOLS → Candy canes** at <http://localhost:6012>:

- **Game board** (6 × 4 at game cell size)
- **Single symbol** (large)
- **Layer inspector** (each art layer on its own)
- **Mobile quality**

The sidebar has controls for:

- idle on or off, and slow motion (× ¼)
- reel landing, anticipation, cracks only, full shatter
- 3-symbol, 5-symbol and large (10) wins, two simultaneous groups, and rapid repeated wins
- quality, plus live FPS, worst frame time and particle count

## Art pipeline (`art/frost/`)

1. `render_symbol.py` builds the symbol in Blender and renders 8 layers with a transparent background, from one camera. It takes about 1 minute on the RTX 5080.

   ```bash
   blender -b --factory-startup --python art/frost/render_symbol.py -- --symbol A --out art/frost/masters/A --size 1024 --samples 256
   ```

   The layers are: background, environment, rear walls, frost, letter, highlights, snow and front rim. Letters are designed as candy-cane centre lines in `LETTERS`; no font is used.

2. `build_atlas.py A` makes the runtime atlases in `src/frost/assets/`:

   - `A_hd.webp` has 512 px tiles (desktop).
   - `A_sd.webp` has 256 px tiles (mobile and low power).
   - `A.json` describes the layout.
   - It also adds the shadow, glow and additive highlight layers, and resizes on premultiplied pixels so edges have no dark fringes.

Masters and previews are not committed; they are reproducible from the script.

## Runtime

```ts
import { createFrostFx, FrostSymbol, loadFrostAtlas, playGroupWins } from './frost';

const fx = createFrostFx(app.renderer, 'ultra');                // shared effects layer: add it ABOVE the board mask
boardParent.addChild(fx.layer);
const atlas = await loadFrostAtlas('A', 'hd');
const sym = new FrostSymbol({ atlas, fx, size: cellPx, seed });  // one per cell
sym.startIdle();
await sym.land();                                                // reel stop
await playGroupWins([[a, b, c], [d, e, f, g]], fx);              // the game's winning positions, in connection order
sym.cleared; // true: the cell is empty; call sym.spawn() / sym.reset() as the game's rules require
```

Each state returns a GSAP timeline, so it can be awaited, paused or killed. The win timeline has these labels:

| Label | Starts at |
| --- | --- |
| `recognise` | 0 |
| `crack` | 0.15 s |
| `break` | 0.35 s |
| `shatter` | 0.5 s |
| `aftermath` | 0.75 s |

It ends at about 1.05 s. For example, `tl.tweenTo('break')` stops just before the pieces separate.

How the shatter works:

- At the start of a win the symbol snapshots its art twice: the cube without the letter, and the letter alone.
- Each snapshot is cut into seeded Voronoi pieces. There are 4 to 7 large letter chunks and 7 to 18 cube shards, depending on quality.
- Each piece is a mesh that shows the real art.
- The cracks are drawn along the same piece boundaries, so the symbol splits where it visibly cracked.
- Snapshots are freed after the win. The atlas textures are shared and never destroyed.

Files:

| File | What it does |
| --- | --- |
| `config.ts` | Quality profiles, stage timings and every visual constant |
| `FrostSymbol.ts` | Layers and states: spawn, idle, land, anticipate, win, reset |
| `fracture.ts` | Voronoi pieces and the crack network |
| `particles.ts` | One pooled particle field per board |
| `group.ts` | Grouped wins with the travelling energy pulse |
| `assets.ts` | Atlas loading |
| `fxTextures.ts` | Effect textures drawn on a canvas once |

Nothing here reads or changes game results. The game decides what won and passes those positions in.
