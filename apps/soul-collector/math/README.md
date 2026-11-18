# Math

Stake Engine math-SDK game folder for Soul Collector (rev 4). Laid out like Santa Paws: the studio-owned game
folder lives here and is linked into the pinned SDK submodule (`../math-sdk`), which is never edited.

The folder is called `soul` because the math's `game_id` is `"soul"` (`run.py`), and the SDK finds a game's reels and
writes its `library/` under `games/<game_id>/`.

```
math/
├── soul/                     the SDK game folder (linked to math-sdk/games/soul); soul_rev4.zip plus the
│                             pipeline scripts from the "soul - Copy" working folder in Drive
│   ├── run.py                game rules, config, modes and the book generator (entry point)
│   ├── make_configs.py       writes the SDK configs (event_config, config_fe_soul.json, ...)
│   ├── run_optimizer.py      runs band_buys.py, then the Rust optimizer for all five modes
│   ├── game_optimization.py  OptimizationSetup: optimizer fences per mode; BUY_TARGETS (how the buys pay)
│   ├── band_buys.py          sorts each buy's books into payout bands for the BUY_TARGETS fences
│   ├── check_buys.py         every buy against its targets: RTP, pays back 20-30%, typical 40-60%
│   ├── test_soul.py          rules test suite (148 tests; runs without the SDK)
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

The event schema the books follow is [docs/SCATTER_EVENTS_REV4.md](../docs/SCATTER_EVENTS_REV4.md).

## Setup

1. Initialise the SDK (once), from the repository root:
   ```
   git submodule update --init -- apps/soul-collector/math-sdk
   ```
2. Link the game into the SDK: `pnpm --filter=soul-collector run math:link`
3. `pip install -r math/requirements.txt` in the SDK's Python environment.

## Before generating books

```
python math/soul/test_soul.py          # expect "Ran 148 tests ... OK"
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
stays 250,000x. `game_optimization.py` sets this with `BUY_TARGETS` (Soul Collect 3, Soul Collect 4, Eternal) and
`CARD_TARGETS` (Soul's Choice's three feature cards, inside their 40/27/27/6 card odds). `band_buys.py` tags every
buy's books with a payout band (under 40% of the price, 40-60%, 60-100%, pays back) and each band gets its own
fence, so the shares are exact. The books themselves do not change: only how often each one is picked.
Re-running `band_buys.py` is safe. On the Nov 13 books (math rev 4) this gives:

| Buy | Pays back its price | Typical buy | Before |
| --- | --- | --- | --- |
| Soul Collect 3 (30x) | 25.0% | 46% of its price | 3.2%, 24% |
| Soul Collect 4 (100x) | 25.0% | 46% of its price | 5.1%, 24% |
| Soul's Choice (200x) | 25.2% | 43% of its price | 25.6%, 28% |
| Eternal Soul Collect (500x) | 25.0% | 46% of its price | 16.9%, 27% |

The final files land in `math/soul/library/publish_files/` (`index.json`, `books_<mode>.jsonl.zst`,
`lookUpTable_<mode>_0.csv`). That folder is what the local RGS serves and what gets uploaded to Stake. Expected
modes: base, soul_collect_3, soul_collect_4, souls_choice, eternal_soul_collect.

Check them with `python scripts/verify_rtp.py math/soul/library/publish_files` (from `apps/soul-collector`; exact
RTP per mode, a 10M-spin simulation, and every book's payout against the lookup table).

## Optimizer notes
- The `optimization_files` folder must exist before running (create it by hand).
- Each non-leftover fence's target average win must be at least 2× its smallest win, or `create_ancestors` fails to converge (`check_fences.py` checks this).
- `optimization_program/src/main.rs`: `print_information` prints `min(10, show_pigs.len())` distributions. See `optimizer/patches/`.

## Before upload
Delete stale files from earlier mode names (see `docs/TODO.md`), or run `node scripts/clean-stale.mjs` from
`apps/soul-collector`.

## Math rev 5 (Nov 17)

What changed from rev 4, all in `soul/run.py` and `soul/game_optimization.py`:

- **No cascade multiplier.** Every cascade pays its raw value; cluster pays scaled up (`PAYTABLE_SCALE` 4.60 → 5.50).
- **Base Blue Souls** (`base_blue`, symbol `BS`, event `baseSoul`): land on any open cell, pay 0.2×–50× at once, open the 2–3 nearest locked cells, stay until the spin ends.
- **Hourglass (Purple)** is a rare retrigger: 3% of landed souls (was 14%), +1 or +2 spins.
- **Starting spins:** Soul Collect 3 5, Soul Collect 4 7, Pearly Gates 8, River Styx 7, Six to Heaven 9, Eternal 10. More souls land per spin (`SOULS_PER_SPIN`).
- **Fewer 500× souls**, more small values (`*_BLUE_STEPS_W`).
- **Pearly Gates opens all of Heaven, River Styx all of Hell** (`freegame_trigger.openedPositions`, also on upgrades).
- **Earth Bound** replaces the Soul's Choice miss: Earth row only, 3 spins, Blue Souls only (`earthOnly`).
- **Judgement** (event `judgement`): about 1 in 6.5 features on the last spin; Mercy +2/+3 spins or Damnation ×2/×3 on Blue Souls; Heaven's value counts 10% more.

Results of the Nov 17 run (200k base books, 100k per buy):

| Mode | RTP | Notes |
|---|---|---|
| base | 96.00% | a win on 34.1% of spins; a feature 1 in 166; a base Blue Soul round 1 in 8 (average 1.0×) |
| soul_collect_3 | 96.00% | pays back 25.0% of buys, typical buy 47% of its price |
| soul_collect_4 | 96.00% | pays back 25.0%, typical 47% |
| souls_choice | 96.00% | pays back 26.1%, typical 57%; cards 40/27/27/6 |
| eternal_soul_collect | 96.00% | pays back 25.0%, typical 48% |

Feature length (spins played, median / 9 in 10 under): Soul Collect 3 6 / 9, Soul Collect 4 9 / 14, Soul's Choice features 12 / 19, Eternal 16 / 25. Judgement fires 1 in 7 features; Mercy 54–67% of the time.

`test_soul.py`: 153 pass. `test_optimization.py`: 10 pass. `check_buys.py`: all four buys ok.
The optimizer's `print_information` assumed 10 solutions per fence; with fewer it crashed, so `num_pigs` is now `show_pigs.len().min(10)` in the math SDK's `optimization_program/src/main.rs` (SDK change, not in this repo).
