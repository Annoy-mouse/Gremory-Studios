# 3. Math model and simulation report

Game ID `stuck_in_gas`. Built with the Stake Engine Math SDK (`github.com/StakeEngine/math-sdk`, commit `141b4e89065ac4400769709a919259a923430c4d`, the studio pin). Source: `math/stuck_in_gas/`. All figures below are **weighted by the published lookup tables**, so they are the numbers the RGS will actually pay. Full tables: `docs/03a-full-math-report.md` (a copy of `math/stuck_in_gas/library/report.md`, which every run regenerates). Final run: 16 December 2026, after the 15,000x cap, the Last Stand mode and the fixed bonus prices (books about 25 minutes on 4 threads), exit 0. **Rebuilt fresh on 17 December 2026 for the Stake upload**, all 12 modes with no change to weights, prices or paytables: every figure in this report came out the same, and all 12 modes pass the SDK's SHA-256 and payout hash checks.

## 3.1 Summary

| Mode | Cost | RTP | Hit rate | Std dev (per cost) | Max win | Max win odds | Books simulated |
|---|---|---|---|---|---|---|---|
| Base game (`base`) | 1x | 96.30% | 36.41% | 31.09 | 15,000x | 1 in 1,302,676 | 1,000,000 |
| Bonus Hunt 5x (`bonus_hunt_5`) | 2.7x | 96.30% | 37.12% | 25.56 | 15,000x | 1 in 255,233 | 500,000 |
| Bonus Hunt 10x (`bonus_hunt_10`) | 4.7x | 96.30% | 38.15% | 20.29 | 15,000x | 1 in 127,589 | 500,000 |
| Bonus Hunt 20x (`bonus_hunt_20`) | 8.8x | 96.30% | 40.24% | 15.21 | 15,000x | 1 in 63,793 | 500,000 |
| Bonus Hunt 40x (`bonus_hunt_40`) | 17x | 96.30% | 44.41% | 11.07 | 15,000x | 1 in 31,894 | 500,000 |
| Get Bonus (`get_bonus`) | 100x | 96.30% | 100.00% | 4.11 | 15,000x | 1 in 6,652 | 300,000 |
| Day 4 Start (`day_4_start`) | 125x | 96.30% | 100.00% | 4.16 | 15,000x | 1 in 3,602 | 300,000 |
| Beekeeper Bonus (`beekeeper_bonus`) | 250x | 96.30% | 100.00% | 2.82 | 15,000x | 1 in 2,028 | 300,000 |
| Bloom Season (`bloom_season`) | 500x | 96.30% | 100.00% | 2.56 | 15,000x | 1 in 356 | 300,000 |
| Last Stand (`last_stand`) | 1000x | 96.30% | 100.00% | 1.81 | 15,000x | 1 in 201 | 300,000 |
| MAX Mutation (`max_mutation`) | 1000x | 96.30% | 6.42% | 3.68 | 15,000x | 1 in 15.6 | 100,000 |
| Swarm Spin (`swarm_spin`) | 20x | 96.30% | 96.75% | 2.93 | 15,000x | 1 in 1,016,483 | 200,000 |

