# Soul Fall rules text (revision 7)

The game's rules, as shown in the Info panel (`src/game/hudInfo.ts`) and the bonus menu
(`src/game/betModeMeta.ts`). Every number here comes from the revision 6 math (`math/soul/run.py`) and the
committed lookup tables (`math/publish_files/`). Change the math first, then this file, then the game.

**Social mode (stake.us):** this is the real-money wording. `hudInfo.ts` swaps the restricted words for the
social version (bet → play, pays → awards, paid → awarded, "Bonus buys" → "Bonus features", currency → coins).
Never write buy, purchase, cost of, cash, money or credit in this text, so no swap is needed for them.

## Symbol wins
Soul Fall is a cluster game played on a board of Heaven, Earth and Hell. Symbols that touch horizontally or
vertically form a cluster, and a cluster of 6 or more matching symbols wins. Bigger clusters pay more; the
paytable shows each symbol's pay at your current bet. Clusters of 6 and 7 pay about a quarter and about half of
a cluster of 8. All wins are multiplied by the bet.

## The board
Each spin opens with 30 cells in the middle of the board (five rows around Earth, six columns). The other cells
are locked behind fog. Every winning cluster unlocks the locked cells next to it, so the board can grow during a
spin. The board is six columns wide; the 7th column opens only in Six to Heaven.

## Cascades
Winning clusters are removed and new symbols fall in to fill the gaps. Cascades continue until there is no new
win.

## Cascade multiplier
The first win of a spin is multiplied ×1. Each cascade after it raises the multiplier on that cascade's wins:
×2, ×3, ×5, then ×8 for every cascade after that. It resets on the next spin.

## Wilds
A Wild stands in for any paying symbol (never a Scatter or a soul) and carries a multiplier of ×2, ×3 or ×5 (×10 can also come from a moment spin). Very rarely a Wild ×500 lands in the base game, and a moment spin's max win carries them too.
A cluster with Wilds in it is multiplied by its Wilds' multipliers added together, and then by the cascade
multiplier. One Wild can complete clusters of two different symbols.

Example: a cluster with a ×2 Wild and a ×3 Wild on the third cascade pays its pay × 5 × 3.

## Blue Souls in the base game
A Blue Soul can land on any open cell. It awards its value at once (0.2×, 0.5×, 1×, 2×, 5×, 10×, 20× or 50×
bet), opens the 2 or 3 nearest locked cells, and stays until the spin ends. It is never part of a cluster.

## Base game moments
Any base game spin can bring one of three moments. Each happens inside that one spin, and nothing carries over to the next.

- **The Soul Fall:** a soul falls down one column. If it stops in Heaven (Mercy), every royal in the column turns into the same book, weapon, Angel or Demon. If it falls through the Earth row into Hell (Claim), every Hell cell of the column (except a Scatter or a soul) turns into a Wild, all with the same multiplier (×2 or ×3).
- **The Scales:** each win in a spin's cascades tips the scales. Wins of Heaven's symbols (the gold book, the sword, the Angel) tip them toward Heaven, wins of Hell's symbols (the red book, the whip, the Demon) toward Hell, and a royal win toward the side most of its cells are on. When one side holds 3 wins, Judgement falls once, after every win of the cascades has been counted. Heaven's Blessing turns 2 to 4 symbols into ×2 Wilds; Hell's Burning burns every royal away and new symbols fall in.
- **The Rift:** the Earth row tears open and each of its symbols is copied into the open cells directly above and below it (never over a Scatter or a soul).

## Scatters and the feature ladder
Scatters land on the opening board and on cascade refills, and stay where they land. Up to 6 can be on the
board. The feature is decided when the cascades end:

- 3 Scatters: **Soul Link**, 5 spins, on the opening 30 cells.
- 4 Scatters: **Soul Tied**, 7 spins, on the cells the spin opened.
- 5 Scatters, 3 or more of them in Heaven: **Pearly Gates**, 8 spins, and all of Heaven opens.
- 5 Scatters, 3 or more of them in Hell: **River Styx**, 7 spins, and all of Hell opens.
- 5 Scatters with neither side holding 3: the scales tip at random, 40% to Pearly Gates and 60% to River Styx.
- 6 Scatters: **Six to Heaven**, 9 spins, the whole board open, the 7th column with it.

## Scatter upgrades inside a feature
A Scatter can land during Soul Link, Soul Tied, Pearly Gates and River Styx. It moves the feature one step up
the ladder:

- Soul Link → Soul Tied: +2 spins, same board.
- Soul Tied → Pearly Gates (+2 spins, all of Heaven opens) or River Styx (+1 spin, all of Hell opens), as the
  Scatters' sides decide.
- Pearly Gates → Six to Heaven (+1 spin) / River Styx → Six to Heaven (+2 spins): the whole board, 7th column
  included.

Souls already on the board stay when the feature upgrades. Six to Heaven is the top of the ladder. No Scatters
land in Eternal Soul Collect or Earth Bound.

## Souls
In a feature, souls land on every spin and stay where they land. The feature is a countdown: landing souls does
not reset the spins; only the Hourglass Soul adds spins.

- **Blue Soul:** holds a value, awarded at the end of the feature: 0.2×, 0.5×, 1×, 2×, 5×, 10×, 25×, 50×,
  100×, 250× or 500× bet.
