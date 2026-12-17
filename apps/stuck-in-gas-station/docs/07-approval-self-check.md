# 7. Approval self-check, rule risks and promo blurb

Checked against the Engine docs (stake-engine.com/docs, read December 2026) and the public review prompt (`docs-content/prompt.md`, guideline IDs in [brackets]). ✅ met in this package · 🟡 met by design, to verify in the built game · ⬜ not built yet (art/front end).

## 7.1 Checklist

### Math and RGS

| Requirement | Status | Evidence |
|---|---|---|
| RTP 96.0–96.7% in every mode | ✅ | 96.30% in all twelve modes (`library/report.md`) |
| Max win ≤ 1,000,000x; realistically obtainable (more often than 1 in 10M) | ✅ | 15,000x; rarest is the base game at 1 in 1,302,676 |
| Mode cost 1x–50,000x (advisory ≤ 5,000x) | ✅ | 1x to 1000x. The SDK's max base bet is $250 (MAX Mutation's two failed risk checks; accepted by Jessica Dec 16) |
| ≤ 20 modes; names ≤ 32 chars, letters/digits/-/_, unique | ✅ | 12: base, bonus_hunt_5, bonus_hunt_10, bonus_hunt_20, bonus_hunt_40, get_bonus, day_4_start, beekeeper_bonus, bloom_season, last_stand, max_mutation, swarm_spin (the names players see; renamed Dec 16 without a math rerun, see math/stuck_in_gas/rename_modes.py) |
| Base std dev ≥ 0.6 (advisory ≤ 60) | ✅ | 31.09 |
| Hit rate no rarer than 1 in 50 | ✅ | base 1 in 2.76; buys 100% |
| 100k–1M simulations per mode | ✅ | 1M base, 500k each Bonus Hunt step, 200k Swarm Spin, 100k MAX Mutation, 300k each other mode |
| Lookup payouts integer hundredths, ≤ 2 decimals | ✅ | 0.1x steps (stricter, for the SDK verifier) |
| Risk metrics (CVaR, tail probability, ETL) | ⚠️ | SDK: 6 of 6 pass in every mode but MAX Mutation, which passes 4 of 6 (tail liability, big win frequency). Not a blocker; it lowers the max base bet to $250 (`03-math-report.md`) |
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
| Unique name, not confusingly similar; no restricted title terms [213]; no &, apostrophes, accents | ⚠️ Listed as "Zombee: Stuck In: The Gas Station", full name everywhere (see risk 2) |
| Tiles 3:4 and 16:9, bright, no text | ⬜ brief written |

## 7.2 Rule risks

1. **Day 4 "Knock at the Door" could read as a gamble.** Resolved by design: there is no player input. The outcome (shut 50 / survivor 35 / zombee 15) is drawn in the math, stored in the book as a `knock` event, and the front end only plays the reveal. No Open/Stay buttons, no "risk" wording; replay shows the same outcome. A real Open/Stay choice would need two outcomes per book and a player decision after the bet, which is exactly the gamble/continuation the rules forbid, so the brief's choice was turned into a reveal.
2. **Title.** Renamed **Zombee** on 16 Dec 2026; on 16 Dec Jessica chose to keep the full name, so the listing, game config name and rules title all read **Zombee: Stuck In: The Gas Station**. Check before submitting: Yggdrasil and Bulletproof Games have a slot called *Attack of the Zombees WildEnergy*, also about zombie bees. "Zombee" alone could be read as confusingly similar if that game is on Stake; keeping the subtitle in the listing helps. Earlier: "Day One: Outbreak" was dropped: *Day Zero Outbreak* (Donut Gaming) is already on Stake and the names are confusingly similar. "Graveyard Shift" is also taken. "Stuck In: The Gas Station" found no match on Stake or in a general search, but the colon is a punctuation edge case; a fallback without it is "Stuck In The Gas Station". Names can't change after release.
3. **Bees and minors.** Bee themes skew cute easily. The art rules require grotesque-comic zombees; review every piece of art against [child appeal] before submission.
4. **Night palette vs bright tile.** The game is dark by design; the tile uses the dawn scene to meet the brightness guideline.
5. **Weighting disclosure.** RTP is set with an exponential tilt; the largest single-book weight change is about 17–20% in Beekeeper, Bloom Season and Swarm Spin. Last Stand also has its 10,000x+ books trimmed (factor 0.569, natural 1.58% → 0.95%) to pass the SDK's 1% limit; its largest change is 43%. Disclosed in §3.6; trimming the bonus contents further would reduce both.
6. **Mode spread.** Base and all bonus modes are 96.30%. soul's validator has an older 0.5% spread rule (`E_BETMODE_RTP_SPREAD`) citing an FAQ answer that is no longer in the docs; the current FAQ says modes need only sit in the band. No conflict here, but soul's rule text should be updated (separate change, affects every game).
7. **Day 4 Start pricing.** It costs only 25% more than Get Bonus while skipping three days. Its return is the same 96.30%, so it isn't a better deal, but players may perceive one; the rules screen states the shorter run (max 12 spins).
8. **Social labels in shared UI.** `components-ui-pixi` shows "PLAY BONUS"/"PAYTABLE" in social mode; "PAYTABLE" is not allowed. Override in this game (as planned), or fix the package, which changes every game.
9. **Publish file size.** Base books are 399 MB compressed (1.1 GB total). Upload is fine, but if Engine caps file size, base can drop to 500k books with little change in the stats.
10. **Max win frequency in bonus modes.** Last Stand reaches 15,000x 1 in 201 rounds and Bloom Season 1 in 356. Last Stand sits at the limit by design: 0.95% of its rounds reach 10,000x against the SDK's 1% ceiling, and 3.5% reach 5,000x against 5%. That is the tail figure reviewers will look at first.
11. **MAX Mutation is 15,000x or nothing.** It wins 1 round in 15.6 and pays nothing otherwise, so it fails the SDK's tail liability and big win frequency checks by design and drops the max base bet to $250. Jessica chose this on Dec 16. Reviewers may ask about it; the rules screen states the odds and that a broken letter pays nothing. The letter attack is a reveal of a pre-drawn outcome, with no player choice.

## 7.3 Before submission

- [ ] Front end built to `04-front-end-plan.md`, tested with Studio's social toggle and XSC/XGC
- [ ] All art delivered and checked against `READMEART.md`; `soul art --install` clean
- [ ] `node soul/cli.mjs build stuck-in-gas-station --install` on the game's branch; `soul diff` against `config_fe_stuck_in_gas.json` (only descriptions should differ)
- [ ] Upload `publish_files/` and compare Engine's computed RTP per mode with §3.1
- [ ] Rules screen numbers match `library/report.md`

## 7.4 Promo blurb

> Day 1. You're stuck in a gas station and the bees have turned: board up with expanding multiplier Beeswax Wilds, pray for Blighted Blooms up to x100, and survive the Swarm Breach.
> Last all 7 days of Survive the Week as the multiplier climbs to x10, dodge the Overrun, and the Rescue Helicopter doubles everything, up to 15,000x.

Social version: replace nothing (no restricted terms in it).
