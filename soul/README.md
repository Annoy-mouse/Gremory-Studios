# soul: define a Gremory game by filling in values

soul writes a game's **engine config**, the `apps/<game>/src/game/config.ts` that every Gremory app imports, from a short game file that holds only what makes the game different.

```
soul/
├── games/        one file per game: the source of truth
├── _template/    presets the games inherit from (base + lines/ways/cluster/scatter families)
├── schema/       validation: validate.mjs (all rules) and game.schema.json (editor autocomplete)
├── build/        generated configs: machine output, never edit
├── lib/          loader, merge rules, generator, file emitter, diff
├── test/         test suite and deliberately broken configs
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

Exit codes: `0` ok, `1` validation, check or diff failures, `2` refused or usage error.

## Local UI

`node soul/ui/server.mjs` (from the repository root) serves a page at `http://127.0.0.1:4747/` (`--port` to change it). It lists the games with their `check` status, edits a game file in a form that shows where each inherited value comes from and validates as you type, edits paytables (ranges like `8-10`), compares soul with an app's `config.ts` or a math `config_fe_*.json` (padding differences listed apart as expected), previews and runs builds, and starts new games from a template or game.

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

## Validation codes

Errors: `E_REQUIRED`, `E_PLACEHOLDER`, `E_UNKNOWN_KEY`, `E_TYPE`, `E_FORMAT`, `E_ENUM`, `E_RANGE`, `E_GRID`, `E_DANGLING_SYMBOL`, `E_PAYTABLE_UNDEFINED_SYMBOL`, `E_PAYTABLE_COUNT`, `E_PAYLINES_MISSING`, `E_PAYLINES_WINTYPE`, `E_PAYLINE_LENGTH`, `E_PAYLINE_ROW`, `E_BETMODE_NONE`, `E_BETMODE_NO_BASE`, `E_BETMODE_BASE_COST`, `E_BETMODE_BASE_BUY`, `E_BETMODE_COST`, `E_BETMODE_COST_MAX`, `E_BETMODE_RTP`, `E_BETMODE_RTP_BAND`, `E_BETMODE_RTP_SPREAD`, `E_RTP_BAND`, `E_WINCAP_CEILING`, `E_SOCIAL_NAME`, `E_SOCIAL_DESCRIPTION`, `E_BETMODE_MAXWIN`, `E_BETMODE_MAXWIN_CEILING`, `E_BETMODE_NAME`, `E_BETMODE_NAME_LEN`, `E_BETMODE_COUNT`, `E_STATELESS`, `E_PADDING`, `E_EXTENDS`, `E_JSON`, `E_FILE`, `E_DUPLICATE_GAMEID`, `E_DUPLICATE_APP`.

Warnings: `W_REDUNDANT`, `W_BETMODE_MAXWIN`, `W_BETMODE_MAXWIN_EXPOSURE`, `W_BETMODE_COST_EXPOSURE`, `W_SOCIAL_NAME`, `W_SOCIAL_DESCRIPTION`, `W_BETMODE_FEATURE_AND_BUY`, `W_BETMODE_CHEAP_BUY`, `W_BETMODE_NAME`, `W_PAYTABLE_UNREACHABLE`, `W_SYMBOL_NO_ROLE`, `W_UNKNOWN_SPECIAL`, `W_PAYLINE_DUPLICATE`, `W_PADDING_SHORT`.

`test/broken/` holds one deliberately broken config per rule. `node soul/test/run.mjs` checks that each one fires, and also covers every template and the full new → build → hand-edit → rebuild flow.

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
