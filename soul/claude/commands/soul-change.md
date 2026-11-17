---
description: Change a game's config (pays, bet modes, symbols, grid, wincap) through soul, end to end
argument-hint: <game> <what to change>
---

Change a Gremory game's configuration: $ARGUMENTS

1. `git branch --show-current` and `node soul/cli.mjs show <game>` to see what the game inherits. If the game file has `"released": true`, stop and ask before changing anything.
2. Edit **only** `soul/games/<game>.json`. Put a value in the game file only if it differs from what it inherits (`W_REDUNDANT` flags restatements). Keep `$comment` notes accurate.
3. The hook validates after each edit. Fix every error; explain any new warning in one line.
4. `node soul/cli.mjs build <game> --install` if this branch has `apps/<app>/`; otherwise `build <game>` and say which branch the install needs.
5. If the math SDK's output exists (`apps/<app>/math*/**/config_fe_*.json`), run `node soul/cli.mjs diff <game> <that file>`. List every difference that now needs a matching change in the math; don't touch the math unless asked.
6. Report: what changed (old → new), files written, math follow-ups. Don't commit.
