# 3. Math model and simulation report

Game ID `stuck_in_gas`. Built with the Stake Engine Math SDK (`github.com/StakeEngine/math-sdk`, commit `141b4e89065ac4400769709a919259a923430c4d`, the studio pin). Source: `math/stuck_in_gas/`. All figures below are **weighted by the published lookup tables**, so they are the numbers the RGS will actually pay. Full tables: `docs/03a-full-math-report.md` (a copy of `math/stuck_in_gas/library/report.md`, which every run regenerates). Final run: 16 December 2026 (books about 17 minutes on 4 threads, then a `--reweight` pass after the price change), exit 0.

## 3.1 Summary

| Mode | Cost | RTP | Hit rate | Std dev (per cost) | Max win | Max win odds | Books simulated |
|---|---|---|---|---|---|---|---|
| Base game (`base`) | 1x | 96.30% | 36.47% | 22.95 | 5,000x | 1 in 163,414 | 1,000,000 |
| Get Bonus (`bonus`) | 100x | 96.30% | 100.00% | 3.27 | 5,000x | 1 in 687 | 300,000 |
| Day 4 Start (`day4`) | 109x | 96.30% | 100.00% | 3.42 | 5,000x | 1 in 519 | 300,000 |
| Beekeeper Bonus (`shield`) | 208x | 96.30% | 100.00% | 2.35 | 5,000x | 1 in 301 | 300,000 |
| Bloom Season (`bloom`) | 255x | 96.30% | 100.00% | 2.44 | 5,000x | 1 in 137 | 300,000 |
| Swarm Spin (`breach`) | 12x | 96.30% | 92.47% | 3.51 | 5,000x | 1 in 254,794 | 200,000 |

- **Target RTP 96.30%** in every mode: the middle of the 96.0–96.7% band, leaving room either way.
- **Max win 5,000x** in every mode, reachable in every mode at far better than the 1 in 10,000,000 floor.
- **Volatility:** base std dev 22.9 → medium-high (well above the 0.6 minimum, well below the 60 advisory ceiling).
- SDK `execute_all_tests`: all six modes pass the SHA-256 and payout hash checks and **6 of 6 risk checks** (CVaR, tail probabilities, expected tail loss).
- This run includes the two extra wilds, **Wax Spill** (base) and **Sticky Wax** (Survive the Week), and the **Scatter tiers** (3.2a).

## 3.2 Base game

| Measure | Value |
|---|---|
| Hit rate (any win) | 36.47% |
| Pays at least the bet | 9.17% of rounds |
| Bonus trigger (3+ Scatters, any tier) | 1 in 301 rounds (exact from the strips: 1 in 306.3 before the RTP tilt) |
| Swarm Breach | 1 in 25 spins |
| Average Survive the Week payout (all tiers) | 114.94x |
| Rescue Helicopter (all 7 days) | 16.03% of bonuses (average 362.4x) |

**Base win distribution**

| Win | Chance |
|---|---|
| 0x | 63.53% |
| 0x–1x | 27.29% |
| 1x–2x | 1 in 25 |
| 2x–5x | 1 in 34 |
| 5x–10x | 1 in 93 |
| 10x–20x | 1 in 174 |
| 20x–50x | 1 in 270 |
| 50x–100x | 1 in 875 |
| 100x–250x | 1 in 1,535 |
| 250x–500x | 1 in 4,433 |
| 500x–1000x | 1 in 9,820 |
| 1000x–2500x | 1 in 19,846 |
| 2500x–5000x | 1 in 80,801 |
| 5000x | 1 in 163,414 |

## 3.2a Scatter tiers (added 16 Dec 2026)

In the base game and Swarm Spin, the number of Emergency Broadcasts that land picks the bonus. More Scatters, better bonus:

