# Soul Fall math audit: revision 7d (15 modes)

Run Dec 28 2026 on the committed copy in `math/publish_files/` (Git LFS), independently of the optimizer's own
`report.py`. Every figure below was computed from those files; nothing is estimated.

## Files

All 15 lookup tables and 15 books match the SHA-256 checksums listed in `FINAL.md`, so they are the files that
document describes. `index.json` lists the same 15 modes and prices as `soul/games/soul-fall.json`.

## RTP per mode

RTP = sum(weight x payout) / sum(weight) / 100 / price (payouts are in hundredths of the bet).

| Mode | Price | Rows | sum(weight) | sum(weight x payout) | RTP |
|---|---|---|---|---|---|
| base | 1 | 300,000 | 1125899906688751 | 108536750061141960 | 96.399999% |
| enhancer_3 | 2 | 150,000 | 1125899906767021 | 217073501041266350 | 96.400000% |
| enhancer_5 | 3 | 150,000 | 1125899906763093 | 325610251070677340 | 96.399999% |
| enhancer_7 | 4 | 150,000 | 1125899906769135 | 434147003460893970 | 96.400000% |
| enhancer_10 | 5.5 | 150,000 | 1125899906765474 | 596952128440968860 | 96.400000% |
| enhancer_max | 8 | 150,000 | 1125899906762265 | 868294007598476350 | 96.400000% |
| soul_link | 20 | 150,000 | 1125899906769561 | 2170735019972675990 | 96.400000% |
| soul_tied | 80 | 80,000 | 1125899906803252 | 8682940081260871220 | 96.400000% |
| eternal_soul_collect | 500 | 40,000 | 1125899906822807 | 54268375508668594660 | 96.400000% |
| souls_choice_125 | 125 | 80,000 | 1125899906802480 | 13567093876216970900 | 96.400000% |
| souls_choice_250 | 250 | 60,000 | 1125899906811115 | 27134187753808296510 | 96.400000% |
| souls_choice_500 | 500 | 50,000 | 1125899906816815 | 54268375507906028950 | 96.400000% |
| soul_fall_spin | 25 | 60,000 | 1125899906814618 | 2713418775117677850 | 96.400000% |
| rift_spin | 50 | 60,000 | 1125899906805961 | 5426837550470266540 | 96.400000% |
| scales_spin | 100 | 60,000 | 1125899906811876 | 10853675101411633630 | 96.400000% |

- **Claimed:** 96.4% for every mode (`TARGET_RTP` in `soul/run.py`, `rtp: 0.964` in `soul/games/soul-fall.json`
  and `src/game/config.ts`). **Every mode passes**, within 0.000001 percentage points of the claim.
- **Stake limits:** all inside 96.0-96.7%; the largest gap from the base game is under 0.000001 points (limit 0.5).
- **No combined figure:** the modes are separate products and nothing in the repo says how often each is played,
  so a single combined RTP would need an assumed mix. Every mode is 96.40%, so any mix gives 96.40%.

## Books against lookup tables

Every book has the same id and payout as its lookup-table row (no gaps, no extras, ids in order), its last
`setTotalWin` and its single closing `finalWin` both equal that payout, and the RTP recomputed through the books
is 96.400% in every mode. (`soul/check_books.py`, pointed at `math/publish_files/`.)

## Max win

Every mode's largest payout is exactly 100,000x the bet, and no book pays more. Odds of the max win, from the
weights: base 1 in 4,000,001; enhancers 3/5/7/10/max 1 in 1,333,333 / 799,936 / 571,429 / 400,040 / 266,638;
soul_tied 1 in 3,698,831; eternal_soul_collect and souls_choice_500 1 in 8,000; the other buys 1 in 1,000,000.
These match `FINAL.md`.

**The cap is enforced in the math:** `soul/run.py` ends every round with `total = min(WINCAP, ...)` before the
payout is written (line 1905), and the feature totals are capped too (lines 1150, 1321, 1359, 1511).

## Random numbers

- **Inside the books:** each simulation is seeded from its own id (`random.Random(sim + 1)`, `run.py` line 1931),
  so every book is reproducible and no two share a seed. Nothing reads earlier payouts.
- **Choosing a lookup-table row:** this is done by Stake's servers at play time, not by any code in this repo, so
  it cannot be audited here. Nothing in the repo reads payout history to influence a draw.

## Not checked here

The Stake math SDK is not in this repo, so its own config checks (`config_fe_soul.json` against soul) were not
re-run; `FINAL.md` records that they passed on the 16-mode build, and no remaining mode's files have changed since.