- **Hourglass Soul (purple):** rare. Adds 1 or 2 spins.
- **Golden Soul:** opens 3 to 10 locked cells. In Eternal Soul Collect, where every cell is already open, it
  becomes a Blue Soul instead.
- **Green Soul:** multiplies up to 5 Blue Souls on the board by ×2, ×3, ×5, ×8, ×12, ×20, ×30 or ×50.
- **Black Soul:** pulls in every Blue Soul on the board, banks their total and frees their cells. It comes more
  often when the board is crowded.
- **Prism Soul** (Pearly Gates, River Styx, Six to Heaven and Eternal Soul Collect only): multiplies the whole
  feature win at the end by ×2, ×3, ×5, ×8, ×12, ×20, ×30 or ×50. Prisms multiply each other.

When the spins run out, the feature pays everything the Black Souls banked plus every Blue Soul on the board,
times every Prism.

## Judgement
On a feature's last spin, the scales may appear and weigh the Blue Souls in Heaven against those in Hell, with
Heaven given a slight edge. Heaven wins: **Mercy**, +2 or +3 spins. Hell wins: **Damnation**, every Blue Soul
on the board is multiplied ×2 or ×3. After Mercy, the scales can appear again on the new last spin. There is no
Judgement in Earth Bound.

## Bonus buys
The price of each feature is shown in the bonus menu before you confirm it. Each feature plays exactly as
described above.

| Feature | Price | Max win |
|---|---|---|
| Soul Link | 20× bet | 100,000× bet |
| Soul Tied | 80× bet | 100,000× bet |
| Eternal Soul Collect | 500× bet | 100,000× bet |

- A Soul Link from the bonus menu lands richer Blue Souls than one triggered in the base game.
- **Eternal Soul Collect:** 10 spins with all 84 cells of the six columns open. Prism Souls can land; Scatters
  do not.

## Moment spins
Each of these is one base game spin in which its moment always happens. No feature can start in it.

- **Soul Fall:** 25× bet. One spin with two Soul Falls, in two different columns. A Claim's Wilds carry ×2, ×3, ×5 or ×10. Always a win. Max win 100,000× bet: on a max win the Claim's Wilds carry ×500.
- **The Rift:** 50× bet. One spin where a run of 3 to 6 matching symbols lands on the Earth row and the Rift copies the row two rows up and two rows down. Always a win. Max win 100,000× bet: on a max win the run starts with Wilds of ×500.
- **The Scales:** 100× bet. One spin where Judgement always falls. Heaven's Blessing turns 3 to 6 symbols into Wilds of ×2, ×3, ×5 or ×10; Hell's Burning burns the royals away twice. Always a win. Max win 100,000× bet: on a max win the Blessing's Wilds carry ×500.
- **Max or Nothing:** 2000× bet. One soul falls down one column. If it stops in Heaven the spin wins exactly the 100,000× max win; if it falls into Hell it wins nothing. About 1 in 52 souls stop in Heaven.

## Soul's Choice
Soul's Choice turns over one card, and the card decides the feature. The features on its cards land richer
Blue and Green Souls than the same features elsewhere, and a Soul Link card starts with 6 spins instead of 5.
Scatters landing in the feature can upgrade it as above (not in Earth Bound).

| Tier | Earth Bound | Soul Link | Soul Tied | Five Scatters | Five Scatters + Judgement | Six to Heaven | Max win |
|---|---|---|---|---|---|---|---|
| 125× bet | 30% | 30% | 30% | 10% | | | 100,000× bet |
| 250× bet | 30% | | 30% | 30% | 10% | | 100,000× bet |
| 500× bet | 30% | | | 30% | 30% | 10% | 100,000× bet |

- **Five Scatters** opens Pearly Gates or River Styx, as the Scatters' sides decide.
- **Five Scatters + Judgement:** the same, and the scales always appear on the last spin.
- **Earth Bound:** 3 spins on the Earth row only (6 cells). Only Blue Souls land there, and they stay. Their
  total is awarded at the end.

## Bonus enhancer
The enhancer slider raises the price of each spin and makes every feature (and the max win) more likely. The
features are the same as in the base game, and the base game's own wins keep their sizes and land about as
often as without the enhancer.

| Step | Each spin | Features |
|---|---|---|
| 3× | 2× bet | 3 times as likely |
| 5× | 3× bet | 5 times as likely |
| 7× | 4× bet | 7 times as likely |
| 10× | 5.5× bet | 10 times as likely |
| MAX | 8× bet | 15 times as likely |

Max win 100,000× bet at every step.

## Max win
The max win is 100,000× bet per round, in every mode: a round's total win is capped at 100,000× bet. Some modes
cannot reach it: their top wins are listed with them above.

## RTP
The theoretical return to player is 96.40% in every mode, the bonus buys and enhancer steps included. It is the
expected return over a very large number of rounds, not a promise for any one session. Wins are shown in your
currency.

## Disclaimer
Every round's result is decided before it is shown: the game server sends a pre-calculated outcome, and the
animation only presents it. Nothing on screen changes what a round pays. Malfunction voids all pays and plays.
A steady internet connection is needed; if you are disconnected, reload the game to finish any unfinished
round. What you see is for illustration only and does not represent a physical machine. Wins are settled by the
game server.