| Scatters | Tier | Bonus it starts | Base game: 1 in | Swarm Spin: 1 in |
|---|---|---|---|---|
| 3 | Basic | Survive the Week (as Get Bonus) | 339 | 349 |
| 4 | Super | Beekeeper Bonus: 1 Shield from the start | 3,641 | 3,680 |
| 5 | Epic | Bloom Season: a Bloom on every free spin, richer Bloom table | 13,682 | 13,803 |
| 6 | Hidden | **Hive Queen**: 2 Shields from the start and a Bloom on every free spin from the richest table (x2 40, x3 28, x5 16, x10 9, x25 4.5, x50 1.8, x100 0.6). Not in the bonus menu | 51,589 | 55,216 |

Hit rates are from the published base and Swarm Spin lookup tables (books carry a `bonusTier` event, and the force files record `tier`).

- **How the split is set.** The chance of any trigger comes straight from the strips. Among triggering boards, the split between 3, 4, 5 and 6 Scatters is a design choice, `TIER_ODDS = {3: 890, 4: 82, 5: 22, 6: 6}` per 1,000 triggers, and the trigger books are weighted to it. Each tier's bonus is worth more than the last (natural averages about 99x, 200x, 245x and 650x), so the split is what keeps the base game at 96.30%.
- **How 6 can land.** BR0 has 2 Scatters per reel, at least 4 stops apart, so at most 5 can show. Trigger boards are drawn from `BRT`, which is BR0 with one paying symbol 2 stops after a Scatter on reel 3 turned into a second Scatter, so reel 3 can show two. Non-trigger spins use BR0, so the trigger rate is unchanged.
- **Scatter pay** 3/4/5/6 = 1x/5x/25x/50x the bet, paid before the bonus.
- **Bonus modes** show their own tier: Get Bonus and Day 4 Start land 3 Scatters, Beekeeper 4, Bloom Season 5. Hive Queen can't be chosen.
- **Front end:** a ladder of four rungs (3 Basic, 4 Super, 5 Epic, 6 ???) lights one rung per Scatter, then each tier has its own reveal; Hidden cracks the glass and sends the swarm, then names the Hive Queen.

## 3.3 Survival odds per day (Survive the Week, all tiers from the base game)

| Day | Multiplier | Reached (from base) | Survived | Overrun that day |
|---|---|---|---|---|
| 1 | x1 | 100.00% | 87.86% | 12.13% |
| 2 | x2 | 87.86% | 77.25% | 10.58% |
| 3 | x3 | 77.25% | 67.82% | 9.37% |
| 4 | x4 | 67.82% | 51.80% | 16.00% |
| 5 | x6 | 51.80% | 40.64% | 11.14% |
| 6 | x8 | 40.64% | 26.10% | 14.53% |
| 7 | x10 | 26.10% | 16.03% | 10.07% |

The steps at Day 4 and Day 6 are the swarm growing (FR_MID and FR_LATE strips carry 3 and 4 Swarms per reel against 2). Knock at the Door: stay 50.0%, survivor 34.8%, zombie 15.1%, matching the 50/35/15 design odds.

**Per bonus mode**

| Day survived | Get Bonus | Day 4 Start | Beekeeper | Bloom Season |
|---|---|---|---|---|
| 1 | 86.57% | n/a | 99.89% | 86.57% |
| 2 | 74.96% | n/a | 97.96% | 74.77% |
| 3 | 64.87% | n/a | 94.65% | 64.44% |
| 4 | 47.96% | 73.91% | 86.16% | 47.62% |
| 5 | 36.75% | 56.70% | 75.25% | 36.52% |
| 6 | 22.64% | 34.85% | 56.70% | 22.48% |
| 7 (Rescue) | 13.37% | 20.54% | 39.59% | 13.24% |
| Average payout | 96.30x | 104.97x | 200.30x | 245.57x |
| Rescue average | 348.0x | 294.1x | 346.8x | 750.3x |

## 3.4 Win distribution per bonus mode (chance per round)

See `docs/03a-full-math-report.md` for the full band tables of every mode. Pays at least its cost:

