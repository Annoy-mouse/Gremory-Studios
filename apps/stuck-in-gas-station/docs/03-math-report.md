# 3. Math model and simulation report

Game ID `stuck_in_gas`. Built with the Stake Engine Math SDK (`github.com/StakeEngine/math-sdk`, commit `141b4e89065ac4400769709a919259a923430c4d`, the studio pin). Source: `math/stuck_in_gas/`. All figures below are **weighted by the published lookup tables**, so they are the numbers the RGS will actually pay. Full tables: `docs/03a-full-math-report.md` (a copy of `math/stuck_in_gas/library/report.md`, which every run regenerates). Final run: 16 December 2026, about 17 minutes on 4 threads, exit 0.

## 3.1 Summary

| Mode | Cost | RTP | Hit rate | Std dev (per cost) | Max win | Max win odds | Books simulated |
|---|---|---|---|---|---|---|---|
| Base game (`base`) | 1x | 96.30% | 36.38% (1 in 2.75) | 21.73 | 5,000x | 1 in 202,780 | 1,000,000 |
| Get Bonus (`bonus`) | 100x | 96.30% | 100% | 3.28 | 5,000x | 1 in 656 | 300,000 |
| Day 4 Start (`day4`) | 109x | 96.30% | 100% | 3.41 | 5,000x | 1 in 513 | 300,000 |
| Beekeeper Bonus (`shield`) | 202x | 96.30% | 100% | 2.40 | 5,000x | 1 in 290 | 300,000 |
| Bloom Season (`bloom`) | 230x | 96.30% | 100% | 2.70 | 5,000x | 1 in 142 | 300,000 |
| Swarm Spin (`breach`) | 12.5x | 96.30% | 92.52% | 3.34 | 5,000x | 1 in 250,974 | 200,000 |

- **Target RTP 96.30%** in every mode: the middle of the 96.0–96.7% band, leaving room either way.
- **Max win 5,000x** in every mode, reachable in every mode at far better than the 1 in 10,000,000 floor.
- **Volatility:** base std dev 21.7 → medium-high (well above the 0.6 minimum, well below the 60 advisory ceiling).
- SDK `execute_all_tests`: all six modes pass the SHA-256 and payout hash checks and **6 of 6 risk checks** (CVaR, tail probabilities, expected tail loss).
- This run includes the two extra wilds, **Wax Spill** (base) and **Sticky Wax** (Survive the Week), described in 3.5.

## 3.2 Base game

| Measure | Value |
|---|---|
| Hit rate (any win) | 36.38% |
| Pays at least the bet | 9.37% |
| Bonus trigger (3+ Scatters) | 1 in 275 (exact from the strips: 1 in 275.8 before the RTP tilt) |
| Swarm Breach | 1 in 25 spins |
| Wax Spill | 1 in 258 spins (3,881 single spills and 2 double spills in 1,000,000 books) |
| Average Survive the Week payout | 98.92x |
| Rescue Helicopter (all 7 days) | 13.19% of bonuses, averaging 347.2x |

**Base win distribution**

| Win | Chance |
|---|---|
| 0x | 63.62% |
| under 1x | 27.01% |
| 1–2x | 1 in 25 |
| 2–5x | 1 in 33 |
| 5–10x | 1 in 89 |
| 10–20x | 1 in 163 |
| 20–50x | 1 in 260 |
| 50–100x | 1 in 806 |
| 100–250x | 1 in 1,447 |
| 250–500x | 1 in 5,015 |
| 500–1,000x | 1 in 10,235 |
| 1,000–2,500x | 1 in 20,719 |
| 2,500–5,000x | 1 in 93,697 |
| 5,000x (max) | 1 in 202,780 |

## 3.3 Survival odds per day (Survive the Week)

