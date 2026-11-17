# soul: define a Gremory game by filling in values

> **Start with [SOUL.md](SOUL.md)**, the master file: setup, the whole pipeline, every command, every file and every check code on one page. This README is the detailed reference behind it.

soul writes a game's **engine config**, the `apps/<game>/src/game/config.ts` that every Gremory app imports, from a short game file that holds only what makes the game different.

```
soul/
├── games/        one file per game: the source of truth
├── _template/    presets the games inherit from (base + lines/ways/cluster/scatter families)
├── schema/       validation: validate.mjs (all rules) and game.schema.json (editor autocomplete)
├── build/        generated configs: machine output, never edit
├── lib/          loader, merge rules, generator, file emitter, diff
├── test/         test suite and deliberately broken configs
├── claude/       Claude Code setup: hooks, slash commands, install.mjs
├── pack/         AssetPack, with its own lockfile outside the pnpm workspace (soul pack)
└── cli.mjs       the command line
```

Run everything from the repository root with Node 22 (the engine's own requirement). There's nothing to install.

**What soul does not do:** the math. RTP, hit rates, reel weights and books still come from the Stake math SDK (`apps/<game>/math`). soul's config must *agree* with the math, and `soul diff` checks that against the SDK's own `config_fe_<game_id>.json` (see [Checking against the math](#checking-against-the-math)).

## Add a new game in 6 steps

1. **Scaffold** from the closest preset (or from an existing game, for a reskin):
   ```sh
   node soul/cli.mjs new frost-paws --from ways --app frost-paws
   ```
   This writes `soul/games/frost-paws.json` with two placeholders, `gameName` and `gameID`.
2. **Fill in** the placeholders and change only what differs from the preset: grid, symbols, pays, bet modes, wincap. `node soul/cli.mjs show frost-paws` prints everything the game inherits.
3. **Validate**: `node soul/cli.mjs validate frost-paws`. Fix every `error`. Warnings explain themselves. `W_REDUNDANT` means a line restates an inherited value and can be deleted.
4. **Build**: `node soul/cli.mjs build frost-paws` writes `soul/build/frost-paws/config.ts` and `config_fe_<gameID>.json`.
5. **Compare with the math** once it has run: `node soul/cli.mjs diff frost-paws apps/frost-paws/math-sdk/games/<game_id>/library/configs/config_fe_<game_id>.json`. Anything listed is a disagreement between the two sources.
6. **Install into the app**: `node soul/cli.mjs build frost-paws --install`. The first time, an existing hand-made `config.ts` must be taken over with `--adopt`. soul shows what will change before you do.

From then on, change the game file and rebuild. Never edit a generated file.

## Commands

| Command | What it does |
|---|---|
| `new <game> --from <template\|game> [--app <app>]` | Scaffold `games/<game>.json`. Refuses to overwrite. |
| `validate [game…] [--strict] [--json]` | Run every rule (all games if none named). `--strict` fails on warnings too. |
| `build [game…] [--install] [--adopt] [--force]` | Validate, then write `build/<game>/`. Writes nothing if any game has errors. |
| `check [game…]` | Exit 1 if a generated file is missing, stale or hand-edited. Use in CI or a pre-commit hook. |
| `diff <game> <config.ts\|config_fe.json> [--strict]` | Field-by-field comparison with another config. |
| `show <game> [--engine]` | The resolved definition, or with `--engine` the config it generates. |
| `art <game> [--install] [--force]` | Check the game's symbol art (Krita `.kra` or PNG); `--install` writes it into the app for PixiJS. See [Symbol art](#symbol-art-krita--pixijs). |
| `pack <game> [--force]` | AssetPack: `apps/<app>/raw-assets/` → packed, compressed sprite sheets and `packedAssets.ts`. See [Packing art](#packing-art-assetpack). |
| `audio <game> [--init] [--install] [--force]` | Build the Howler audio sprite from `audio/soundlist.json` with ffmpeg. See [Audio sprite](#audio-sprite-ffmpeg). |
| `audio <game> --generate [--only a,b] [--again] [--yes]` | Make sound effects or music takes with ElevenLabs. See [Making sounds with ElevenLabs](#making-sounds-with-elevenlabs). |
| `ship <game> [--math <dir>] [--quick]` | Stake Engine readiness checks, and `ship/<game>/` ready for the dashboard upload. See [Shipping](#shipping-to-stake-engine). |
| `delete <game> [--force]` / `restore [game]` | Move a game (file and build output) to `soul/.trash`, and back. Refused while another game extends it; a released game needs `--force`. |

Exit codes: `0` ok, `1` validation, check or diff failures, `2` refused or usage error.

## Local UI

`node soul/ui/server.mjs` (from the repository root) serves a page at `http://127.0.0.1:4747/` (`--port` to change it). Its Games page has a Claude panel (ask about your games or for a change; Claude proposes, you click Apply; needs `ANTHROPIC_API_KEY` in `.env`, see SOUL.md) and draws every game: the board as cells, the symbols, the art and sound status, `check` status, and every bet mode on one logarithmic stake line from what it costs to its max win. It edits a game file in a form that shows where each inherited value comes from and validates as you type, edits paytables (ranges like `8-10`), compares soul with an app's `config.ts` or a math `config_fe_*.json` (padding differences listed apart as expected), previews and runs builds, and starts new games from a template or game.

It writes only `games/<game>.json`. Builds and new games run this CLI, so soul writes every generated file itself, and the build preview uses the same planning code as `build` (`lib/build.mjs`). It listens on 127.0.0.1 only and refuses requests from other sites. No dependencies.

## The game file

Engine fields keep the engine's own names (from the math SDK's `make_fe_config()`, which `config.ts` mirrors). A handful of soul-only keys drive validation and building but are not written out.

| Key | Written to config.ts | Notes |
|---|---|---|
| `extends` | – | A template in `_template/` or a game in `games/`. |
| `app` | – | Folder under `apps/` for `--install`. Never inherited. |
| `winType` | – | Math SDK `win_type`: `lines`, `ways`, `cluster`, `scatter` or `other`. Decides the payline and pay-count rules. |
| `reelMotion` | – | `spinning` (`createReelForSpinning`, needs padding strips) or `cascading`. |
| `wincap` | `betModes.*.max_win` | Math SDK `wincap`. The default for every mode. |
| `socialSafe` | – | Mode names and bet-mode descriptions are always checked for terms restricted in social (stake.us) mode. Unset: warning (`W_SOCIAL_NAME`, `W_SOCIAL_DESCRIPTION`). `true`: error (`E_SOCIAL_NAME`, `E_SOCIAL_DESCRIPTION`), for a game that must ship on stake.us. `false`: off, for a stake.com-only game. |
| `released` | – | `true` once the game is live: `build` refuses to change its output without `--force`. Never inherited. |
| `symbolOrder` | order of `symbols` | Optional. Apps iterate `config.symbols`; Santa Paws' info panel lists pays in that order. |
| `providerName`, `rtp`, `numReels` | same | `rtp` is also every mode's default. |
| `gameName`, `gameID` | same | Required in the game file itself. Never inherited. |
| `numRows` | `numRows` | One number (every reel) or a list. |
| `betModes` | same | `{ cost, feature, buyBonus, rtp?, max_win?, description? }` |
| `paylines` | same | `lines` games only. |
| `symbols` | `symbols` | `{}` or `{ "special_properties": ["wild"] }` |
| `paytable` | `symbols.*.paytable` | `{ "H1": { "3": 0.5, "4": 1.5 } }`. Counts may be ranges: `"13-36": 4`. |
| `paddingReels` | same | Per gameType: `""` (cascading only), explicit strips, or `{ "weights": {…}, "length": 60, "seed": 1 }`. Strips are generated with a fixed seed, so builds are reproducible. |

**Inheritance rules:**
- Objects merge key by key.
- Lists and values replace.
- `null` deletes an inherited key (`"H5": null` in `symbols` drops a preset's symbol).
- One symbol's pay row and one gameType's padding are replaced whole, never merged count by count. Otherwise a template edit could change a game's pays without the game file showing it.
- `$comment` keys are notes and are ignored.

## Source of truth

The game file is the only place a value is written. The generated files enforce that:

- Every generated file starts with a `GENERATED by soul. DO NOT EDIT` header naming its game file. `config_fe` JSON uses a `"//"` key for this. The header also records the SHA-256 of the body.
- On every build, soul re-hashes what's on disk. A hand-edited file is **refused**, not overwritten and not kept silently. Move the change into the game file, or use `--force` to discard it.
- Generated files are written read-only, so an editor warns before anyone types into them.
- Building is idempotent. The output has no timestamps, so a rebuild with no source change touches nothing (`unchanged`).
- `check` fails on missing, stale or hand-edited output. Run it in CI.
- `--install` writes into `apps/<app>/src/game/config.ts` only if soul wrote that file before. Otherwise it needs `--adopt`, and shows the differences first.
- A game marked `"released": true` is frozen: a build that would change its output is refused unless `--force` is given. A reskin that extends it is not frozen.

## Checking against the math

`diff` accepts an app's `config.ts` or the SDK's `config_fe_<id>.json`. It ignores formatting: symbols as a list or an object, pay order, `1` vs `1.0`. Padding strip contents are compared only with `--strict`, because the math writes its own strips. With SDK output, symbol order isn't compared (the SDK lists them in Python set order), and a `""` gameType matches an absent one.

## Templates

| Template | Source |
|---|---|
| `base` | Studio defaults: `providerName` `gremory_studios` (Santa Paws), `rtp` 0.967 (README-MATH: Stake Studio's maximum), `wincap` 5000 (SDK default), and the 1x base mode. |
| `lines` | `apps/lines` sample: 5x3, 20 paylines, spinning. Padding weights are the sample strips' symbol counts. |
| `ways` | `apps/ways` sample: 5x3, cascading. |
| `cluster` | `apps/cluster` sample: 7x7, pays 5–36, cascading. |
| `scatter` | `apps/scatter` sample: 6x5, pays 8–30 (the sample's 31–36 can't happen on 30 cells), cascading. |

Every template gives a new game only the `base` bet mode. Bonus buys and feature modes are the game designer's, so each game adds its own in `betModes`.

## Games

Each game's app lives on its own branch. `soul/games/` and `soul/build/` are the same on every branch, but `soul build --install` and `soul check` only reach an app on the branch that has it.

- `santa-paws`: extends `ways`. Its app is on `game/santa-paws`, where soul generates `apps/santa-paws/src/game/config.ts`.
- `soul-collector`: extends `base`, with values from the Soul Collector math (rev 4). Its app is on `game/soul-collector`, where soul generates `apps/soul-collector/src/game/config.ts` and the app uses the real symbols (on placeholder art until the symbol art exists).

## Symbol art (Krita → PixiJS)

Paint one file per symbol in `apps/<app>/art/symbols/`, named exactly like the symbol in the game file: `H1.kra`, `S.kra`, … Krita files are read directly (a `.kra` keeps a full-size flattened copy, `mergedimage.png`, which soul uses), so there's no export step. A `.png` works too; if both exist the `.kra` wins.

```sh
node soul/cli.mjs art soul-collector            # check only: what's painted, what's missing, what's wrong
node soul/cli.mjs art soul-collector --install  # copy into the app
```

`--install` writes `apps/<app>/src/assets/symbols/<SYMBOL>.png` and `apps/<app>/src/game/symbolArt.ts`, a generated PixiJS asset map (`'symbol.H1': { type: 'sprite', src }`) plus `symbolsWithoutArt` and `symbolArtKey(symbol)`, so the app can show painted symbols and keep its placeholders for the rest. Spread it into the app's `assets.ts`: `{ ...symbolArt, ... }`. Same rules as the config: generated files are read-only, a hand-edited `symbolArt.ts` is refused, a rerun with no change touches nothing, and nothing is written while any art has an error.

| Code | Meaning | Fix in Krita |
|---|---|---|
| `E_ART_NOT_SQUARE` | Canvas isn't square | Image > Resize Canvas |
| `E_ART_NO_ALPHA` | No transparency at all | Hide or delete the background layer, save |
| `E_ART_READ` | Not a readable `.kra`/PNG | Re-save from Krita |
| `W_ART_OPAQUE_CORNERS` | All four corners painted: background left on? | Hide the background layer |
| `W_ART_SMALL` / `W_ART_LARGE` | Under 256 px / over 2048 px | Paint at 512–1024 px |
| `W_ART_NAME_CASE` | `h1.kra` for symbol `H1` | Rename the file |
| `W_ART_BOTH` | `.kra` and `.png` for one symbol | Delete the old `.png` |
| `W_ART_MISSING` | A symbol with no art yet | Paint it (the app keeps its placeholder) |
| `W_ART_ORPHAN` | A file that isn't one of the game's symbols | Rename or remove it |

This is for flat symbol sprites. Spine-animated symbols (Santa Paws) and the per-folder atlas scripts in `apps/santa-paws/art/` stay as they are.

If the app has a `raw-assets/` folder (see below), `--install` puts the art in `raw-assets/symbols{tps}/` instead and runs `soul pack`, so every painted symbol becomes a frame of one compressed sheet; `symbolArtKey(symbol)` then returns the frame name (`H1.png`).

## Packing art (AssetPack)

[AssetPack](https://pixijs.io/assetpack) is PixiJS's asset pipeline. It lives in `soul/pack/` with its own lockfile, outside the pnpm workspace, so it never moves the games' dependencies. Install it once per clone:

```sh
pnpm --dir soul/pack install --ignore-workspace
```

Then drop images into `apps/<app>/raw-assets/`. A folder named `<name>{tps}` becomes one sprite sheet; any other image stays a single texture. `node soul/cli.mjs pack <game>` writes:

- `apps/<app>/static/assets/packed/`: WebP and PNG, at full size and half size, with content-hashed names (the same input always gives the same files)
- `apps/<app>/src/game/packedAssets.ts` (generated): `packedAssets` (`{ 'fx': { type: 'sprites', src }, 'bg/backdrop': { type: 'sprite', src } }`, full-size WebP), `packedAssetsLow` (the same keys at half size, for phones) and `packedFrames` (each sheet's frame names). Spread `packedAssets` into the app's `assets.ts`.

With type `sprites`, pixi-svelte adds every frame as its own asset key, so two sheets can't share a frame name (`E_PACK_FRAME_CLASH`). Audio in `raw-assets/` is flagged (`W_PACK_AUDIO`): it goes through `soul audio`.

## Audio sprite (ffmpeg)

The engine plays one Howler sprite per game: `static/assets/audio/sounds.{ogg,m4a,mp3,ac3}` and `sounds.json` (`{ sprite, src, config }`). `soul audio` builds it from a list, with ffmpeg and ffprobe on PATH (Windows: `winget install Gyan.FFmpeg`).

```sh
node soul/cli.mjs audio soul-collector --init      # audio/soundlist.json: keep every current sound
node soul/cli.mjs audio soul-collector             # check the list against the game's sound names
node soul/cli.mjs audio soul-collector --install   # encode and install
```

```json
{
	"keepCurrent": true,
	"sounds": {
		"sfx_btn_spin": { "file": "SFX/click_#2.mp3", "volume": 0.8 },
		"bgm_main": { "file": "Songs/main.mp3", "loop": true, "start": 0.35, "end": 120 }
	}
}
```

- `file` is a path under `apps/<app>/audio/`; `start`/`end` trim it (seconds); `volume` (0–1) goes into `sounds.json`'s `config`; `loop` sets Howler's loop flag.
- Every name the game plays (the `…Name` types in `src/game/sound.ts`) must end up in the sprite (`E_AUDIO_MISSING`). With `"keepCurrent": true`, names the list doesn't have are cut from the current sprite, so sounds can be replaced a few at a time. A listed name the code never plays is flagged (`W_AUDIO_UNUSED`).
- The first `--install` over a hand-made sprite copies it to `audio/current/` first, and kept sounds are always cut from that copy, so rebuilding never re-encodes a sound twice.
- Sounds start on whole seconds with at least 1 s of silence between them. Same rules as every generated file: `sounds.json` has the header and body hash, a hand edit is refused, and a rebuild with no changed input skips ffmpeg entirely (`unchanged`).

### Making sounds with ElevenLabs

A sound can describe itself instead of (or before) pointing at a file. `--generate` asks [ElevenLabs](https://elevenlabs.io) for takes, you listen, and you point `file` at the one you want:

```json
"sfx_btn_spin": {
	"file": "generated/sfx_btn_spin_#3.mp3",
	"volume": 0.8,
	"generate": { "prompt": "soft wooden click with a ghostly shimmer, slot spin button", "duration": 0.6, "influence": 0.6 }
},
"bgm_main": {
	"loop": true,
	"generate": { "kind": "music", "prompt": "dark gothic organ and choir, slow, slot game base game", "duration": 90, "model": "music_v2" }
}
```

```sh
node soul/cli.mjs audio soul-collector --generate                 # takes for every sound that needs them
node soul/cli.mjs audio soul-collector --generate --only bgm_main --again   # more takes for one sound
```

- `kind`: `sfx` (default; 0.5–30 s, `influence` 0–1 = how literally to follow the prompt, and a sound with `"loop": true` is asked for as a seamless loop) or `music` (3–600 s, instrumental unless `"instrumental": false`, `model` one of `music_v1`, `music_v2`, `music_v2_5`). Leave `duration` out and the model picks.
- `takes`: how many to make (default 4 for sfx, 1 for music). They're saved as `audio/generated/<name>_#1.mp3`, `_#2`, …, next to `<name>.json`, which records the prompt and settings of every take.
- A rerun makes nothing for a sound that already has its takes for the same settings, so no credits are spent twice. Change the prompt (or pass `--again`) for more. More than 10 takes in one run needs `--yes`.
- Until `file` is set, the sound fails with `E_AUDIO_PICK`, which lists the takes to choose from.
- The API key: put `ELEVENLABS_API_KEY=<key>` in `.env` at the repository root (git-ignored) or set the environment variable. soul never prints it. `ELEVENLABS_API_URL` switches the server (e.g. `https://api.us.elevenlabs.io`).
- Requests go to `POST /v1/sound-generation` (model `eleven_text_to_sound_v2`) and `POST /v1/music`, as MP3 44.1 kHz 128 kbps. Check ElevenLabs' terms for commercial use on your plan before shipping generated audio.

## Shipping to Stake Engine

Stake Engine takes uploads in its dashboard, so soul doesn't upload. `node soul/cli.mjs ship <game>` checks what would fail there and assembles `ship/<game>/` (git-ignored):

- `frontend/`: the app's `build/` (run `pnpm --filter <app> build` first; flagged if `src/` or `static/` changed since)
- `math/`: `index.json` and only the files it names (from `apps/<app>/math-sdk/games/<gameID>/library/publish_files`, or `--math <dir>`)
- `SHIP.md`: the report and the upload steps

Checks: generated configs current (`E_SHIP_CONFIG`); `index.json` present with `name`, `cost`, `events`, `weights` per mode (`E_SHIP_INDEX`, `E_SHIP_FILE`); mode names and costs equal to soul's (`E_SHIP_MODES`, `E_SHIP_COST`); the **real** RTP of every mode, computed from its lookup table, inside 96.0–96.7% and within 0.5% of base (`E_SHIP_RTP`, `E_SHIP_RTP_SPREAD`, and `W_SHIP_RTP_DECLARED` when it differs from soul's declared value); the table's top payout within the mode's `max_win` (`E_SHIP_MAXWIN`); and every book's `payoutMultiplier` equal to its table row (`E_SHIP_PAYOUT_MISMATCH`), which is the check Stake runs on upload. `--quick` skips that last one. Files in `publish_files` that `index.json` doesn't name are left out and flagged (`W_SHIP_STALE`).

## CI

`.github/workflows/ci.yml` runs on every pull request and every push to `main`, `game/**` and `engine/**`: `soul check` and this test suite (with AssetPack and ffmpeg installed), then a build of each game app on the branch.

## Claude Code

The repository's `CLAUDE.md` explains this layout to Claude. Turn on the hooks and slash commands once per clone with `node soul/claude/install.mjs`, which copies `soul/claude/settings.json` and `soul/claude/commands/` into `.claude/` (it won't replace a different `.claude/settings.json` without `--force`). The settings run `soul/claude/hook.mjs` around every file edit:

- **before** an edit: generated files (`soul/build/`, a soul-built `config.ts`, installed symbol art, `symbolArt.ts`) are blocked, with the game file or art file to change instead;
- **after** an edit to `soul/games/<game>.json` (or a template): that game (or every game) is validated and any errors go straight back to Claude.

Slash commands (`soul/claude/commands/`, installed to `.claude/commands/`): `/soul-change <game> <change>`, `/soul-new-game`, `/soul-art <game>`, `/soul-audio <game>`, `/ship-check <game>` (runs `soul ship` and reports; uploads nothing). Tests: `node soul/test/claude.mjs`.

## Validation codes

Errors: `E_REQUIRED`, `E_PLACEHOLDER`, `E_UNKNOWN_KEY`, `E_TYPE`, `E_FORMAT`, `E_ENUM`, `E_RANGE`, `E_GRID`, `E_DANGLING_SYMBOL`, `E_PAYTABLE_UNDEFINED_SYMBOL`, `E_PAYTABLE_COUNT`, `E_PAYLINES_MISSING`, `E_PAYLINES_WINTYPE`, `E_PAYLINE_LENGTH`, `E_PAYLINE_ROW`, `E_BETMODE_NONE`, `E_BETMODE_NO_BASE`, `E_BETMODE_BASE_COST`, `E_BETMODE_BASE_BUY`, `E_BETMODE_COST`, `E_BETMODE_COST_MAX`, `E_BETMODE_RTP`, `E_BETMODE_RTP_BAND`, `E_BETMODE_RTP_SPREAD`, `E_RTP_BAND`, `E_WINCAP_CEILING`, `E_SOCIAL_NAME`, `E_SOCIAL_DESCRIPTION`, `E_BETMODE_MAXWIN`, `E_BETMODE_MAXWIN_CEILING`, `E_BETMODE_NAME`, `E_BETMODE_NAME_LEN`, `E_BETMODE_COUNT`, `E_STATELESS`, `E_PADDING`, `E_EXTENDS`, `E_JSON`, `E_FILE`, `E_DUPLICATE_GAMEID`, `E_DUPLICATE_APP`.

Warnings: `W_REDUNDANT`, `W_BETMODE_MAXWIN`, `W_BETMODE_MAXWIN_EXPOSURE`, `W_BETMODE_COST_EXPOSURE`, `W_SOCIAL_NAME`, `W_SOCIAL_DESCRIPTION`, `W_BETMODE_FEATURE_AND_BUY`, `W_BETMODE_CHEAP_BUY`, `W_BETMODE_NAME`, `W_PAYTABLE_UNREACHABLE`, `W_SYMBOL_NO_ROLE`, `W_UNKNOWN_SPECIAL`, `W_PAYLINE_DUPLICATE`, `W_PADDING_SHORT`.

`test/broken/` holds one deliberately broken config per rule. `node soul/test/run.mjs` checks that each one fires, and also covers every template, the full new → build → hand-edit → rebuild flow, `soul art` (`test/art.mjs`, which builds real `.kra` and PNG files), `soul pack` (`test/pack.mjs`), `soul audio` (`test/audio.mjs`), ElevenLabs generation (`test/elevenlabs.mjs`, against a local mock of the API), `soul ship` (`test/ship.mjs`, with real zstd books) and the Claude hooks (`test/claude.mjs`). The pack and audio tests skip themselves when AssetPack or ffmpeg isn't installed.

## Stake Engine limits

The numbers live in `lib/model.mjs`, each with the docs page it comes from.

- Every mode within 0.5% RTP of the base game (`E_BETMODE_RTP_SPREAD`), from Stake Engine's FAQ "Does the 0.5% RTP variation rule apply to all game modes?".
- Declared RTP between 96.0% and 96.7% (`E_RTP_BAND`, `E_BETMODE_RTP_BAND`). This is a critical test that blocks submission. soul only sees the declared target, not the RTP the math produces, so the math's own checks still matter.
- Mode cost from 1x to 50,000x (`E_BETMODE_COST`, `E_BETMODE_COST_MAX`), max win up to 1,000,000x (`E_BETMODE_MAXWIN_CEILING`, and `E_WINCAP_CEILING` for the default), at most 20 modes (`E_BETMODE_COUNT`), names up to 32 characters of letters, digits, `-` and `_` (`E_BETMODE_NAME`, `E_BETMODE_NAME_LEN`).
- No stateful features: jackpots, gamble, continuation or early cashout (`E_STATELESS`).
- Non-critical limits (`W_BETMODE_MAXWIN_EXPOSURE` above 100,000x max win, `W_BETMODE_COST_EXPOSURE` above 5,000x cost): allowed, but each failed class lowers the game's maximum exposure and bet cost.
- Mode names and bet-mode descriptions without terms restricted in social (stake.us) mode, from the docs' Restricted Phrases table (`W_SOCIAL_NAME` / `W_SOCIAL_DESCRIPTION`, or `E_SOCIAL_NAME` / `E_SOCIAL_DESCRIPTION` with `"socialSafe": true`). Names must match in the game, the replay window and the math, so renaming a mode means renaming it in the math too.

Source: stake-engine.com/docs (Approval guidelines: General requirements, Math verification, Jurisdiction requirements; Math SDK: Math file format), checked 16 November 2026.

Still not determinable (warnings only):

- Whether a mode may be both `feature` and `buyBonus`.
- Whether a mode's `max_win` may exceed the game's `wincap`.
- The math's `GameConfig` is Python code, not a data format, so soul cannot generate it. It checks against the math's output instead.
