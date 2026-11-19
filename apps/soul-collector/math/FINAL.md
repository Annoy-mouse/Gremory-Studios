# Soul Collector math: the final copy

This is the only math for Soul Collector. Source: `soul/run.py` and `soul/game_optimization.py` on the
branch `final/soul-collector-math`. Run of Nov 18 2026: 500,000 base rounds, 250,000 per buy.

| Mode | Cost | RTP | Notes |
|---|---|---|---|
| base | 1x | 96.30% | a win on 34.1% of spins; a feature 1 in 166; a base Blue Soul round 1 in 8 |
| soul_collect_3 | 30x | 96.30% | pays back its price on 25.0% of buys; a typical buy returns 47% |
| soul_collect_4 | 100x | 96.30% | 25.0%; 47% |
| souls_choice | 200x | 96.30% | 26.1%; 57%; cards 40% Earth Bound / 27% Pearly Gates / 27% River Styx / 6% Six to Heaven |
| eternal_soul_collect | 500x | 96.30% | 25.0%; 47%; plays on the six columns (84 cells) |

Max win 250,000x. The 7th column opens only in Six to Heaven: everything else, Eternal included, plays six
columns wide (checked on 300,000 published rounds: no 7th-column cell outside Six to Heaven). No spin is played on a full board: when a feature's board is crowded and spins remain,
a Black Soul comes, banks the Blue Souls and reopens their cells. Every payout is a whole number of tenths (Stake's RGS takes payouts in steps of 0.1x).

## Checked with

- `test_soul.py` (158 tests), `test_optimization.py` (10), `check_buys.py` (all four buys ok).
- Stake's upload verifier, `utils/rgs_verification.py` in the math SDK, with every book read: format, payout
  increments, and book payouts against the lookup tables all pass; no submission issues.
- Two of Stake's six risk checks are over their line, which lowers the bet template but does not block the
  game: top win 250,000x (line 100,000x) and base standard deviation 79.4 (line 60). Max base bet: up to $60.
- `soul diff` against the math's `config_fe_soul.json`: only `providerName` differs.
- `scripts/check-feature.ts`: 12,500 rounds replayed through the game's state, 0 mismatches.

## The generated files

The books and lookup tables (about 1 GB) are too large for GitHub. They go in
`apps/soul-collector/math/soul/library/publish_files/`. Checksums (sha256) of the final ones:

```
82d2fb8861b8d75796c6ed229cee48710ba62d7d9be5f0a2d4515834a649cde9  books_base.jsonl.zst
fb280ae98a2a74e18ba83e65203503337815413fa50ec1386b79077bc2dd2344  books_eternal_soul_collect.jsonl.zst
b84f2da372357a89411d69fb8cc36ae7ccc5f1de50e33266e19e82e356f21788  books_soul_collect_3.jsonl.zst
76d164e52494852565cf5790affe713af2be73d44445063dff1f4145b9368eed  books_soul_collect_4.jsonl.zst
eb6e23b72032ce279ad407f81668c47244bb2b72d2790a13927ec9b66fc98898  books_souls_choice.jsonl.zst
01ea41637262204ce723eae4a2c57a9a3890c0c7ae66c9c2dbe0dd3488ec5bdc  index.json
2f43693836b1954792845c5fe23cceb36f17d572110c26860c334671bdc5150f  lookUpTable_base_0.csv
1d5da272e20a50517abc0ea3c684a915433a15c9a62e71e193ffb449173203e8  lookUpTable_eternal_soul_collect_0.csv
11fe31141dd95275f9f4c8d9719f80e5061dab463fa5f5d0962b0277d63a079a  lookUpTable_soul_collect_3_0.csv
fe8e8dc93922621ea01a5360fb5bd2793f173611eeeaef4514fe7834f0aa1feb  lookUpTable_soul_collect_4_0.csv
236498e0aaa1f109d4ad9d9ba55eb36c4ceff5993f02f674390a4dfc55a0e1a0  lookUpTable_souls_choice_0.csv
```

To regenerate: `run.py`, `make_configs.py`, `run_optimizer.py`, then `check_buys.py`, from the math SDK root.
A new run gives new files with different checksums; the ones above are the ones that were checked.
