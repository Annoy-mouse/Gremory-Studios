# Soul Fall math, revision 6: the plan

Agreed with Jessica on Dec 9 2026, before any code changes. Revision 5 (`FINAL.md`) stays the record of the current
math until revision 6 replaces it. Items marked **(assumed)** were not decided yet: change them here before the run.

## Why

Revision 5 is sound (166 tests, Stake's verifier passes) but the base game is thin: 69% of spins pay nothing, about
22% "win" less than the bet, and the only regular feature (Soul Collect 3, about 1 in 27) averages under 9x. The
money all lives in rare features most sessions never see. Dry spells are fine, as long as the base game shows it
**can** hit. Revision 6 puts visible upside into ordinary spins (a wild and multipliers), retunes the features,
renames the modes, reworks the buy menu, and makes every file small enough for GitHub.

The math the local game server reads today (`apps/soul-collector/.../publish_files`) is an older run (buys at
9x / 100x / 200x, 96.30%, no enhancers), not revision 5. Revision 5's files are not on the new PC. Revision 6
replaces both.

## New in the base game

### The wild (symbol `W`)
- Counts as any paying symbol in a cluster. Never a Scatter, never a soul. **(assumed)**
- Lands like a symbol: rare, on reels and cascade refills, on open cells only. **(assumed)**
- **Carries a multiplier** (x2, x3 or x5, most often x2): its cluster's pay is multiplied by it; several wilds in
  one cluster add their multipliers.
- Art: the wild symbol is still needed (one square image on a transparent background, like the other symbols).

### The cascade multiplier
- Each spin's cascades raise a multiplier: x1, x2, x3, x5, x8 (stays at x8). It multiplies every cluster win in
  that cascade, and resets every spin.
- With the wild's multiplier: a cluster pays size pay x wild multipliers x cascade multiplier.
- Base game only, unless we decide otherwise. **(assumed)**

## Feel fixes (assumed: all four, from the Dec 8 read)
1. **Soul Link richer:** rarer than 1 in 27, but averaging well above 9x.
2. **Soul Tied more often:** closer than 1 in 500, to bridge the gap up to Pearly Gates and River Styx (1 in 1,500).
3. **Fewer two-Scatter teases:** from about 1 losing spin in 9 to about 1 in 15, so the Angel's and Demon's
   near-miss reactions mean more.
4. **Fewer tiny wins:** fewer 0.1-0.5x wins, more 1-3x wins.

## Names (social-safe)
Mode names and descriptions must pass stake.us's restricted words (`soul/lib/model.mjs`: no buy, bet, pay, bonus
buy, purchase, wager, cash, ...). Soul's validator checks this.

| Was | Now (shown) | Mode id |
|---|---|---|
| Soul Collect 3 | **Soul Link** | `soul_link` |
| Soul Collect 4 | **Soul Tied** | `soul_tied` |
| Eternal Soul Collect | Eternal Soul Collect (unchanged) | `eternal_soul_collect` |
| Soul's Choice (100x) | three Soul's Choice tiers, below | `souls_choice_125` / `_250` / `_500` |
| Bonus Enhancer 3x / 5x | the enhancer slider, below | `enhancer_3` ... `enhancer_max` |

Pearly Gates, River Styx, Six to Heaven, Earth Bound and Judgement (Mercy / Damnation) keep their names.
The "BUY FEATURE" card frame needs a social version without the word "buy".

## Modes (12 of Stake's 20)

| Mode | Price | What it gives |
|---|---|---|
| base | 1x | the base game with the wild and the cascade multiplier |
| enhancer slider, 5 steps | about 2x ... 8.5x a spin | every feature 3x / 5x / 7x / 10x / MAX (about 13x: a feature about every 2 spins) as likely |
| soul_link | 20x | Soul Link |
| soul_tied | 80x | Soul Tied |
| eternal_soul_collect | 500x | Eternal Soul Collect |
| souls_choice_125 | 125x | Earth Bound 30% / Soul Link 30% / Soul Tied 30% / Pearly Gates or River Styx (scales decide) 10% |
| souls_choice_250 | 250x | Earth Bound 30% / Soul Tied 30% / Pearly Gates or River Styx 30% / Pearly Gates or River Styx with Judgement 10% |
| souls_choice_500 | 500x | Earth Bound 30% / Pearly Gates or River Styx 30% / the same with Judgement 30% / Six to Heaven 10% |

- **Slider steps:** Soul Fall's base game already gives a feature about every 27 spins, so the steps sit lower than
  Fun-Guy's (5x ... 40x): a 20x step would mean a feature on 3 spins in 4, which is a buy, not an enhancer. Prices
  come out of the math; rough guide 2x / 3x / 4.5x / 6.5x / 8.5x.
- **Soul's Choice tiers keep their prices (Jessica's call).** At today's values their contents are worth about
  40x / 100x / 250x, so the features inside each tier are made richer than the same features elsewhere, enough
  for each tier to return 96.4% of its price. The miss is Earth Bound: never 0x.
- Every mode at 96.4% RTP (Stake: 96.0-96.7%, every mode within 0.5% of base).

## Max win: 100,000x (was 250,000x)
Jessica's call, Dec 9: she wants the game to pass and players to actually see the max.
- At Stake's risk line (100,000x), so the top-win flag goes (revision 5 had two flags: top win and base volatility).
- Keep the max win's share of the return (about 2.5% in revision 5) so it lands about 2.5 times as often: about
  1 in 4,000,000 base spins instead of 1 in 10,000,000, and more often on the enhancer steps and the 500x buys.
- Max-win rounds keep their five flavours (Prism chains, a giant Prism, a storm of Greens, a Judgement finish, a
  long round), built to stop exactly at the cap.

## Buy menu (front end, after the math)
- One entry per buy **type** with a dropdown for its options, instead of one card per mode, so more game types fit.
- Soul's Choice gets its own tab with its three tiers.
- The enhancer is a slider (like Fun-Guy's Bonus Hunt) instead of two cards.
- This is the shared Gremory HUD (`packages/components-ui-html`): changes there reach every game.

## Volatility and bet size
The wild and the multipliers add upside, so base volatility rises (revision 5: standard deviation 79.6, Stake's
line is 60). Over the line lowers the maximum bet Stake offers; it does not block the game. The lower max win takes
some of the top off, which helps; report the new figure after the run and decide then whether to calm it further.

## File size
Every published file must be under 100 MB (GitHub refuses larger ones); revision 5 had books up to 448 MB.
1. **Slimmer books:** record what changes per cascade instead of whole boards.
2. **Sim counts:** only as low as the optimizer and the rare outcomes (max wins) allow.
3. Delete stale split files (`.partaa` / `.partab`). Back up the published files outside git as well.

## Order of work
1. Agree this plan (open items: the **(assumed)** lines, the slider's display names, the wild art).
2. Math: wild and multipliers, feel fixes, new modes and names, slimmer books, in `run.py` and the optimizer setup;
   update the tests.
3. Run, optimize, check (`check_buys.py`, `check_books.py`, `report.py`, Stake's verifier); write the new `FINAL.md`.
4. `soul/games/soul-fall.json` from the new math (`soul diff`, `validate --strict`).
5. Front end: wild symbol and multiplier shown on the board, cascade multiplier display, buy menu dropdowns, Soul's
   Choice tab, enhancer slider, social frame.
6. Point the local game server at the new files.
