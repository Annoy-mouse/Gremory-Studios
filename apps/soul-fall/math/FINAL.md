# Soul Fall math: the final copy

This is the only math for Soul Fall. Source: `soul/run.py` and `soul/game_optimization.py`.
Run of Nov 22 2026 (second): 500,000 base rounds, 250,000 per other mode. Max-win rounds rebuilt
Nov 28 2026 (see "Max wins" below); every other book is unchanged, byte for byte.

| Mode | Cost | RTP | Notes |
|---|---|---|---|
| base | 1x | 96.40% | a win on 30.8% of spins; a feature about 1 in 27; a base Blue Soul round 1 in 10 |
| soul_collect_3 | 20x | 96.40% | pays back its price on 25.0% of buys; a typical buy returns 47%; lands richer Blue Souls than the base feature; top win 6,354x |
| soul_collect_4 | 80x | 96.40% | 25.0%; 47%; top win 116,310x |
| souls_choice | 100x | 96.40% | 21.7%; 51%; cards 40% Earth Bound / 27% Pearly Gates / 27% River Styx / 6% Six to Heaven |
| eternal_soul_collect | 500x | 96.40% | 25.0%; 46%; plays on the six columns (84 cells) |
| bonus_enhancer_3 | 2x a spin | 96.40% | every feature exactly 3 times as likely; base-game wins land less often |
| bonus_enhancer_5 | 3x a spin | 96.40% | every feature exactly 5 times as likely; base-game wins land less often |

The game is feature-led. Soul Collect 4, Pearly Gates and River Styx land many small Blue Souls, so
they come often and pay steadily. Direct triggers (upgrades inside a feature add to them):

| Feature | Base game | Enhancer 3× | Enhancer 5× | Average win |
|---|---|---|---|---|
| Soul Collect 3 | 1 in 30 | 1 in 10 | 1 in 6 | 8.65x |
| Soul Collect 4 | 1 in 500 | 1 in 167 | 1 in 100 | 43x |
| Pearly Gates | 1 in 1,500 | 1 in 500 | 1 in 300 | 115x |
| River Styx | 1 in 1,500 | 1 in 500 | 1 in 300 | 104x |
| Six to Heaven | 1 in 150,000 | 1 in 50,000 | 1 in 30,000 | 700x |
| Max win (250,000x) | 1 in 10,000,000 | 1 in 3,333,333 | 1 in 2,000,000 | |

Teases: about 1 losing base spin in 9 shows exactly two Scatters (`ZERO_TEASE_SCATTER` plus natural
boards); about a third of features land a trigger Scatter late, on a cascade (`LATE_PLAN`). Both are
real board states in the books.

Sessions ($200 at a $1 bet, 20,000 simulated sessions per mode): in the base game half the sessions
reach a feature above Soul Collect 3 and 16% see no 20x+ moment; on the 3× enhancer 8% see none.

Late Scatters add spins up the ladder: 3 → 4 +2; 4 → Pearly Gates +2, 4 → River Styx +1;
Pearly Gates → Six to Heaven +1, River Styx → Six to Heaven +2 (`UPGRADE_SPINS` in `run.py`).

