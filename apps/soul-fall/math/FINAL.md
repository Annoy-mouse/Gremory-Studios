# Soul Fall math: revision 7d

Built Dec 15-16 2026 from `soul/run.py` and `soul/game_optimization.py`. Revision 7 adds three base-game
moments (the Soul Fall, the Scales, the Rift); revision 7b adds them as one-spin buys; revision 7c gives every
mode a 100,000x max win and adds Max or Nothing; revision 7d baits the x500 Wild in the base game. Revision 6 is in git
history (this file before revision 7).

**Dec 23 2026: Max or Nothing removed** (Jessica: the game doesn't need more modes). Its books, lookup table
and `index.json` entry are gone and `run.py` no longer builds it. No other mode was regenerated: their books,
lookup tables and checksums below are unchanged, so the figures in this file still hold for the 15 modes left.
The checks below were run on the 16-mode build.

**Checks:** all 16 modes return exactly 96.400% (`report.py`); `check_buys.py` passes on every mode;
`soul diff` against the math's own `config_fe_soul.json` shows no differences apart from the mode
descriptions (the math has none); `check_books.py`: ALL MODES OK (every book matches its lookup table, nothing
over 100,000x, RTP from the books 96.400% in every mode); all 203 rules tests pass.

## What changed from revision 7c (revision 7d)

Only the base game and the five Enhancers changed (their books, configs and lookup tables); the other ten modes
are exactly as in revision 7c.

- **The x500 Wild teases** (Jessica, Dec 16 2026: "bait it so people know it exists"): 2% of dead spins show a
  x500 Wild where it touches no winning cluster, about 1 base spin in 80. They pay nothing.
- **The x500 Wild really pays, very rarely:** 1 base spin in 50,000 has a x500 Wild inside a 6-7 royal cluster,
  paying 150x to 1,350x (about 570x). That is 1.14% of the base game's RTP.
- To make room, the 1x-3x wins come 1 in 26 (was 1 in 23), so they still average about 2.4x (the optimizer
  cannot balance that tier lower).
- The base game: wins 1 in 5.18 (was 5.05), standard deviation 51.0 (was 50.7).
- `run.py` and `run_optimizer.py` take `SOUL_THREADS` (books default 2, optimizer default 1); the optimizer
  can be given a list of modes (`python run_optimizer.py base,enhancer_3`).

## What changed from revision 7b (revision 7c)

- **Every mode can reach the 100,000x max win.** Soul Link, Soul's Choice 125x / 250x and the three moment
  spins now have their own max-win rounds (about 1 in 1,000,000 buys). A moment spin's max win comes from the
  moment itself: x500 Wilds (`W500`, the jackpot Wild) inside a planted cluster of one top symbol.
- **Max or Nothing** (2000x, removed Dec 23 2026): one soul fell down a column, stopping in Heaven for the
  100,000x max win (1 in 52) or falling into Hell for nothing.
- **The Scales judge after the cascades:** Judgement falls only once every win of the chain has paid, so a
  Blessing's Wilds start new wins and a Burning ends the spin.
- The base game is unchanged in feel: wins 1 in 5.05, max win 1 in 4,000,000.

## What changed from revision 6

- **Three base-game moments**, each inside one spin (nothing carries over):
  - **The Soul Fall** (1 spin in 90 that pays, about 6x; most falls are teases that pay nothing): a soul
    falls down one column. Mercy (stops in Heaven, 60%): the column's royals become one mid or high symbol.
    Claim (falls into Hell, 40%): the column's Hell cells become Wilds, all x2 (80%) or x3 (20%).
  - **The Scales** (1 in 350, about 20x): each win in a cascade chain tips the scales toward its side; at
    3 wins Judgement falls once. Blessing: 2-4 symbols become x2 Wilds. Burning: every royal burns and new
    symbols fall in.
  - **The Rift** (1 in 400, about 9x): the Earth row's symbols are copied into the cells above and below.
- **Three moment spins** (one base spin, the moment always happens, always a win, no feature can start):
  Soul Fall 25x (two falls, Claim Wilds up to x10), The Rift 50x (a run of 3-6 on the Earth row, copied two
  rows each way), The Scales 100x (Blessing 3-6 Wilds up to x10, or Burning twice).
- **Base game:** the moments' RTP comes mostly from the sub-1x refunds (1 in 10.8 spins, was 1 in 8). Wins
  of 1x and up are about as common as before (1 in 9.5, was 1 in 8.3), wins of 20x and up a little more
  common (1 in 98, was 1 in 116); standard deviation is unchanged (50.7).

## Revision 6 (kept): what changed from revision 5

- **Wild** (W2 / W3 / W5): stands in for every paying symbol, carries x2 / x3 / x5; several wilds in one
  cluster add their multipliers; one wild can complete clusters of two symbols. About 1 opening board in 4
  shows a wild.
- **Cascade multiplier** x1, x2, x3, x5, x8 per spin. Left alone, only about 1 win in 45 cascades again
  (the refills are small), so the `base_chain` tier plants follow-up clusters in the cells that just dropped
  in (never in cells already on the board) and the multiplier really climbs.
- **Max win 100,000x** (was 250,000x): at Stake's risk line, 1 in 4,000,000 base spins.
- **Modes renamed and reworked** (12 of Stake's 20): Soul Link, Soul Tied, the enhancer slider, three
  Soul's Choice tiers. Every mode name passes stake.us's restricted words.
- **Feel fixes**: Soul Link rarer and richer, Soul Tied more often, no planted two-Scatter teases, half the
  sub-1x wins.
- **File size**: every published file under 100 MB (largest 72 MB; revision 5 had 448 MB).
- The book events keep revision 5's schema, plus `meta.wildMultiplier` / `meta.cascadeMultiplier` /
  `meta.wilds` on each win, wild cells as `W2` / `W3` / `W5` on boards, and `tier` / `card` / `judgement`
  on `mystery_selection`. Features keep their event ids (`SOUL_COLLECT_3` is Soul Link, `SOUL_COLLECT_4`
  is Soul Tied) so the front end's feature code still works.

## Modes

| Mode | Price | RTP | Hit rate | Max win | Max win odds |
|---|---|---|---|---|---|
| base | 1x | 96.40% | 1 in 5.18 | 100,000x | 1 in 4,000,000 |
| enhancer_3 (3x) | 2x | 96.40% | 1 in 3.83 | 100,000x | 1 in 1,333,333 |
| enhancer_5 (5x) | 3x | 96.40% | 1 in 3.04 | 100,000x | 1 in 799,936 |
| enhancer_7 (7x) | 4x | 96.40% | 1 in 2.52 | 100,000x | 1 in 571,429 |
| enhancer_10 (10x) | 5.5x | 96.40% | 1 in 2.00 | 100,000x | 1 in 400,040 |
| enhancer_max (15x) | 8x | 96.40% | 1 in 1.49 | 100,000x | 1 in 266,638 |
| soul_link | 20x | 96.40% | every buy | 100,000x | 1 in 1,000,000 |
| soul_tied | 80x | 96.40% | every buy | 100,000x | 1 in 3,698,831 |
| eternal_soul_collect | 500x | 96.40% | every buy | 100,000x | 1 in 8,000 |
| souls_choice_125 | 125x | 96.40% | every buy | 100,000x | 1 in 1,000,000 |
| souls_choice_250 | 250x | 96.40% | every buy | 100,000x | 1 in 1,000,000 |
| souls_choice_500 | 500x | 96.40% | every buy | 100,000x | 1 in 8,000 |
| soul_fall_spin | 25x | 96.40% | every buy | 100,000x | 1 in 1,000,000 |
| rift_spin | 50x | 96.40% | every buy | 100,000x | 1 in 1,000,000 |
| scales_spin | 100x | 96.40% | every buy | 100,000x | 1 in 1,000,000 |

## Base game

Standard deviation 51.0 (revision 7c: 50.7; revision 6: 50.6; Stake's line is 60, so **no risk flags remain**).

| Win | How often |
|---|---|
| anything | 1 in 5.2 (revision 7c: 1 in 5.05; revision 6: 1 in 4.0) |
| under 1x | 1 in 10.9 (revision 6: 1 in 8) |
| at least 1x | 1 in 9.9 (revision 7c: 1 in 9.4; revision 6: 1 in 8.3) |
| 20x and up | 1 in 103 (revision 7c: 1 in 96; revision 6: 1 in 116) |
| 100x and up | 1 in 1,221 (revision 7c: 1 in 1,552) |
| 100,000x | 1 in 4,000,000 |

| Event | How often |
|---|---|
| Soul Link | 1 in 60 (about 11x) |
| Soul Tied | 1 in 300 (about 32x) |
| Pearly Gates / River Styx | 1 in 1,800 each (about 115x / 104x) |
| Six to Heaven | 1 in 120,000 (about 750x) |
| a Soul Fall that pays / the Scales / the Rift | 1 in 90 / 350 / 400 (about 6x / 20x / 9x) |
| a x500 Wild that pays / a x500 Wild tease | 1 in 50,000 (about 570x) / about 1 in 80 |
| a wild multiplies a win | 1 in 92 (revision 6) |
| cascade multiplier reaches x2 / x3 / x5 / x8 | 1 in 21 / 660 / 1,900 / 1,460 (revision 6) |
| Judgement (in features) | 1 in 519 (revision 6) |
| two-Scatter tease | 1 dead spin in 15 (revision 6) |

Dry spells: 80% of spins pay nothing (a Soul Fall tease shows on some of them). A run of 50 spins with no win of
1x or more happens 0.4% of the time; 500 spins with no 20x win, about 0.6%.

## Feature buys

Each pays back its price on 25% of buys; a typical buy returns 46-47% of its price.

## Soul's Choice

Card odds are exact (30/30/30/10). A card is worth the same in every tier it appears in:

| Card | Average |
|---|---|
| Earth Bound | 2.2x |
| Soul Link | 92x |
| Soul Tied | 181x |
| five Scatters (Pearly Gates / River Styx) | 380x |
| five Scatters with Judgement | 720x |
| Six to Heaven (500x tier) | about 1,390x |

| Tier (revision 6 tables) | Pays back | Under 10% of price | Typical buy |
|---|---|---|---|
| 125x | 24.0% | 32.5% | 31% of price |
| 250x | 31.7% | 32.4% | 31% of price |
| 500x | 28.0% | 30.6% | 44% of price |

The richness comes from `CHOICE_PROFILES` in `run.py` (Blue and Green Soul values tilted up), calibrated by
`calibrate_profiles.py`.

## Published files (`soul/library/publish_files/`, 907.2 MB in all)

| File | Size |
|---|---|
| `books_base.jsonl.zst` | 72.3 MB |
| `books_enhancer_10.jsonl.zst` | 76.3 MB |
| `books_enhancer_3.jsonl.zst` | 63.1 MB |
| `books_enhancer_5.jsonl.zst` | 76.3 MB |
| `books_enhancer_7.jsonl.zst` | 76.3 MB |
| `books_enhancer_max.jsonl.zst` | 76.3 MB |
| `books_eternal_soul_collect.jsonl.zst` | 72.2 MB |
| `books_rift_spin.jsonl.zst` | 17.4 MB |
| `books_scales_spin.jsonl.zst` | 37.6 MB |
| `books_soul_fall_spin.jsonl.zst` | 18.7 MB |
| `books_soul_link.jsonl.zst` | 50.5 MB |
| `books_soul_tied.jsonl.zst` | 75.9 MB |
| `books_souls_choice_125.jsonl.zst` | 48.6 MB |
| `books_souls_choice_250.jsonl.zst` | 55.2 MB |
| `books_souls_choice_500.jsonl.zst` | 55.1 MB |

Lookup tables are 1-7 MB each. Simulation counts are in `run.py` (`SIMS`).

A copy of these files is committed at `math/publish_files/` (books and lookup tables through Git LFS), so the
game can be run without regenerating them. Books are deterministic; the lookup tables and `index.json` come from
the optimizer, which draws at random, so a rerun gives different tables at the same RTP. The checksums below are
for the committed copy.

Checksums (SHA-256, first 16 hex digits):

```
bfd7b04fb2c5a003  .gitattributes
39a363e3d14eda0e  books_base.jsonl.zst
99d2f5025f18a358  books_enhancer_10.jsonl.zst
a8fe8f325bb564ca  books_enhancer_3.jsonl.zst
b06ee5ee7038edef  books_enhancer_5.jsonl.zst
f5c9f3406a294206  books_enhancer_7.jsonl.zst
8cf6adeab991bd62  books_enhancer_max.jsonl.zst
ed79fc496d34f72f  books_eternal_soul_collect.jsonl.zst
26a114ab8b85f1a7  books_rift_spin.jsonl.zst
ba62fa9ccc281aea  books_scales_spin.jsonl.zst
b56ae613efdb53ac  books_soul_fall_spin.jsonl.zst
9d8bd38794a50d95  books_soul_link.jsonl.zst
aa451dbc0784c9ae  books_soul_tied.jsonl.zst
08293c17f9a9a3b1  books_souls_choice_125.jsonl.zst
c768534561261ae6  books_souls_choice_250.jsonl.zst
f229696ef3bdf6be  books_souls_choice_500.jsonl.zst
dae8f65116dce6f9  lookUpTable_base_0.csv
e51c5f512aa09cad  lookUpTable_enhancer_10_0.csv
5dfab19667b440df  lookUpTable_enhancer_3_0.csv
e4de450aa9cd844f  lookUpTable_enhancer_5_0.csv
4343deadb7bd152b  lookUpTable_enhancer_7_0.csv
5e491f6243b8726f  lookUpTable_enhancer_max_0.csv
d6fbf8b68e7a264c  lookUpTable_eternal_soul_collect_0.csv
ec7fce8b26447cda  lookUpTable_rift_spin_0.csv
df2a062b9172e9e0  lookUpTable_scales_spin_0.csv
bebfe8e05b3b94de  lookUpTable_soul_fall_spin_0.csv
11a18fc9a61e062c  lookUpTable_soul_link_0.csv
648bc8e24aa4db2a  lookUpTable_soul_tied_0.csv
04fed7935e9efd29  lookUpTable_souls_choice_125_0.csv
13954915240ddf74  lookUpTable_souls_choice_250_0.csv
b48122a399a947cd  lookUpTable_souls_choice_500_0.csv
```

## Pipeline notes

- The 1x-3x tier must average at least twice its smallest win: the Rust optimizer's `create_ancestors` nudge
  boosts wins between the smallest win and half the target, and an empty range there never converges.
- The optimizer needs `optimizer/patches/main.rs.patch` (`print_information` panics on fewer than 10 pigs).
- `run.py --modes base,enhancer_3` regenerates some modes only.
