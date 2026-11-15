# Soul Collector

Cascade (cluster-pays) slot game. Math built on the Stake Engine math SDK, front end in PixiJS.

Everything in this repo follows the engine review document in `docs/engine-review.md`.

## Repo layout

```
soul_collector/
├── docs/            Design, rules text, math status, event schema, to-do
├── math/            Stake math-SDK game folder, tools, tests, optimizer patch
├── frontend/        PixiJS + TypeScript + Vite client
├── scripts/         Glue scripts (copy books into the front end, clean stale files)
└── .github/         CI, issue and PR templates
```

## Game modes

| Mode | Cost | RTP | Max win |
|---|---|---|---|
| `base` | 1x | 96.00% | 250,000x |
| `soul_collect_3` | 30x | 96.00% | 189,273.6x |
| `soul_collect_4` | 100x | 96.00% | 250,000x |
| `souls_choice` | 200x | 96.00% | 250,000x |
| `eternal_soul_collect` | 500x | 96.00% | 250,000x |

All payout amounts in books are integers ×100.

## Getting started

### Math (Windows, Python 3.15, numpy 2.5.4, cargo 1.100)

1. Clone the Stake math SDK next to this repo.
2. Copy `math/game/` into the SDK's `games/soul_collector/` (or symlink it).
3. From the SDK root, run in order:
   ```
   python games/soul_collector/run.py              # generate books
   python games/soul_collector/make_configs.py     # generate_configs (after OptimizationSetup)
   python games/soul_collector/run_optimizer.py
   python games/soul_collector/tools/check_books.py
   python games/soul_collector/tools/report.py
   python games/soul_collector/tools/pacing.py
   python games/soul_collector/tools/scatter_stats.py
   ```
4. Sanity check: tests print `Ran 148 tests`; `run.py` contains `FEATURE_SCATTER_RATE` and `soul_quota`.

See `math/README.md` for details.

### Front end

```
cd frontend
npm install
npm run dev
```

Copy optimized books into the client with `node scripts/copy-books.mjs <path-to-publish_files>`.

## Status

See `docs/TODO.md` for the running list.
