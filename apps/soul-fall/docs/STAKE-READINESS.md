# Stake readiness

Status: **not ready for approval**. This is a preliminary source review, not a Stake certification or
an end-to-end approval run.

## Blocking or unverified

- The asset registry references absent `apps/soul-fall/assets/` files, including the sample sound pack,
  Spine files and sprite sheets. The build warns about unresolved URLs; asset loading logs errors and
  the game expects the sound pack. Supply or replace the required assets and verify the production game.
- Published books in a checkout without Git LFS objects are pointers. Obtain the release artifacts and
  run the math verification and realistic RGS-backed play, replay and interrupted-round tests.
- Test insufficient balance, network failures, recovery, social wording and all rules/paytable pages in
  the actual Stake integration. Source contains separate social rules, replay and resume paths, but
  these have not been verified end to end. In particular, `actor.ts` catches presentation and resume
  reconstruction errors and can end a round without showing the complete presentation.
- Run a production network and console audit after restoring assets. The application no longer requests
  the Typekit stylesheet or Pixi's Typekit loader, but this alone does not establish that there are no
  other third-party requests or console errors. Stake RGS requests are required. A standalone production
  smoke test without RGS launch parameters failed authentication; it is not an approval test.
- Verify the board, HUD, overlays, notches and safe areas at 1920x1080, 1366x768, 1024x768, 390x844
  and 844x390. These layouts have not been signed off.
- Export and review 2x WebP symbol, background and character art from the original artwork, including
  transparency. Existing mipmaps and linear filtering cannot recover detail from low-resolution sources.
- Complete and visually verify feature-time character reactions, idle effects, celebration poses and all
  requested slot effects and sound coverage. Existing code includes some effects, but they have not
  been approved as a complete set.
- Resolve build warnings, including missing assets, and verify that the build command exits cleanly.
  The current bundle inlines roughly 65 MB of JavaScript and needs a load-time/device performance review.
- Restore the lint configuration: the standard command uses ESLint 9 with a legacy configuration;
  legacy mode also reports that the configured `svelte3/svelte3` processor is unavailable.
- `README.md` and `docs/math-status.md` describe an older seven-mode, 250,000x revision. The current
  generated configuration and `math/FINAL.md` describe revision 6, 12 modes, 96.40% RTP and a
  100,000x cap. Reconcile all release documentation against the actual published artifacts.

The app's info panel declares 96.40% RTP and 100,000x maximum win; this source inspection does not
independently verify the books or approve the player-facing wording.
