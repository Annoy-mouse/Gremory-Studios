---
description: Check and install a game's symbol art painted in Krita, and wire it into PixiJS
argument-hint: <game>
---

Bring in the symbol art for: $ARGUMENTS

1. `node soul/cli.mjs art <game>`. Explain each finding in artist terms (which Krita fix: Image > Resize Canvas for non-square, hide the background layer for no transparency, rename the file for case mismatches). The artist fixes `E_ART_*` errors in Krita; don't try to repair the images in code.
2. When there are no errors: `node soul/cli.mjs art <game> --install`. If the app has `raw-assets/`, this also packs the symbols into one sheet with AssetPack (`soul pack`; needs `pnpm --dir soul/pack install --ignore-workspace` once), and `symbolArtKey(symbol)` returns frame names like `H1.png`; spread `packedAssets` from `./packedAssets` into `assets.ts` as well.
3. If `apps/<app>/src/game/assets.ts` doesn't spread `symbolArt` yet, show the user the change before making it:
   ```ts
   import symbolArt from './symbolArt';
   export default { ...symbolArt, /* existing assets */ };
   ```
   and find where symbols are drawn (search `src/components` for the symbol component) to use `symbolArtKey(symbol)` with the existing placeholder as the fallback. Keep Spine symbols (e.g. Santa Paws) as they are unless asked.
4. Report which symbols are painted, which still need art (`symbolsWithoutArt`), and suggest checking it in Storybook: `pnpm run storybook --filter=<app>`.
