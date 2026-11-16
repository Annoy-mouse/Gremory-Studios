# Soul Collector – running to-do

## Math
- [x] Rev 4 books generated and optimized; all five modes at RTP 0.96000; `check_books` ALL MODES OK
- [x] Soul's Choice keeps in-feature scatter upgrades
- [x] Soul Collect 3 buy volatility accepted as is
- [ ] Replace placeholder optimizer `parameters` (num_show 5000, num_per_fence 10000, ...)
- [ ] Delete stale files from earlier mode names before upload:
  - `publish_files`: `lookUpTable_buy_3_scatter_0`, `lookUpTable_buy_4_scatter_0`, `lookUpTable_mystery_buy_0`
  - matching verification / event_config files in `configs`

## Rules text (`docs/rules-text.md`)
- [ ] Per-mode max wins from final books
- [ ] Pay fractions for cluster sizes 6–7
- [ ] "Shown before purchase" wording for buys
- [ ] Symbol Wins opener
- [ ] Scatter upgrade wording (especially Soul's Choice)

## Front end
- [x] Engine app (`apps/soul-collector`) from the cluster cascade sample, set up like Santa Paws
- [x] Gremory HUD, bonus buy menu (5 modes, `src/game/betModeMeta.ts`), game info (`src/game/hudInfo.ts`)
- [x] Stake: Gremory ident (CSP-safe sound), WebGL renderer, resume / skip to result, local RGS, dev HTTP shim
- [x] `SCATTER_EVENTS_REV4.md` in `docs/`; rev 4 math (`soul_rev4.zip`) in `math/soul/`, 148 tests passing
- [x] Pipeline scripts (`make_configs.py`, `run_optimizer.py`, `report.py`, `check_books.py`, `scatter_stats.py`) from the Drive working folder
- [ ] `src/game/config.ts` from the math's `config_fe_soul.json` (still the cluster sample's)
- [ ] Book adapter / event handlers: `reveal`, `cascade`, `featureSpin`, `scatterLanding`, `freegame_trigger` (incl. `tieBreak`); the app still plays the sample's events
- [ ] Storybook sample books per mode from the published math (`src/stories/data`)
- [ ] Cascade / tumble animation (sample's for now)
- [ ] Late scatter landing + feature upgrade sequence (3→4→5→6 ladder)
- [ ] Pearly Gates / River Styx tie-break presentation (5 scatters)
- [ ] Six to Heaven full 98-cell grid
- [ ] Soul's Choice pick screen (40 / 27 / 27 / 6)
- [ ] Final bonus buy texts and volatility ratings
- [ ] Title / loading screen with Soul Collector key art
- [ ] Feature characters, symbol art, paytable pictures
- [ ] Audio (sample's for now)

## Release
- [ ] Final book export to `publish_files`
- [ ] Upload to Stake Engine
