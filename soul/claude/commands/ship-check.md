---
description: Pre-submission check for a game before uploading to Stake Engine (reports, uploads nothing)
argument-hint: <game>
---

Check whether this game is ready to upload to Stake Engine: $ARGUMENTS. Change no game files; produce a report.

1. Branch and tree: `git branch --show-current` is the game's branch; `git status` (list uncommitted files).
2. Build the app fresh: `pnpm --filter <app> build` (`pnpm.cmd` in Windows PowerShell).
3. `node soul/cli.mjs ship <game>`. It checks the configs, the build, `index.json` against soul's bet modes and costs, the real RTP and max win from every lookup table, and every book's payoutMultiplier against its table (Stake's upload check), then assembles `ship/<game>/`.
4. `node soul/cli.mjs art <game>` and `node soul/cli.mjs audio <game>` (if `audio/soundlist.json` exists): placeholder symbols or sounds would ship as they are.
5. If the game should ship on stake.us, `"socialSafe": true` must be set in the game file.

End with a short table (check, result, what to fix) and a one-line verdict: ready to upload (point to `ship/<game>/SHIP.md` for the dashboard steps), or the blockers. Never say the game was uploaded: that happens in the Stake Engine dashboard.
