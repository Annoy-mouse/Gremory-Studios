# Soul Fall: art sizes

How big to paint each piece so it stays sharp at the largest size it is shown. Everything in the game
is measured in **cells** (one board cell = 46 layout units). On a 1920 × 1080 desktop the camera shows
a cell at up to about 127 screen pixels; on a 2× (retina) screen that is about 254 device pixels, and a
phone held upright is about 180. So the rule of thumb is **about 256 px per cell**, and a little more
for anything that fills the screen.

All images: PNG with a transparent background unless it says otherwise. Square images are drawn
centred on their cell. Pictures that fill an area are stretched to fit it exactly, so paint them at the
ratio given.

## Drop-in folder

Pieces that are still drawn in code can take art without any code change: save the image in
`src/assets/art/` under the file name in its row below (PNG, JPG or WebP) and the game uses it; delete it
and the drawing comes back. `src/assets/art/README.md` lists the names.

## Board

| Piece | On screen | Paint at | Now | File / key |
|---|---|---|---|---|
| Symbol (J Q K A, wings, pitchfork, books, Demon, Angel, Scatter) | 1 × 1 cell (90–100% of it) | 512 × 512 master, 256 in game | 512 masters, done | `art/symbols/<SYMBOL>.kra` → `soul art` |
| Soul orb (Blue, Green, Purple, Golden, Prism, Scatter) | 0.84 cell across | 256 × 256 (paint at 512, glow on black is fine) | done; Blue and Golden are Jessica's (`art/souls/BLUE.kra`, `GOLDEN.kra`) | `src/assets/souls/<ORB>.png` |
| **Black Soul** | 0.84 cell | 256 × 256 | **missing** (drawn in code) | `src/assets/art/soul_black.png` |
| Heaven picture (always under the board, revealed cell by cell as it opens; whole once all of Heaven is open) | upright board: 6 wide × 7 tall; sideways board: 7 wide × 6 tall | **two images:** 1536 × 1792 (tall) and 1792 × 1536 (wide) | one 414 × 483: too small, and stretched on the sideways board | tall: `src/assets/zones/zone_heaven.jpg`; wide: `src/assets/art/zone_heaven_wide.jpg` |
| Hell picture | 6 × 6 cells | 1536 × 1536 | 414 × 414: too small | `src/assets/zones/zone_hell.jpg` |
| Heaven clouds (veil over the locked space) | Heaven's area plus a little past the board's sides; square enough to work on both boards | 2048 × 2048, **opaque**, no hard edges (it drifts and is cut by soft holes) | drawn in code | `src/assets/art/fog_heaven.png` |
| Heaven loose clouds (drift over the veil, for depth) | same | 2048 × 2048, **transparent**, a few loose clouds | drawn in code | `src/assets/art/fog_heaven_wisps.png` |
| Hell smoke (veil over the locked space) | Hell's area, as above | 2048 × 2048, **opaque** | drawn in code | `src/assets/art/fog_hell.png` |
| Hell loose smoke | same | 2048 × 2048, **transparent** | drawn in code | `src/assets/art/fog_hell_wisps.png` |
| Earth portal (the Earth row: a column on the sideways board) | 1 × 6 cells (1 × 7 in Six to Heaven) | 256 × 1792, painted to work either way round (it is turned on the upright board) | drawn in code | `src/assets/art/earth_portal.png` |

### Painting Heaven and Hell for the reveal

The pictures sit under the whole board all the time; the clouds and smoke cover every locked cell, and
each cell that opens clears a soft round hole (a little bigger than the cell, so open cells merge into
one opening). Players see the picture through whatever is open, so:

- The **middle rows** (Earth and the two rows either side of it: the 30 cells a round opens with) are
  always visible. Put a clear hint of each world there: gold light and cloud edges on the Heaven side,
  embers and fire glow on the Hell side.
- Put the **best parts** (the gates, the throne, whatever the showpiece is) toward the **far ends**
  (top of Heaven, bottom of Hell): those open last, so they are the payoff.
- The **7th column** has no clouds or smoke (it stays a surprise): in Six to Heaven the pictures widen to fill it.
- Keep the picture **calm behind the cells**: symbols and souls sit on top of it. Big shapes and soft
  detail read better than busy texture.
- The clouds and smoke **drift** slowly and are cut by **soft holes**, so paint them with no hard edges
  and nothing that has to line up with the grid.

## Chains (sideways board)

| Piece | On screen | Paint at | Now (drop-in file) |
|---|---|---|---|
| Chain link, Heaven (gold) | 0.2 cell long, 0.16 wide (heavy chains 1.6×) | 96 × 128, one link seen flat; the next link is the same art squeezed edge-on | drawn in code (`chain_link_heaven`) |
| Chain link, Hell (iron, glowing red) | same | 96 × 128 | drawn in code (`chain_link_hell`) |
| Hook | 0.2 cell | 96 × 96 | drawn in code (`chain_hook`) |

Links repeat along the chain, so one link of each kind is enough.

## Feature UI

| Piece | On screen | Paint at | Now |
|---|---|---|---|
| Feature plaque (feature name and running total) | 6.6 × 1.15 cells | 1680 × 300, with plain ends so it can stretch | drawn in code (`feature_plaque`) |
| Spins orb (spins left, at the plaque's left end) | 2.2 cells across | 512 × 512 | drawn in code (`spins_orb`) |
| Scales (Judgement, tie-break, Soul's Choice) | about two thirds of the screen's height, over the board | 1536 × 1536, the beam and each pan as separate pieces so they can tip | drawn in code |
| Showpiece burst (late Scatter drop, ladder climb) | grows to 8 cells across | 1024 × 1024, rays on transparent | drawn in code (`showpiece_burst`) |

## Backgrounds (JPG, no transparency)

| Piece | Ratio | Paint at | Now |
|---|---|---|---|
| One upright background for every screen | 1884 : 3840 | 1884 × 3840 (Heaven at the top, Hell at the bottom) | **done**: `art/background/soul_base_background.kra` |

On a phone it stands upright behind the board. On a wide screen the board lies sideways (Heaven on the
left), so the game turns the same picture a quarter turn: its top goes to the left. It always covers
the screen, so a little of its edges is cut off on very tall or very wide screens. To update it, save
the Krita file and export a 1440-wide JPG to `src/assets/background/soul_base_background.jpg`, or send
it to Claude. Keep the middle quiet: the board sits there.

## Where things show

- **Sideways board** (desktop, phone held sideways): Heaven on the left, Hell on the right, Earth a
  portal down the middle; the 7th column becomes a row along the top that is hidden until Six to Heaven.
- **Upright board** (phone held upright): Heaven at the top, Hell at the bottom, Earth a row across
  the middle.
- Symbols, souls, numbers and pictures are always shown upright, on either board.

To see a piece at its real size: `pnpm run storybook --filter=soul-fall`, then MODE_BONUS/book
(every feature) and MODE_BASE/bookEvent "scatterLanding (late drop)".
