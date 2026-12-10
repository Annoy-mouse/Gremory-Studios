# Soul Fall math: revision 6 (final)

Built Dec 9 2026 from `soul/run.py` (version 3.0.0) and `soul/game_optimization.py`, the plan in
[PLAN-rev6.md](PLAN-rev6.md). Revision 5 is in git history (this file before commit `5517dce`).

**Every check passes:** all 12 modes return exactly 96.400%; every book matches its lookup table
(`check_books.py`: ALL MODES OK); `scripts/verify_rtp.py` (exact RTP, 10,000,000 simulated spins a mode,
every book against the table, nothing over 100,000x) passes on every mode; `check_buys.py` passes;
`soul diff` against the math's own `config_fe_soul.json` shows no differences; 183 rules tests pass.

## What changed from revision 5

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
| base | 1x | 96.40% | 1 in 4.02 | 100,000x | 1 in 4,000,000 |
| enhancer_3 (3x) | 2x | 96.40% | 1 in 3.08 | 100,000x | 1 in 1,333,333 |
| enhancer_5 (5x) | 3x | 96.40% | 1 in 2.49 | 100,000x | 1 in 800,000 |
| enhancer_7 (7x) | 4x | 96.40% | 1 in 2.09 | 100,000x | 1 in 571,429 |
| enhancer_10 (10x) | 5.5x | 96.40% | 1 in 1.69 | 100,000x | 1 in 400,000 |
| enhancer_max (15x) | 8x | 96.40% | 1 in 1.28 | 100,000x | 1 in 266,667 |
| soul_link | 20x | 96.40% | every buy | 11,396x | |
| soul_tied | 80x | 96.40% | every buy | 100,000x | 1 in 3,500,000 |
| eternal_soul_collect | 500x | 96.40% | every buy | 100,000x | 1 in 8,000 |
| souls_choice_125 | 125x | 96.40% | every buy | 83,875x | |
| souls_choice_250 | 250x | 96.40% | every buy | 80,849x | |
| souls_choice_500 | 500x | 96.40% | every buy | 100,000x | 1 in 8,000 |

## Base game

Standard deviation 50.6 (revision 5: 79.6; Stake's line is 60, so **no risk flags remain**).

| Win | How often |
|---|---|
| anything | 1 in 4.0 |
| under 1x | 1 in 8 (revision 5: about 1 in 4.5) |
| at least 1x | 1 in 8.3 (revision 5: about 1 in 10) |
| 20x and up | 1 in 116 |
| 100x and up | 1 in 1,170 |
| 100,000x | 1 in 4,000,000 |

| Event | How often |
|---|---|
| Soul Link | 1 in 60 (about 11x) |
| Soul Tied | 1 in 300 (about 32x) |
| Pearly Gates / River Styx | 1 in 1,800 each (about 115x / 104x) |
| Six to Heaven | 1 in 118,000 (about 750x) |
| a wild multiplies a win | 1 in 92 |
| cascade multiplier reaches x2 / x3 / x5 / x8 | 1 in 21 / 660 / 1,900 / 1,460 |
| Judgement | 1 in 519 |
| two-Scatter tease | 1 dead spin in 15 (revision 5: 1 in 9) |

Dry spells: 75% of spins pay nothing. A run of 50 spins with no win of 1x or more happens 0.2% of the time;
500 spins with no 20x win, about 1%.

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

| Tier | Pays back | Under 10% of price | Typical buy |
|---|---|---|---|
| 125x | 24.0% | 32.5% | 31% of price |
| 250x | 31.7% | 32.4% | 31% of price |
| 500x | 28.0% | 30.6% | 44% of price |

The richness comes from `CHOICE_PROFILES` in `run.py` (Blue and Green Soul values tilted up), calibrated by
`calibrate_profiles.py`.

## Published files (`soul/library/publish_files/`, 748.6 MB in all)

| File | Size |
|---|---|
| `books_base.jsonl.zst` | 65.3 MB |
| `books_enhancer_10.jsonl.zst` | 71.1 MB |
| `books_enhancer_3.jsonl.zst` | 58.5 MB |
| `books_enhancer_5.jsonl.zst` | 71.0 MB |
| `books_enhancer_7.jsonl.zst` | 71.0 MB |
| `books_enhancer_max.jsonl.zst` | 71.1 MB |
| `books_eternal_soul_collect.jsonl.zst` | 68.8 MB |
| `books_soul_link.jsonl.zst` | 48.0 MB |
| `books_soul_tied.jsonl.zst` | 72.4 MB |
| `books_souls_choice_125.jsonl.zst` | 46.2 MB |
| `books_souls_choice_250.jsonl.zst` | 52.6 MB |
| `books_souls_choice_500.jsonl.zst` | 52.6 MB |

Lookup tables are 1-7 MB each. Simulation counts are in `run.py` (`SIMS`).

A copy of these files is committed at `math/publish_files/` (books and lookup tables through Git LFS), so the
game can be run without regenerating them. Books are deterministic; the lookup tables and `index.json` come from
the optimizer, which draws at random, so a rerun gives different tables at the same RTP. The checksums below are
for the committed copy.

Checksums (SHA-256, first 16 hex digits):

```
677ab047a84d7588  books_base.jsonl.zst
ef70f1971acf9ce0  books_enhancer_10.jsonl.zst
ec973b74ea0ce1d7  books_enhancer_3.jsonl.zst
9641237795ed4dca  books_enhancer_5.jsonl.zst
062628b1a30797bb  books_enhancer_7.jsonl.zst
0897bf04abd6814b  books_enhancer_max.jsonl.zst
ed79fc496d34f72f  books_eternal_soul_collect.jsonl.zst
0b7ffc147181f0f5  books_soul_link.jsonl.zst
aa451dbc0784c9ae  books_soul_tied.jsonl.zst
573bfb3067fa53a7  books_souls_choice_125.jsonl.zst
bf559fb291e95ee4  books_souls_choice_250.jsonl.zst
f229696ef3bdf6be  books_souls_choice_500.jsonl.zst
be30094d1cf2c7d1  lookUpTable_base_0.csv
02bf89092e1ad3aa  lookUpTable_enhancer_10_0.csv
52067b3a5ea46f10  lookUpTable_enhancer_3_0.csv
9e0c0507ad96bb6f  lookUpTable_enhancer_5_0.csv
a6ecda3e923e1a47  lookUpTable_enhancer_7_0.csv
60562287926de274  lookUpTable_enhancer_max_0.csv
41af6231c273d227  lookUpTable_eternal_soul_collect_0.csv
9fbd0ac9c76b05fe  lookUpTable_soul_link_0.csv
0079859c95f65e62  lookUpTable_soul_tied_0.csv
9b13eec45478cf8e  lookUpTable_souls_choice_125_0.csv
8279c5b91456f8b2  lookUpTable_souls_choice_250_0.csv
4426ba4b39fb3627  lookUpTable_souls_choice_500_0.csv
1699ef5cd909745b  index.json
```

## Pipeline notes

- The 1x-3x tier must average at least twice its smallest win: the Rust optimizer's `create_ancestors` nudge
  boosts wins between the smallest win and half the target, and an empty range there never converges.
- The optimizer needs `optimizer/patches/main.rs.patch` (`print_information` panics on fewer than 10 pigs).
- `run.py --modes base,enhancer_3` regenerates some modes only.