- Get Bonus (100x): 18.05% of rounds; max win 1 in 687
- Day 4 Start (109x): 16.68% of rounds; max win 1 in 519
- Beekeeper Bonus (208x): 20.71% of rounds; max win 1 in 301
- Bloom Season (255x): 18.33% of rounds; max win 1 in 137
- Swarm Spin (12x): 21.55% of rounds; max win 1 in 254,794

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
| Beeswax Wild | bonus | x1 68, x2 21, x3 7.5, x5 3, x10 0.5 | added per line |
| Expanding Wild | base reels 2–4; bonus all reels | keeps highest landed value | added per line |
| Wax Spill (new) | base, when reels 2–4 seal | the spilled reel copies the sealed reel's value | added per line |
| Sticky Wax (new) | bonus, rest of the Day | sealed reel keeps its value; a higher Wild raises it | added per line |
| Swarm Breach Wilds | base, 1 in 25 (3–6 Wilds); Swarm Spin always (4–7) | as base Wild | added per line |
| Blighted Bloom | base | x2 60, x3 25, x5 10, x10 4, x25 1 | summed, × spin's line total, only if it wins |
| Blighted Bloom | bonus | x2 68, x3 24, x5 8, x10 3, x25 0.7, x50 0.18, x100 0.035 | as above |
| Bloom Season Bloom | `bloom` mode, one forced per spin | x2 45, x3 28, x5 14, x10 8, x25 3.5, x50 1.2, x100 0.3 | as above |
| Day multiplier | bonus | x1 x2 x3 x4 x6 x8 x10 | × every line win |
| Rescue Helicopter | bonus, Day 7 survived | x2 on the whole bonus | once |

Blooms land on 2 of every 112 base stops per reel, so about one base spin in five shows a Bloom; most of those spins don't win and the Bloom simply fizzles (an animation in the front end).

**Extra wilds (added 16 Dec 2026).**

- **Wax Spill** (base game, `SPILL_CHANCE = 0.04`): when a Beeswax Wild expands on reel 2, 3 or 4, there is a 4% chance the wax spills onto one neighbouring reel (left or right, picked at random) and seals it too, at the same multiplier. Recorded as `spills: [{from, to}]` on the `expandWild` event.
- **Sticky Wax** (Survive the Week, `STICKY_WAX = True`): a reel sealed by Wax stays sealed for the rest of that Day's 3 spins, keeps its multiplier (a higher Wild landing on it later raises it) and keeps blocking Swarms. All Wax melts when a new Day starts. Recorded as `sticky: [reels]` on the `expandWild` event. To keep RTP on target with this, the free-spin strips carry 1 Wild per reel instead of 2, and Wild multiplier weights were lowered (table above).

**Bonus flow.** 3 spins per day, max 7 days; Swarm meter limit 3 per day, reset daily; Wild-sealed reels block Swarms; Day 4 Knock drawn from 50/35/15 at the start of Day 4 and recorded as a `knock` event; Shields absorb one Overrun each. No retrigger. Max win stops the round at 5,000x.

