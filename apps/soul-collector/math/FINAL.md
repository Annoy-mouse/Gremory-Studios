# Soul Collector math: the final copy

This is the only math for Soul Collector. Source: `soul/run.py` and `soul/game_optimization.py` on the
branch `final/soul-collector-math`. Run of Nov 19 2026: 500,000 base rounds, 250,000 per buy.

| Mode | Cost | RTP | Notes |
|---|---|---|---|
| base | 1x | 96.30% | a win on 30.6% of spins; a feature about 1 in 29; a base Blue Soul round 1 in 10 |
| soul_collect_3 | 9x | 96.30% | pays back its price on 25.0% of buys; a typical buy returns 47%; top win 6,558x |
| soul_collect_4 | 100x | 96.30% | 25.0%; 47%; top win 137,250x |
| souls_choice | 200x | 96.30% | 26.1%; 57%; cards 40% Earth Bound / 27% Pearly Gates / 27% River Styx / 6% Six to Heaven |
| eternal_soul_collect | 500x | 96.30% | 25.0%; 47%; plays on the six columns (84 cells) |

The game is feature-led. In the base game:

| Feature | Comes about | Average win |
|---|---|---|
| Soul Collect 3 | 1 in 30 spins | 8.65x (the same as its 9x buy) |
| Soul Collect 4 | 1 in 1,100 | 95x |
| Pearly Gates | 1 in 3,800 | 292x |
| River Styx | 1 in 3,800 | 262x |
| Six to Heaven | 1 in 150,000 | 700x (about 2.4 times Pearly Gates) |

These are the direct triggers; upgrades inside a feature add to them. Soul Collect 3 is light (1 to 3 souls a
spin, small values, a rare upgrade) because it is frequent, and the base game's own wins are smaller to pay
for it: 41% of the return comes from base wins and base Blue Souls, 55% from features, 2.5% from the max win.

Max win 250,000x. The 7th column opens only in Six to Heaven: everything else, Eternal included, plays six
columns wide (checked on 300,000 published rounds: no 7th-column cell outside Six to Heaven). No spin is played on a full board: when a feature's board is crowded and spins remain,
a Black Soul comes, banks the Blue Souls and reopens their cells. Every payout is a whole number of tenths (Stake's RGS takes payouts in steps of 0.1x).

## Checked with

- `test_soul.py` (161 tests), `test_optimization.py` (10), `check_buys.py` (all four buys ok).
- Stake's upload verifier, `utils/rgs_verification.py` in the math SDK, with every book read: format, payout
  increments, and book payouts against the lookup tables all pass; no submission issues.
- Two of Stake's six risk checks are over their line, which lowers the bet template but does not block the
  game: top win 250,000x (line 100,000x) and base standard deviation 79.8 (line 60). Max base bet: up to $60.
- `soul diff` against the math's `config_fe_soul.json`: only `providerName` differs.
- `scripts/check-feature.ts`: 12,500 rounds replayed through the game's state, 0 mismatches.

## The generated files

The books and lookup tables (about 1 GB) are too large for GitHub. They go in
`apps/soul-collector/math/soul/library/publish_files/`. Checksums (sha256) of the final ones:

```
d8e30d3db18d26467bdeb98149b95322e090c543bb0282da833a794a921195bf  books_base.jsonl.zst
fb280ae98a2a74e18ba83e65203503337815413fa50ec1386b79077bc2dd2344  books_eternal_soul_collect.jsonl.zst
2b52e9d8a82f4bad1721f5a1ad901fec0fdc8bd8afc50e0dbe5dfb156e301e11  books_soul_collect_3.jsonl.zst
fa46af8291b6aa68712453fb4a1de2be69cb70d16ac923948d9e7056715df19d  books_soul_collect_4.jsonl.zst
091c82181e8959fe85ff9234077c12d88c11422cbf76d91a064e422685510e7f  books_souls_choice.jsonl.zst
3f558f36494ed1997fa05e38a362ac764013c9bf46141d19adbfaccabc2295a5  index.json
dbcf1d7158f8c0e1e2328d70f9e377bef07f352dba9153a6b45b463c4fd268e4  lookUpTable_base_0.csv
aa11707ac55c7a301326f20638029255f0a36c5227f565603fc3230946149a68  lookUpTable_eternal_soul_collect_0.csv
9be5df82dc61d4fee5e58e9ef928149b37917be469028c9cf13ca3c38b261299  lookUpTable_soul_collect_3_0.csv
aaabae11ba16588eb1f18e9004c375464e5016f2e6e689fc26a271c85ae482af  lookUpTable_soul_collect_4_0.csv
19ba7d9fc8ddc77070b611def9272685452b5441e73f8440de8209e1708e732b  lookUpTable_souls_choice_0.csv
```

To regenerate: `run.py`, `make_configs.py`, `run_optimizer.py`, then `check_buys.py`, from the math SDK root.
A new run gives new files with different checksums; the ones above are the ones that were checked.
