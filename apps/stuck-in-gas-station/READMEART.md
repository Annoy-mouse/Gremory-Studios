# Art handoff: Stuck In: The Gas Station

For the artist. The story, palette and per-symbol briefs are in `docs/01-concept.md`. This page covers what to deliver and the rules every piece has to pass.

## Hard rules (a break here fails Engine review)

1. **Original work only.** No real brands, logos, products, people, songs, films or games. Packaging is invented and generic (plain labels, no lookalike logos). No Stake or Engine logo anywhere, including the loading screen.
2. **Adults only, nothing child-appealing.** The survivor and the beekeeper are clearly adults (30s–50s, work clothes, stubble or lines, adult proportions). **Zombees are grotesque-comic, not cute:** cracked carapaces, glowing green eyes, too many legs, drooling blight. No big round eyes, no smiles, no chibi proportions, no baby bees, no mascot poses.
3. **Cartoon, not gory.** No blood, wounds or body parts. The "zombie" look is green blight, wax and broken glass.
4. **No gambling claims in the art.** No "WIN", "BONUS", "FREE", amounts or multipliers on tiles and loading art. (Multiplier numbers on the in-game symbols are fine: the engine draws them.)

## Symbols (`art/symbols/`)

One file per symbol, named exactly like the symbol ID: `H1.kra H2.kra H3.kra H4.kra L1.kra L2.kra L3.kra L4.kra W.kra F.kra S.kra Z.kra`.

- Square canvas, transparent background, 512–1024 px (`soul art` warns under 256 or over 2048, and fails a non-square canvas).
- Thick ink outline, flat comic colour with halftone shading, key light from the top left.
- Keep the subject inside the centre 85% so win frames don't clip it.
- **Leave space for the multiplier**: W carries a badge hung from a nail at the bottom right; F shows its value inside the flower face. Paint the badge and the flower face blank; the game draws the number.
- Highs read by colour from across a room: Fuel Can red, Crowbar orange, Flashlight yellow, Bug Spray teal. Lows are muted.

Check and install (from the repo root, on the game's branch):

```sh
node soul/cli.mjs art stuck-in-gas-station            # check only
node soul/cli.mjs art stuck-in-gas-station --install  # copy into the app
```

## Animated pieces (Spine, `art/spine/`)

| Piece | States |
|---|---|
| Beeswax Wild | land, expand (wax pours down the reel, planks slam on), idle drip, win |
| Blighted Bloom | land, pulse (counts), droop grey (spin didn't win) |
| Emergency Broadcast | land, siren flash, trigger (static burst) |
| Zombee Swarm | land (reel shake), blocked (stuck in wax), count-up into the meter |
| Swarm Breach | glass crack → hands of wax-covered zombees punch through → cells turn to Wilds |
| Knock at the Door | door silhouette, three knocks, three endings: shut / survivor walks in / zombee bursts in |
| Overrun | windows give, swarm floods the screen, fade to "OVERRUN – DAY n" panel |
| Rescue Helicopter | searchlight sweep, rotor wash scatters the swarm, sunrise |

## Screens

- Background: the station forecourt at night, rain on the window, flickering neon (two-tube sign with invented name "OPEN 24"), three depth layers for parallax. Portrait 425×812 and landscape 1024×576 safe areas.
- Day counter panel and Swarm meter (3 pips) in the comic-caption style.
- Game tile 3:4 and 16:9: the **bright dawn** version (pink-orange sky), Beeswax Wild in front, no text.
- Loading screen: Gremory Studios mark and the game logo only.

## Delivery

Krita files for symbols; Spine 4.x `.json` + atlas for animations; layered PSD/KRA for backgrounds; fonts with a licence that allows embedding in a web game. Every file goes into the build; nothing is loaded from an outside host.
