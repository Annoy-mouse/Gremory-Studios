# Santa Paws

Santa Paws is a Gremory Studios tumbling ways slot built on the Gremory Engine: 6 reels × 4 rows (4,096 ways), Multiplier Wilds (2×–1,000×) that add along a way, four bonus tiers and seven modes, all at 96.70% RTP with a 91,500× max win. The rules are in [README-MATH.md](../../README-MATH.md).

> **Status:** the math is final and verified. The frontend plays it end to end in Storybook (tumbles, Multiplier Wilds, bonuses, retriggers, the cap). The art and sound are still placeholders from the SDK's scatter sample ("Mining Mayhem"): Bone and Dog Food are drawn as labelled discs, and Multiplier Wilds use the Wild art with their value written on it, until the Santa Paws art ([READMEART.md](../../READMEART.md)) arrives.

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
| `src/components/` | Svelte + PixiJS components: board, cascading reels, tumble board, symbols (`Symbol.svelte` also draws Multiplier Wild values and placeholder discs), wins, tumble-win banner, free-spin intro/counter/outro, transitions, sound, loading screen. `Game.svelte` composes them. Based on the SDK's tumbling scatter sample. |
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

### Christmas symbol art

Three symbol families have their own layered art and animation systems (Blender renders + PixiJS + GSAP), each with a Storybook lab:

- **A K Q J** (L1–L4): candy-cane letters in snowy ice cubes that shatter on a win. [src/frost](src/frost/README.md), Storybook **FROST SYMBOLS**.
- **Christmas Star** (H4): a gingerbread star cookie with piped royal icing, candy pearls and a glowing stained-glass candy heart, in a gold frame wrapped in tinsel. It uses the same frost renderer, and its Blender build is `build_star()` / `tinsel_frame()` in `art/frost/render_symbol.py`. Its idle has the candy heart breathing. When it connects in a win it pops, wobbles and flares, then it shatters like the A/K/Q/J (same ice sound) into real gingerbread pieces and crumbs. Storybook **FROST SYMBOLS → Christmas Star**.
- **Multiplier Wilds** (M) and **Wilds** (W): the same Christmas bauble. A Wild shows WILD instead of a value, in any of the ten colours. They land, globe-spin, reveal, heartbeat, and fall off the tree when the game releases them. They never crack. Baubles acting together share one master GSAP timeline (`src/baubles/director.ts`), so they spin, beat and fall in exact sync, and their soft ornament-drop sound sits under the symbol shatter (`src/baubles/audio.ts`). The lettering (values and WILD) gets a second, deeper maroon outline (lit along its top, like the first) and a soft drop shadow when the atlas is built (`legible()` in `art/baubles/build_atlas.py`), so it reads on the light paints (teal, cyan, pearl, champagne); it is also drawn a little larger on the bauble (`textLon` / `textLat` in `GEOM`). Rebuild with `python art/baubles/build_atlas.py`. `src/baubles`, Storybook **BAUBLE MULTIPLIERS**.
- **Scatter** (S): a Christmas tree with a golden S. It lands, anticipates, and celebrates the bonus with its own synthesised Christmas sounds. [src/scatter](src/scatter/README.md), Storybook **SCATTER**.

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

- The demo balance is **$1,000** (`--balance`, `--currency`) and resets on every page load (each `/wallet/authenticate`). The one exception is a round that is still open: then the balance and the round are kept, so reloading shows the Resume / Skip to result prompt as on Stake.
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

**Reloading during a round (Stake rule):** if the RGS still has the player's round open, the HUD asks **Unfinished round: Resume or Skip to result** before anything plays. Skip is offered for bonus rounds only.
- **Resume** rebuilds the bonus and plays on from the last recorded event.
- **Skip** settles the bonus's final grid and plays only its ending: the free-spins outro counts up the real total.

Either way the round closes through the RGS with the book's own payout. See `src/components/ResumeBet.svelte` and `src/game/resume.svelte.ts`. To test it, open a round on the local RGS without ending it, then load the game with that `sessionID`.