- **Target RTP 96.30%** in every mode: the middle of the 96.0–96.7% band, leaving room either way.
- **Max win 15,000x** in every mode (raised from 5,000x on 16 Dec 2026), reachable in every mode at far better than the 1 in 10,000,000 floor.
- **Bonus prices are fixed by design** (Get Bonus 100x, Day 4 Start 125x, Beekeeper 250x, Bloom Season 500x, Last Stand 1000x, Swarm Spin 20x). Each mode's contents were tuned to sit near 96.3% at its price, then weighted to exactly 96.30%.
- **Bonus Hunt (Dec 16):** four base-game modes where the trigger chance is 5, 10, 20 or 40 times the natural one (`BONUS_HUNT` in game_config.py; weights.py multiplies the trigger probability). Bonus about 1 in 61, 31, 15 and 7.7 spins. Costs 2.7x, 4.7x, 8.8x and 17x were set from the natural cost of each step (2.669, 4.724, 8.833, 17.052x) and tilted to 96.30%; largest weight change about 2%. Share of rounds at 10,000x+ (of the base bet): 0.0009%, 0.0019%, 0.0037%, 0.0074%; at 5,000x+: 0.004%, 0.007%, 0.014%, 0.027%. All far under the 1% and 5% limits. The four modes share one book set (same conditions and seed); only their lookup tables differ.
- **MAX Mutation (Dec 16):** one event per round (`maxAttack`), no reels. A win is drawn at p = 0.963 × 1000 / 15000 = 6.42% and pays exactly 15,000x; a loss names the letter that broke (M, A or X; weights 45/35/20) and pays 0. RTP is exact (96.30%) with no tilt or trim. 100,000 books (two distinct outcomes plus which letter broke, so more adds nothing). Its own conditions skip the reel draw (`max_attack` in game_config.py, `run_max_attack` in gamestate.py).
- **MAX Mutation fails 2 of 6 risk-check groups:** Tail liability (RTP from 10,000x+ is 0.963, limit 0.8) and Big win frequency (0.0642 of rounds at 5,000x+ and 10,000x+, limits 0.05 and 0.01). The SDK counts these against the base bet, so any 15,000x-or-nothing mode fails them by design. Failing does not block submission; it lowers the bet template.
- **Max base bet:** the SDK's bet-template check now gives **$250** (was $500 with the other modes alone), because of MAX Mutation's two failed checks. Jessica accepted this on Dec 16 to keep the mode.
- **Volatility:** base std dev 31.1 → medium-high (well above the 0.6 minimum, well below the 60 advisory ceiling).
- SDK `execute_all_tests`: every mode passes the SHA-256 and payout hash checks. Every mode but MAX Mutation passes **6 of 6 risk checks** (CVaR, tail probabilities, expected tail loss); MAX Mutation passes 4 of 6 (above).
- This run includes the two extra wilds, **Wax Spill** (base) and **Sticky Wax** (Survive the Week), and the **Scatter tiers** (3.2a).

## 3.2 Base game

| Measure | Value |
|---|---|
| Hit rate (any win) | 36.41% |
| Pays at least the bet | 9.11% of rounds |
| Bonus trigger (3+ Scatters, any tier) | 1 in 312 rounds (exact from the strips: 1 in 306.3 before the RTP tilt) |
| Swarm Breach | 1 in 25 spins |
| Average Survive the Week payout (all tiers) | 119.57x |
| Rescue Helicopter (all 7 days) | 16.12% of bonuses (average 429.8x) |

**Base win distribution**

| Win | Chance |
|---|---|
| 0x | 63.59% |
| 0x–1x | 27.30% |
| 1x–2x | 1 in 25 |
| 2x–5x | 1 in 34 |
| 5x–10x | 1 in 94 |
| 10x–20x | 1 in 177 |
| 20x–50x | 1 in 284 |
| 50x–100x | 1 in 941 |
| 100x–250x | 1 in 1,646 |
| 250x–500x | 1 in 4,693 |
| 500x–1000x | 1 in 10,822 |
| 1000x–2500x | 1 in 20,831 |
| 2500x–5000x | 1 in 87,535 |
| 5000x–10000x | 1 in 146,417 |
| 10000x–15000x | 1 in 981,736 |
| 15000x | 1 in 1,302,676 |

## 3.2a Scatter tiers (added 16 Dec 2026)

In the base game and Swarm Spin, the number of Emergency Broadcasts that land picks the bonus. More Scatters, better bonus:

| Scatters | Tier | Bonus it starts | Base game: 1 in | Swarm Spin: 1 in |
|---|---|---|---|---|
| 3 | Basic | Survive the Week (as Get Bonus) | 350 | 350 |
| 4 | Super | Beekeeper Bonus: 1 Shield from the start and a Bloom on about half the free spins | 3,848 | 3,743 |
| 5 | Epic | Bloom Season: 1 Shield and a Bloom on every free spin, richer Bloom table | 14,610 | 14,354 |
| 6 | Hidden | **Hive Queen**: 2 Shields from the start and a Bloom on every free spin from the richest table (x2 40, x3 28, x5 16, x10 9, x25 4.5, x50 1.8, x100 0.6). Not in the bonus menu | 54,433 | 55,854 |

Hit rates are from the published base and Swarm Spin lookup tables (books carry a `bonusTier` event, and the force files record `tier`).

**How often 15,000x lands.** Base game: 1 in 1,302,676 spins. Inside a bonus, the matching bonus mode is the best guide, because it plays the same bonus on 300,000 books: Basic 1 in 6,652 (Get Bonus), Super 1 in 2,028 (Beekeeper), Epic 1 in 356 (Bloom Season). Hive Queen has no mode of its own; a natural estimate from `tune.py` is about 1 in 200 (estimate). In the base lookup table the max-win books share one weight across tiers, so the per-tier cap rates inside the base table (Basic 1 in 4,292, Super 1 in 3,580, Epic 1 in 2,746, Hidden 1 in 3,580) are flatter than the natural ones; the base-game total is unaffected. Weighting max-win books per tier is a possible later refinement.

