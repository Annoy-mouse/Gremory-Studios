# Kitsune math

Stake Engine math-SDK game folder for Kitsune. The game's rules and results are in [../README.md](../README.md).
The game folder lives here and is linked into the pinned SDK submodule (`../math-sdk`), which is never edited.
The math's `game_id` is `"kitsune"` (`kitsune/run.py`); the SDK finds a game's reels and writes its `library/` under
`games/<game_id>/`.

```
math/
├── kitsune/                  the SDK game folder (linked to math-sdk/games/kitsune)
│   ├── run.py                game rules, config, modes and the book generator (entry point)
│   ├── make_configs.py       writes the SDK configs (event_config, config_fe_kitsune.json, ...)
│   ├── run_optimizer.py      runs band_buys.py, then the Rust optimizer for all five modes
│   ├── game_optimization.py  optimizer fences per mode; BUY_TARGETS (how the buys pay)
│   ├── band_buys.py          sorts each buy's books into payout bands for the BUY_TARGETS fences
│   ├── check_buys.py         every buy against its targets: RTP 96.4%, pays back 20-30%, typical 40-60%
│   ├── test_kitsune.py       rules test suite (runs without the SDK)
│   ├── test_optimization.py  optimizer setup tests
│   ├── check_fences.py       checks every fence's target average win against its smallest win
│   ├── ancestor_check.py     checks the optimizer's create_ancestors step converges
│   ├── report.py             RTP, hit rate, max win and each criterion's share, per mode
│   ├── check_books.py        books vs lookup tables ("ALL MODES OK")
│   ├── scatter_stats.py      how often late Scatters land and features upgrade
│   ├── pacing.py             pacing report from the published books
│   └── library/              generated: books, configs, optimization_files, publish_files (gitignored)
├── optimizer/patches/        main.rs patch for the Rust optimizer
└── requirements.txt          Python packages
```

## Setup (once)

From the repository root:

```
git submodule update --init -- apps/kitsune/math-sdk
ln -s ../../math/kitsune apps/kitsune/math-sdk/games/kitsune          # Windows: mklink /J
pip install -r apps/kitsune/math/requirements.txt
```

Apply `optimizer/patches/` to `math-sdk/optimization_program/src/main.rs` (`print_information` prints
`min(10, show_pigs.len())` distributions), and create `math/kitsune/library/optimization_files/`.

## Run (from the SDK root, `apps/kitsune/math-sdk`, with `PYTHONPATH=.`)

```
python games/kitsune/test_kitsune.py       # rules tests
python games/kitsune/check_fences.py       # every fence reachable
python games/kitsune/run.py                # 1. books (500,000 base, 250,000 per buy; about 20 minutes)
python games/kitsune/make_configs.py       # 2. configs
python games/kitsune/run_optimizer.py      # 3. band the buys, then optimise the lookup tables (about 25 minutes)
python games/kitsune/check_buys.py         # 4. every buy against BUY_TARGETS
python games/kitsune/report.py             #    RTP / hit rate / criteria per mode
python games/kitsune/check_books.py        #    books match the lookup tables
```

The final files land in `math/kitsune/library/publish_files/` (`index.json`, `books_<mode>.jsonl.zst`,
`lookUpTable_<mode>_0.csv`): what the local RGS serves and what gets uploaded to Stake. Modes: base,
soul_collect_3, soul_collect_4, souls_choice, eternal_soul_collect.

## How the buys pay (BUY_TARGETS)

Each buy pays back its price on about 25% of buys and a typical buy returns 40-60% of its price; the max win is
250,000x. `band_buys.py` tags every buy's books with a payout band (under 40% of the price, 40-60%, 60-100%, pays
back) and each band gets its own fence, so the shares are exact. The books don't change, only how often each one
is picked.

## Optimizer notes

- Each non-leftover fence's target average win must be at least 2x its smallest win, or `create_ancestors` fails to
  converge (`check_fences.py` checks this).
- The base game's fences (`BASE_FENCES` in `game_optimization.py`) set how often each feature comes and its average.