**A K Q J shatter sounds:** the frost symbols crackle as the ice splits and shatter as it breaks (`src/frost/audio.ts`), with three variations plus a fuller group shatter. They are batched and step down in level so a reel-by-reel ripple never clips. The game's explosion sound now plays only when other symbols explode.

**Board size on screen:** `BOARD_ZOOM` in `src/game/constants.ts` sets how large the board is drawn per layout (0.93× on desktop and landscape, 1.25× on tablet, 0.76× on phones in portrait), sized so the whole doghouse frame (roof peak, posts, rail) fits above the HUD. `shiftY` moves it up (negative) or down as a fraction of the main area's height. `BoardZoom.svelte` applies it to the frame, reels, tumble board and multiplier board together around the board's centre. Board coordinates and `SYMBOL_SIZE` don't change, so symbol and effect maths is unaffected.

**Board frame (frost doghouse):** `src/components/BoardArt.svelte`. `part="back"` (in `BoardFrame.svelte`) draws a dark panel, the blue wooden frame (paw medallions, silver swirls on the rail) and the grid lines behind the reels; `part="front"` (in `Game.svelte`) draws the fairy lights round the posts, the ice and icicles and the snowdrift the frame stands in, in front of them. The art is built by `art/board/build_frost_board.py` (needs Pillow, numpy) from the supplied layers in `art/board/frost/original/` (`frame.png`, `ice.png`, `ornaments.png`, one 1670×941 canvas):
- the posts are lengthened (not squashed) between the side medallions and the bottom rail (`BAND`) so the window is exactly 6:4; the ice under the window moves down with the rail, and the grid is drawn to land on the cells;
- of the supplied ornaments only the two rail swirls are used (baked into the frame); the post sparkles and snowflakes are left out;
- each post is wrapped in a spiral of fairy lights, alternating warm white and ice blue (`SPIRALS`, `PITCH`, `BULB_COLOURS`), drawn by the script;
- the frame's base sits in a snowdrift painted in the background's snow colours (`drift_top`, `SNOW_*`), with a soft contact shadow on the wood;
- everything is output at 2× with sharpening (`SCALE`) to `src/assets/board-frost/` (`frame`, `grid`, `lights`, `ice`, `drift` .webp and `board.json`: size, the window, the medallions, each bulb's centre and colour, and the icicle tips). `art/board/frost/preview.png` is a still of all the layers.

The frame's animation (GSAP, all on `part="front"`) is gentle: each fairy light glows and twinkles slowly on its own cycle; now and then an icicle tip catches a small glint, and every 7–13 s a drop swells on a tip and falls a short way (never into the reels); a faint shine drifts along the ice every ~13 s; a soft glint passes over the paw medallions in turn every ~14 s.

The previous wooden frame (snow layer and fairy lights) is still in `src/assets/board/`, built by `art/board/build_board.py`, but is no longer drawn.

**Snowfall:** `src/components/SceneSnow.svelte`. `layer="back"` (right after `Background` in `Game.svelte`, also on the title screen) falls between the background picture and the board in three depths: small soft far flakes, medium flakes and a few large crystal flakes close by, swaying in a light, slowly changing wind. `layer="front"` is drawn over the board but kept to a light dusting (a handful of small, faint, slow flakes) so the reels stay clear. Counts, sizes, opacity and speeds are in `DEPTHS` (sizes for a 1000 px tall canvas, scaled with it). The flakes reuse the anticipation's hand-drawn textures (`snowTextures.ts`).

**Snow sign (free spins / Bonus Enhancer):** `src/components/SnowSign.svelte`, desktop and landscape only, drawn in the back board container so it stands at an angle behind the frame's left post (`ANGLE`: squeeze, skew, lean, tuck; size `SIGN_WIDTH`). The art is built by `art/sign/build_sign.py` from the frost frame's own pieces (gable planks, silver rail, a paw medallion, the rail ice) on two posts in a snowdrift, with a string of fairy lights (`sign.json`: the text panel, the ground line, the bulbs). In free spins it shows the spins played in the gold gradient (it replaces the old `FreeSpinCounter` pop-out and listens to the same `freeSpinCounter*` events; that file now only holds the event types). Otherwise the panel is the Bonus Enhancer switch, styled like the HUD's `HudSwitch` (pill track, white thumb, gold when on with a gold glow round the panel): clicking it calls the HUD adapter's `buyBonus('ENHANCER')` / `deactivateBonus()`, exactly what the HUD's bonus menu does, and only while the game is idle. Lettering follows the HUD's tag style (Arial Black, dark outline, drop shadow). The lights twinkle, and chase when the enhancer is on or in free spins. Phones in portrait have no room beside the board, so the enhancer stays in the HUD's bonus menu there.

**Background:** `Background.svelte` draws the snowy Christmas village (`src/assets/background/village.webp`; the supplied original is `art/background/original/village.png`, 1670×942). The picture always covers the canvas, centred: wide screens show the cottages at the sides, phones show the middle strip (aurora, mountains, snowfield). It is tinted slightly purple in free spins (`FREE_SPINS_TINT`), and a navy rectangle shows behind it while it loads. Snow falls over it (see Snowfall above).

When the math adds or changes an event, update `typesBookEvent.ts`, `bookEventHandlerMap.ts` and (if it carries positions) `santaPawsBook.ts` together.

## Math

**All math documentation is in [README-MATH.md](../../README-MATH.md):** the rules, symbols and paytable, Multiplier Wilds, bonuses and their odds, the seven modes (all 96.70% RTP, 91,500× max win), setup, how to run and check the math, and which files to upload to Stake.

In short: 6×4 tumbling ways (4,096 ways) with Multiplier Wilds that add their values. Four bonus tiers (Normal, Super, Legendary, and Hidden, which always pays 91,500×). Paid modes: Bonus Enhancer, three bonus buys, Multiplier Drop and Degen Spin. The math code lives in `math/santa_paws/`.

## Replacing the placeholders

Do these in order once the final design is agreed.

1. **Math.** ✅ Built and confirmed (see [README-MATH.md](../../README-MATH.md) and SPEC.md v1.1). Upload `math/santa_paws/library/publish_files/` to Stake.
2. **Frontend config.** ✅ `src/game/config.ts` matches the math (`gameID: 'santa_paws'`, 6×4, symbols, paytable, seven modes); `betModeMeta.ts` puts the seven modes in the bet / buy menu.
3. **Sample books.** ✅ `src/stories/data/` holds real rounds of every mode and the eight test books.
4. **Art and sound.** To do: replace the placeholder assets in `static/assets` with the Santa Paws art ([READMEART.md](../../READMEART.md)): symbols H1–H7, A K Q J, the Wild (gift), the Multiplier Wild ornaments for 2×–1,000×, the Scatter (Christmas tree), the background and big-win screens. Then update `src/game/assets.ts`, `constants.ts` (`SYMBOL_INFO_MAP`; remove the `PLACEHOLDER_ART` entries) and `sound.ts`. For the HUD and game info: replace the pictures in `src/assets/paytable/`, set the tile colours in `SYMBOL_TILE`, and add card art through `SANTA_PAWS_BONUS_EXTRAS` in `hudInfo.ts` (local files only).

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| White screen or endless spinner on 6012 | Check that only one Storybook is running. Close any old terminals, then restart with the [quick start](#quick-start) command. |
| `Failed to resolve pixi-svelte` | You started Storybook from inside the app folder. Use the root `pnpm run storybook --filter=santa-paws` so Turbo builds the engine packages first. |
| Port 6012 already in use | Another Storybook is still running. Stop it, or find it with `Get-NetTCPConnection -LocalPort 6012` (Windows). |
| `math-sdk is not initialised` | Run `git submodule update --init -- apps/santa-paws/math-sdk`. |
| Math changes don't show up in Storybook | Storybook plays the books in `src/stories/data`. Regenerate the math and copy new sample books there. |
| A round stops mid-play in Storybook | Open the browser console. `Missing bookEventHandler` means a new event type needs a handler; `Santa Paws board mismatch` means the screen and the book disagree after a tumble (check `santaPawsBook.ts`). |
