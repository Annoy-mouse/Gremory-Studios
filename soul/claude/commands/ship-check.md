---
description: Pre-submission check for a game before uploading to Stake Engine (reports, changes nothing)
argument-hint: <game>
---

Run a pre-submission check for: $ARGUMENTS. Change nothing; produce a report.

Run each step, keep going after failures, and record pass / fail / not run with the reason:

1. Branch: `git branch --show-current` is the game's branch; `git status` is clean (list uncommitted files).
2. Config: `node soul/cli.mjs validate <game> --strict` and `node soul/cli.mjs check <game>`.
3. Math agreement: `node soul/cli.mjs diff <game> <apps/<app>/math*/**/config_fe_*.json>`. Every difference is a blocker.
4. RTP: if the app has `scripts/verify_rtp.py`, run it and compare each mode with the declared RTP (96.0–96.7%, all modes within 0.5% of base).
5. Art: `node soul/cli.mjs art <game>`: any symbol still in `symbolsWithoutArt` means placeholder art would ship.
6. Build: `pnpm --filter <app> build` (use `pnpm.cmd` on Windows PowerShell). Report the output size.
7. Lint and tests: `pnpm --filter <app> lint`; `node soul/test/run.mjs`.
8. Social mode: if the game should ship on stake.us, `"socialSafe": true` must be set in the game file.

End with a short table (step, result, what to fix) and a one-line verdict: ready to upload, or the blockers. Don't upload anything.
