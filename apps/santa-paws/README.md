# Santa Paws

Santa Paws is a Gremory Studios ways slot built on the Gremory Engine. It is a 5-reel, 3-row ways game with wilds, scatters, and a free-spins bonus.

> **Status: prototype.** The grid, symbols, art (Mining Mayhem placeholder assets), sample outcome books, and math (paytable, reels, RTP) all come from the engine's ways example. They are placeholders until the final Santa Paws design is in.

## Contents

- [Quick start](#quick-start)
- [Project layout](#project-layout)
- [Storybook](#storybook)
- [Running the game app](#running-the-game-app)
- [How the game works](#how-the-game-works)
- [Math](#math) (full details: [README-MATH.md](../../README-MATH.md))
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
| `math/santa_paws/` | Studio-owned Santa Paws math (Python, Stake Engine Math SDK format). See [README-MATH.md](../../README-MATH.md). |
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

**All math documentation is in [README-MATH.md](../../README-MATH.md):** the rules, symbols and paytable, Multiplier Wilds, bonuses and their odds, the seven modes (all 96.70% RTP, 91,500× max win), setup, how to run and check the math, and which files to upload to Stake.

In short: 6×4 tumbling ways (4,096 ways) with Multiplier Wilds that add their values. Four bonus tiers (Normal, Super, Legendary, and Hidden, which always pays 91,500×). Paid modes: Bonus Enhancer, three bonus buys, Multiplier Drop and Degen Spin. The math code lives in `math/santa_paws/`.

## Replacing the placeholders

Do these in order once the final design is agreed.

1. **Math.** ✅ Built and confirmed (see [README-MATH.md](../../README-MATH.md) and SPEC.md v1.1). Upload `math/santa_paws/library/publish_files/` to Stake.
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