- **How the split is set.** The chance of any trigger comes straight from the strips. Among triggering boards, the split between 3, 4, 5 and 6 Scatters is a design choice, `TIER_ODDS = {3: 890, 4: 82, 5: 22, 6: 6}` per 1,000 triggers, and the trigger books are weighted to it. Each tier's bonus is worth more than the last (natural averages about 99x, 200x, 245x and 650x), so the split is what keeps the base game at 96.30%.
- **How 6 can land.** BR0 has 2 Scatters per reel, at least 4 stops apart, so at most 5 can show. Trigger boards are drawn from `BRT`, which is BR0 with one paying symbol 2 stops after a Scatter on reel 3 turned into a second Scatter, so reel 3 can show two. Non-trigger spins use BR0, so the trigger rate is unchanged.
- **Scatter pay** 3/4/5/6 = 1x/5x/25x/50x the bet, paid before the bonus.
- **Bonus modes** show their own tier: Get Bonus and Day 4 Start land 3 Scatters, Beekeeper 4, Bloom Season 5, Last Stand 6 (its own bonus, not Hive Queen). Hive Queen can't be chosen.
- **Front end:** a ladder of four rungs (3 Basic, 4 Super, 5 Epic, 6 ???) lights one rung per Scatter, then each tier has its own reveal; Hidden cracks the glass and sends the swarm, then names the Hive Queen.

## 3.3 Survival odds per day (Survive the Week, all tiers from the base game)

| Day | Multiplier | Reached (from base) | Survived | Overrun that day |
|---|---|---|---|---|
| 1 | x1 | 100.00% | 87.62% | 12.38% |
| 2 | x2 | 87.62% | 76.81% | 10.81% |
| 3 | x3 | 76.81% | 67.45% | 9.35% |
| 4 | x4 | 67.45% | 51.50% | 15.95% |
| 5 | x6 | 51.50% | 40.40% | 11.09% |
| 6 | x8 | 40.40% | 26.16% | 14.24% |
| 7 | x10 | 26.16% | 16.12% | 10.04% |

The steps at Day 4 and Day 6 are the swarm growing (FR_MID and FR_LATE strips carry 3 and 4 Swarms per reel against 2). Knock at the Door: stay 50.2%, survivor 34.7%, zombie 15.1%, matching the 50/35/15 design odds.

**Per bonus mode**

| Day survived | Get Bonus | Day 4 Start | Beekeeper | Bloom Season | Last Stand |
|---|---|---|---|---|---|
| 1 | 86.59% | n/a | 99.90% | 99.90% | 99.99% |
| 2 | 74.93% | n/a | 98.04% | 98.02% | 99.97% |
| 3 | 64.82% | n/a | 94.80% | 94.80% | 99.91% |
| 4 | 47.87% | 73.93% | 86.29% | 86.19% | 99.74% |
| 5 | 36.75% | 56.79% | 75.33% | 75.16% | 98.99% |
| 6 | 22.71% | 35.03% | 56.74% | 56.62% | 95.77% |
| 7 (Rescue) | 13.39% | 20.64% | 39.69% | 39.59% | 88.44% |
| Average payout | 96.30x | 120.37x | 240.75x | 481.50x | 963.00x |
| Rescue average | 374.1x | 353.8x | 430.4x | 812.5x | 994.5x |

## 3.4 Win distribution per bonus mode (chance per round)

See `docs/03a-full-math-report.md` for the full band tables of every mode. Pays at least its cost:

- Get Bonus (100x): 17.49% of rounds; max win 1 in 6,652
- Day 4 Start (125x): 16.40% of rounds; max win 1 in 3,602
- Beekeeper Bonus (250x): 20.27% of rounds; max win 1 in 2,028
- Bloom Season (500x): 19.58% of rounds; max win 1 in 356
- Last Stand (1000x): 22.82% of rounds; max win 1 in 201
- Swarm Spin (20x): 23.57% of rounds; max win 1 in 1,016,483
- MAX Mutation (1000x): 6.42% of rounds (every win is 15,000x); max win 1 in 15.6
- Bonus Hunt 5x / 10x / 20x / 40x (2.7x / 4.7x / 8.8x / 17x): 4.84% / 4.38% / 5.10% / 7.17% of rounds

