# Revision 8: The Descent (replaces Max or Nothing)

Draft, 2026-12-20. Builds on revision 7d (`origin/game/soul-fall` at `0c6993e`). Nothing here is built yet; every
figure below is the target arithmetic for the optimizer, not math output.

Jessica, 2026-12-20: Max or Nothing becomes a ladder. The soul falls row by row through Heaven past four prize
gates; it can stop at any gate and win that gate's prize, or the floor breaks and it plunges into Hell for nothing.
The lowest prize (1,000x, half the price back) stays: "a lot of people expect an all or nothing, so even half back
is reasonable." Jessica, 2026-12-20: the name is **The Descent** ("Max or Nothing doesn't fit anymore because they
can get something"), and the ladder keeps B's order (the max more often than 25,000x).

Only `max_or_nothing` changes. The other 15 modes, their books and lookup tables stay exactly as in revision 7d.

## The round

1. A quiet board, as today: no win, no feature, fewer than 3 Scatters.
2. One soul enters above one of the six open columns and falls through rows 0-2 without stopping (the lead-in).
3. It reaches the four **gates**, Heaven rows 3-6. Each gate shows its prize before the soul gets there:

   | gate | row | prize |
   |---|---|---|
   | 1 | 3 | 1,000x |
   | 2 | 4 | 5,000x |
   | 3 | 5 | 25,000x |
   | 4 | 6 (just above Earth) | 100,000x (the max win) |

4. At each gate the soul hangs, then one of three things happens:
   * **it stops**: the round pays that gate's prize;
   * **it drops** to the next gate (the prize climbs);
   * **the floor breaks**: it plunges straight down through the Earth row into Hell and the round pays nothing.
5. Reaching gate 4 and stopping is the max win. There is no gate below it: from gate 4 the soul either stops
   (100,000x) or the floor breaks.

Each buy is one book decided before the fall starts. The player cannot cash out partway (Stake's RGS plays one
book per round, and a mid-round choice would be a second decision the math does not have).

## The numbers (ladder B)

Price 2,000x, mode RTP 0.964, so every buy averages 1,928x.

| outcome | odds | share of RTP |
|---|---|---|
| 100,000x (gate 4) | 1 in 70 | 0.714286 |
| 25,000x (gate 3) | 1 in 100 | 0.125000 |
| 5,000x (gate 2) | 1 in 50 | 0.050000 |
| 1,000x (gate 1) | 1 in 6.69 (residual) | 0.074714 |
| Hell | 80.63% | 0 |

