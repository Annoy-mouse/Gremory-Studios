# 8. Reviewer notes for the resubmission (updated Dec 29 2026)

Draft text for the notes box when the game is resubmitted.
Jessica edits and pastes it herself. The replay ids are book ids from the published books (checked Dec 18 in the
build container). Open one in Studio's replay first to confirm Stake takes book ids as event ids.

---

**Zombee: Stuck In: The Gas Station**, 5x4, 20 fixed lines, by Gremory Studios.

**Changes since the last review** (feedback: poor animations, low quality assets):
- **One art set.** All the game art was redrawn in one comic-ink style: bold black outlines, flat bright colour,
  light cel shading, on a clean transparent background. That covers every symbol, the zombee, the base backgrounds
  (both layouts), the reel frame and the logo. The bonus backgrounds were already drawn in this style.
- **Symbol animations.** Each symbol is now cut into separate pieces, and a win animates those pieces smoothly
  instead of flipping through a few painted frames. Every symbol rests in a calm state, then bursts into action
  on a win:
  - the can's lid pops and beans fly out
  - the snack bag tears open and the chips scatter
  - the batteries throw sparks
  - the keys' skull snaps its jaw
  - the fuel can's cap flies off and fuel splashes out
  - the crowbar throws splinters
  - the flashlight fires its beam
  - the spray can puffs a green cloud
  - the Wild drips wax
  - the Bloom snaps open and sheds petals and pollen
  - the Radio sends out signal waves
  - the Swarm releases its zombee
  All of this is drawn with transforms only, so it stays smooth at any frame rate, and it is off with reduced
  motion.
- **The zombee is now a jointed character.** He is built from about 30 separately drawn parts: head, eyes with
  eyelids, pincers, antennae, four wings, six jointed legs with claws, chest, belly and stinger. Bones animate him
  at the display's full frame rate, replacing both the old video frames (which juddered when the frame rate dipped)
  and the flat two-piece puppet. His joints stay locked together in every pose. He no longer follows the pointer,
  and his big moves are kept for big moments:
  - idle: he breathes, his wings flutter, his antennae sway and he blinks
  - tapped: he roars with a puff of toxic breath
  - before a feature: he goes on alert and sweats
  - big wins: he cheers, with buzz lines and dust puffs
  - Day 4 knock and the helicopter: he cowers, eyes squeezed shut
  - the sting: he squints and strikes, and his stinger fires a burst and a drop of venom
  - left alone: he falls asleep and drools
  Squints and closed eyes fade in over the open eyes, with no snapping between drawings.
- **Win lines.** One clean yellow line with a thin dark edge, drawn on from the left. Each winning symbol sits in
  a plain yellow honeycomb frame, and the line passes behind it so the symbol stays clear. This replaces the honey
  rope with drips, which looked busy.
- **Scene.** Moths flutter over the lot and dusk clouds drift slowly across the sky in the base game.
- **Overrun.** Stripped back to one clear idea: zombees pour in from every side until they cover the screen,
  churn through the OVERRUN banner, then scatter. The Queen, the comb wall and the splats are gone. The Game Info
  clip was re-recorded to match.
- **Swarm symbol.** Redrawn to read as the danger symbol at a glance: a red badge with a bold ink rim and a toxic
  green ring, one big zombee in front and two behind, all with a bold outline. On a win the big zombee bursts out.
- **Win celebrations.** The tiers are wider, so the bigger plaques mean bigger wins: BIG WIN from 20x the bet,
  MEGA from 50x, EPIC from 150x, APOCALYPSE from 500x, and MAX at 15,000x. The amount counts up more slowly and
  steadily, and the plaque climbs a tier as it passes each step. The rules and Game Info list the new steps.
- **Game Info clips.** Every feature clip was re-recorded from real rounds in this build (normal and stake.us
  wording), so they show the current art: the wax, spill and Sticky Wax, Swarm Breach, the zombee's warning, the
  Bloom, a day survived, a shield, the Day 4 knock, Overrun and MAX Mutation.
- **Lighter download.** The music is re-encoded at 128 kbps, the rain loop is a small mp3 instead of a WAV, the
  studio intro pictures are WebP, and only the current layout's bonus art loads in the background. A player's
  first 15 seconds now fetch about 17 MB instead of 22 MB. No game art was recompressed.

- **Rescue helicopter.** It now holds one steady drawing and flies a smooth path with a gentle hover sway. The rope
  ladder fades in while it hovers. Before, it swapped drawings that didn't line up, which made it shake.
- **Reel frame and logo.** The new steel frame is fitted to the 5x4 reels with toxic green hazard stripes, painted
  slime on its beams and a soft green glow round the reels. Green drops form and fall from it, and the lamp
  housing's two bulbs glow (red when a bonus is close). The new comic logo replaces the old painted one.
- **Symbol readability.** Symbols are drawn larger so they fill their cells, and each low symbol has its own colour
  (red can, purple snack bag, blue batteries, steel keys).
- **New controls (Gremory corner HUD).** The bottom bar is replaced by our studio's corner HUD: menu, BONUS and
  balance bottom left; spin, autoplay, turbo and bet bottom right; the win under the reels. It brings a full-screen
  bonus menu with confirm-on-card buying, a bet slider, autoplay with optional stop limits, two turbo speeds, music and
  sound volume sliders, one-page game info with history, and the replay and resume prompts. The Game Info pictures of
  the controls are captured from it, in both normal and social wording. On wide screens the two corner groups sit
  just beside the reel frame instead of out at the screen edges.
- **Kept from the last round:** the themed Game Info with feature clips, the Day 4 door,
  the full sound set, reel landing bounce, win plaques with no dark box behind them, and the base game loading
  first.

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
Space bar spins. Sound can be turned off. Every mode was played start to finish at 1280x720 and 425x812, and in
social mode at 1024x576, with no errors.

**Social mode.** stake.us wording (play, play amount, GC/SC) throughout, including replay. Wording list in
`docs/05-social-mode.md`.

**Replay ids (base game):**
- Loss: 5
- Normal win (2.4x): 3
- Bonus trigger (57.5x): 0
- Big win (96x, no bonus, MEGA WIN): 1171
- Max win (15,000x): 4

**Replay ids (MAX Mutation):** win 1, loss 0.
