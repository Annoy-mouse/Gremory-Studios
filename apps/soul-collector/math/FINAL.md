# Soul Collector math: the final copy

This is the only math for Soul Collector. Source: `soul/run.py` and `soul/game_optimization.py` on the
branch `final/soul-collector-math`. Run of Nov 18 2026: 500,000 base rounds, 250,000 per buy.

| Mode | Cost | RTP | Notes |
|---|---|---|---|
| base | 1x | 96.30% | a win on 34.1% of spins; a feature 1 in 166; a base Blue Soul round 1 in 8 |
| soul_collect_3 | 30x | 96.30% | pays back its price on 25.0% of buys; a typical buy returns 47% |
| soul_collect_4 | 100x | 96.30% | 25.0%; 46% |
| souls_choice | 200x | 96.30% | 26.1%; 57%; cards 40% Earth Bound / 27% Pearly Gates / 27% River Styx / 6% Six to Heaven |
| eternal_soul_collect | 500x | 96.30% | 25.0%; 46% |

Max win 250,000x. No spin is played on a full board: when a feature's board is crowded and spins remain,
a Black Soul comes, banks the Blue Souls and reopens their cells. Every payout is a whole number of tenths (Stake's RGS takes payouts in steps of 0.1x).

## Checked with

- `test_soul.py` (156 tests), `test_optimization.py` (10), `check_buys.py` (all four buys ok).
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
48fa90dd84a4b1b7a874380bda64d1a7c5c157f5f4d1091548d3962adc3cbea7  books_base.jsonl.zst
17ffd7171a1771f7f42bdbe3878c77d3b03ac6317e52c809c42ebce49cb6773f  books_eternal_soul_collect.jsonl.zst
72ea7fbfcc9fc63e28e464672582471e95469eb0b998696a10ff47a00c8a449d  books_soul_collect_3.jsonl.zst
2c705cc08281ba33e4bec2c2e9db5d411172a91f6ec1bff0edf87d3af3afd564  books_soul_collect_4.jsonl.zst
e2d3feb1acdece412fae6f97ebe88669caf97d59761087ad57f5f7282f6b1e1d  books_souls_choice.jsonl.zst
01ea41637262204ce723eae4a2c57a9a3890c0c7ae66c9c2dbe0dd3488ec5bdc  index.json
88ea81ee9ea53c7d4ba0034b8495695e56cde5b35c1512d27338e13352cdce17  lookUpTable_base_0.csv
78fbeef18d4ea279d7a5ec89b56e6a4eb27119d7e2b1e0b0ba09bbe0c2945bd7  lookUpTable_eternal_soul_collect_0.csv
031e81a7660ca27b11a64811a9f5d56e3f027d238651cf9071c2f7f6ce07fb69  lookUpTable_soul_collect_3_0.csv
f59c8bcbcd52b0f4f5396cf5d361bbbb1ba5a7df6299a8d23c14f689dfb20d61  lookUpTable_soul_collect_4_0.csv
0e565699c8f98e787b3aafacb1ae4e80e872efaf71c976929377c96b903e4fba  lookUpTable_souls_choice_0.csv
```

To regenerate: `run.py`, `make_configs.py`, `run_optimizer.py`, then `check_buys.py`, from the math SDK root.
A new run gives new files with different checksums; the ones above are the ones that were checked.