## 3.5 Model

**Grid and lines.** 5×4, 20 fixed lines (listed in `game_config.py`), pays left to right, total-bet multiples in 0.1x steps (the SDK verifier requires multiples of 10 in hundredths).

**Reels** (`make_reels.py`, seeded shuffle, Scatters ≥4 apart, Swarms max 2 stacked):

| Set | Length | Used for | Specials per reel |
|---|---|---|---|
| BR0 | 112 | base game, Swarm Spin | S 2, Bloom 2, Wild 2 (reels 1, 5) / 1 (reels 2–4) |
| BRT | 112 | trigger boards only (base, Swarm Spin, bonus modes) | BR0 with a second Scatter pair on reel 3, so 6 Scatters can show |
| FR_EARLY | 80 | Days 1–3 | Wild 1, Swarm 2, Bloom 2 |
| FR_MID | 80 | Days 4–5 | Wild 1, Swarm 3, Bloom 2 |
| FR_LATE | 80 | Days 6–7 | Wild 1, Swarm 4, Bloom 2 |
| FRWCAP | 40 | max-win distribution only | Wild 8/6/6/6/8, Bloom 4 |

**Multiplier sources** (the "lots of ways to multiply, often visible, not always hitting" brief):

| Source | Where | Values (weights) | Combines |
|---|---|---|---|
| Beeswax Wild | base | x1 66, x2 22, x3 8, x5 4 | added per line |
| Beeswax Wild | bonus | x1 70.5, x2 20.5, x3 6.8, x5 2.3, x10 0.32 | added per line |
| Expanding Wild | base reels 2–4; bonus all reels | keeps highest landed value | added per line |
| Wax Spill (new) | base, when reels 2–4 seal | the spilled reel copies the sealed reel's value | added per line |
| Sticky Wax (new) | bonus, rest of the Day | sealed reel keeps its value; a higher Wild raises it | added per line |
| Swarm Breach Wilds | base, 1 in 25 (3–6 Wilds); Swarm Spin always (5–8) | as base Wild | added per line |
| Blighted Bloom | base | x2 60, x3 25, x5 10, x10 4, x25 1 | summed, × spin's line total, only if it wins |
| Blighted Bloom | bonus | x2 68, x3 24, x5 8, x10 3, x25 0.7, x50 0.18, x100 0.035 | as above |
| Bloom Season Bloom | `bloom_season` mode, one forced per spin | x2 45, x3 28, x5 14, x10 8, x25 3.5, x50 1.2, x100 0.3 | as above |
| Hive Queen Bloom | Hidden tier, one forced per spin | x2 40, x3 28, x5 16, x10 9, x25 4.5, x50 1.8, x100 0.6 | as above |
| Last Stand Bloom | `last_stand` mode, one forced per spin | x2 35, x3 27, x5 17, x10 11, x25 6, x50 2.4, x100 0.9 | as above |
| Planted Bloom | `day_4_start` 33% of spins, `beekeeper_bonus` 50% of spins | bonus table | as above |
| Day multiplier | bonus | x1 x2 x3 x4 x6 x8 x10 | × every line win |
| Rescue Helicopter | bonus, Day 7 survived | x2 on the whole bonus | once |

Blooms land on 2 of every 112 base stops per reel, so about one base spin in five shows a Bloom; most of those spins don't win and the Bloom simply fizzles (an animation in the front end).

**Extra wilds (added 16 Dec 2026).**

- **Wax Spill** (base game, `SPILL_CHANCE = 0.04`): when a Beeswax Wild expands on reel 2, 3 or 4, there is a 4% chance the wax spills onto one neighbouring reel (left or right, picked at random) and seals it too, at the same multiplier. Recorded as `spills: [{from, to}]` on the `expandWild` event.
- **Sticky Wax** (Survive the Week, `STICKY_WAX = True`): a reel sealed by Wax stays sealed for the rest of that Day's 3 spins, keeps its multiplier (a higher Wild landing on it later raises it) and keeps blocking Swarms. All Wax melts when a new Day starts. Recorded as `sticky: [reels]` on the `expandWild` event. To keep RTP on target with this, the free-spin strips carry 1 Wild per reel instead of 2, and Wild multiplier weights were lowered (table above).

