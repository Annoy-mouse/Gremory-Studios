# Gold Rush Boomtown — Storybook Package

Standalone **Storybook 8 + Vite** setup for **Gold Rush Boomtown** by **Gremory Studios**.

## Quick Start

```bash
npm install
npm run storybook
```

Storybook opens at `http://localhost:6006` with ready-made stories for:

- `FullGameSplash` — minimal Press-to-Play loader
- `ReadyBoard` — board ready to spin with Gremory Studios HUD
- `BuyBonusMenu` — 5-card Featured Buy Bonus modal + Bonus Hunt slider + Max or Nothing
- `BaseSpin` / `BonusHunt2x`
- `TwinClaim25x` / `BoomtownChain50x`
- `Bonus100x` / `SuperBonus300x` / `StrikeGold500x`
- `MaxOrNothing1000x` (`G → O → L → D` sequence)
- `SocialMode`

Each story includes a live top runner bar and Storybook **Controls** (`bet`, `balance`, `turbo`, `anteOn`, `socialMode`, `skipLoader`, `openBuyMenu`, `autoTriggerMode`) connected via `postMessage` and `window.GRB_BRIDGE`.

## Dropping into `Annoy-mouse/Gremory-Studios`

1. Copy `public/gold-rush-boomtown/` into your app's `static/` or `public/` directory.
2. Copy `src/stories/GoldRushBoomtown.stories.ts` into your Storybook stories folder (for SvelteKit/Vite Storybook, adjust the `Meta`/`StoryObj` import from `@storybook/html` if needed, or keep it as a standalone HTML story).

## URL Parameters (Direct Embed)

`./gold-rush-boomtown/index.html?skipLoader=1&mode=strike&bet=1&balance=10000&turbo=0&ante=0&social=0`

- `skipLoader=1` — hides the Press-to-Play splash
- `openBuy=1` — opens the 5-card Buy Bonus menu immediately
- `mode=base|twin|chain|bonus|super|strike|maxornothing` — triggers a round on load
