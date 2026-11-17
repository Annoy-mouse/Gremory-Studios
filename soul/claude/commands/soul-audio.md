---
description: Replace, add or generate (ElevenLabs) game sounds through soul's audio sprite builder
argument-hint: <game> [what to change]
---

Update the sounds for: $ARGUMENTS

1. If `apps/<app>/audio/soundlist.json` doesn't exist, `node soul/cli.mjs audio <game> --init` (keeps every current sound).
2. Existing sound files go under `apps/<app>/audio/` (e.g. `SFX/`, `Songs/`). When there are numbered takes (`…_#1`, `…_#2`), ask which one to use unless the user said.
3. To make a sound with ElevenLabs, add a `generate` block to it in `soundlist.json`: `{ "prompt": "…", "kind": "sfx" | "music", "duration": s, "takes": n }` (sfx also `influence` 0–1; music also `instrumental`, `model`). Write prompts that say what the sound is, its character and its use (e.g. "short bright coin chime, casino slot small win, clean, no reverb tail"). Fit the game's theme (read the game's README or art brief).
4. Before `node soul/cli.mjs audio <game> --generate`, tell the user how many takes it will make: it spends ElevenLabs credits. It needs `ELEVENLABS_API_KEY` in `.env` at the repo root; never print or commit the key.
5. You can't listen to takes. List them (`audio/generated/<name>_#N.mp3`) and ask the user which to use, then set `"file": "generated/<name>_#N.mp3"`.
6. Sound names must be ones the game plays (the `…Name` types in `src/game/sound.ts`); a new name needs that type and the code that plays it too. Edit only `soundlist.json` for the rest: `"volume"` 0–1, `"loop"`, `"start"`/`"end"` in seconds.
7. `node soul/cli.mjs audio <game>` to check, then `--install` (needs ffmpeg). Report which sounds changed and their lengths, and suggest listening in the dev server (`pnpm --filter <app> dev`).
