---
description: Replace or add game sounds through soul's audio sprite builder
argument-hint: <game> [what to change]
---

Update the sounds for: $ARGUMENTS

1. If `apps/<app>/audio/soundlist.json` doesn't exist, `node soul/cli.mjs audio <game> --init` (keeps every current sound).
2. Sound files go under `apps/<app>/audio/` (e.g. `SFX/`, `Songs/`). When there are numbered takes (`…_#1`, `…_#2`), ask which one to use unless the user said.
3. Edit only `soundlist.json`: `"<sound name>": { "file": "...", "volume": 0–1, "loop": true, "start": s, "end": s }`. Sound names must be ones the game plays (the `…Name` types in `src/game/sound.ts`); a new name needs that type and the code that plays it too.
4. `node soul/cli.mjs audio <game>` to check, then `--install`. Needs ffmpeg on PATH.
5. Report which sounds changed and their lengths, and suggest listening in the dev server (`pnpm --filter <app> dev`).