* Any prize: 1 in 5.16. Price back or better (5,000x and up): 1 in 22.6.
* Standard deviation 6.04x the price (today's Max or Nothing: 6.88x). Max win 1 in 70 (today: 1 in 52).
* 1,000x is the residual tier: it takes whatever RTP the other three leave, the way `base_low` does in the base game.

Alternative (ladder A, a prize on every other buy): 100,000x 1 in 200, 25,000x 1 in 40, 5,000x 1 in 12,
1,000x 1 in 2.59, Hell 50.03%, SD 4.01x. Same RTP. Switching is a change to the four fence constants.

### Where Hell happens (presentation only)

Hell pays 0 wherever the floor breaks, so the gate it breaks at does not change RTP. Spread it to build
tension: `HELL_GATE_SPLIT = (0.15, 0.20, 0.25, 0.40)` (gates 1-4), so most plunges come late. A constant in
`run.py`; tune it by feel.

## Math changes (`apps/soul-fall/math/soul/`)

* Rename everywhere: `modes.py` (`MODE_COST`), `run.py` (`MAX_OR_NOTHING`, the mode, criteria, `SIMS`),
  `game_optimization.py`, `run_optimizer.py`, `check_buys.py` / `report.py` if they list it, and the tests.
* `run.py`
  * `DESCENT_GATES = ((3, 1000.0), (4, 5000.0), (5, 25000.0), (6, WINCAP))` and `HELL_GATE_SPLIT`.
  * `_max_or_nothing`: new conditions `{"max_or_nothing": True, "verdict": "gate", "gate": 1..4}` or
    `{"verdict": "hell", "gate": 1..4}`. The path runs rows 0 to the stop row (locked rows included: it is a path,
    not a board change), and for Hell continues through Earth to the column's lowest open Hell row.
  * Criteria: `the_descent_gate1` ... `_gate4`, `the_descent_hell1` ... `_hell4` (8 instead of 2), each
    with its own `SoulDistribution`; `_round_satisfies` checks payout and gate per criterion.
  * `SIMS["the_descent"]` stays 20,000 (2,500 books per criterion).
* `game_optimization.py`, `max_or_nothing_mode()`: one exact fence per prize gate (`av_win` = prize, RTP share as
  in the table, gate 1 takes the residual) and one zero fence per Hell gate at its share of 80.63%.
  **Check first** that the optimizer gives zero fences an exact hit rate. If it does not, generate the Hell
  books in the split and give them one fence (the split then holds by book count).
* `test_soul.py`: every gate pays exactly its prize; Hell pays 0 from every gate; the path never skips a gate it
  passed; the stop row matches the prize; nothing over the cap.
* Regenerate only this mode: `run.py --modes the_descent`, then
  `run_optimizer.py the_descent`, `check_books.py`, `report.py`, `scripts/verify_rtp.py`.
* Copy the two new files over `math/publish_files/` and update FINAL.md (mode table, checksums, a "revision 8"
  section).

## Book event

The mode, its event and its files are renamed with it: mode id `the_descent` (was `max_or_nothing`), event
`descent` (was `maxOrNothing`), `books_the_descent.jsonl.zst` / `lookUpTable_the_descent_0.csv`. Soul Fall is not
released, so the rename is free in our files; **if Stake already has a build with `max_or_nothing`**, the old mode
has to be removed there and the new one added (check before uploading). Delete the old two files from
`publish_files` (`scripts/clean-stale.mjs`).

```json
{"index": 1, "type": "descent", "column": 2,
 "gates": [[3, 100000], [4, 500000], [5, 2500000], [6, 10000000]],
 "path": [[0,2],[1,2],[2,2],[3,2],[4,2]],
 "stopRow": 4, "outcome": "heaven", "gate": 2, "amount": 500000}
```

`gates`: every gate's row and prize (book units), so the client draws them without hard-coding. `gate`: the gate
it stopped or broke at. `outcome: "hell"` paths continue to the Hell row. Update `docs/SCATTER_EVENTS.md`.

## Client changes (`apps/soul-fall/`)

* Rename `max_or_nothing` / `maxOrNothing` / `MAX OR NOTHING` in `betModeMeta.ts`, `hudInfo.ts`
  (`SOUL_FALL_BONUS_EXTRAS`), `bookEventHandlerMap.ts` (`MOMENT_SPINS`), `MomentBanner.svelte`, `assets.ts`
  (`moment.titleMaxOrNothing`), `config.ts` (via soul), the stories.
* `typesBookEvent.ts`: `BookEventMaxOrNothing` becomes `BookEventDescent`, with `gates` and `gate`.
* `bookEventHandlerMap.ts`, `descent`: show the four gate prizes before the fall; a banner per gate passed
  ("5,000x... 25,000x..."); Heaven stop banner names the prize; Hell banner as today.
* `components/BaseMoments.svelte`, `soulFallDrop`: hang at **every** gate row on the path (today it hangs once,
  above the Earth row). A floor-break effect at the break gate, then the fast plunge. The fall already positions
  by row, so rows 0-4 (locked on this board) should draw; confirm in Storybook.
* Art: four gate markers with their prize, and a floor-break effect (`READMEART.md`).
* **New bonus card art**: the current card has "MAX OR NOTHING" and "HEAVEN OR HELL" painted on it
  (`assets/buycards/max_or_nothing.webp`, `_frame`, `_picture`; sources in `art/buy_cards`). A "THE DESCENT"
  card with a new subtitle (e.g. "FOUR GATES · 100,000×"), as `the_descent*.webp`. The moment title
  `title_max_or_nothing` needs a "THE DESCENT" version too.
* Mode text (dialog, shown in the bonus gallery's enlarged card): "One spin at 2000x. A soul falls through four
  gates in Heaven: it can stop at 1,000x, 5,000x, 25,000x or the 100,000x max win, or fall through into Hell
  for nothing. RTP 96.40%." Short line: "Four gates. How far will it fall?" (no restricted words).
* Mode text: `soul/games/soul-fall.json` description (then `node soul/cli.mjs build soul-fall --install` on
  `game/soul-fall`), `betModeMeta.ts`, `hudInfo.ts` poster; check the stake.us restricted phrases.
* Stories: new sample books for each gate and a Hell break at each gate (`scripts/make_story_books.py`).

## Decided

* Ladder B, in its order: the max (1 in 70) comes more often than 25,000x (1 in 100), on purpose.
* Name: The Descent; the mode id and files are renamed with it.

## Open questions

1. **Stake.** Has a build with `max_or_nothing` been uploaded? If so, the rename removes that mode there.
2. **Hell split** (`HELL_GATE_SPLIT`): tune by feel once the fall plays.

## Steps

1. Math: gates, criteria and event in `run.py`; tests.
2. Fences in `game_optimization.py`; confirm zero fences hold an exact split.
3. Generate, optimize and check this mode only; FINAL.md.
4. `soul diff` against the new `config_fe_soul.json`.
5. Client: event type, handler, gate hangs, art, text, stories.