| Day | Multiplier | Reached (from base) | Survived | Overrun that day |
|---|---|---|---|---|
| 1 | x1 | 100.00% | 86.53% | 13.46% |
| 2 | x2 | 86.53% | 74.87% | 11.64% |
| 3 | x3 | 74.87% | 64.72% | 10.11% |
| 4 | x4 | 64.72% | 47.88% | 16.82% |
| 5 | x6 | 47.88% | 36.67% | 11.20% |
| 6 | x8 | 36.67% | 22.50% | 14.16% |
| 7 | x10 | 22.50% | 13.19% | 9.30% |

The steps at Day 4 and Day 6 are the swarm growing (FR_MID and FR_LATE strips carry 3 and 4 Swarms per reel against 2). Knock at the Door: door stays shut 50.1%, survivor (Shield) 34.7%, zombee (meter starts at 1) 15.1%, matching the 50/35/15 design odds.

**Per buy mode**

| Day survived | Get Bonus | Day 4 Start | Beekeeper | Bloom Season |
|---|---|---|---|---|
| 1 | 86.55% | n/a | 99.89% | 86.49% |
| 2 | 74.81% | n/a | 97.94% | 74.73% |
| 3 | 64.71% | n/a | 94.69% | 64.55% |
| 4 | 47.78% | 73.90% | 86.16% | 47.78% |
| 5 | 36.67% | 56.65% | 75.28% | 36.62% |
| 6 | 22.59% | 34.99% | 56.74% | 22.59% |
| 7 (Rescue) | 13.30% | 20.62% | 39.65% | 13.21% |
| Average payout | 96.30x | 104.97x | 194.53x | 221.49x |
| Rescue average | 345.9x | 288.9x | 337.8x | 725.6x |

## 3.4 Risk tiers (chance per round, buy modes)

| Win range | Get Bonus 100x | Day 4 109x | Beekeeper 202x | Bloom 230x | Swarm Spin 12.5x |
|---|---|---|---|---|---|
| under 1x | – | – | – | – | 22.10% |
| 1–5x | 29.83% | 33.13% | 7.94% | 23.03% | 35.88% |
| 5–20x | 24.90% | 24.25% | 19.73% | 19.22% | 28.52% |
| 20–100x | 27.27% | 24.86% | 37.29% | 27.03% | 11.92% |
| 100–500x | 14.14% | 13.34% | 26.44% | 20.78% | 1.49% |
| 500–2,500x | 3.44% | 3.85% | 7.59% | 8.16% | 1 in 1,076 |
| 2,500–5,000x | 1 in 375 | 1 in 273 | 1 in 150 | 1.08% | 1 in 46,548 |
| 5,000x | 1 in 656 | 1 in 513 | 1 in 290 | 1 in 142 | 1 in 250,974 |
| Pays ≥ cost | 18.00% | 16.75% | 20.80% | 18.38% | 21.04% |

Each buy has a distinct profile: Get Bonus is the reference, Day 4 Start trades days for a higher starting multiplier, Beekeeper is the low-variance "go deep" buy (3x the Rescue rate), Bloom Season is the high-ceiling buy (max win 4.6x more often than Get Bonus), and Swarm Spin is a cheap single spin with a guaranteed feature (it triggers the bonus naturally 1 in 274).

## 3.5 Model

**Grid and lines.** 5×4, 20 fixed lines (listed in `game_config.py`), pays left to right, total-bet multiples in 0.1x steps (the SDK verifier requires multiples of 10 in hundredths).

**Reels** (`make_reels.py`, seeded shuffle, Scatters ≥4 apart, Swarms max 2 stacked):

| Set | Length | Used for | Specials per reel |
|---|---|---|---|
| BR0 | 108 | base game, Swarm Spin | S 2, Bloom 2, Wild 2 (reels 1, 5) / 1 (reels 2–4) |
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

Blooms land on 2 of every 108 base stops per reel, so about one base spin in five shows a Bloom; most of those spins don't win and the Bloom simply fizzles (an animation in the front end).

**Extra wilds (added 16 Dec 2026).**