Max win 250,000x. The 7th column opens only in Six to Heaven. No spin is played on a full board: when a
feature's board is crowded and spins remain, a Black Soul comes, banks the Blue Souls and reopens their
cells. Every payout is a whole number of tenths (Stake's RGS takes payouts in steps of 0.1x).

## Max wins

A max-win round is a real feature played "hot", not a board of identical 500x souls: the usual Blue,
Golden and Hourglass Souls, Greens, Blacks, Prisms, late Scatters and Judgement, with richer odds,
replayed until it reaches 250,000x without overshooting it more than 4 times (`WINCAP_*` in
`run.py`). Each round builds up one way, so max wins look different from each other:

| Flavour | Share | How it gets there |
|---|---|---|
| Chain of Prisms | 25% | two to four Prisms multiplying (e.g. ×3 ×5 ×12) |
| One giant Prism | 15% | a ×20 / ×30 / ×50 Prism on a rich board |
| Storm of Greens | 25% | five or more Greens pushing Blue Souls up |
| Judgement finish | 15% | Judgement on the last spin (Damnation or Mercy) |
| Long round | 20% | 16+ spins kept alive by Hourglasses, Black Souls banking |

In the base game a max win starts in Six to Heaven (half), Pearly Gates or River Styx (a quarter
each), and the zone features can upgrade into Six to Heaven on a late Scatter. Every max win shows at
least three kinds of soul. Every max-win round still pays exactly 250,000x and the optimizer fences
are unchanged, so RTP, hit rates and the max-win odds are the same as before (checked below).
Storybook has one story per flavour (Mode Bonus Book → "max win: ...").

## Checked with

- Nov 28 2026 rebuild: `test_soul.py` (166 tests, including max-win variety), `check_books.py` (all
  modes: books match the lookup tables, RTP from books 0.96400), `report.py` (base: hit rate 30.8%,
  features and max win at the odds in the tables above; enhancers exactly 3x / 5x).

- `test_soul.py` (163 tests), `test_optimization.py` (10), `check_buys.py` (all four buys ok),
  `check_books.py` (all seven modes: books match the lookup tables, RTP from books 0.96400).
- Stake's upload verifier, `utils/rgs_verification.py` in the math SDK: format, payout increments and
  book payouts against the lookup tables all pass.
- Two of Stake's six risk checks are over their line, which lowers the bet template but does not block the
  game: top win 250,000x (line 100,000x) and base standard deviation 79.6 (line 60). Max base bet: up to $60.

## The generated files

The books and lookup tables (about 1 GB) are too large for GitHub. They go in
`apps/soul-fall/math/soul/library/publish_files/`.

Book generation is exact: the same `run.py` writes the same books on any machine, so after the Nov 28
rebuild your books must match these (sha256):

```
2a2a391fad3b9be0d6a7498afd0191e2b70e52ac2cf9cb9216d588a8d0c757dd  books_base.jsonl.zst
380309a686ce9379fa10199e52a24ab42fe74147f5f19d25f472b4c7c0070280  books_bonus_enhancer_3.jsonl.zst
994fa664324f21b8a68ae20a1bc6fbbd55ad14569a1f69cd56ee438dc45d8906  books_bonus_enhancer_5.jsonl.zst
01a63495565d635f471107cdeff45d48954f1f7b94c16fc8d09098a6c3ccf6c2  books_eternal_soul_collect.jsonl.zst
29b44aa26ae9f833c46f3c4e3e9048d86ea72c964886951b1e53413ede19c8e3  books_soul_collect_3.jsonl.zst      (unchanged)
5139350e736d8a0902fa36232b68f3763805b820ca7275536bff2956937f3502  books_soul_collect_4.jsonl.zst      (unchanged)
ef56f31e320f6c46d7c8348763107e658b94bfa93405d25d16b1e4f88c7b1fdd  books_souls_choice.jsonl.zst       (unchanged)
074f888b5377d94b0b58fa95007f95b1b0855131a57137f6d3982fa87c6df582  index.json                         (unchanged)
```

The optimizer has randomness of its own, so lookup tables differ a little from run to run while
meeting the same fences. The modes whose books changed (base, eternal_soul_collect, bonus_enhancer_3,
bonus_enhancer_5) need new lookup tables; the other three keep theirs. Checksums of the Nov 22 files
(books and lookup tables), kept for the record:

```
b1d1274ec3ec43205c9a481ce97cf19187b50ea2978bb754ef6f71a5bf47a0c1  books_base.jsonl.zst
ccbdb16427e0721485db9a440da3bd19ce6dbd4cdca11489f128db2b6b1af143  books_bonus_enhancer_3.jsonl.zst
477715878322e2626b7cea7f083ecce5d13863c58167653daedd200c89abd391  books_bonus_enhancer_5.jsonl.zst
fb280ae98a2a74e18ba83e65203503337815413fa50ec1386b79077bc2dd2344  books_eternal_soul_collect.jsonl.zst
29b44aa26ae9f833c46f3c4e3e9048d86ea72c964886951b1e53413ede19c8e3  books_soul_collect_3.jsonl.zst
5139350e736d8a0902fa36232b68f3763805b820ca7275536bff2956937f3502  books_soul_collect_4.jsonl.zst
ef56f31e320f6c46d7c8348763107e658b94bfa93405d25d16b1e4f88c7b1fdd  books_souls_choice.jsonl.zst
074f888b5377d94b0b58fa95007f95b1b0855131a57137f6d3982fa87c6df582  index.json
367b85839524aedd7d35e13eb39465d0462ffe508fa2eb088841d25ea62830f3  lookUpTable_base_0.csv
3ec6b815b8e0a4b59285f7a535f5ffbfd239c88877c36851deaf1e10feaf0900  lookUpTable_bonus_enhancer_3_0.csv
ee6a57dd506e68dacda6b6ce72686d5016e846b90c3a90a1684a2421b6fb5f02  lookUpTable_bonus_enhancer_5_0.csv
1d210699df9122ad5603e7f7c5d1f487886636f140784be164cbd3326a85110c  lookUpTable_eternal_soul_collect_0.csv
584f3b69131dd79f2a9c7566387134783dc07f89b83945d4c77d733846b2d2f3  lookUpTable_soul_collect_3_0.csv
950ec2958f6a6cb8476d3bd062b2186414137f56ad332eff3bba89add37b69dd  lookUpTable_soul_collect_4_0.csv
14996d536501600324b6b28bacc472baa1ed4e7592d5d65201f9d85e3278932a  lookUpTable_souls_choice_0.csv
```

To regenerate: `run.py`, `make_configs.py`, `run_optimizer.py`, then `check_buys.py`, from the math SDK root.
A new run gives new files with different checksums; the ones above are the ones that were checked.
