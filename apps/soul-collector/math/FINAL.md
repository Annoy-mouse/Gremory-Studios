# Soul Collector math: FINAL copy (rev 5, Nov 17 2026)

This is the final math for Soul Collector. Source: `soul/run.py` and `soul/game_optimization.py`
at the commit tagged `soul-collector-math-rev5-final`. Results are in `README.md` ("Math rev 5").

The generated files (books and lookup tables, about 500 MB) are too large for GitHub, so they are
kept in Google Drive, folder "Soul Collector math rev 5 FINAL (2026-11-17)". To use them, put them
in `apps/soul-collector/math/soul/library/publish_files/`. Checksums (sha256) to confirm a copy is
the final one:

```
ec89d649cf42f96f1d8ceb65100c691a4e5464cebbab0ba0458130e98df9ccee  books_base.jsonl.zst
7ac7c61245530073bb0d0149eaaa1251a106beaab77d8806cae06d930210c9a4  books_eternal_soul_collect.jsonl.zst
341afc56c4d4281a6f11fceee4b64a22a05802c6b88866e92b77e8ef149dbf26  books_soul_collect_3.jsonl.zst
66b1d14513410a312d7224d9f78f8fb9f48f1aa6a24605efb657ce67d69eca88  books_soul_collect_4.jsonl.zst
c3a4e7903b267b363f3d81e744fb5473f1b59aede158f8ea50322f1dbe0a2343  books_souls_choice.jsonl.zst
43a54dbd5d6db7243efac12141d15b9e6e99b3210b840af2e300798c6bb98b75  configs.zip
01ea41637262204ce723eae4a2c57a9a3890c0c7ae66c9c2dbe0dd3488ec5bdc  index.json
942b1a94556596860b2cfcc886a4627f3d6b48f5d12d1b9c7133b1f49fa199db  lookUpTable_base_0.csv
4b44e1b289e23c97df7ebcdafc6dfc565ba661bd31ab7a076237ed013e2e4531  lookUpTable_eternal_soul_collect_0.csv
5b803f5412c17db8f2befe2f366f7bceeede8ba4302877808b173586d3b07cfc  lookUpTable_soul_collect_3_0.csv
942ce6dd63d159bf5a686014ebb86c7706d5078a1e7f6c5120f1e0eeb05bf16d  lookUpTable_soul_collect_4_0.csv
c23eb1737bb9ac99e95cbb7998ac35da4d8ea61acb36a65ba15baf5370c0a389  lookUpTable_souls_choice_0.csv
```

To regenerate instead: run `run.py`, then `run_optimizer.py`, then `check_buys.py`, from the math SDK. A new run gives new files with different checksums; these are the ones that were checked.
