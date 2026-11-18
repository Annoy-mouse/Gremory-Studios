# Soul Collector math: the final copy

This is the only math for Soul Collector. Source: `soul/run.py` and `soul/game_optimization.py` on the
branch `final/soul-collector-math`. Run of Nov 17 2026: 500,000 base rounds, 250,000 per buy.

| Mode | Cost | RTP | Notes |
|---|---|---|---|
| base | 1x | 96.30% | a win on 34.1% of spins; a feature 1 in 166; a base Blue Soul round 1 in 8 |
| soul_collect_3 | 30x | 96.30% | pays back its price on 25.0% of buys; a typical buy returns 47% |
| soul_collect_4 | 100x | 96.30% | 25.0%; 47% |
| souls_choice | 200x | 96.30% | 26.1%; 57%; cards 40% Earth Bound / 27% Pearly Gates / 27% River Styx / 6% Six to Heaven |
| eternal_soul_collect | 500x | 96.30% | 25.0%; 47% |

Max win 250,000x. Every payout is a whole number of tenths (Stake's RGS takes payouts in steps of 0.1x).

## Checked with

- `test_soul.py` (155 tests), `test_optimization.py` (10), `check_buys.py` (all four buys ok).
- Stake's upload verifier, `utils/rgs_verification.py` in the math SDK, with every book read: format, payout
  increments, and book payouts against the lookup tables all pass; no submission issues.
- Two of Stake's six risk checks are over their line, which lowers the bet template but does not block the
  game: top win 250,000x (line 100,000x) and base standard deviation 79.4 (line 60). Max base bet: up to $60.
- `soul diff` against the math's `config_fe_soul.json`: only `providerName` differs.
- `scripts/check-feature.ts`: 12,500 rounds replayed through the game's state, 0 mismatches.

## The generated files

The books and lookup tables (about 1.2 GB) are too large for GitHub. They go in
`apps/soul-collector/math/soul/library/publish_files/`. Checksums (sha256) of the final ones:

```
4e768c41770b4227f8d9de3aaf3ba11e38b3eaf16030469c14c5b704c974ac3d  books_base.jsonl.zst
6f526e4302dee0293913b2dec591b4b698a8ad26d9556e56abfaff65a7e16123  books_eternal_soul_collect.jsonl.zst
673d8177b355ace3781e007ecae97d87c6284eccf7ba970bc39e444124378a5d  books_soul_collect_3.jsonl.zst
5680e9d31ee4dcc4d60409e34d9ce7261c1bab2ca261ee5460643947f4545949  books_soul_collect_4.jsonl.zst
8464e9e6bf1427ea13c36e26a95bfe15f1f417cf52921fad8e7742838c8d83ab  books_souls_choice.jsonl.zst
01ea41637262204ce723eae4a2c57a9a3890c0c7ae66c9c2dbe0dd3488ec5bdc  index.json
b83a603f6fb3111cd4b4ec8f0ed1b403d39fb9a90e5d05f093bd62b922da32ca  lookUpTable_base_0.csv
78d31010390552b5aa0e91a87029f076d29ca0e19d601f81ec241520f3269a8e  lookUpTable_eternal_soul_collect_0.csv
1370e375774d133152a5e2595bff579e1737944041a491583b0f5ddb81204131  lookUpTable_soul_collect_3_0.csv
7b1c2170043480f50ca124b1c19859f64c28986626f3ccecc144767b0d686ae6  lookUpTable_soul_collect_4_0.csv
15d8149c952c146224ba6d851e9e9b99e355eb5c7338bf8543e2efb9ce673329  lookUpTable_souls_choice_0.csv
```

To regenerate: `run.py`, `make_configs.py`, `run_optimizer.py`, then `check_buys.py`, from the math SDK root.
A new run gives new files with different checksums; the ones above are the ones that were checked.
