# Zombee's HUD bundle

`web/js/hud/gremory-hud.js` is the Gremory corner HUD (the same one Soul Fall uses, `packages/components-ui-html/src/hud`
on the `game/soul-fall` branch) built as one plain ES module, so this non-Svelte game can load it.

`mount.svelte.ts` keeps the API the game's `js/hud.js` calls:
`mountZombeeHud(root, { theme, info, values, actions })` returns `{ set, setReplay, setResume, setMessage, destroy }`.

To rebuild (from a checkout of `game/soul-fall` with `pnpm install` done):

```sh
mkdir -p packages/components-ui-html/standalone
cp <this folder>/mount.svelte.ts <this folder>/vite.config.mjs packages/components-ui-html/standalone/
cd packages/components-ui-html/standalone && ../node_modules/.bin/vite build
cp dist/gremory-hud.js <zombee>/web/js/hud/gremory-hud.js
```
