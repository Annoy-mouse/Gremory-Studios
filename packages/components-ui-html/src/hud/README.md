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
| Control states | Default, Spinning, Autoplay running, Turbo on, Feature mode active, Insufficient balance, Disabled by jurisdiction, Large values |
| Game colours | Gold, Green |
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

- **Replays (Stake replay links):** `Authenticate` loads the round from the RGS replay endpoint. Pass
  `replaying={...}` (a `HudReplay`: `phase`, `title`, `bet`, `spent`, `win`, `start`, `again`, optional `exit`) and the
  HUD switches to replay mode: the BONUS tag reads REPLAY, the balance shows the round type, the bet shows the amount
  spent, the spin button starts the replay and plays it again; bet controls, autoplay and bonus buys are hidden. The
  Start Replay card shows the mode, base bet, cost multiplier and amount spent (Stake's replay rules). Without
  `replaying`, the HUD hides itself in replay mode. Funguy: `apps/funguy/src/game/replay.svelte.ts`.
- **History replays:** pass `replay={{ capture, play }}`. When a round ends the adapter calls `capture()` (return what
  the game needs to play that round again, or null) and History shows a play button on those rounds; pressing it
  calls `play(data, round)`. The game plays it with `setLocalReplay(true)` so nothing reaches the RGS.
- **Error and autoplay-stopped notices:** render `<HudNotices />` in place of the engine's `<Modals />`. It shows the
  engine's `stateModal` error and autoplay messages as HUD dialogs, with Stake RGS error codes in plain words.

## What's connected to the engine

| Feature | Source |
| --- | --- |
| Balance | `stateBet.balanceAmount` |
| Win | `stateBet.winBookEventAmount`, converted the same way as `LabelWin` |
| Bet and bet levels | `stateBet.betAmount`, `stateConfig.betAmountOptions` (from the RGS) |
| Spin, stop, slam-stop | The same logic as `ButtonBetProvider` (event emitter `bet` and `stopButtonClick`, plus the stop lock) |
| Autoplay, loss limit, single-win limit | `stateBet` autoplay fields and the `autoBet` event; limits are enforced by the engine's state machine (`createIntermediateMachineAutoBet`) |
| Turbo | `stateBetDerived.setTurboLevel` (0 off, 1 turbo, 2 super turbo); falls back to `updateIsTurbo` |
| Sound and music | `stateSound` volumes, through the menu's sliders |
| Bonus buy and activate | `stateMeta.betModeMeta` (titles, prices as cost multiplier × bet); confirming does the same as `ModalBuyBonusConfirm` |
| Jurisdiction switches | `stateConfig.jurisdiction` (autoplay, turbo, buy feature, spacebar) |
| Replay mode | `stateUi.config.mode === 'replay'`: replay mode when the game passes `replaying`, hidden otherwise |

## What the game has to provide, or what is still local

| Feature | Status |
| --- | --- |
| Game info and paytable | The game passes `info` (its own text and pays). Nothing is generated automatically. |
| History and biggest wins | Recorded in the browser from rounds played this session (kept for the tab session with `historyKey`). The Stake RGS has no history endpoint; Stake shows full bet history on its own site. |
| Stop on feature | Works only when the game calls `notifyFeature()`. The engine has no generic "feature triggered" event. |
| Bonus card art and volatility | Optional, through `bonusExtras` (the bet-mode metadata has no 1–5 volatility number). |
| Storybook | Uses the demo adapter (`adapters/demo.svelte.ts`): a simulated game with random wins. |

## Give it a game's look

The shapes, icons and positions are the same in every game. A title passes its own `HudTheme` (spread
`HUD_THEMES.gremory` and change what it needs):

| Field | What it changes |
| --- | --- |
| `tile`, `tileInk` | The game's colour: the BONUS button, sliders, chosen chips and heading rules, and the lettering on it. |
| `titleFont`, `titleWeight`, `titleScale` | The game's display font (the game loads it) for labels, amounts and headings. |
| `titleWidth` | How wide that font runs, so long bonus titles are sized to fit. |
| `card`, `edge`, `on`, `buy` | The bonus menu: card colour, card edge, the ACTIVATE button, the BUY button. |
| `digits` | Painted numerals for the bonus cards' badges, e.g. `'wild/num/{ch}.webp'`. Left out, badges use `titleFont`. |

Bonus cards take their pictures from `HudBonus`: `backdrop`, `icon` or `heroParts`, `badge`, `volatility` (in engine
games through `bonusExtras`).

**Seating the reels:** there is no bar. `.dock` is only the strip under the reels that holds the win amount, so a game can
measure its top edge and stand its frame on it. In landscape the two groups lean in against the reels' border: set
`--hud-reels-l` and `--hud-reels-r` on the page to the border's distance from the left and right of the screen (in px, on
every layout). Without them they stand at the screen's edges. A character can stand behind BONUS, hands above it.
**Size:** the HUD sizes itself to the screen. Set `--hud-zoom` on the page to override it.

