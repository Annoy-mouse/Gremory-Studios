# Kitsune: front-end build prompt

Paste everything below the line into a Claude Code session opened at the root of the `gremory-studios` repo.

---

You're building the front end for **Kitsune** (working title), a new Gremory Studios slot for Stake Engine. It's a
fork of **Soul Collector** (`apps/soul-collector`, branch `game/soul-collector`): the same board, cascade engine,
soul feature and HUD, with a nine-tailed fox theme and a new tail mechanic. Read `CLAUDE.md` first and follow it
(never hand-edit soul's generated files, check the branch before `--install`, don't commit or push unless I ask).

## 0. Where things are

- Branch: `game/kitsune` (based on `main`; it carries only Kitsune, not the Soul Collector app). The math is already
  there: `apps/kitsune/math/kitsune/` (`run.py` is the source of truth for
  every event; `apps/kitsune/README.md` explains the mechanics and numbers). Don't change the math.
- Final books and lookup tables come from that math into `apps/kitsune/math/kitsune/library/publish_files/`.
- Soul Collector's front end is the starting point. Reuse its engine code; replace its theme.

## 1. Set up the app

1. Bring Soul Collector's app in from its branch, copy it, then take it out again so `game/kitsune` never contains
   it: `git checkout origin/game/soul-collector -- apps/soul-collector`, copy `apps/soul-collector` to `apps/kitsune`
   (except `math/` and `math-sdk/`: keep Kitsune's own), then `git rm -r --cached apps/soul-collector` and delete the
   folder. Rename the package to `kitsune` and fix every `soul-collector` / `soul` reference that names the app or
   the math folder (`scripts/link-math.mjs` uses `gameId = 'kitsune'`). Remove anything only about Soul Collector:
   its docs, stories, story data, Judgement and the scales of Judgement.
2. Create `soul/games/kitsune.json` from `soul/games/soul-collector.json`: `"app": "kitsune"`,
   `"gameName": "Kitsune"`, `"gameID": "kitsune"`, `"rtp": 0.964`, and these bet modes:

   | Mode | Cost |
   |---|---|
   | base | 1 |
   | soul_collect_3 | 20 |
   | soul_collect_4 | 100 |
   | souls_choice | 200 |
   | eternal_soul_collect | 500 |

   Symbols and paytable are the same as Soul Collector's (the math didn't change them). Run
   `node soul/cli.mjs validate kitsune`, then `node soul/cli.mjs build kitsune --install` on `game/kitsune`, then
   `soul diff kitsune` against the math's `config_fe_kitsune.json` once it exists. Report any difference; never edit
   the math output to make it pass.
3. Storybook and `pnpm run dev --filter=kitsune` must both start before you change anything else.

## 2. Theme: what each Soul Collector thing becomes

Keep every internal id (event types, feature names like `SOUL_COLLECT_3`, orb names like `BLUE`, symbol ids). Only
display names, art, sound and animation change. Put display names in one place (like `FEATURE_TITLES` in
`soulFeature.ts`) so I can rename things later.

**World:** a Shinto shrine at night. Above the base grid is **the sky** (Heaven rows 0–6: moonlight, clouds, light
fox spirits). The Earth row (row 7) is **the shrine path** with torii gates. Below is **the shadow forest** (Hell
rows 8–13: dark cedar, red eyes, wild foxes). It keeps Soul Collector's frameless board: light comes down from the
top to a faint glow on the path row, and a red glow rises from the bottom.

**The fox** is the game's character. She stands beside the board (right side on desktop, above the board on
mobile), sleeping in the base game, awake in features. Her tails are the progress meter (section 4). She must be an
**original design**: nothing that looks like Ahri (League of Legends), Ninetales or Vulpix (Pokémon), or Kurama
(Naruto). No orange fox with red markings, no fox-girl with whisker marks, no heart orb. Go white or silver fur with
blue foxfire, in a traditional ink and gold-leaf style.

