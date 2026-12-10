# Math

Stake Engine math-SDK game folder for Soul Fall. The final math and its results are in [FINAL.md](FINAL.md). Laid out like Santa Paws: the studio-owned game
folder lives here and is linked into the pinned SDK submodule (`../math-sdk`), which is never edited.

The folder is called `soul` because the math's `game_id` is `"soul"` (`run.py`), and the SDK finds a game's reels and
writes its `library/` under `games/<game_id>/`.

```
math/
├── soul/                     the SDK game folder (linked to math-sdk/games/soul)
│   ├── run.py                game rules, config, modes and the book generator (entry point)
│   ├── make_configs.py       writes the SDK configs (event_config, config_fe_soul.json, ...)
│   ├── run_optimizer.py      runs band_buys.py, then the Rust optimizer for all 12 modes
│   ├── game_optimization.py  OptimizationSetup: optimizer fences per mode; BUY_TARGETS; Soul's Choice cards
│   ├── modes.py              every mode and its price (the check scripts read this)
│   ├── calibrate_profiles.py tunes each Soul's Choice card's richness to its value
│   ├── band_buys.py          sorts each buy's books into payout bands for the BUY_TARGETS fences
│   ├── check_buys.py         every buy against its targets, and each Soul's Choice tier's RTP and card odds
│   ├── test_soul.py          rules test suite (183 tests; runs without the SDK)
│   ├── test_optimization.py  optimizer setup tests
│   ├── check_fences.py       checks every fence's target average win against its smallest win
│   ├── ancestor_check.py     checks the optimizer's create_ancestors step converges
│   ├── report.py             RTP, hit rate, max win and each criterion's share, per mode
│   ├── check_books.py        books vs lookup tables: payouts, setTotalWin, finalWin, cap ("ALL MODES OK")
│   ├── scatter_stats.py      how often late Scatters land and features upgrade (weighted)
│   ├── pacing.py             pacing report from the published books
│   └── library/              generated: books, configs, optimization_files, publish_files (gitignored)
├── optimizer/
│   └── patches/              main.rs patch for the Rust optimizer
└── requirements.txt          Python packages (same pins as Santa Paws)
```

The event schema the books follow is [docs/SCATTER_EVENTS.md](../docs/SCATTER_EVENTS.md).

## Setup

1. Initialise the SDK (once), from the repository root:
   ```
   git submodule update --init -- apps/soul-fall/math-sdk
   ```
2. Link the game into the SDK: `pnpm --filter=soul-fall run math:link`
3. `pip install -r math/requirements.txt` in the SDK's Python environment.

## Before generating books

```
python math/soul/test_soul.py          # expect "Ran 183 tests ... OK"
python math/soul/test_optimization.py
python games/soul/check_fences.py       # from the SDK root: needs the SDK on the path
```

## Generating books (from the SDK root)

```
python games/soul/run.py              # 1. generate books
python games/soul/make_configs.py     # 2. generate_configs (after OptimizationSetup)
python games/soul/run_optimizer.py    # 3. band the buys (band_buys.py), then optimize the lookup tables
python games/soul/check_buys.py       # 4. checks: every buy against BUY_TARGETS
python games/soul/report.py           #    RTP / hit rate / criteria per mode
python games/soul/check_books.py      #    books match the lookup tables ("ALL MODES OK")
python games/soul/scatter_stats.py    #    late Scatter and upgrade rates
python games/soul/pacing.py
```

The report scripts read `games/soul/library/...`, so run them from the SDK root.

## How the buys pay (BUY_TARGETS)

Each feature buy pays back its price on 25% of buys and a typical buy returns 40-60% of its price; the max win
is 100,000x. `game_optimization.py` sets this with `BUY_TARGETS` (Soul Link, Soul Tied, Eternal). Soul's Choice's
three tiers draw their cards at exact 30/30/30/10 odds (`CHOICE_ODDS`), each card at a fixed value (`CARD_VALUE`). `band_buys.py` tags every
buy's books with a payout band (under 40% of the price, 40-60%, 60-100%, pays back) and each band gets its own
fence, so the shares are exact. The books themselves do not change: only how often each one is picked.
Re-running `band_buys.py` is safe. The results are in [FINAL.md](FINAL.md).

