# 7. Approval self-check, rule risks and promo blurb

Checked against the Engine docs (stake-engine.com/docs, read December 2026) and the public review prompt (`docs-content/prompt.md`, guideline IDs in [brackets]). ✅ met in this package · 🟡 met by design, to verify in the built game · ⬜ not built yet (art/front end).

## 7.1 Checklist

### Math and RGS

| Requirement | Status | Evidence |
|---|---|---|
| RTP 96.0–96.7% in every mode | ✅ | 96.30% in all six modes (`library/report.md`) |
| Max win ≤ 1,000,000x; realistically obtainable (more often than 1 in 10M) | ✅ | 5,000x; rarest is Swarm Spin at 1 in 276,591 |
| Mode cost 1x–50,000x (advisory ≤ 5,000x) | ✅ | 1x to 240x |
| ≤ 20 modes; names ≤ 32 chars, letters/digits/-/_, unique | ✅ | 6: base, bonus, day4, shield, bloom, breach |
| Base std dev ≥ 0.6 (advisory ≤ 60) | ✅ | 20.21 |
| Hit rate no rarer than 1 in 50 | ✅ | base 1 in 2.76; buys 100% |
| 100k–1M simulations per mode | ✅ | 1M base, 200k Swarm Spin, 100k each other buy |
| Lookup payouts integer hundredths, ≤ 2 decimals | ✅ | 0.1x steps (stricter, for the SDK verifier) |
| Risk metrics (CVaR, tail probability, ETL) | ✅ | SDK: 6 of 6 risk checks pass (`03-math-report.md` §3.7) |
| Every round self-contained; no jackpots, gamble, continuation or early cash-out | ✅ | One book = one round; Day 4 Knock is a pre-drawn reveal (below) |
| Files: index.json, books, lookup tables, SHA checks | ✅ | `library/publish_files/`; SDK hash tests pass |

### Front end (plan in `04-front-end-plan.md`)

| Requirement | Status |
|---|---|
| Space bar spins; autoplay needs confirmation; modes over 2x need cost confirmation | 🟡 |
| Sound toggle; balance, bet and win always visible; bet levels only from authenticate | 🟡 |
| Fits 425×812, 1024×576 and popouts 400×225 / 800×450 with no scrolling; double-tap zoom off | 🟡 |
| Rules screen with RTP and max win per mode, costs, UI guide, disclaimer | ✅ text in `02-rules-and-paytable.md` |
| Replay: `replay=true`, replay endpoint, no wallet calls, shows bet and real cost, play again, shows the Knock outcome | 🟡 |
| All assets from the build; no external hosts; no Engine loader | 🟡 |
| Social mode via `social=true` with `sweeps_en` strings, XSC/XGC without "$" | ✅ strings in `05-social-mode.md` |

### Content and listing

| Requirement | Status |
|---|---|
| Original concept; no real brands, people, songs, films or games | ✅ concept; ⬜ art to check on delivery |
| No Stake/Engine branding | ✅ |
| Nothing appealing to minors; adult characters only | 🟡 rules in `READMEART.md` |
| Unique name, not confusingly similar; no restricted title terms [213]; no &, apostrophes, accents | ✅ "Stuck In: The Gas Station" (see risk 2) |
| Tiles 3:4 and 16:9, bright, no text | ⬜ brief written |

## 7.2 Rule risks

1. **Day 4 "Knock at the Door" could read as a gamble.** Resolved by design: there is no player input. The outcome (shut 50 / survivor 35 / zombee 15) is drawn in the math, stored in the book as a `knock` event, and the front end only plays the reveal. No Open/Stay buttons, no "risk" wording; replay shows the same outcome. A real Open/Stay choice would need two outcomes per book and a player decision after the bet, which is exactly the gamble/continuation the rules forbid, so the brief's choice was turned into a reveal.
2. **Title.** "Day One: Outbreak" was dropped: *Day Zero Outbreak* (Donut Gaming) is already on Stake and the names are confusingly similar. "Graveyard Shift" is also taken. "Stuck In: The Gas Station" found no match on Stake or in a general search, but the colon is a punctuation edge case; a fallback without it is "Stuck In The Gas Station". Names can't change after release.
3. **Bees and minors.** Bee themes skew cute easily. The art rules require grotesque-comic zombees; review every piece of art against [child appeal] before submission.
4. **Night palette vs bright tile.** The game is dark by design; the tile uses the dawn scene to meet the brightness guideline.
5. **Weighting disclosure.** RTP is set with an exponential tilt, largest single-book weight change 16–17% in Get Bonus and Swarm Spin. Within normal optimiser behaviour, but disclosed in §3.6; tuning the free-spin strips would reduce it.
6. **Mode spread.** Base and buys are all 96.30%. soul's validator has an older 0.5% spread rule (`E_BETMODE_RTP_SPREAD`) citing an FAQ answer that is no longer in the docs; the current FAQ says modes need only sit in the band. No conflict here, but soul's rule text should be updated (separate change, affects every game).
7. **Day 4 Start pricing.** It costs only 20% more than Get Bonus while skipping three days. Its return is the same 96.30%, so it isn't a better deal, but players may perceive one; the rules screen states the shorter run (max 12 spins).
8. **Social labels in shared UI.** `components-ui-pixi` shows "PLAY BONUS"/"PAYTABLE" in social mode; "PAYTABLE" is not allowed. Override in this game (as planned), or fix the package, which changes every game.
9. **Publish file size.** Base books are 399 MB compressed (1.1 GB total). Upload is fine, but if Engine caps file size, base can drop to 500k books with little change in the stats.
10. **Max win frequency in buys.** Bloom Season reaches 5,000x 1 in 163 buys. That is allowed, but it is the tail figure reviewers look at; P(≥5,000x) is 0.6% against the 1% advisory.

## 7.3 Before submission

- [ ] Front end built to `04-front-end-plan.md`, tested with Studio's social toggle and XSC/XGC
- [ ] All art delivered and checked against `READMEART.md`; `soul art --install` clean
- [ ] `node soul/cli.mjs build stuck-in-gas-station --install` on the game's branch; `soul diff` against `config_fe_stuck_in_gas.json` (only descriptions should differ)
- [ ] Upload `publish_files/` and compare Engine's computed RTP per mode with §3.1
- [ ] Rules screen numbers match `library/report.md`

## 7.4 Promo blurb

> Day 1. You're stuck in a gas station and the bees have turned: board up with expanding multiplier Beeswax Wilds, pray for Blighted Blooms up to x100, and survive the Swarm Breach.
> Last all 7 days of Survive the Week as the multiplier climbs to x10, dodge the Overrun, and the Rescue Helicopter doubles everything, up to 5,000x.

Social version: replace nothing (no restricted terms in it).