| Soul Collector | Kitsune display | Notes |
|---|---|---|
| H1 Demon / H2 Angel | H1 Nogitsune mask (dark fox mask) / H2 Inari mask (white fox mask) | the two high symbols |
| M1 Red Book / M2 Purple Book | M1 Omamori charm / M2 Paper lantern | |
| L1 Wings / L2 Pitchfork | L1 Torii gate / L2 Sake cup | |
| A K Q J | A K Q J | ink-brush letters |
| S Soul Scatter | **Tail Scatter**: a single glowing fox tail | lands on the opening deal, fixed |
| BS base Blue Soul | Foxfire wisp | pays at once, opens nearby cells |
| BLUE soul | Blue foxfire with its value | held, pays at the end |
| PURPLE (Hourglass) | Incense stick (extra spins) | rare |
| GOLDEN | Golden key (opens cells) | the soul that finishes lines (section 4) |
| GREEN | Jade bead (multiplies Blues) | |
| BLACK | Nogitsune shadow (banks Blues, frees cells) | |
| PRISM | **Hoshi no tama** (the fox's star pearl), feature multiplier | |
| Soul Collect 3 / 4 | Foxfire / Fox Wedding (kitsune no yomeiri) | |
| Pearly Gates | Inari Shrine (opens the sky) | |
| River Styx | Shadow Forest (opens the forest) | |
| Six to Heaven | Kyūbi (all nine tails, the 7th column) | |
| Eternal Soul Collect | Eternal Foxfire | |
| Soul's Choice / Earth Bound | Fox's Choice / Lost Path | |

**Remove the scales of Judgement.** The math no longer sends a `judgement` event. Delete `SoulScales` usage for
Judgement, the `judgement` handler and its stories. The scales are still used for the 5-Scatter tie-break and
Soul's Choice, so replace them there with something fox-themed (two fox masks weighing, or the fox choosing a path).

## 3. Events: what's new or changed

All amounts are integers in hundredths of a bet. Add every new event to `typesBookEvent.ts`, handle it in
`bookEventHandlerMap.ts`, and make every animation skippable (tap / Space, through the existing `skip.ts`).

### New

```jsonc
// Soul Collect 3 only, first event of the feature (right after freegame_trigger, before the first featureSpin).
// One line next to the base grid (row 4 in the sky or row 10 in the forest) starts 4 of 6 cells open.
{ "type": "glowLine", "row": 4, "kind": "light" | "dark",
  "opened": [[4,0],[4,2],[4,3],[4,5]], "unlockedPositions": 34 }

// After freegame_trigger / glowLine, before the first featureSpin, when the fox starts with tails: lines
// already fully open (Pearly Gates opens the 5 sky lines, River Styx the 4 forest lines, Six to Heaven all 9,
// Soul Collect 4 may inherit some). These tails give NO reward.
{ "type": "tailStart", "rows": [0,1,2,3,4], "tailCount": 5, "maxTails": 9 }

// A Golden Soul finished a line outside the base grid: the fox grows a tail, at once.
{ "type": "tail", "row": 2, "kind": "light", "tailCount": 6, "maxTails": 9,
  "addedSpins": 1,               // light (sky) tail: 1, or 0 once the feature has had its 2 extra spins
  "remainingSpins": 4 }
{ "type": "tail", "row": 11, "kind": "dark", "tailCount": 7, "maxTails": 9,
  "multiplier": 2, "affectedSouls": [{ "position": [9,1], "before": 50, "after": 100 }],   // up to 3 Blues
  "remainingSpins": 3 }

// End of the feature, right before prism_resolution, only if the fox has all nine tails (always in Six to Heaven):
// every Blue Soul still on the board x2.
{ "type": "kyubi", "multiplier": 2, "affectedSouls": [{ "position": [5,2], "before": 100, "after": 200 }] }
```

### Changed

- **`soul` with `orb: "GOLDEN"`** has a new field `nearMiss: [[r,c], ...]`: cells the Golden Soul reached for but
  left locked because opening them would have finished a line (it finishes one only half the time). Those lines end
  one cell short.
- **`golden_replace`** now also comes outside Eternal: a Golden Soul whose every cell was held back becomes a Blue
  Soul. Play it like Eternal's replacement.
- **`scatterLanding.upgrade`** has `claimedTailRows` (rows the upgrade opened all at once) and `tailCount`. Those
  tails appear with no reward.
- **`freegame_trigger.unlockedPositions`** for Soul Collect 3 doesn't count the glowing line; `glowLine` carries the
  updated count.
- **`judgement`** no longer exists.

Earth Bound and Eternal have no tails: no `tailStart`, `tail` or `kyubi`. In Eternal, keep the fox awake but with
her tails hidden.

## 4. The tails: how they should feel

This is the heart of the game. Every rule here comes from the design; follow it closely.

- **The fox's nine tail slots** show next to her: five light slots (sky) and four dark slots (forest), dim until
  earned. The count is always visible during a feature.
- **Starting tails** (`tailStart`): they grow in quickly, one after another, with a soft chime and **no reward
  callout**. Pearly Gates: the sky opens, then 5 light tails. River Styx: the forest opens, then 4 dark tails. The
  player should see at once how many are missing. That gap is what they chase.
- **Earning a tail** (`tail`), in order: the Golden key opens its cells → the finished line flashes across its full
  width → a spirit flies from the line to the fox → the tail grows (light: white-blue fire; dark: red-black smoke) →
  the reward plays:
  - light with `addedSpins: 1`: "+1 SPIN" flies into the spin counter;
  - light with `addedSpins: 0`: the tail glows but no callout (the feature's 2 extra spins are used up);
  - dark: shadow claws strike the `affectedSouls`, each value counts up x2.
- **Near-misses** (`nearMiss`): the line's last locked cell flickers, a fox silhouette paws at it, then it goes
  dark. It must read as "so close". Keep it short (under a second) so frequent near-misses never slow the game.
  Souls wandering the locked space (Soul Collector's tease) should drift toward almost-finished lines.
- **Soul Collect 3's glowing line** (`glowLine`): before the first spin, the four open cells light up in one line,
  and the two locked cells pulse. A short line of text the first time a player sees it ("Finish the line"), then
  never again in that session.
- **Eight tails** (one missing): the fox's eyes open wide, the music thins, and the missing slot pulses. This is
  the biggest bait moment in the game; make it feel like it.
- **Kyūbi** (`kyubi`): the fox transforms: all nine tails flare, the board flashes white then gold, the fox howls,
  and every Blue on the board doubles (count-ups, one after another, fast). In Six to Heaven she starts as the
  kyūbi on the intro screen, and the x2 plays at the end. Nothing else in the game should be as big, except the
  max win.

## 5. The rest

- **Game info** (`hudInfo.ts`, `docs/rules-text.md`): rewrite for Kitsune: RTP 96.40%, max win 250,000×,
  the tail rules, the glowing line, the kyūbi, and every feature with its spins (Foxfire 5, Fox Wedding 7, Inari
  Shrine 8, Shadow Forest 7, Kyūbi 9, Eternal Foxfire 10). Remove Judgement. Call the paytable "Wins", not "Pays".
- **HUD and opening (take these from the coworker's repo, XAkenoX/gremory-engine):**
  - **The Gremory HUD** (branch `gremory-main-hud`, `packages/components-ui-html/src/hud/`, read its `README.md`):
    put `<EngineHud {info} historyKey="kitsune-history" />` next to `<Modals>` and remove the engine's Pixi HUD so
    there aren't two sets of controls. Render `<HudNotices />` in place of `<Modals />`. Pass `stopOnFeature` and call
    `hud.notifyFeature()` when a feature triggers. Pass `resume` and `replaying` the way Santa Paws and Funguy do.
  - **The bonus menu** is the HUD's BONUS tag. Give each mode a poster through `bonusExtras`: Foxfire (20×), Fox
    Wedding (100×), Fox's Choice (200×, featured in the middle), Eternal Foxfire (500×), each with its volatility,
    accent colour and art, and descriptions taken from section 2.
  - **The studio intro:** the `gremory-intro` package (branch `gremory-intro`): add `"gremory-intro": "workspace:*"`
    and show `<GremoryIntro />` once on top of the game after the Stake Engine loader, as its README says.
  - **stake.us wording:** the HUD takes every money word from `hud/words.ts` (Bet → Play, Buy → Get in social mode).
    Don't write "bet", "buy", "pay", "cash", "credit", "fund" or "gamble" anywhere in Kitsune's own on-screen text,
    info panel or rules: use "play", "get", "win" and "values" instead. Check it with the restricted list in
    `soul/lib/model.mjs` (`SOCIAL_RESTRICTED`).
- **Sound** (`soulSfx.ts`, ElevenLabs-ready names): tail grow light, tail grow dark, starting tails chime, near-miss
  paw, eight-tail tension loop, kyūbi howl and flare, golden key, glowing line hum. Placeholder sounds are fine;
  list what's missing.
- **Placeholder art:** code-drawn shapes like Soul Collector used, until real art exists. Write `READMEART.md` for
  Kitsune with every symbol, soul, fox pose and tail state the artists must deliver (one square transparent image
  per symbol, Krita sources in `art/symbols/`).
- **Storybook:** stories for every new event: glowing line (finished and near-miss), starting tails (Pearly Gates,
  River Styx), a light tail with +1 spin, a light tail with 0, a dark tail, eight tails, the kyūbi, Six to Heaven
  from the intro, a Golden near-miss, a `golden_replace` outside Eternal. Build them from real books
  (`scripts/make_story_books.py` pointed at Kitsune's books).

## 6. Done means

1. `node soul/cli.mjs check` passes, and `soul diff kitsune` shows only differences you've reported to me.
2. `scripts/check-feature.ts` replays at least 12,500 rounds from every mode's books through the game state with 0
   mismatches. Extend it for `tailStart`, `tail`, `kyubi`, `glowLine` and `nearMiss` (the fox's tail count and every
   Blue value must match the books).
3. Every animation is skippable, and a skipped round ends in the same state as a watched one.
4. No `judgement` code, story or text is left in `apps/kitsune`.
5. No restricted stake.us word (`SOCIAL_RESTRICTED`) in any text a player can see in social mode.
6. Tell me what you couldn't finish and what art or sound is still placeholder.

Work in steps and show me the fox and tail meter in Storybook before building the rest.
