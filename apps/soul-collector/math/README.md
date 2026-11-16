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
│   ├── run_optimizer.py      runs the Rust optimizer for all five modes
│   ├── game_optimization.py  OptimizationSetup: optimizer fences per mode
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
python games/soul/run_optimizer.py    # 3. optimize the lookup tables
python games/soul/report.py           # 4. checks: RTP / hit rate / criteria per mode
python games/soul/check_books.py      #    books match the lookup tables ("ALL MODES OK")
python games/soul/scatter_stats.py    #    late Scatter and upgrade rates
python games/soul/pacing.py
```

The report scripts read `games/soul/library/...`, so run them from the SDK root.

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