- **Wax Spill** (base game, `SPILL_CHANCE = 0.04`): when a Beeswax Wild expands on reel 2, 3 or 4, there is a 4% chance the wax spills onto one neighbouring reel (left or right, picked at random) and seals it too, at the same multiplier. Recorded as `spills: [{from, to}]` on the `expandWild` event.
- **Sticky Wax** (Survive the Week, `STICKY_WAX = True`): a reel sealed by Wax stays sealed for the rest of that Day's 3 spins, keeps its multiplier (a higher Wild landing on it later raises it) and keeps blocking Swarms. All Wax melts when a new Day starts. Recorded as `sticky: [reels]` on the `expandWild` event. To keep RTP on target with this, the free-spin strips carry 1 Wild per reel instead of 2, and Wild multiplier weights were lowered (table above).

**Bonus flow.** 3 spins per day, max 7 days; Swarm meter limit 3 per day, reset daily; Wild-sealed reels block Swarms; Day 4 Knock drawn from 50/35/15 at the start of Day 4 and recorded as a `knock` event; Shields absorb one Overrun each. No retrigger. Max win stops the round at 5,000x.

**Buy modes.** All start on a forced 3+ Scatter board (the scatter pay counts toward the mode's RTP). `day4` starts at Day 4 (12 spins max). `shield` sets `start_shields=1`. `bloom` plants a Bloom on every free spin from the richer table. `breach` is a base spin with a 100% Swarm Breach of 4–7 Wilds (and can trigger the bonus naturally, 1 in 274).

**No state between rounds.** Every book contains one complete round; nothing is read from or written to a previous round.

## 3.6 Weighting (how RTP was hit exactly)

There is no Rust optimiser in the pinned SDK build used here, so `weights.py` does the following, and it is disclosed here for reviewers:

1. Every book starts at its natural probability. For the base game, the bonus books are weighted so P(trigger) equals the exact strip probability (0.3626%).
2. Max-win books keep their natural share.
3. All other books get an exponential tilt `w · exp(λ · min(x, 50·cost))`, with λ solved so RTP is exactly 96.30%. This nudges the whole distribution slightly rather than editing individual outcomes.

| Mode | Natural RTP | λ | Largest single weight change |
|---|---|---|---|
| base | 96.15% | +5.67e−5 | 0.28% |
| bonus | 99.94% | −4.91e−5 | 21.4% |
| day4 | 98.03% | −2.03e−5 | 9.5% |
| shield | 97.13% | −1.09e−5 | 5.1% |
| bloom | 95.39% | +9.77e−6 | 4.8% |
| breach | 95.43% | +9.32e−5 | 5.9% |

Prices for `day4`, `shield`, `bloom` and `breach` were re-set after the new wilds (109x, 202x, 230x, 12.5x; before: 120x, 207x, 240x, 15x) so their natural RTP sits near 96.3%. Get Bonus stays at the 100x reference price and carries the biggest tilt (21% at the extremes); a later pass can tune the free-spin strips to bring that down. Note that the price shown in every buy mode must match `index.json` and the front end's `COSTS`.

## 3.7 SDK risk metrics (`library/stats_summary.json`)

| Mode | P(≥5,000x) | Norm. ETL >40x | CVaR (per stake) | Verdict |
|---|---|---|---|---|
| base | 4.93e−6 | 0.49 | 368 | pass (limit 700) |
| bonus | 1.53e−3 | 0.100 | 50.0 | pass |
| day4 | 1.95e−3 | 0.109 | 45.9 | pass |
| shield | 3.45e−3 | 0 | 24.8 | pass |
| bloom | 7.04e−3 | 0 | 21.7 | pass |
| breach | 3.98e−6 | 0.068 | 69.4 | pass |

Base minimum payout step 0.1x; 489,795 non-zero base books; 10,321 distinct base payouts.

## 3.8 Published files

`math/stuck_in_gas/library/publish_files/` (gitignored: 2.3 GB, upload straight to Stake Engine):

- `index.json`: modes base 1, bonus 100, day4 109, shield 202, bloom 230, breach 12.5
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
