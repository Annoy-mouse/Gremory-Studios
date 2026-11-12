# Santa Paws

Santa Paws starts from the Gremory Engine Ways example. The 5-reel, 3-row grid, symbols, art, and sample outcomes are prototype fixtures. The sample paytable and RTP are inherited from the template.

## Local development

From the workspace root in PowerShell:

```powershell
pnpm.cmd install --frozen-lockfile
$env:PUBLIC_CHROMATIC = 'true'
pnpm.cmd run storybook --filter=santa-paws
```

Open port 6012 in the VS Code preview and choose MODE_BASE / book / random. To run the SvelteKit app, use `pnpm.cmd run dev --filter=santa-paws`. The SvelteKit route authenticates against RGS or loads a replay, while the Storybook story can play sample outcomes locally.

Both entry points set Svelte context before rendering `src/components/Game.svelte`. The SvelteKit entry point is `src/routes/+layout.svelte`. Game-specific state, configuration, and event handling live in `src/game`.

## Math SDK and Claude handoff

Santa Paws math lives in this repository at `math/santa_paws` (game ID `santa_paws`). It was seeded from the SDK's `games/0_0_ways` example, so the paytable, reels, and RTP are still the sample values. The Stake Engine Math SDK stays pinned and unmodified as the `math-sdk` submodule. The SDK only loads games from its own `games/` folder, so a link script exposes our math there.

From the workspace root:

```powershell
git submodule update --init -- apps/santa-paws/math-sdk
pnpm.cmd --filter=santa-paws run math:link
```

Then set up the SDK's Python environment once (Python 3.12+; see `math-sdk/README.md`) and run `make run GAME=santa_paws` inside `apps/santa-paws/math-sdk`. Edit the files under `math/santa_paws`, not under `math-sdk/games`. Simulation outputs go to `math/santa_paws/library/` and are not committed.

Give Claude the final grid and symbol IDs, ways evaluation rules, wild and scatter rules, bonus triggers, target RTP, volatility and maximum win. Ask for the simulation source, results per mode, and representative base and bonus outcome books. Use those books to validate the frontend event contract against `src/game` and replay them in Storybook before replacing the sample config. Stake Engine serves the generated outcomes through RGS.
