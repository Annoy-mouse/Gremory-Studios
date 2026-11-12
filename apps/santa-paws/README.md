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

Initialize the pinned Stake Engine Math SDK with `git submodule update --init -- apps/santa-paws/math-sdk` from the workspace root. Use its `games/0_0_ways` example as the reference. Keep Santa Paws math source in a studio-owned project so it can be versioned separately from the upstream SDK.

Give Claude the final grid and symbol IDs, ways evaluation rules, wild and scatter rules, bonus triggers, target RTP, volatility and maximum win. Ask for the simulation source, results per mode, and representative base and bonus outcome books. Use those books to validate the frontend event contract against `src/game` and replay them in Storybook before replacing the sample config. Stake Engine serves the generated outcomes through RGS.
