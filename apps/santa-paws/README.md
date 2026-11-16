# Santa Paws

Santa Paws is a Gremory Studios tumbling ways slot built on the Gremory Engine: 6 reels × 4 rows (4,096 ways), Multiplier Wilds (2×–1,000×) that add along a way, four bonus tiers and seven modes, all at 96.70% RTP with a 91,500× max win. The rules are in [README-MATH.md](../../README-MATH.md).

> **Status:** the math is final and verified. The frontend plays it end to end in Storybook (tumbles, Multiplier Wilds, bonuses, retriggers, the cap) with the Santa Paws art and animations (see [Art and animation](#art-and-animation)). The sound, the free-spins outro panel and the transition are still from the SDK's scatter sample ("Mining Mayhem").

## Contents

- [New developer setup](#new-developer-setup)
- [Quick start](#quick-start)
- [Project layout](#project-layout)
- [Storybook](#storybook)
- [HUD, menus and game info](#hud-menus-and-game-info)
- [Loading screens](#loading-screens)
- [Animations (GSAP)](#animations-gsap)
- [Running the game app](#running-the-game-app)
- [How the game works](#how-the-game-works)
- [Art and animation](#art-and-animation)
- [Math](#math) (full details: [README-MATH.md](../../README-MATH.md))
- [Replacing the placeholders](#replacing-the-placeholders)
- [Troubleshooting](#troubleshooting)

## New developer setup

Everything is in the private GitHub repo `XAkenoX/gremory-engine` (ask the owner for access).

| What | Where |
| --- | --- |
| Santa Paws (game, math scripts, HUD) | branch `game/santa-paws` |
| The preview build the owner reviewed | tag `santa-paws-dev-preview-2026-11-13` (same game code; this setup guide was added just after it) |
| The studio HUD on its own | branch `gremory-main-hud` (see `packages/components-ui-html/src/hud/README.md`) |

**1. Get the code.** You need Git, Node.js 20+ and pnpm 10 (`npm install -g pnpm@10`).

```bash
git clone --recurse-submodules https://github.com/XAkenoX/gremory-engine.git
cd gremory-engine
git checkout game/santa-paws
pnpm install --frozen-lockfile
```

**2. Look at it without a server.** Run Storybook as in [Quick start](#quick-start). It plays sample rounds and needs nothing else.

**3. Play the real game with a balance.** This needs the local RGS (below), which needs two more things:

- **Python 3.10+ with `zstandard`:**

  ```bash
  pip install zstandard
  ```

  Any Python works; `math-sdk\env` is just the owner's local copy.
- **The published math files** (about 913 MB, so they are not in git). Get the `publish_files` folder from the studio owner (it is also what gets uploaded to Stake), then copy it to `apps/santa-paws/math/santa_paws/library/publish_files/`. It should contain `index.json`, the `books_*.jsonl.zst` files and the `lookUpTable_*.csv` files. To build them yourself instead, run the math as described in [README-MATH.md](../../README-MATH.md); this takes a long time.

Then start the RGS and the game, as in [Play with real balances locally](#play-with-real-balances-locally-local-stake-rgs). On macOS or Linux, use `python3 scripts/local_rgs.py` and `pnpm`.

## Quick start

Run every command from the repository root. On Windows PowerShell, use `pnpm.cmd`; on macOS or Linux, use `pnpm`.

```powershell
pnpm.cmd install --frozen-lockfile
$env:PUBLIC_CHROMATIC = 'true'
pnpm.cmd run storybook --filter=santa-paws
```

Open <http://localhost:6012/?path=/story/mode-base-book--random> and click **Action** to play a sample spin. Changes under `apps/santa-paws/src` hot-reload in the open story.

Always start Storybook through the root `storybook` script as shown. Turbo then builds engine packages such as `pixi-svelte` first, so the preview can resolve them.

## Project layout

| Path | What it holds |
| --- | --- |
| `src/components/` | Svelte + PixiJS components: board, cascading reels, tumble board, symbols (`Symbol.svelte` also draws Multiplier Wild values and placeholder discs), wins, tumble-win banner, free-spin intro/counter/outro, transitions, sound, loading screen. `Game.svelte` composes them; `BoardStage.svelte` scales the board, its painted frame and the scene around it to fit above the HUD. Based on the SDK's tumbling scatter sample. |
| `src/game/` | Game logic: `config.ts` (generated from the math's `config_fe_santa_paws.json`), `santaPawsBook.ts` (adapts the math's books to this board, see [How the game works](#how-the-game-works)), `betModeMeta.ts` (the seven modes in the bet / buy menu), `bookEventHandlerMap.ts` (how each book event is played), `typesBookEvent.ts`, state (`stateGame.svelte.ts`, `stateXstate.ts`, `stateLayout.ts`), `assets.ts`, `sound.ts`, `constants.ts` (symbol art, placeholders), `winLevelMap.ts`, and `context.ts`. |
| `src/stories/` | Storybook stories and sample data: real rounds from the published math for every mode (`data/books_<mode>.ts`) and the eight test books (`data/test_books.ts`). |
| `src/routes/` | SvelteKit entry (`+layout.svelte`), used for the real game build that talks to RGS. |
| `src/i18n/` | Translations. |
| `static/assets/` | Spine animations, sprites, bitmap fonts, and audio. |
| `math/santa_paws/` | Studio-owned Santa Paws math (Python, Stake Engine Math SDK format). See [README-MATH.md](../../README-MATH.md). |
| `math-sdk/` | Pinned Stake Engine Math SDK (git submodule). Do not edit it. |
| `scripts/link-math.mjs` | Links `math/santa_paws` into the SDK (see [Math](#math)). |
| `scripts/local_rgs.py` | Local Stake RGS for playing the real game with balances (see [Running the game app](#running-the-game-app)). |
| `.storybook/` | Storybook config. `main.ts` extends the shared `config-storybook` package. |

Shared engine code, such as `pixi-svelte`, `components-*`, `utils-*`, and `state-shared`, lives in the repository's `packages/` folder. Change it there in a separate engine PR, not from this game.

## Storybook

| Story | Use it to |
| --- | --- |
| `MODE_BASE / book / random` | Play a random base-game round end to end. |
| `MODE_BASE / book / normal · super · legendary · hidden bonus` | A base round that triggers that bonus tier. |
| `MODE_ENHANCER`, `MODE_BUY_NORMAL`, `MODE_BUY_SUPER`, `MODE_BUY_LEGENDARY`, `MODE_MULT_DROP`, `MODE_DEGEN` / `book / random` | A random round of that mode. |
| `TEST_BOOKS / scenario / …` | The eight test outcomes: two Multiplier Wilds paying 0, guaranteed refill ending the chain, used Multiplier Wild clearing, 1–2 bonus Scatters (no award), 3 bonus Scatters retriggering, six Scatters entering Hidden, Hidden paying 91,500×, a round reaching the cap. |
| `COMPONENTS / <Game>` | The loading screen and full game shell. |
| `COMPONENTS / <Symbol>` | Every symbol in every state. |

Storybook runs on port **6012**. In the story toolbar, the **stake iframe** viewport (1200×675) is the default. The mini-player sizes are also available.

Storybook's automatic prop docs (docgen) are switched off for this game in `.storybook/main.ts`. With them on, Storybook 9.0 stalls the dev server for minutes, giving a white screen or an endless spinner. As a result, the Controls panel does not list component props automatically.

## HUD, menus and game info

Santa Paws uses the **Gremory HUD**, the studio's reusable slot HUD (`packages/components-ui-html/src/hud/`; its own
README explains it). It is HTML over the game canvas, so every control works with a keyboard and a screen reader.

| Part | File | What it is |
| --- | --- | --- |
| HUD | `EngineHud` in `src/components/Game.svelte` | The bottom dock: graffiti **BONUS** tag, Menu, Balance, Win, Bet (−/+ and a picker), the crimson graffiti-arrow Spin button, Autoplay and Turbo. White and crimson house theme. It appears once the title screen is closed. |
| Connected to the RGS | (inside the HUD's engine adapter) | Balance, bet levels, spin and slam-stop, autoplay with loss and single-win limits, turbo, sound and music, and bonus buys and activations all use the engine's own state and the RGS. On Stake that is Stake's RGS; locally it is `scripts/local_rgs.py`. |
| Bonus panel | `src/game/betModeMeta.ts`, `SANTA_PAWS_BONUS_EXTRAS` in `src/game/hudInfo.ts` | The six Santa Paws features as cards, with prices of cost × bet, volatility, and a confirm step before anything is charged. |
| Game info | `SANTA_PAWS_HUD_INFO` in `src/game/hudInfo.ts` | Paytable (pays from `config.ts` at the current bet, with symbol pictures), features, bonus modes and rules. The text matches README-MATH.md. |
| History | (HUD, `historyKey="santa-paws-history"`) | Every round played (time, mode, bet, win, ×), plus a Biggest wins tab. It's kept for the browser tab's session. The Stake RGS has no history endpoint; full bet history lives on Stake's site. |
| Stop on feature | `freeSpinIntroShow` in `Game.svelte` | When free spins start, the game tells the HUD, so autoplay stops if the player chose that. |
| Square symbol tiles | `src/components/Symbol.svelte`, `SYMBOL_TILE` in `constants.ts` | Every symbol sits on a framed square tile. |
| Pay table pictures | `src/assets/paytable/<ID>.png` | One picture per symbol (H1–H7, L1–L4, W, M, S), bundled by Vite. |

The engine's old Pay Table / Game Rules popups (`src/components/SantaPawsInfo.svelte`) are still wired up in
`Game.svelte`, but the HUD's Info panel replaces them for players.

## Loading screens

When the game opens, players see:

1. **Stake Engine loader**: Stake's own logo. It comes from `components-shared` and is unchanged.
2. **Gremory Studios ident** (`src/components/GremoryLoader.svelte`), about 4.4 seconds:
   - A red magic circle draws itself in: rings, runes, then a hexagram.
   - A flash and shockwave reveal the white logo (`src/assets/gremory/gremory-logo.png`), which sharpens from a blur.
   - A gold shine sweeps across the logo while the circle turns and embers rise.
   - Everything fades into the game.
   - Sound: `src/assets/gremory/gremory-ident.aac`, copied without re-encoding from the studio's ident video. It starts 0.4 s in so its big hit lands on the logo flash, and it fades out with the screen.
3. **Santa Paws title screen** (`src/components/SantaPawsTitle.svelte`, shown by `Game.svelte`):
   - The scene follows the art brief in `READMEART.md`: a snowy backyard at night with a dog house, a lit Christmas tree, presents, paw prints and falling snow.
   - It shows the SANTA PAWS logo with a Santa hat and a paw badge, and a candy-cane loading bar.
   - When loading finishes, it shows "PRESS ANYWHERE TO CONTINUE". Tap, click, Space or Enter goes on to the transition into the game (`LoadingScreen.svelte`).
   - On phones held upright, the dog house and tree move closer together so both stay on screen.
   - It is drawn in code as a placeholder. When the final key art arrives, replace the `<svg class="scene">` with the background image and the logo block with the real logo.
   - The "press anywhere" text is English only for now; the old screen used per-language images.

Notes on the ident:
- It is plain HTML, SVG and CSS (no PixiJS), so it plays smoothly while the game's assets load behind it.
- Players can tap to skip it after one second.
- Browsers block sound until the player taps. If that happens, the first tap turns the sound on at the matching point rather than skipping; the next tap skips.
- Devices set to reduce motion get a simple fade instead.
- To change the timing, edit `TOTAL_MS` and the keyframe delays at the top of the component.
- To change the logo, replace the PNG with any transparent image.

## Animations (GSAP)

Santa Paws can use the studio animation library `animations-gsap` (GSAP + PixiPlugin). It only moves PixiJS objects; it never touches the math, RTP, Ways logic or the RGS.

To browse every animation and copy its code, run the **Animation Playground** from the repo root and open **ANIMATION PLAYGROUND → GSAP** at <http://localhost:6006>:

```bash
pnpm run storybook --filter=pixi-svelte-storybook
```

To use one in a Santa Paws component:

```svelte
<script lang="ts">
	import { onDestroy } from 'svelte';
	import { createAnimationScope, winCelebration } from 'animations-gsap';

	const scope = createAnimationScope();
	onDestroy(() => scope.destroy());

	// e.g. when a symbol wins (symbol = its PixiJS container):
	const celebrate = (symbol) => scope.add(winCelebration(symbol, { intensity: 1.3 }));
</script>
```

Every animation returns a GSAP timeline (`pause`, `restart`, `kill`, or `await` it). Options, the full list of animations, and how to add your own are in [packages/animations-gsap/README.md](../../packages/animations-gsap/README.md).

## Running the game app

```powershell
pnpm.cmd run dev --filter=santa-paws
```

The SvelteKit app runs on port 3001. It is the real game: it authenticates against an RGS (the address and session come in the launch link, as Stake Engine provides them), places bets, plays the rounds the RGS returns and ends them. On Stake it talks to Stake's RGS; locally, use the **local Stake RGS** below.

### Play with real balances locally (local Stake RGS)

`scripts/local_rgs.py` is a stand-in for Stake's RGS on your PC. It speaks the same API (`/wallet/authenticate`, `/wallet/balance`, `/wallet/play`, `/wallet/end-round`, `/bet/event`, `/bet/replay/...`, per `math-sdk/docs/rgs_docs/RGS.md`) and serves real rounds from the published math (`math/santa_paws/library/publish_files`), picked by their published weights. So the game, its balance, bets, buys and wins behave exactly as they will on Stake.

```powershell
# 1. start the local RGS (from apps/santa-paws; first start caches ~5,000 weighted rounds per mode, about 1 minute)
.\math-sdk\env\Scripts\python.exe scripts\local_rgs.py
# 2. in another terminal, from the repository root: start the game
pnpm.cmd run dev --filter=santa-paws
```

Then open <http://localhost:3001/?sessionID=local&rgs_url=localhost:7080&lang=en&device=desktop>.

In development builds, plain <http://localhost:3001/> works too: if the address has no `rgs_url` (and isn't a replay link), the game reloads once with these local settings added. Without them the game would fail with "Failed to fetch" after the loading screen. Production builds never do this; on Stake the address always comes from Stake.

- Each new `sessionID` starts with **$10,000** (`--balance`, `--currency`). Use a different `sessionID` for a fresh wallet; restart the server to reset all.
- Bet ladder $0.01–$500 (Santa Paws' max-bet template), all seven modes (`BASE`, `ENHANCER`, `BUY_NORMAL`, `BUY_SUPER`, `BUY_LEGENDARY`, `MULT_DROP`, `DEGEN`) with their real costs.
- Errors as on Stake: `ERR_IPB` (not enough balance), `ERR_BE` (a round is still open), `ERR_VAL` (bad mode or bet).
- The server log prints every bet: mode, cost, which book was played, its payout and the balance.
- HTTPS: Stake requires the game to call the RGS over HTTPS. In **development builds only**, `src/game/devLocalRgs.ts` sends `https://localhost` calls over plain HTTP (port 7080), so no certificate is needed. Production builds don't include it. The server also listens on `https://localhost:7443` with a self-signed certificate, for tools that need HTTPS.
- `--sample 20000` caches more rounds per mode; `--rebuild` redraws them (also automatic after a new math run).

To build: `pnpm.cmd run build --filter=santa-paws`.

## How the game works

1. A **book** is one pre-generated round outcome produced by the math. It contains a list of **book events**: `reveal`, `winInfo`, `updateTumbleWin`, `tumbleBoard`, `setWin`, `setTotalWin`, `freeSpinTrigger`, `bonusStart`, `updateFreeSpin`, `freeSpinRetrigger`, `freeSpinEnd`, `wincap`, `finalWin`.
2. **`santaPawsBook.ts` adapts each book before it plays.** The math writes boards without the hidden padding row above and below each reel; this board (from the SDK's scatter sample) expects one. The adapter adds the padding, shifts row numbers by one, lists a cell shared by several ways wins (a Wild) once, and on every refilling reel drops the old hidden padding so the visible grid after a tumble is exactly the book's grid. The published math files are never changed.
3. The frontend plays the events in order. `src/game/bookEventHandlerMap.ts` maps each event type to a handler that drives the components through the event emitter.
4. In production, RGS serves books from the published math. In Storybook, books come from `src/stories/data`.

**Development check:** while Storybook runs (dev builds only), the board on screen is compared with the book's own board after every tumble. A mismatch logs `Santa Paws board mismatch` in the browser console, and `globalThis.__santaPawsBoardChecks` holds the tally (`ok`, `mismatches`).

When the math adds or changes an event, update `typesBookEvent.ts`, `bookEventHandlerMap.ts` and (if it carries positions) `santaPawsBook.ts` together.

## Art and animation

All Santa Paws art is built by one script from the sources in `art/source/`:

```powershell
pip install pillow numpy      # once; also needs rsvg-convert (librsvg) on the PATH
python apps/santa-paws/art/apply_painted.py <path to santa-paws-art>   # only when the painted art pack changes
pnpm.cmd run art --filter=santa-paws   # or: python apps/santa-paws/art/build_art.py
```

**Painted art.** `apply_painted.py` turns the artist's painted pack (`santa-paws-art/`) into `art/source/painted/` (symbols, tiles, Akita parts, reel frame), `art/source/banners/` and `art/source/backyard/`. `build_art.py` uses the painted art whenever `art/source/painted/` exists, and falls back to the older outlined/SVG art when it doesn't. So run `apply_painted.py` first on a fresh checkout before rebuilding, or the rebuild will quietly bring the old art back.

It writes the PixiJS spritesheets in `static/assets/santa/` (symbols and frames, scene, banners, ornament shards, the backyard background), `src/game/santaArt.ts` (shard pieces, tree-light positions) and the HUD's paytable pictures in `src/assets/paytable/`. Every frame name starts with `sp_`.

| Piece | Source |
| --- | --- |
| Symbols | The artist's PNGs in `art/source/symbols` (A K Q J, Teddy, Bone, Wild, Scatter and the 2×–1,000× ornaments in the outlined style; Bells, Star, Bow and Dog Food in the glossy style). `scatter_tree.png` is a spare. |
| Santa Dog (H1) and the Akita | Drawn as separate parts (`art/source/svg/akita_*.svg`) so the ears, tail and Santa hat can move. |
| Frames | The artist's wood and gold frames (`art/source/frames_png`, green and red panels). The yellow, purple and gold panels are made from the green ones by `build_art.py` (`PANEL_HSV`). The sunburst and Scatter light-string frames are SVGs in `art/source/frames`. |
| Backyard, dog house, tree | The painted backyard `art/source/backyard/backyard_painting.png`. `art/backyard_layers.py` (needs `pip install opencv-python`) cuts the dog house and tree out as their own layers, fills the yard in behind them (`plate.png`), and paints the tree's lights out, saving each light's position (`layers.json`). Run it only when the painting changes; `build_art.py` then packs the layers. In the game the layers sit exactly on their painted spots (`Background.svelte`) and the lights are drawn on top. |
| Reel frame | The painted frame (wood, candy-cane pillars, bell crest, snow and lights), `apply_painted.py` stretches its window to the 6 × 4 board (1200 × 800 at 2×) and centres it. `build_art.py` measures how far its visible pixels reach and writes that to `REEL_FRAME.bounds` in `src/game/santaArt.ts` (used by the layout below). Without the painted art, `build_art.py` draws a gold frame with paw-print corners instead. |
| Banners | WIN, BIG WIN, PAWSOME, DIGGIN FOR GOLD (`art/source/banners`). |

**Layout (board, frame and scene).** The painted reel frame is far bigger than the 600 × 400 board (about 900 × 820 game units), so it can't sit at full size in the 1422 × 800 desktop layout without running off the top and under the HUD. `BoardStage.svelte` wraps everything that belongs to the board in `Game.svelte`: the frame, the board, tumble and multiplier boards, win amounts, the Akita, the gift and the ornament pile. It scales them together about the board's centre. Code inside it still uses plain board coordinates (the board is 600 × 400, centred on `boardLayout().x, y`).

`boardLayout()` in `stateGame.svelte.ts` works out that scale and the board's centre for each window:

- The frame (its `REEL_FRAME.bounds`, not just the board) is fitted between the top of the window and the top of the HUD, then centred in that band. The empty margins around the main layout are used too.
- The HUD's height comes from `hudHeightPx()`, a copy of the HTML HUD's sizes (`--hud-gap`, `--hud-bar-h`, `--hud-spin` and their breakpoints in `components-ui-html/src/hud/GremoryHud.svelte`). **If you change the HUD's size, update `hudHeightPx()` too.**
- `BOARD_STAGE` sets, per layout type, the largest scale (desktop 0.8), the gap above the frame, and the space kept above it in portrait and tablet for the Akita. In practice: about 0.8 on desktop and phone landscape, 0.87 on a phone held upright.
- `boardLayout()` returns `x`, `y` (board centre in the main layout), `scale` (BoardStage's scale) and, as before, `width`, `height`, `pivot` in board units.

Where things sit:

| What | Desktop and phone landscape | Portrait and tablet |
| --- | --- | --- |
| The Akita | On the ground by the frame's bottom-left corner, in front of the dog house | Standing on the snow on top of the frame, left of the bell |
| The gift | Further left, by the dog house | On top of the frame, right of the bell |
| Ornament pile | On the snow along the frame's bottom ledge, between the paw-print corners (`PILE_FLOOR` in `SantaFxLayer.svelte`) | Same |
| Free-spins counter | Left of the frame, level with the top of the board (`FreeSpinCounter.svelte`, outside BoardStage) | Not shown |
| Win banners | Centred on the board, not scaled (`Win.svelte`, outside BoardStage) | Same |

The Akita and gift positions (`SantaScene.svelte`) are worked out in on-screen units and converted into BoardStage units, so they stay the same size whatever the stage's scale. The free-spins glow behind the frame is sized from the frame's bounds (`BoardFrame.svelte`).

**Frames:** A wood/red · K wood/purple · Q wood/yellow · J wood/green · Santa Dog gold/red sunburst · Teddy gold/red · Bell gold/purple · Star gold/green · Bow gold/green · Bone gold/gold · Dog Food gold/green sunburst · Scatter light string/red · Wilds no frame.

**What plays when** (all frontend; the math and books are unchanged):

| Event | Animation | Where |
| --- | --- | --- |
| Win, 3 reels | A K Q J wiggle · Bone flips · Bells jingle · Teddy grows out of the frame and back · Star shines · Bow drops onto a gift · Dog Food drops in and fills with coins | `game/symbolView.ts` |
| Win, 4 reels | ... plus snow covers the top of the frame | `symbolView.ts` |
| Win, 5-6 reels | ... plus it fills with snow, cracks and breaks | `symbolView.ts` |
| Santa Dog win | 3: Santa hat · 4: hat + bone · 5-6: hat + food bowl filling with coins | `symbolView.ts` |
| Winners clear (base game) | Paw prints run across them row by row and they vanish, then the tumble | `symbolView.ts`, `TumbleBoard.svelte` |
| Winners clear (free spins) | Snow puff | `symbolView.ts` |
| Wild / Multiplier Wild in a win | Smashes; the pieces fall into a pile on the reel frame's bottom ledge in the ornament's colours (kept between spins) | `santaFx.ts`, `SantaFxLayer.svelte` |
| Scatter lands | Its lights glow; the Akita perks his ears (1st), wags his tail (2nd), barks (3rd) | `symbolView.ts`, `SantaScene.svelte` |
| Spin ends with exactly 2 Scatters | Their lights flicker and go dark (near miss) | `bookEventHandlerMap.ts` (reveal) |
| Bonus starts (Normal / Super / Legendary) | He barks twice and turns a circle, then the bonus screen shows him in his Santa hat | `SantaScene.svelte`, `FreeSpinIntro.svelte` |
| Hidden bonus (6 Scatters) | He hops to the gift, rips it open, the Santa hat flies onto his head | `SantaScene.svelte` |
| Free spins | He wears the hat; the night gets darker; the reel frame glows | `SantaScene.svelte`, `Background.svelte`, `BoardFrame.svelte` |
| Retrigger, big wins | He barks; the tree lights cascade | `SantaScene.svelte`, `Background.svelte` |
| A feature ends | He hops onto the frame's bottom ledge by the smashed ornaments and kicks snow on them until they're buried; the pieces are removed, the snow melts, he hops home | `SantaScene.svelte`, `santaFx.ts` (`startPileBurial`), `bookEventHandlerMap.ts` (`freeSpinEnd`) |
| Big wins | Banners: WIN (nice, substantial) · BIG WIN · PAWSOME (super, mega) · DIGGIN FOR GOLD (epic, max) | `SantaWinBanner.svelte`, `Win.svelte` |

How it hooks in: `Symbol.svelte` draws every symbol through `SymbolView`; the `win` and `explosion` states are marked `type: 'santa'` in `SYMBOL_INFO_MAP` so they animate above the board mask. `bookEventHandlerMap.ts` records each winning cell's tier in `cellFx` (`santaFx.ts`), which the tumble board reads to keep each symbol's end pose (snow cap, broken, Santa hat) and the paw-run order. `BoardStage.svelte` scales the board and its scene to fit above the HUD (see Layout above). `PixiNode.svelte` hands a plain PixiJS container to GSAP code (the studio `animations-gsap` package). Santa Paws events (`santaScatterLand`, `santaFeatureIntro`, `santaRetrigger`, `santaPileCleanup`) are in `game/typesSanta.ts`.

## Math

**All math documentation is in [README-MATH.md](../../README-MATH.md):** the rules, symbols and paytable, Multiplier Wilds, bonuses and their odds, the seven modes (all 96.70% RTP, 91,500× max win), setup, how to run and check the math, and which files to upload to Stake.

In short: 6×4 tumbling ways (4,096 ways) with Multiplier Wilds that add their values. Four bonus tiers (Normal, Super, Legendary, and Hidden, which always pays 91,500×). Paid modes: Bonus Enhancer, three bonus buys, Multiplier Drop and Degen Spin. The math code lives in `math/santa_paws/`.

## Replacing the placeholders

Do these in order once the final design is agreed.

1. **Math.** ✅ Built and confirmed (see [README-MATH.md](../../README-MATH.md) and SPEC.md v1.1). Upload `math/santa_paws/library/publish_files/` to Stake.
2. **Frontend config.** ✅ `src/game/config.ts` matches the math (`gameID: 'santa_paws'`, 6×4, symbols, paytable, seven modes); `betModeMeta.ts` puts the seven modes in the bet / buy menu.
3. **Sample books.** ✅ `src/stories/data/` holds real rounds of every mode and the eight test books.
4. **Art.** ✅ Symbols, frames, the Akita, backyard scene, reel frame, banners and paytable pictures (see [Art and animation](#art-and-animation)). Still to replace: the free-spins outro panel and the transition (SDK sample spines).
5. **Sound.** To do: replace `static/assets/audio` and `sound.ts` (still the SDK sample's sounds). Good cue points: Scatter land, the Akita's bark, the gift rip, the Santa Paws song on the bonus screen (`FreeSpinIntro.svelte`), snow break, ornament smash.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| White screen or endless spinner on 6012 | Check that only one Storybook is running. Close any old terminals, then restart with the [quick start](#quick-start) command. |
| `Failed to resolve pixi-svelte` | You started Storybook from inside the app folder. Use the root `pnpm run storybook --filter=santa-paws` so Turbo builds the engine packages first. |
| Port 6012 already in use | Another Storybook is still running. Stop it, or find it with `Get-NetTCPConnection -LocalPort 6012` (Windows). |
| `math-sdk is not initialised` | Run `git submodule update --init -- apps/santa-paws/math-sdk`. |
| Math changes don't show up in Storybook | Storybook plays the books in `src/stories/data`. Regenerate the math and copy new sample books there. |
| A round stops mid-play in Storybook | Open the browser console. `Missing bookEventHandler` means a new event type needs a handler; `Santa Paws board mismatch` means the screen and the book disagree after a tumble (check `santaPawsBook.ts`). |
