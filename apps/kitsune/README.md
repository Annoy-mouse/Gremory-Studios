# Kitsune (working title)

A nine-tailed fox slot for Stake Engine: cascading clusters on a 14x7 board that grows into the sky above and the
shadow forest below, a soul (foxfire) collection feature, and a fox who grows a tail for every line you finish.

- `math/`: the final math (see [math/README.md](math/README.md) to run it).
- `FRONTEND_PROMPT.md`: the brief for building the front end.

RTP 96.4% in every mode · max win 250,000x · cluster wins (6+) · cascades.

## The board and the features

- **Board:** 14 rows x 7 columns. The base grid is rows 5–9, columns 0–5 (30 cells). Rows 0–6 are the sky
  (Heaven), row 7 the shrine path (Earth), rows 8–13 the shadow forest (Hell). The 7th column opens only in Six to
  Heaven. Wins open the locked cells around them.
- **Scatters** land on the opening deal and stay. The count picks the feature: 3 → Soul Collect 3, 4 → Soul Collect 4,
  5 → Pearly Gates (3+ in the sky) or River Styx (3+ in the forest, otherwise a 40/60 draw), 6 → Six to Heaven.
  Scatters can land mid-feature and upgrade it.

| Feature (display name) | Spins | Starts on |
|---|---|---|
| Soul Collect 3 (Foxfire) | 5 | the base grid plus the glowing line |
| Soul Collect 4 (Fox Wedding) | 7 | the board the base spin opened |
| Pearly Gates (Inari Shrine) | 8 | that board plus the whole sky |
| River Styx (Shadow Forest) | 7 | that board plus the whole forest |
| Six to Heaven (Kyūbi) | 9 | all 98 cells, all nine tails |
| Eternal Soul Collect (Eternal Foxfire) | 10 | every cell of the six columns; no tails |
| Earth Bound (Lost Path) | 3 | the path row only (Soul's Choice miss); no tails |

**Souls** land each spin and stay: Blue (a value, 0.2x–500x, counted at the end), Golden (opens 3–10 cells),
Green (x2–x50 on up to 5 Blues), Purple (+1/+2 spins, rare), Black (banks every Blue and frees their cells when the
board is crowded), Prism (x2–x50 on the whole feature, big features only). Soul Collect 3 lands 3–6 souls a spin.

## Tails

The fox earns a tail the moment a Golden Soul finishes a whole line **outside the base grid**: 5 sky lines
(rows 0–4) and 4 forest lines (rows 10–13), nine in all.

| Tail | Reward, at once |
|---|---|
| light (sky line) | +1 spin, at most +2 spins a feature (later light tails only glow) |
| dark (forest line) | up to 3 held Blue Souls x2 |
| all nine (kyūbi) | every Blue Soul on the board x2 at the end of the feature |

- Lines already open when a feature starts, or opened all at once by an upgrade, are starting tails with no reward.
- **Near-misses:** a Golden Soul that would finish a line does so half the time (`TAIL_FINISH_CHANCE = 0.50`);
  otherwise that line's last cell stays locked. If all its cells are held back, it becomes a Blue Soul.
- **The glowing line (Soul Collect 3):** one line next to the base grid (row 4 or 10) starts 4 of 6 cells open, and a
  Golden Soul reaches for it first 25% of the time (`GLOW_PULL`).
- Settings in `math/kitsune/run.py`: `LIGHT_TAIL_SPINS`, `LIGHT_TAIL_SPIN_CAP`, `DARK_TAIL_MULT`,
  `DARK_TAIL_TARGETS`, `KYUBI_MULT`, `TAIL_FINISH_CHANCE`, `GLOW_LINE_OPEN`, `GLOW_PULL`.

Book events: `glowLine`, `tailStart`, `tail`, `kyubi`, `nearMiss` on Golden Souls, and `claimedTailRows` /
`tailCount` on upgrades. Field definitions: `FRONTEND_PROMPT.md`, section 3.

## Final math (Nov 22 2026)

500,000 base rounds and 250,000 per buy, optimised at 96.4%. `check_buys.py`, `report.py` and `check_books.py` pass.

| Mode | Cost | Pays back its price | Typical buy | Top win |
|---|---|---|---|---|
| base | 1x | – | – | 250,000x (1 in 10M) |
| soul_collect_3 | 20x | 25% | 47% of price | 29,850x |
| soul_collect_4 | 100x | 25% | 47% | 250,000x |
| souls_choice | 200x | 26% | 57% | 250,000x |
| eternal_soul_collect | 500x | 25% | 47% | 250,000x |

Base game: a win 1 spin in 3.4; Soul Collect 3 about 1 in 40 at about 12x (30% of the return); Soul Collect 4
1 in 1,100; Pearly Gates and River Styx 1 in 3,800 each; Six to Heaven 1 in 150,000.

| Feature (base game) | Earns a tail | Nine tails | A near-miss |
|---|---|---|---|
| Soul Collect 3 | 26% (39% when bought) | 1% | 49% |
| Soul Collect 4 | 61% | 8% | 61% |
| Pearly Gates | 88% | 39% | 81% |
| River Styx | 86% | 38% | 82% |
| Six to Heaven | – | 100% | – |

## Open points

1. **Soul Collect 3 souls are small:** most are 0.2x–0.5x, so a feature is busy but each landing barely counts.
   Fewer, bigger souls on the same budget would feel better, above all for the 20x buy.
2. **Tails can arrive in bursts:** one Golden Soul can finish several lines at once, and light tails after the first
   two give nothing. One tail per Golden Soul, and a small reward on every tail, would build the tension.

Tests: `math/kitsune/test_kitsune.py` (167).