## Files

| File | What it is |
| --- | --- |
| `GremoryHud.svelte` | The controls in the corners and their responsive layout; opens the panels. |
| `HudPop.svelte` | The pop-up that stands on a corner (autoplay, bet, menu). |
| `HudPanel.svelte` | The shell of the large panels: dialog role, focus trap, Esc, focus return, open and close animation. |
| `PanelAutoplay.svelte` | Rounds, then START on the spin tile. Loss limit, single win limit and stop on a bonus fold out under "Stop limits". |
| `PanelBet.svelte` | The bet slider. It never raises above what the balance covers. |
| `PanelMenu.svelte` | Music and sound volume, Game info, History. |
| `PanelInfo.svelte`, `PanelHistory.svelte` | One scrolling page: every info section, then History. The History button opens it at the end. |
| `PanelBonus.svelte` | The full-screen bonus menu. |
| `PanelMessage.svelte`, `PanelReplay.svelte`, `PanelResume.svelte` | Server messages, replay mode, an unfinished round. |
| `HudNotices.svelte` | Error and autoplay-stopped notices (replaces the engine's `<Modals />`). |
| `HudSlider.svelte`, `HudIcon.svelte` | The slider; the bonus menu's icons. |
| `social.ts` | Social casino wording: swaps every restricted phrase in the HUD. |
| `themes.ts` | The Gremory house theme and the theme's CSS variables. |
| `assets/bonus-mark.webp`, `bonus-wing-l.webp`, `bonus-wing-r.webp` | The BONUS button's picture: the G and its two wings, one canvas size, so the wings can beat. |
| `motion.ts` | GSAP helpers: reduced motion, press pop, count-up, fit-to-width text. |
| `adapters/engine.svelte.ts`, `adapters/demo.svelte.ts` | Engine and demo data. |
| `EngineHud.svelte` | Drop-in component for engine games. |
| `types.ts` | The `HudAdapter` contract. Another engine can use the HUD by implementing it. |

## Layouts

- **Landscape:** no bar. Bottom left: menu, BONUS, balance. Bottom right: SPIN, autoplay, turbo, bet. The win sits between
  them, under the reels.
- **Phone on its side:** the same corners, smaller.
- **Upright phone and tablet:** two rows under the reels. Balance, win and bet on top; BONUS, **SPIN** (centred), menu,
  autoplay and turbo below.

Long amounts shrink to fit and never wrap. Safe-area insets (notches, home bars) are respected.

## Accessibility

- Every control is a real button with a spoken name. Toggles say whether they're on (`aria-pressed`, `role="switch"`).
  Autoplay's chips are radio groups; the sliders are
  real range inputs, so arrow keys move them.
- Panels are dialogs: focus moves into them, Tab stays inside the large ones, Esc closes them, and focus returns to the button that
  opened them.
- Space or Enter spins when no control has focus (turn this off with `keyboardSpin={false}`).
- Wins and autoplay start or stop are announced to screen readers through a polite live region.
- With `prefers-reduced-motion`, all GSAP animation is skipped.
- Every control has a visible focus ring in the theme's accent colour.