**Bonus modes.** Each starts on a forced Scatter board for its tier (the scatter pay counts toward the mode's RTP): `bonus` and `day4` land 3 Scatters (Basic), `shield` lands 4 (Super, `start_shields=1`), `bloom` lands 5 (Epic, a Bloom on every free spin from the richer table). `day4` starts at Day 4 (12 spins max). `breach` is a base spin with a 100% Swarm Breach of 4–7 Wilds; it can trigger the bonus naturally (1 in 309), with the same 3/4/5/6 Scatter tiers as the base game. The Hidden tier (Hive Queen) is never offered as a bonus mode.

**No state between rounds.** Every book contains one complete round; nothing is read from or written to a previous round.


## 3.6 Weighting (how RTP was hit exactly)

There is no Rust optimiser in the pinned SDK build used here, so `weights.py` does the following, and it is disclosed here for reviewers:

1. Every book starts at its natural probability. For the base game and Swarm Spin, the bonus books share the exact strip probability of a trigger (0.3265%), split between tiers by `TIER_ODDS`.
2. Max-win books keep their natural share.
3. All other books get an exponential tilt `w · exp(λ · min(x, 50·cost))`, with λ solved so RTP is exactly 96.30%. This nudges the whole distribution slightly rather than editing individual outcomes.

| Mode | Natural RTP | λ | Largest single weight change |
|---|---|---|---|
| base | 94.47% | +6.82e-04 | 3.4% |
| bonus | 99.08% | -3.74e-05 | 16.7% |
| day4 | 96.98% | -8.03e-06 | 3.9% |
| shield | 96.28% | +3.21e-07 | 0.2% |
| bloom | 96.25% | +5.35e-07 | 0.3% |
| breach | 97.67% | -1.51e-04 | 8.5% |

Prices were re-set after the Scatter tiers so each mode's natural RTP sits near 96.3%: Beekeeper Bonus 202x → **208x**, Bloom Season 230x → **255x**, Swarm Spin 12.5x → **12x**. Get Bonus (100x) and Day 4 Start (109x) are unchanged. Get Bonus stays at the 100x reference price and carries the biggest tilt; a later pass can tune the free-spin strips to bring that down. The price shown in every bonus mode must match `index.json` and the front end's `COSTS`.

## 3.7 SDK risk metrics (`library/stats_summary.json`)

| Mode | P(≥5,000x) | Norm. ETL >40x | CVaR (per stake) | Verdict |
|---|---|---|---|---|
| base | 6.12e-06 | 0.503 | 389.2 | pass |
| bonus | 1.46e-03 | 0.096 | 50.0 | pass |
| day4 | 1.93e-03 | 0.109 | 45.9 | pass |
| shield | 3.32e-03 | 0.000 | 24.0 | pass |
| bloom | 7.29e-03 | 0.000 | 19.6 | pass |
| breach | 3.92e-06 | 0.064 | 71.2 | pass |

Base minimum payout step 0.1x; 490,502 non-zero base books.

## 3.8 Published files

`math/stuck_in_gas/library/publish_files/` (gitignored: 2.3 GB, upload straight to Stake Engine):

- `index.json`: modes base 1, bonus 100, day4 109, shield 208, bloom 255, breach 12
- `books_<mode>.jsonl.zst` × 6
- `lookUpTable_<mode>_0.csv` × 6 (weights scaled to 2^52)

## 3.9 Reproduce

```sh
# once
git clone https://github.com/StakeEngine/math-sdk "$S/math-sdk" && git -C "$S/math-sdk" checkout 141b4e89065ac4400769709a919259a923430c4d
python3 -m venv "$S/venv" && "$S/venv/bin/pip" install -r "$S/math-sdk/requirements.txt"
ln -s "$PWD/apps/stuck-in-gas-station/math/stuck_in_gas" "$S/math-sdk/games/stuck_in_gas"
python3 apps/stuck-in-gas-station/math/stuck_in_gas/make_reels.py

# every run (from the SDK root); about 17 minutes on 4 threads
cd "$S/math-sdk" && PYTHONPATH=. ../venv/bin/python games/stuck_in_gas/run.py          # full
PYTHONPATH=. ../venv/bin/python games/stuck_in_gas/run.py --reweight                    # weights/tests/report only
PYTHONPATH=. ../venv/bin/python games/stuck_in_gas/tune.py bloom 50000                  # quick natural estimate of one mode

# demo rounds for the front end's offline mode (stratified sample of the published books)
../venv/bin/python games/stuck_in_gas/make_demo_books.py games/stuck_in_gas/library/publish_files "$REPO/apps/stuck-in-gas-station/web/demo" 300 100
```

Seeds are fixed, so a full run reproduces the same books and hashes.
