# Soul Collector: art sizes

How big to paint each piece so it stays sharp at the largest size it is shown. Everything in the game
is measured in **cells** (one board cell = 46 layout units). On a 1920 × 1080 desktop the camera shows
a cell at up to about 127 screen pixels; on a 2× (retina) screen that is about 254 device pixels, and a
phone held upright is about 180. So the rule of thumb is **about 256 px per cell**, and a little more
for anything that fills the screen.

All images: PNG with a transparent background unless it says otherwise. Square images are drawn
centred on their cell. Pictures that fill an area are stretched to fit it exactly, so paint them at the
ratio given.

## Board

| Piece | On screen | Paint at | Now | File / key |
|---|---|---|---|---|
| Symbol (J Q K A, wings, pitchfork, books, Demon, Angel, Scatter) | 1 × 1 cell (90–100% of it) | 512 × 512 master, 256 in game | 512 masters, done | `art/symbols/<SYMBOL>.kra` → `soul art` |
| Soul orb (Blue, Green, Purple, Golden, Prism, Scatter) | 0.84 cell across | 256 × 256 | done | `src/assets/souls/<ORB>.png` |
| **Black Soul** | 0.84 cell | 256 × 256 | **missing** (drawn in code) | `src/assets/souls/BLACK.png` |
| Heaven picture (shows once all of Heaven is open) | upright board: 6 wide × 7 tall; sideways board: 7 wide × 6 tall | **two images:** 1536 × 1792 (tall) and 1792 × 1536 (wide) | one 414 × 483: too small, and stretched on the sideways board | `src/assets/zones/zone_heaven.jpg` (JPG fine) |
| Hell picture | 6 × 6 cells | 1536 × 1536 | 414 × 414: too small | `src/assets/zones/zone_hell.jpg` |
| Earth portal (the Earth row: a column on the sideways board) | 1 × 6 cells (1 × 7 in Six to Heaven) | 256 × 1792, painted to work either way round (it is turned on the upright board) | drawn in code | not wired yet |

## Chains (sideways board)

| Piece | On screen | Paint at | Now |
|---|---|---|---|
| Chain link, Heaven (gold) | 0.2 cell long, 0.16 wide (heavy chains 1.6×) | 96 × 128, one link seen flat; the next link is the same art turned edge-on | drawn in code |
| Chain link, Hell (iron, glowing red) | same | 96 × 128 | drawn in code |
| Hook | 0.2 cell | 96 × 96 | drawn in code |

Links repeat along the chain, so one link of each kind is enough.

## Feature UI

| Piece | On screen | Paint at | Now |
|---|---|---|---|
| Feature plaque (feature name and running total) | 6.6 × 1.15 cells | 1680 × 300, with plain ends so it can stretch | drawn in code |
| Spins orb (spins left, at the plaque's left end) | 2.2 cells across | 512 × 512 | drawn in code |
| Scatter meter slot (empty and lit) | 0.62 cell | 160 × 160, two images | drawn in code |
| Scales (Judgement, tie-break, Soul's Choice) | about two thirds of the screen's height, over the board | 1536 × 1536, the beam and each pan as separate pieces so they can tip | drawn in code |
| Showpiece burst (late Scatter drop, ladder climb) | grows to 8 cells across | 1024 × 1024, rays on transparent | drawn in code |

## Backgrounds (JPG, no transparency)

| Piece | Ratio | Paint at | Now |
|---|---|---|---|
| Desktop / sideways phone | 2039 : 1000 | 3840 × 1884 (2560 × 1256 at least) | cathedral, 768 × 1376: too small for wide screens |
| Phone held upright | 1242 : 2208 | 1242 × 2208 at least | cathedral, 768 × 1376: too small |

Keep the middle of each background quiet: the board sits there.

## Where things show

- **Sideways board** (desktop, phone held sideways): Heaven on the left, Hell on the right, Earth a
  portal down the middle; the 7th column becomes a row along the top that is hidden until Six to Heaven.
- **Upright board** (phone held upright): Heaven at the top, Hell at the bottom, Earth a row across
  the middle.
- Symbols, souls, numbers and pictures are always shown upright, on either board.

To see a piece at its real size: `pnpm run storybook --filter=soul-collector`, then MODE_BONUS/book
(every feature) and MODE_BASE/bookEvent "scatterLanding (late drop)".
