# raw-assets: art for AssetPack

Images dropped here are packed by `node soul/cli.mjs pack soul-collector` (AssetPack) into
`static/assets/packed/` (WebP + PNG, full and half size) and listed in `src/game/packedAssets.ts`.

- A folder named `<name>{tps}` becomes one sprite sheet; each image in it is a frame (`<file>.png`).
- Any other image stays a single texture, keyed by its path without the extension (`bg/backdrop`).
- `symbols{tps}/` is written by `soul art` from `art/symbols/`: don't put files there by hand.
- Sounds don't go here: see `audio/soundlist.json` and `node soul/cli.mjs audio soul-collector`.