**Bonus flow.** 3 spins per day, max 7 days; Swarm meter limit 3 per day, reset daily; Wild-sealed reels block Swarms; Day 4 Knock drawn from 50/35/15 at the start of Day 4 and recorded as a `knock` event; Shields absorb one Overrun each. No retrigger. Max win stops the round at 15,000x.

**Bonus modes.** Each starts on a forced Scatter board for its tier (the scatter pay counts toward the mode's RTP): `get_bonus` and `day_4_start` land 3 Scatters (Basic), `beekeeper_bonus` lands 4 (Super, `start_shields=1`, `bloom_chance=0.5`), `bloom_season` lands 5 (Epic, `start_shields=1`, a Bloom on every free spin from the richer table), `last_stand` (1000x) lands 6 with `start_shields=3` and a Bloom on every free spin from its own table. `day_4_start` starts at Day 4 (12 spins max) with `bloom_chance=0.33`. `swarm_spin` is a base spin with a 100% Swarm Breach of 5–8 Wilds; it can trigger the bonus naturally (1 in 309), with the same 3/4/5/6 Scatter tiers as the base game. The Hidden tier (Hive Queen) is never offered as a bonus mode.

**No state between rounds.** Every book contains one complete round; nothing is read from or written to a previous round.


## 3.6 Weighting (how RTP was hit exactly)

There is no Rust optimiser in the pinned SDK build used here, so `weights.py` does the following, and it is disclosed here for reviewers:

1. Every book starts at its natural probability. For the base game and Swarm Spin, the bonus books share the exact strip probability of a trigger (0.3265%), split between tiers by `TIER_ODDS`.
2. Max-win books keep their natural share.
3. All other books get an exponential tilt `w · exp(λ · min(x, 50·cost))`, with λ solved so RTP is exactly 96.30%. This nudges the whole distribution slightly rather than editing individual outcomes.
4. **Big-win limit (added for the 15,000x cap).** The SDK risk checks allow at most 1% of rounds at 10,000x or more and 5% at 5,000x or more, in every mode, whatever it costs. Where a mode's natural odds go over, those books are scaled down together to just under the limit (0.95% / 4.75%) before the tilt. Only Last Stand needs it: naturally 1.58% of its rounds reach 10,000x, so those books are trimmed by a factor of 0.569 to 0.95%. That trim is why its largest weight change is large.

| Mode | Natural RTP | λ | Big-win trim | Largest single weight change |
|---|---|---|---|---|
| base | 98.70% | -8.28e-04 | none | 4.0% |
| bonus_hunt_5 | 96.25% | +5.10e-06 | none | 0.07% |
| bonus_hunt_10 | 97.78% | -8.88e-05 | none | 2.0% |
| bonus_hunt_20 | 97.61% | -4.49e-05 | none | 1.9% |
| bonus_hunt_40 | 97.52% | -2.51e-05 | none | 2.1% |
| get_bonus | 97.70% | -1.27e-05 | none | 6.0% |
| day_4_start | 98.23% | -1.33e-05 | none | 7.8% |
| beekeeper_bonus | 99.18% | -1.78e-05 | none | 19.6% |
| bloom_season | 98.98% | -1.25e-05 | none | 16.6% |
| last_stand | 102.62% | +1.11e-05 | 10000x+ ×0.569 | 43.3% |
| max_mutation | 96.30% | none (win chance set directly) | none | none |
| swarm_spin | 98.96% | -2.27e-04 | none | 20.0% |

Prices are fixed by design (16 Dec 2026), so the bonus contents were tuned to them instead: bonus Wild multipliers lowered (x1 70.5, x2 20.5, x3 6.8, x5 2.3, x10 0.32); Day 4 Start plants a Bloom on 33% of free spins; Beekeeper adds a Bloom on 50% of free spins to its Shield; Bloom Season adds 1 Shield; Last Stand has 3 Shields and its own Bloom table; Swarm Spin breaches with 5 to 8 Wilds. Natural RTPs land 1.4 to 2.9 points above 96.3% at the full sample size (the tuning estimates were run on smaller samples), so the tilt pulls them down; the largest weight changes for Beekeeper, Bloom Season and Swarm Spin are about 17 to 20%. A later pass can trim contents further to shrink the tilt. The price shown in every bonus mode must match `index.json` and the front end's `COSTS`.

## 3.7 SDK risk metrics (`library/stats_summary.json`)

| Mode | P(≥5,000x) | P(≥10,000x) | Norm. ETL >40x | CVaR (per stake) | Verdict |
|---|---|---|---|---|---|
| base | 8.62e-06 | 1.79e-06 | 0.509 | 409.9 | pass |
| bonus_hunt_5 | 3.97e-05 | 9.39e-06 | 0.670 | 481.9 | pass |
| bonus_hunt_10 | 7.14e-05 | 1.86e-05 | 0.662 | 424.7 | pass |
| bonus_hunt_20 | 1.36e-04 | 3.71e-05 | 0.593 | 344.1 | pass |
| bonus_hunt_40 | 2.66e-04 | 7.42e-05 | 0.475 | 262.0 | pass |
| get_bonus | 1.21e-03 | 3.42e-04 | 0.129 | 92.4 | pass |
| day_4_start | 2.03e-03 | 5.76e-04 | 0.141 | 90.9 | pass |
| beekeeper_bonus | 3.82e-03 | 1.09e-03 | 0.058 | 54.6 | pass |
| bloom_season | 1.37e-02 | 4.96e-03 | 0.000 | 30.0 | pass |
| last_stand | 3.45e-02 | 9.50e-03 | 0.000 | 15.0 | pass |
| max_mutation | 6.42e-02 | 6.42e-02 | 0.000 | 15.0 | **fails 2 of 6**: Tail liability (RTP from 10,000x+ 0.963 > 0.8), Big win frequency |
| swarm_spin | 2.04e-05 | 1.51e-06 | 0.039 | 55.0 | pass |

Game-wide: 4 of 6 risk checks pass (Tail liability and Big win frequency fail, both only from MAX Mutation), no submission issues, max base bet up to $250.

Limits: P(≥5,000x) ≤ 0.05 and P(≥10,000x) ≤ 0.01, measured in base bets. Base minimum payout step 0.1x; 490,502 non-zero base books.

## 3.8 Published files

`math/stuck_in_gas/library/publish_files/` (gitignored, 4.97 GB in 25 files, upload all of them together straight to Stake Engine):

- `index.json`: modes base 1, bonus_hunt_5 2.7, bonus_hunt_10 4.7, bonus_hunt_20 8.8, bonus_hunt_40 17, get_bonus 100, day_4_start 125, beekeeper_bonus 250, bloom_season 500, last_stand 1000, max_mutation 1000, swarm_spin 20
- `books_<mode>.jsonl.zst` × 12
- `lookUpTable_<mode>_0.csv` × 12 (weights scaled to 2^52)

**Sample size.** RTP is exact by construction: the RGS pays from these books at these weights. What sample size buys is a richer library. Every mode has hundreds to thousands of max-win books (forced max-win quotas): base 1,047, Get Bonus 345, Day 4 Start 683, Beekeeper 747, Bloom Season 1,437, Last Stand 3,828, Swarm Spin 203. The higher cap therefore didn't call for bigger runs; base has 11,145 distinct payouts.

## 3.9 Reproduce

```sh
# once
git clone https://github.com/StakeEngine/math-sdk "$S/math-sdk" && git -C "$S/math-sdk" checkout 141b4e89065ac4400769709a919259a923430c4d
python3 -m venv "$S/venv" && "$S/venv/bin/pip" install -r "$S/math-sdk/requirements.txt"
ln -s "$PWD/apps/stuck-in-gas-station/math/stuck_in_gas" "$S/math-sdk/games/stuck_in_gas"
python3 apps/stuck-in-gas-station/math/stuck_in_gas/make_reels.py

# every run (from the SDK root); on 4 threads all 12 modes took about 93 minutes for books, weights and tests,
# plus about 25 more for report.py (17 Dec 2026, Windows laptop; keep the machine awake, sleep pauses it)
cd "$S/math-sdk" && PYTHONPATH=. ../venv/bin/python games/stuck_in_gas/run.py          # full
PYTHONPATH=. ../venv/bin/python games/stuck_in_gas/run.py --reweight                    # weights/tests/report only
PYTHONPATH=. ../venv/bin/python games/stuck_in_gas/tune.py bloom 50000                  # quick natural estimate of one mode

# demo rounds for the front end's offline mode (stratified sample of the published books)
../venv/bin/python games/stuck_in_gas/make_demo_books.py games/stuck_in_gas/library/publish_files "$REPO/apps/stuck-in-gas-station/web/demo" 120 40
```

Seeds are fixed, so a full run reproduces the same books and hashes.
