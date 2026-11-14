# Gremory HUD

Gremory Studios' reusable slot HUD, for every title going forward. It is an HTML overlay that sits above the game
canvas. Its controls are real page buttons, so they work with a keyboard and a screen reader, which canvas-drawn
controls can't.

## See it

```bash
pnpm run storybook --filter=pixi-svelte-storybook
```

Open <http://localhost:6006> → **GREMORY HUD → HUD**. The first load can take about 30 seconds. Every story runs a
demo game, so all the controls work:

| Group | Stories |
| --- | --- |
| Bar states | Default, Spinning, Autoplay running, Turbo on, Insufficient balance, Disabled by jurisdiction, Large values |
| Panels | Menu, Autoplay, Bet, Bonus, Bonus with low balance, Game info, History |

## Add it to a game

In the game's root component (the one that renders `<App>` and `<Modals>`), put `EngineHud` next to `<Modals>`:

```svelte
<script lang="ts">
	import { EngineHud, type HudGameInfo } from 'components-ui-html';

	const info: HudGameInfo = {
		title: 'Santa Paws',
		rtp: '96.70%',
		maxWin: '91,500× bet',
		sections: [/* paytable, features, rules: see HudStage.svelte's SAMPLE_INFO for the shape */],
	};
</script>

<EngineHud {info} historyKey="santa-paws-history" />
<Modals>…</Modals>
```

Then remove the engine's Pixi HUD (`UI` or `UIDefault`, or a game-specific HUD) from inside `<App>`, so there aren't
two sets of controls.

- **Spacebar:** if the game already binds the spacebar to spin (for example through `EnableSpaceHold`), pass
  `keyboardSpin={false}`, or remove the game's binding.
- **Unfinished round on reload (Stake):** pass `resume={...}` (a `HudResume`: `title`, `bet`, `onresume`, optional
  `onskip`) while the game holds a round that is still open on the RGS. The HUD shows **Unfinished round** with
  **Resume** and, when `onskip` is given (bonus rounds), **Skip to result**. The player must choose; Esc means Resume.
  The game decides what each choice plays. Santa Paws: `apps/santa-paws/src/components/ResumeBet.svelte`.
- **Stop on feature:** to enable it, pass `stopOnFeature` and `onadapter={(a) => (hud = a)}`, then call
  `hud.notifyFeature()` when free spins or a bonus triggers.

## What's connected to the engine

| Feature | Source |
| --- | --- |
| Balance | `stateBet.balanceAmount` |
| Win | `stateBet.winBookEventAmount`, converted the same way as `LabelWin` |
| Bet and bet levels | `stateBet.betAmount`, `stateConfig.betAmountOptions` (from the RGS) |
| Spin, stop, slam-stop | The same logic as `ButtonBetProvider` (event emitter `bet` and `stopButtonClick`, plus the stop lock) |
| Autoplay, loss limit, single-win limit | `stateBet` autoplay fields and the `autoBet` event; limits are enforced by the engine's state machine (`createIntermediateMachineAutoBet`) |
| Turbo | `stateBetDerived.updateIsTurbo` |
| Sound and music | `stateSound` volumes (off remembers the previous volume) |
| Bonus buy and activate | `stateMeta.betModeMeta` (titles, prices as cost multiplier × bet); confirming does the same as `ModalBuyBonusConfirm` |
| Jurisdiction switches | `stateConfig.jurisdiction` (autoplay, turbo, buy feature, spacebar) |
| Replay mode | The HUD hides itself when `stateUi.config.mode === 'replay'` |

## What the game has to provide, or what is still local

| Feature | Status |
| --- | --- |
| Game info and paytable | The game passes `info` (its own text and pays). Nothing is generated automatically. |
| History and biggest wins | Recorded in the browser from rounds played this session (kept for the tab session with `historyKey`). The Stake RGS has no history endpoint; Stake shows full bet history on its own site. |
| Stop on feature | Works only when the game calls `notifyFeature()`. The engine has no generic "feature triggered" event. |
| Bonus card art and volatility | Optional, through `bonusExtras` (the bet-mode metadata has no 1–5 volatility number). |
| Storybook | Uses the demo adapter (`adapters/demo.svelte.ts`): a simulated game with random wins. |

## Files

| File | What it is |
| --- | --- |
| `GremoryHud.svelte` | The bar and its responsive layout; opens the panels. |
| `HudPanel.svelte` | The shared panel shell: dialog role, focus trap, Esc, focus return, GSAP open and close. |
| `PanelResume.svelte` | The Unfinished round prompt (Resume or Skip to result). |
| `PanelMenu.svelte`, `PanelAutoplay.svelte`, `PanelBet.svelte`, `PanelBonus.svelte`, `PanelInfo.svelte`, `PanelHistory.svelte` | The panels. |
| `HudChips.svelte` | Radio-group chips. |
| `HudSwitch.svelte` | On/off switch. |
| `HudIcon.svelte` | The icon set (24px grid). |
| `themes.ts` | The Gremory house theme (white and crimson). A title can pass its own `HudTheme` object with the same fields; `neon` is the backlight colour, `glyph` / `glyphActive` colour the spin arrow. |
| `assets/gremory-crest.png` | The Gremory crest used as the spin button. It is a transparent shape tinted with each theme's `glyph` colour (and `glyphActive` while pressed or spinning). Pass `crest="…"` to `GremoryHud` to use a different image. Keep the crest's centre in the exact middle of the image, or it will wobble when it spins. |
| `motion.ts` | GSAP helpers: reduced motion, press pop, count-up, fit-to-width text. |
| `adapters/engine.svelte.ts`, `adapters/demo.svelte.ts` | Engine and demo data. |
| `EngineHud.svelte` | Drop-in component for engine games. |
| `types.ts` | The `HudAdapter` contract. Another engine can use the HUD by implementing it. |

## Layouts

- **Desktop:** one floating dock. The spin button sticks out evenly above and below it.
- **Tablet:** the same dock, tighter.
- **Phone, portrait:** two rows. The amounts are on top; menu, autoplay, **spin**, turbo and bonus are below, with spin
  centred.
- **Phone, landscape:** the desktop row at a shorter height.

Long amounts shrink to fit and never wrap. Safe-area insets (notches, home bars) are respected.

## Accessibility

- Every control is a real button with a spoken name. Toggles say whether they're on (`aria-pressed`, `role="switch"`).
  Chips work as radio groups (arrow keys move between them).
- Panels are dialogs: focus moves into them, Tab stays inside, Esc closes them, and focus returns to the button that
  opened them.
- Space or Enter spins when no control has focus (turn this off with `keyboardSpin={false}`).
- Wins and autoplay start or stop are announced to screen readers through a polite live region.
- With `prefers-reduced-motion`, all GSAP animation is skipped.
- Every control has a visible focus ring in the theme's accent colour.
