# Math

Stake Engine math-SDK game folder for Soul Collector (rev 4).

```
math/
├── game/          run.py, make_configs.py, run_optimizer.py, game_config.py, gamestate, reels, events
├── tools/         report.py, pacing.py, check_books.py, scatter_stats.py
├── tests/         unit tests (expect "Ran 148 tests")
├── optimizer/
│   └── patches/   main.rs patch for the Rust optimizer
├── configs/       generated configs (event_config, verification)
└── publish_files/ final lookup tables + books (gitignored / LFS)
```

## Setup
Extract `soul_rev4.zip` into `game/`, `tools/` and `tests/`. Confirm `run.py` has `FEATURE_SCATTER_RATE` and `soul_quota`.

## Pipeline (from SDK root)
1. `run.py` – generate books
2. `make_configs.py` – generate_configs (after OptimizationSetup)
3. `run_optimizer.py`
4. `check_books.py`, `report.py`, `pacing.py`, `scatter_stats.py`

## Optimizer notes
- The `optimization_files` folder must exist before running (create it by hand).
- Each non-leftover fence's target average win must be at least 2× its smallest win, or `create_ancestors` fails to converge.
- `optimization_program/src/main.rs`: `print_information` prints `min(10, show_pigs.len())` distributions. See `optimizer/patches/`.

## Before upload
Delete stale files from earlier mode names (see `docs/TODO.md`), or run `node scripts/clean-stale.mjs`.
