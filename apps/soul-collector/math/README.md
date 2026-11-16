# Math

Stake Engine math-SDK game folder for Soul Collector (rev 4). Laid out like Santa Paws: the studio-owned game
folder lives here and is linked into the pinned SDK submodule (`../math-sdk`), which is never edited.

```
math/
├── soul_collector/      the SDK game folder (linked to math-sdk/games/soul_collector)
│   ├── run.py, make_configs.py, run_optimizer.py, game_config.py, gamestate, reels, events
│   ├── tools/           report.py, pacing.py, check_books.py, scatter_stats.py
│   ├── tests/           unit tests (expect "Ran 148 tests")
│   └── library/         generated: books, configs, optimization_files, publish_files (gitignored)
├── optimizer/
│   └── patches/         main.rs patch for the Rust optimizer
└── requirements.txt     Python packages (same pins as Santa Paws)
```

## Setup

1. Initialise the SDK (once), from the repository root:
   ```
   git submodule update --init -- apps/soul-collector/math-sdk
   ```
2. Extract `soul_rev4.zip` into `math/soul_collector/` (the game files at the top, plus `tools/` and `tests/`).
   Confirm `run.py` has `FEATURE_SCATTER_RATE` and `soul_quota`.
3. Link it into the SDK: `pnpm --filter=soul-collector run math:link`
4. `pip install -r math/requirements.txt` in the SDK's Python environment.

## Pipeline (from the SDK root)

1. `python games/soul_collector/run.py` – generate books
2. `python games/soul_collector/make_configs.py` – generate_configs (after OptimizationSetup)
3. `python games/soul_collector/run_optimizer.py`
4. `python games/soul_collector/tools/check_books.py`, `report.py`, `pacing.py`, `scatter_stats.py`

The final files land in `math/soul_collector/library/publish_files/` (`index.json`, `books_<mode>.jsonl.zst`,
`lookUpTable_<mode>_0.csv`). That folder is what the local RGS serves and what gets uploaded to Stake. Expected
modes: base, soul_collect_3, soul_collect_4, souls_choice, eternal_soul_collect.

Check them with `python scripts/verify_rtp.py math/soul_collector/library/publish_files` (from
`apps/soul-collector`; exact RTP per mode, a 10M-spin simulation, and every book's payout against the lookup table).

## Optimizer notes
- The `optimization_files` folder must exist before running (create it by hand).
- Each non-leftover fence's target average win must be at least 2× its smallest win, or `create_ancestors` fails to converge.
- `optimization_program/src/main.rs`: `print_information` prints `min(10, show_pigs.len())` distributions. See `optimizer/patches/`.

## Before upload
Delete stale files from earlier mode names (see `docs/TODO.md`), or run `node scripts/clean-stale.mjs` from
`apps/soul-collector`.
