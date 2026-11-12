# Santa Paws

Santa Paws is a Gremory Studios ways slot built on the Gremory Engine. It is a 5-reel, 3-row ways game with wilds, scatters, and a free-spins bonus.

> **Status: prototype.** The grid, symbols, art (Mining Mayhem placeholder assets), sample outcome books, and math (paytable, reels, RTP) all come from the engine's ways example. They are placeholders until the final Santa Paws design is in.

## Contents

- [Quick start](#quick-start)
- [Project layout](#project-layout)
- [Storybook](#storybook)
- [Running the game app](#running-the-game-app)
- [How the game works](#how-the-game-works)
- [Math](#math)
- [Replacing the placeholders](#replacing-the-placeholders)
- [Troubleshooting](#troubleshooting)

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
| `src/components/` | Svelte + PixiJS components: board, reels, symbols, wins, free-spin intro/counter/outro, transitions, sound, loading screen. `Game.svelte` composes them. |
| `src/game/` | Game logic: `config.ts` (frontend game config), `bookEventHandlerMap.ts` (how each book event is played), `typesBookEvent.ts`, state (`stateGame.svelte.ts`, `stateXstate.ts`, `stateLayout.ts`), `assets.ts`, `sound.ts`, `constants.ts`, `winLevelMap.ts`, and `context.ts`. |
| `src/stories/` | Storybook stories and sample data (`data/base_books.ts`, `data/bonus_books.ts`, `data/*_events.ts`). |
| `src/routes/` | SvelteKit entry (`+layout.svelte`), used for the real game build that talks to RGS. |
| `src/i18n/` | Translations. |
| `static/assets/` | Spine animations, sprites, bitmap fonts, and audio. |
| `math/santa_paws/` | Studio-owned Santa Paws math (Python, Stake Engine Math SDK format). |
| `math-sdk/` | Pinned Stake Engine Math SDK (git submodule). Do not edit it. |
| `scripts/link-math.mjs` | Links `math/santa_paws` into the SDK (see [Math](#math)). |
| `.storybook/` | Storybook config. `main.ts` extends the shared `config-storybook` package. |

Shared engine code, such as `pixi-svelte`, `components-*`, `utils-*`, and `state-shared`, lives in the repository's `packages/` folder. Change it there in a separate engine PR, not from this game.

## Storybook

| Story | Use it to |
| --- | --- |
| `MODE_BASE / book / random` | Play a random base-game book end to end. |
| `MODE_BASE / bookEvent / …` | Play one book event at a time (`reveal`, `winInfo`, `setWin`, `setTotalWin`, `freeSpinTrigger`, `updateFreeSpin`, `freeSpinEnd`, `finalWin`). |
| `MODE_BONUS / book`, `MODE_BONUS / bookEvent` | The same for the bonus (free-spins) mode. |
| `COMPONENTS / <Game>` | The loading screen and full game shell. |
| `COMPONENTS / <Symbol>` | Every symbol in every state. |

Storybook runs on port **6012**. In the story toolbar, the **stake iframe** viewport (1200×675) is the default. The mini-player sizes are also available.

Storybook's automatic prop docs (docgen) are switched off for this game in `.storybook/main.ts`. With them on, Storybook 9.0 stalls the dev server for minutes, giving a white screen or an endless spinner. As a result, the Controls panel does not list component props automatically.

## Running the game app

```powershell
pnpm.cmd run dev --filter=santa-paws
```

The SvelteKit app runs on port 3001. It authenticates against RGS or loads a replay, so it needs the RGS URL parameters that Stake Engine provides. For day-to-day work, use Storybook, which plays local sample books.

To build: `pnpm.cmd run build --filter=santa-paws`.

## How the game works

1. A **book** is one pre-generated round outcome produced by the math. It contains a list of **book events**.
2. The frontend plays the events in order. `src/game/bookEventHandlerMap.ts` maps each event type (`reveal`, `winInfo`, `freeSpinTrigger`, …) to a handler that drives the components through the event emitter.
3. In production, RGS serves books from the published math. In Storybook, books come from `src/stories/data`.

When the math adds or changes an event, update `typesBookEvent.ts` and `bookEventHandlerMap.ts` together. Then add a `bookEvent` story for it.

## Math

The Santa Paws math lives in `math/santa_paws` (game ID `santa_paws`). The studio brief is [`BRIEF.md`](math/santa_paws/BRIEF.md). The agreed rules, Stake Engine limits and decisions are in [`SPEC.md`](math/santa_paws/SPEC.md).

**The game in one paragraph:** 6 reels × 4 rows, 4,096 ways, tumbles. Symbols are Santa Dog (H1), Teddy Bear (H2), Bell (H3), Star (H4), Bow (H5), Bone (H6), Dog Food (H7), A K Q J (L1–L4), Wild (W), Multiplier Wild (M: 2, 3, 4, 5, 10, 25, 50, 100, 200, 500 or 1,000×) and Scatter (S). Multiplier Wilds on the same winning way **add** their values, and a used one clears with its win. 3 / 4 / 5 / 6 Scatters start the Normal / Super / Legendary / Hidden bonus (10 spins, exactly 3 Scatters retrigger +5). **Hidden is the guaranteed max-win bonus: it always pays 91,500×.** Scatters land only on a spin's opening grid (never in refills). Degen Spin has no A K Q J and no regular Wild. There are seven modes: base 1×, Bonus Enhancer 3× (a bonus is 5× as likely), Normal / Super / Legendary buys 100× / 200× / 1,000×, Multiplier Drop 75×, and Degen Spin 1,000×. **Every mode is exactly 96.70% RTP** (Stake Studio's maximum). Max win is **91,500×** per round.

It uses the Stake Engine Math SDK, which is pinned and kept unmodified as the `math-sdk` submodule. The SDK only loads games from its own `games/` folder, so a link script exposes our folder there.

| File | Purpose |
| --- | --- |
| `math_settings.json` | **The one file to edit:** pays, symbol weights per mode and tier, Multiplier Wild values and weights, drop rates, Scatter rates, free spins, prices, cap. |
| `game_config.py` | Reads the settings; defines the seven modes and their simulation groups. |
| `game_calculations.py` | Boards, Multiplier Wild placement (one per reel), additive ways evaluation, tumble refills. |
| `game_executables.py`, `game_override.py`, `gamestate.py` | Round flow: tumbles, the 91,500× cap, bonus tiers, retriggers, the Hidden hit spin, book events. |
| `natural_weights.py` | Weights the simulated rounds so every mode is exactly 96.70% with natural bonus odds. |
| `run.py` | Simulates every mode, weights, writes the stats sheet, runs Stake's checks. |
| `verify_math.py` | Replays every published book and checks it against SPEC.md, independently of the game code. |
| `probe.py` | Fast natural stats per mode and tier, for tuning `math_settings.json`. |
| `make_test_books.py` | Writes `test_books/santa_paws_test_books.json`: the eight frontend test outcomes (committed). |
| `last_verify.log` | Output of the last `verify_math.py` + `make_test_books.py`. |
| `sdk_patches.py` | Runtime fix for one SDK stats-sheet bug (keeps the submodule unmodified). |
| `last_run.log` | Output of the last full run. |

### One-time setup

```powershell
git submodule update --init -- apps/santa-paws/math-sdk
pnpm.cmd --filter=santa-paws run math:link
```

Then create the Python environment (Python 3.12 or newer; the studio uses 3.15) inside `math-sdk`, using the pinned versions in `math/requirements.txt`:

```powershell
cd apps/santa-paws/math-sdk
python -m venv env
.\env\Scripts\python.exe -m pip install -r ..\math\requirements.txt
.\env\Scripts\python.exe -m pip install --no-deps -e .
```

Rust is not needed: Santa Paws uses natural weighting instead of the SDK's Rust optimiser.

### Running the math

From `apps/santa-paws/math-sdk`:

```powershell
.\env\Scripts\python.exe games/santa_paws/run.py              # full run (~15-25 min)
.\env\Scripts\python.exe games/santa_paws/verify_math.py      # check every book against the rules
.\env\Scripts\python.exe games/santa_paws/make_test_books.py  # frontend test books
```

Variants: `run.py smoke` (4,000 rounds per mode, about a minute), `run.py raw` (simulate only), `run.py nosims` (re-weight and re-check existing books), `run.py only=degen` (re-simulate some modes). `probe.py` gives quick natural numbers while tuning.

What to read at the end of a run (`last_run.log`):

- **Natural weighting:** each mode's RTP (all must read 96.70%), each bonus tier's odds, and how far weighting had to move each group (small `theta` and `%` values mean the natural game is already close).
- **Risk checks: 6 of 6 pass** and **Max base bet: up to $500.00**. Each failed risk check lowers the max bet Stake allows.
- `verify_math.py` must end with `ALL CHECKS PASS`.

Tuning: edit `math_settings.json`, run `probe.py` until each mode is within a few percent of its target, then do a full `run.py`.

- Edit files in `math/santa_paws`, **not** `math-sdk/games/santa_paws`. The latter is only a link.
- Results go to `math/santa_paws/library/` (books, lookup tables, stats sheet). Upload `library/publish_files/` to Stake. They are generated files and are not committed.
- Re-running `math:link` is safe. If it reports a real folder in the way, move that folder out of the SDK first.

## Replacing the placeholders

Do these in order once the final design is agreed.

1. **Math.** ✅ Built and confirmed (see [Math](#math) and SPEC.md v1.1). Upload `math/santa_paws/library/publish_files/` to Stake.
2. **Frontend config.** Update `src/game/config.ts` to match the math: `gameID` (still `0_0_ways`), symbols, paytables, bet modes, RTP, and max win. The math's generated config in `library/` is the source of truth.
3. **Sample books.** Replace `src/stories/data/*` with representative base and bonus books from the new math. Then play them in Storybook and fix any event handling in `src/game`.
4. **Art and sound.** Replace the placeholder assets in `static/assets` and update `src/game/assets.ts` and `sound.ts`. Keep the asset keys consistent with the symbol IDs.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| White screen or endless spinner on 6012 | Check that only one Storybook is running. Close any old terminals, then restart with the [quick start](#quick-start) command. |
| `Failed to resolve pixi-svelte` | You started Storybook from inside the app folder. Use the root `pnpm run storybook --filter=santa-paws` so Turbo builds the engine packages first. |
| Port 6012 already in use | Another Storybook is still running. Stop it, or find it with `Get-NetTCPConnection -LocalPort 6012` (Windows). |
| `math-sdk is not initialised` | Run `git submodule update --init -- apps/santa-paws/math-sdk`. |
| Math changes don't show up in Storybook | Storybook plays the books in `src/stories/data`. Regenerate the math and copy new sample books there. |
