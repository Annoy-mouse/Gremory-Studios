# Revision 7: a livelier base game

Jessica, 2026-12-15: the base game "feels really dry"; "there needs to be more anticipation and more dynamic game play",
with "something unique", volatility "about the same". Three base-game mechanics built from the board itself (Heaven
above, the Earth row as the portal, Hell below). Each one lives inside a single spin: nothing carries over between
spins (Stake allows no stateful features). The features, their odds and the max win do not change.

## 1. The Soul Fall (event `soulFall`)

On some spins, after the opening deal, a soul appears above the top open row and falls down one column, cell by cell.
It hesitates at the Earth row; then it either stops in Heaven or falls through into Hell.

* **Angel's Mercy** (it stops above the Earth row): every royal (J Q K A) in that column turns into one mid or high
  symbol (`upgradeTo`), which makes a cluster with what is around it more likely.
* **Demon's Claim** (it falls into Hell): every cell of that column becomes a wild, all with one multiplier (x2 or x3).
* The event comes before the first win, so the player watches the outcome land.
* Criterion `base_soulfall`: the deal beside the column is set up so the Mercy or the Claim can finish a cluster.
  A tease (`ZERO_TEASE_SOULFALL` of dead spins) shows a Soul Fall with no setup that wins nothing (zero fence).

## 2. The Scales (event `scales`)

A base-game cascade chain fills two pans, one win at a time. Heaven's symbols (the gold book L1, the sword M2, the
Angel H1) tip toward Heaven, Hell's (the red book L2, the whip M1, the Demon H2) toward Hell; a royal win tips toward
the side most of its cells are on (above or below the Earth row). (Sides by position alone almost never tipped
toward Hell: new symbols fall in from the top.) When one side holds 3 wins (`SCALES_TIP`), Judgement falls once,
before the spin ends:

* **Heaven, Blessing**: 2-4 wilds (x2) land on random open cells, then the board is evaluated again.
* **Hell, Burning**: every royal on the board burns away and new symbols fall in: one free extra cascade.
* It is the payoff of a long chain: it rides on chain rounds, so the cascade chain itself becomes a race.
* Criterion `base_scales`: a chain of one side's mid symbols. Every other base tier is a spin without Judgement.
  Only the base game weighs (never a bought feature's opening board).

## 3. The Rift (event `rift`)

Rarely, the Earth row tears open: each of its six symbols is copied into the row above and the row below (where
those cells are open), tripling the row, and the board is evaluated. Criterion `base_rift`: the deal puts a run of
2-6 of one symbol on the Earth row first.

## The numbers (base game, `game_optimization.BASE_FENCES`)

Same mode RTP (0.964), same features and max win. The new rounds are paid for by trimming the plainer ones, so the
average win per spin and the spread of wins (volatility) stay about where they were.

| fence | rev 6 (1 in N, avg x) | rev 7 (1 in N, avg x) |
|---|---|---|
| base_soulfall | (new) | 90, 6.0 |
| base_scales | (new) | 350, 20.0 |
| base_rift | (new) | 400, 9.0 |
| base_tiny | 14, 0.60 | 20, 0.60 |
| base_chain | 70, 8.0 | 120, 8.0 |
| base_blue | 17, 0.8 | 24, 0.8 |
| base_mid | 100, 5.0 | 140, 5.0 |
| base_large | 400, 13.0 | 600, 13.0 |
| base_low (residual) | 16, about 2.42 | 23, about 2.40 |
| everything else | unchanged | unchanged |

Built and trialled (Dec 15): winning Soul Falls pay a median 6.6x (a setup cluster plus the cascade), the Scales a
median 23x (they come at the end of a chain, at x3-x5), so both are rarer and bigger than first planned; their RTP
shares (0.067 and 0.057) are close to the plan's. base_low takes the residual at 1 in 23 (about 2.40x).
`check_fences.py` passes every fence. A Soul Fall shows on about 1 spin in 15 (1 in 90 wins, the rest teases).

## Front end

New book events `soulFall`, `scales`, `rift` (docs/SCATTER_EVENTS.md), each with its own handler and animation; the
replay and the skip (a double tap) handle them like the others.

## Steps

1. run.py: the three mechanics, their criteria and events; test_soul.py: tests for each.
2. game_optimization.py: the fences above; check_fences.py.
3. Generate books, configs, optimize; check_books, check_buys, report, verify_rtp.
4. `soul diff` against the new config_fe; copy publish_files over math/publish_files; FINAL.md checksums.
5. Front end: events, handlers, animations; Storybook stories with sample books.