The final files land in `math/soul/library/publish_files/` (`index.json`, `books_<mode>.jsonl.zst`,
`lookUpTable_<mode>_0.csv`). That folder is what the local RGS serves and what gets uploaded to Stake. Expected
modes (revision 6): base, enhancer_3, enhancer_5, enhancer_7, enhancer_10, enhancer_max, soul_link, soul_tied,
eternal_soul_collect, souls_choice_125, souls_choice_250, souls_choice_500. Every file is under 100 MB.

A copy of the released files is committed in `math/publish_files/` (books and lookup tables through Git LFS; see
[FINAL.md](FINAL.md) for checksums). The local RGS reads that copy first. After a new math run, copy the folder over it
and update the checksums in FINAL.md.

Check them with `python scripts/verify_rtp.py math/soul/library/publish_files` (from `apps/soul-fall`; exact
RTP per mode, a 10M-spin simulation, and every book's payout against the lookup table).

## Optimizer notes
- The `optimization_files` folder must exist before running (create it by hand).
- Each non-leftover fence's target average win must be at least 2× its smallest win, or `create_ancestors` fails to converge (`check_fences.py` checks this).
- `optimization_program/src/main.rs`: `print_information` prints `min(10, show_pigs.len())` distributions. See `optimizer/patches/`.

## Before upload
Delete stale files from earlier mode names (see `docs/TODO.md`), or run `node scripts/clean-stale.mjs` from
`apps/soul-fall`.

## What the math does

All in `soul/run.py` and `soul/game_optimization.py`:

- Cluster pays for 6 or more; sizes 6 and 7 pay about 25% and 55% of the size-8 pay. No cascade multiplier.
  Every pay is a whole number of tenths.
- **Base Blue Souls** (symbol `BS`, event `baseSoul`): land on any open cell, pay 0.2x-50x at once, open the 2-3
  nearest locked cells, stay until the spin ends.
- **Feature ladder** (starting spins): Soul Collect 3 5, Soul Collect 4 7, Pearly Gates 8 (opens all of Heaven),
  River Styx 7 (opens all of Hell), Six to Heaven 9 (the whole grid, all 98 cells) and Eternal 10 (every cell of the six columns, 84).
  **The 7th column opens only in Six to Heaven.** Clusters, Blue Souls, Golden Souls, Pearly Gates,
  River Styx, Earth Bound and Eternal never open it.
- **Hourglass (Purple)** is a rare retrigger: 3% of landed souls, +1 or +2 spins.
- **Black Soul** comes when the board is crowded (fewer free cells than the next spin could fill, spins
  remaining): it banks every Blue Soul and reopens their cells, so no spin is played on a full board.
- **Earth Bound** is the Soul's Choice miss: Earth row only, 3 spins, Blue Souls only.
- **Judgement** (event `judgement`): about 1 in 6.5 features on the last spin; Mercy +2/+3 spins or Damnation
  x2/x3 on Blue Souls; Heaven's value counts 10% more.
- **Upgrade spins** (`UPGRADE_SPINS`): 3 → 4 +2; 4 → Pearly Gates +2, 4 → River Styx +1; Pearly Gates → Six +1,
  River Styx → Six +2.
- **Bonus enhancers** (`ENHANCERS`): `bonus_enhancer_3` (2x a spin) and `bonus_enhancer_5` (3x a spin) play the
  base game with every feature and the max win exactly 3 / 5 times as likely; the base game's own wins land less
  often to pay for it. Their criteria are named `<mode>__<base criterion>`.
- Target RTP 96.4% in every mode (0.4% above Stake's minimum, as a safety margin).

Before upload, run Stake's verifier from the SDK root (`utils/rgs_verification.py`; this game's config is in
`run.py`, so call `execute_all_tests(run.GameConfig())`).
