# Soul Collector symbol art

One Krita file per symbol, named exactly like the symbol: `J.kra`, `Q.kra`, `K.kra`, `A.kra`,
`L1.kra`, `L2.kra`, `M1.kra`, `M2.kra`, `H1.kra`, `H2.kra`, `S.kra` (a `.png` works too).

- Square canvas, transparent background (hide or delete the background layer), 512–1024 px.
- Just save in Krita; there's no export step.
- Check: `node soul/cli.mjs art soul-collector`. Install: `node soul/cli.mjs art soul-collector --install`
  (packs the symbols into one sheet with AssetPack; the game shows each painted symbol in place of
  its placeholder from then on).
