# Soul Collector

Soul Collector is a Gremory Studios cascade (cluster-pays) slot built on the Gremory Engine. Clusters of 6 or more
pay; Scatters land on the opening grid and on cascade refills, stay fixed, and climb a feature ladder (Soul Collect →
Pearly Gates / River Styx → Six to Heaven on the full 98-cell grid). Five modes, all at 96.00% RTP, 250,000× max win.

> **Status:** the math is at rev 4 (books generated and optimized, all modes 96.00%, `check_books` OK; see
> [docs/math-status.md](docs/math-status.md)). The app is set up like Santa Paws (Gremory HUD, Stake requirements,
> local RGS), but the board, symbols, sounds and book events are still the engine's **cluster sample**. Next is wiring
> in Soul Collector's own events and art; see [docs/TODO.md](docs/TODO.md).

Formerly called Soulfall.

## Quick start

Run every command from the repository root. On Windows PowerShell use `pnpm.cmd`; on macOS or Linux use `pnpm`.

```powershell
git checkout game/soul-collector
pnpm.cmd install --frozen-lockfile
$env:PUBLIC_CHROMATIC = 'true'
pnpm.cmd run storybook --filter=soul-collector
```

Storybook runs on <http://localhost:6013>. Always start it through the root script as shown, so Turbo builds the
engine packages (such as `pixi-svelte`) first.

| Port | What |
| --- | --- |
| 3002 | the game app (`pnpm run dev --filter=soul-collector`) |
| 6013 | Storybook |
| 7081 | the local Stake RGS (`scripts/local_rgs.py`; HTTPS on 7444) |

These differ from Santa Paws (3001 / 6012 / 7080), so both games can run at once. On Windows, `start-dev.bat` opens
all three.

## Project layout

| Path | What it holds |
| --- | --- |
| `src/components/` | Svelte + PixiJS components from the cluster sample (board, tumble board, wins, free spins, transition), plus `GremoryLoader.svelte` (studio ident) and `ResumeBet.svelte` (unfinished-round prompt). `Game.svelte` composes them and mounts the Gremory HUD. |
| `src/game/` | Game logic. Soul Collector-specific: `betModeMeta.ts` (the five modes in the bet / buy menu), `hudInfo.ts` (the HUD's game info), `resume.svelte.ts`, `devLocalRgs.ts`, `assetBytes.ts`. Still the sample's: `config.ts`, `bookEventHandlerMap.ts`, `typesBookEvent.ts`, `constants.ts`, `sound.ts`. |
| `src/stories/` | Storybook stories and the sample's books. |
| `src/routes/` | SvelteKit entry, used for the real game build that talks to the RGS. |
| `docs/` | Rules text, event schema, math status, to-do. |
| `math/soul_collector/` | Studio-owned math (Stake Engine Math SDK format). See [math/README.md](math/README.md). |
| `math-sdk/` | Pinned Stake Engine Math SDK (git submodule, same commit as Santa Paws). Do not edit it. |
| `scripts/` | `local_rgs.py` (local Stake RGS), `link-math.mjs` (links the math into the SDK), `verify_rtp.py` (checks the published files), `clean-stale.mjs` (removes files from old mode names). |

Shared engine code (`pixi-svelte`, `components-*`, `utils-*`, `state-shared`) lives in the repository's `packages/`
folder. Change it there in a separate engine PR, not from this game. This branch carries the same engine updates as
`game/santa-paws` (the Gremory HUD in `components-ui-html`, the WebGL renderer fix, the opt-in drop-in options in
`utils-slots`).

## What comes from Santa Paws

| Part | Where | Why |
| --- | --- | --- |
| Gremory HUD | `EngineHud` in `src/components/Game.svelte` | The studio HUD (balance, bet, spin, autoplay, turbo, sound, bonus buys, game info, history), replacing the sample's Pixi UI. Its README: `packages/components-ui-html/src/hud/README.md`. |
| Bet / buy modes | `src/game/betModeMeta.ts` | The five published modes (`base`, `soul_collect_3`, `soul_collect_4`, `souls_choice`, `eternal_soul_collect`) with costs and max wins. Texts are drafts. |
| Game info | `src/game/hudInfo.ts` | Paytable (from `config.ts`), features, bonus buys and rules, from `docs/rules-text.md`. |
| Studio ident | `src/components/GremoryLoader.svelte` | Plays after Stake's loader. Its sound is decoded from bytes (`assetBytes.ts`) because Stake's Content Security Policy blocks `data:` media. |
| WebGL renderer | `packages/pixi-svelte` (`InitialiseApplication.svelte`) | WebGPU could leave the game black on Stake until a resize. |
| Unfinished round (Stake rule) | `ResumeBet.svelte`, `resume.svelte.ts` | A reload with a round still open asks **Resume** or (bonus rounds) **Skip to result**. Written for the sample's events for now. |
| Local Stake RGS | `scripts/local_rgs.py` | Real balances, bets and buys on your PC, from `math/soul_collector/library/publish_files`. |
| Dev HTTP shim | `src/game/devLocalRgs.ts` | Development builds only: sends `https://localhost` RGS calls over HTTP and adds the local RGS settings to a bare address. Production builds never include it. |
| No outside requests | `betModeMeta.ts` (no external assets) | Stake allows none. |

Not brought over, because they are Santa Paws' own: the title screen, blizzard transition, bonus train, frost board,
symbol art and their Storybook labs.

## Play with real balances locally (local Stake RGS)

Needs Python 3.10+ with `zstandard` and the published math in `math/soul_collector/library/publish_files/`
(`index.json`, `books_*.jsonl.zst`, `lookUpTable_*.csv`; generated by the math, or ask the studio owner).

```powershell
# 1. from apps/soul-collector: start the local RGS
python scripts\local_rgs.py
# 2. in another terminal, from the repository root: start the game
pnpm.cmd run dev --filter=soul-collector
```

Then open <http://localhost:3002/>. In development builds the game adds
`?sessionID=local&rgs_url=localhost:7081&lang=en&device=desktop` itself.

The local RGS works as described in the Santa Paws README: a $1,000 demo balance reset on each load (unless a round is
still open), Stake's error codes, and every bet logged. The bet ladder is Santa Paws' ($0.01–$500) until Soul
Collector's limits are set (`MIN_BET`, `MAX_BET` in the script).

Until the book adapter and event handlers are written, the app plays only the sample's event types, so Soul
Collector's real books will not play correctly yet.

To build: `pnpm.cmd run build --filter=soul-collector`.
