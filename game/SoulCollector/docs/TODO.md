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
- [ ] Book loader: `books_<mode>.jsonl.zst` per mode
- [ ] Event handlers: `reveal`, `cascade`, `featureSpin`, `scatterLanding`, `freegame_trigger` (incl. `tieBreak`)
- [ ] Cascade / tumble animation
- [ ] Late scatter landing + feature upgrade sequence (3→4→5→6 ladder)
- [ ] Pearly Gates / River Styx tie-break presentation (5 scatters)
- [ ] Six to Heaven full 98-cell grid
- [ ] Soul's Choice pick screen (40 / 27 / 27 / 6)
- [ ] Bonus buy menu (5 modes)
- [ ] Feature characters
- [ ] Audio
- [ ] Rules / paytable screen

## Release
- [ ] Final book export to `publish_files`
- [ ] Upload to Stake Engine
