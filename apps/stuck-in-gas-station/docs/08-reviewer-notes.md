# 8. Reviewer notes for the resubmission (draft, Dec 18 2026)

Draft text for the notes box when the game is resubmitted (resubmitting opens 21 December 2026, 00:01 UTC).
Jessica edits and pastes it herself. The replay ids are book ids from the published books (checked Dec 18 in the
build container). Open one in Studio's replay first to confirm Stake takes book ids as event ids.

---

**Zombee: Stuck In: The Gas Station**, 5x4, 20 fixed lines, by Gremory Studios.

**Math.** 12 modes, all 96.30% RTP, max win 15,000x the bet in every mode. Stateless: every round starts fresh,
no jackpot, no gamble, no carry-over between rounds. Day 4's "Knock at the Door" has no player choice; its result
is drawn in the book and only revealed.

| Mode | Cost | Max win odds |
|---|---|---|
| Base game | 1x | 1 in 1,302,676 |
| Bonus Hunt 5x / 10x / 20x / 40x | 2.7x / 4.7x / 8.8x / 17x per spin | 1 in 255,233 / 127,589 / 63,793 / 31,894 |
| Get Bonus | 100x | 1 in 6,652 |
| Day 4 Start | 125x | 1 in 3,602 |
| Beekeeper Bonus | 250x | 1 in 2,028 |
| Bloom Season | 500x | 1 in 356 |
| Last Stand | 1000x | 1 in 201 |
| MAX Mutation | 1000x | 1 in 15.6 (pays exactly 15,000x or nothing) |
| Swarm Spin | 20x | 1 in 1,016,483 |

MAX Mutation fails two of the SDK's risk checks (tail liability, big-win frequency). We accept the lower bet
template this sets (top base bet $250).

**Features.** Expanding Beeswax Wilds with multipliers (added on a line), Wax Spill (base), Sticky Wax (bonus),
Blighted Bloom multipliers, Swarm Breach (base), Scatter tiers 3/4/5/6 picking the bonus (Hidden tier Hive Queen
can't be bought), Survive the Week (7 Days of 3 spins, Day multipliers x1 to x10, Swarm meter, Shields, Rescue x2).
Every feature, symbol pay, mode RTP and max win is on the rules screen (i button).

**Presentation.** Every mode above 2x asks to confirm, with the price on the button. Big-win call-outs are judged
against the round's cost, and a bought bonus that pays back less than its price ends with a plain total.
Space bar spins. Sound can be turned off. Layouts checked at 1024x576, 800x450, 400x225 and 425x812.

**Social mode.** stake.us wording (play, play amount, GC/SC) throughout, including replay. Wording list in
`docs/05-social-mode.md`.

**Replay ids (base game):**
- Loss: 5
- Normal win (2.4x): 3
- Bonus trigger (57.5x): 0
- Big win (96x, no bonus): 1171
- Max win (15,000x): 4

**Replay ids (MAX Mutation):** win 1, loss 0.
