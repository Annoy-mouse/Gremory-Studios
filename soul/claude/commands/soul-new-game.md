---
description: Start a new Gremory game (or a reskin) with soul
argument-hint: <game-name> <template or game to start from> [what the game is]
---

Start a new game: $ARGUMENTS

1. Pick the closest start: templates `lines`, `ways`, `cluster`, `scatter` (or `base`), or an existing game for a reskin. If it isn't clear from the request, ask which win type and grid the game uses before scaffolding.
2. `node soul/cli.mjs new <name> --from <start> --app <name>`
3. Fill in `gameName` and `gameID` (the math SDK's `game_id`: letters, digits, `_`) and only what differs: grid, symbols, paytable, bet modes (each game adds its own bonus buys), wincap, `socialSafe` if it must ship on stake.us.
4. `node soul/cli.mjs validate <name>` until clean, then `node soul/cli.mjs build <name>`.
5. Tell the user the next steps soul can't do: create the app branch `game/<name>` and `apps/<name>/` (copy the closest sample app), write the math in the Stake math SDK, then `build <name> --install --adopt` and `diff` against the math output. Offer to draft `READMEART.md` (the art brief: style, symbol list, transparent square canvases) for the artist.
