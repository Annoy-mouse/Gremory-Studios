# 8. Reviewer notes for the resubmission (draft, updated Dec 24 2026)

Draft text for the notes box when the game is resubmitted (resubmitting opens 26 December 2026, 07:20 UTC).
Jessica edits and pastes it herself. The replay ids are book ids from the published books (checked Dec 18 in the
build container). Open one in Studio's replay first to confirm Stake takes book ids as event ids.

---

**Zombee: Stuck In: The Gas Station**, 5x4, 20 fixed lines, by Gremory Studios.

**Changes since the Dec 23 review** (feedback: poor animations, given twice, and low quality assets):
- **Smoothness.** The reel frame's moving slime, bubbles and glint now move on the GPU in layers cut to the parts of
  the frame they use; before, the idle screen made the browser composite about 35 screens' worth of layers every
  frame, now about 18. Hidden effects no longer animate in the background.
- **Symbol wins.** Winning symbols pop and breathe with smooth motion while their painted win frames play.
- **Win display.** The WIN readout now keeps the round's whole win until the next spin (it used to stall part-way
  and then drain to 0.00 while the balance counted up).
- **Symbol art.** See-through holes that background removal left inside eleven symbols and their win frames are
  filled (the fuel can, flashlight, can, spray can, batteries, radio and others).
- **Effects and layout.** Full-screen flashes are now a glow from the middle instead of a flat wash of colour. In
  the bonus the logo and the Day panel no longer sit under the reel frame.

**Earlier changes**, for the Dec 23 review (feedback: low quality assets, poor animations, Game Info could be more
polished, character could be more interactive):
- **Character.** The zombee beside the reels is new painted animation (nine clips) that reacts to the whole game.
  It hovers and drools while idle and drifts after the player's pointer or finger, turns to watch the reels spin,
  charges the glass before a bonus or a Swarm Breach, and celebrates big wins with a slime-spraying loop-the-loop.
  In the bonus it cheers each Swarm hit and goes into a frenzy against the glass one hit from an Overrun, cowers in
  the corner at the Day 4 knock (then cheers a zombee in, or flinches at a survivor), is knocked spinning by a
  Shield's blue blast, snarls when a Day is survived and hides from the rescue helicopter. Left alone it nods off
  with rising Zzz and wakes with a start. Taps escalate: one roars, three make it flinch, five make it lose it and
  shake the screen. It is larger in both layouts.
- **Game Info and menus.** Restyled to match the game: riveted steel panels with a hazard-stripe edge, comic
  headings and framed symbol art in the paytable. Twelve features now have a looping example clip cut from real
  rounds of the game: Expanding Wax, Wax Spill, Swarm Breach, the zombee's warning, the Blighted Bloom, a Day
  survived and its multiplier going up, Sticky Wax, a Shield, an Overrun, the Day 4 knock, and MAX Mutation
  holding and breaking. In social mode the clips are recorded in social mode, so they show GC amounts.
- **Symbols.** Every symbol has a new hand-painted 10-frame win animation (the Zombee Swarm keeps its own). The
  reels show each symbol in a calm state and a win bursts it into action: the fuel can sloshes, the flashlight
  fires its beam, the spray can fires a green cloud, the sealed can pops open, the batteries arc with lightning,
  the Bloom snaps open and blasts. At rest every symbol sways gently on its own timing, and one at a time gives a
  small wiggle of its own (all of this is off with reduced motion).
- **Wax.** A sealed reel is now a painted steel wax lock that pours in, with WILD on its crossbar and the
  multiplier on a plate that runs amber, orange, then toxic green as it climbs. Sticky Wax is chained and
  padlocked.
- **Animations.** Each Swarm Breach cell now plays a dripping, splatting, electrified frame before it turns Wild.
  The Overrun builds from a few zombees to the swarm, to the Hive Queen with her swarm, then a painted comb wall
  bursts in over the whole screen with the reels showing through the hole. The Day 4 Knock at the Door is a
  painted door that slams in over the reels and shakes with each knock (a nail pops, the door bulges, the padlock
  snaps) before the outcome: it holds, a survivor's Shield appears in the blown-open door, or a zombee bursts
  through. Steel shutters slam shut and tear open into the bonus. Win amounts count up as they pop in.
  Surviving all 7 Days brings the Rescue: a painted helicopter flies in over the reels with its searchlight on
  them, drops a rope ladder and flies off as the bonus win doubles.
  In Survive the Week the free spins counter counts up from 0 with no total, since an Overrun can end the bonus
  early; the opening banner says "Up to 21 free spins" and that 3 Swarms in one Day end them, and the same
  reminder stays under the Swarm meter for the whole bonus.
  Win plaques, banners, the MAX Mutation letters and the bonus tier reveal sit straight over the scene with no
  dark box or haze behind them on any screen shape; feature banners are lettering only (the cover art stays in
  the bonus menu). Symbols squash and rebound as each reel stops; the Radio, Wild, Bloom and Swarm land heavier,
  with a flash of their own colour. The base game's weather alternates with the zombee: while he's away, toxic
  green rain falls over the lot, and the shower ends the moment he's needed (his warning, a bonus, a big win).
  Every so often the station's power stutters and the lights blink.
- **Sound.** Every moment now has its own sound: win tiers, the big win, a win sound per symbol, each bonus
  moment (Day start and survived, multiplier, Swarm meter, glass, Shield, Overrun, the knock and the door, the
  helicopter) and the zombee's reactions (tap, snore, cheer, zap, cower, frenzy), plus the rain and the power
  stutter.
- **Loading.** The base game loads first (about 15 MB; playable in about 13 s on a 9 Mbps phone connection,
  down from 29 s). The bonus art and the zombee's rarer clips then load in the background.
- **Assets.** Reels sit in recessed columns with a honeycomb texture and a glow from below; low-pay symbols are
  drawn closer in size to the high-pays; line wins keep the winning symbols clear. The Tap to Start screen shows
  the studio mark and a proper button. The game logo sits top-centre above the reels and grows to fill the space
  there on taller screens. Every painted effect was cleaned of the grey haze and pink fringe the art generator
  left around it. Every bonus card in the menu has its own painted picture.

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
A bought bonus stays selected after its round, like a Bonus Hunt: the bar shows its total price as the bet and each
spin plays it again until the player presses OFF on the BONUS button. The price is confirmed when it is chosen.
Winning symbols play their animation above the win lines.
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
