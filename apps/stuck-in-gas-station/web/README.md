# Zombee: Stuck In: The Gas Station: playable front end

A standalone page: open `index.html` from any static web server (it uses ES modules and `fetch`, so `file://` won't work).

```sh
cd apps/stuck-in-gas-station/web && python3 -m http.server 8080   # then http://localhost:8080/
```

## Modes (chosen from the URL)

| URL | Mode |
|---|---|
| `?sessionID=…&rgs_url=…&lang=…&currency=…` | Real play against the Stake RGS (`/wallet/authenticate`, `/wallet/play`, `/wallet/end-round` only when the round pays, `/wallet/balance`) |
| `?replay=true&rgs_url=…&game=…&version=…&mode=…&event=…&amount=…` | Replay of one real Stake round (`/bet/replay/…`), with PLAY / PLAY AGAIN |
| no session | Demo: rounds drawn by weight from `demo/<mode>.json.gz`, a stratified sample of the real published books; 100,000.00 demo balance kept in the browser (stored under a new key, so old 10,000 saves start fresh) |
| `&social=true` | stake.us wording (no restricted words), GC/SC with no "$" |
| `&test=1` | exposes `window.__sitgsTest` for the headless test |

## Files

- `js/main.js` app controller, costs (`COSTS` must match the math's `index.json`), paytable, boot, layout fit
- `js/net.js` RGS, replay and demo clients
- `js/play.js` one handler per book event (the round's animation script)
- `js/board.js` reels, seals (Wild, Wax Spill, Sticky Wax), lines
- `js/ui.js` HUD, buy menu, autoplay, menu, rules
- `js/fx.js` particles, banners, bee, shake
- `js/audio.js` all sound: Jessica's sound effects where she made one, synthesized Web Audio for the rest (one sound per paying symbol)
- `js/music.js` Jessica's base and bonus songs as seamless loops with crossfades, her big win stinger, a synth fallback; Music on/off in the menu
- `js/burst.js` coin and ooze bursts on the win screens (canvas, Jessica's spinning coin)
- `js/winfx.js` win-screen sprites: sparkle bursts, ooze and honey splats, the swarm
- `js/bmfont.js` Jessica's bitmap lettering: `detailed` for display words (ZOMBEE, win titles, bonus and Day banners, SWARM BREACH), `simple` for numbers that count up (win amounts, multipliers). Metrics in `js/fontmetrics.js`, atlases in `assets/img/font/`, cut by `art/tools/key_font.py`. Small UI text stays in Bangers.
- `js/scene.js` moving scenery from Jessica's Set 2 art (neon bee sign, shop light, moths, OPEN sign, tumbleweed, distant zombees, pollen; bonus hive, honey drips, light, bulb)
- `js/logo.js` title logo: Jessica's painted backing with **placeholder** lettering until her hand lettering replaces it
- `assets/img/fx/` keyed sprite strips from `art/tools/key_polish.py` (rerun it after replacing any source in /mnt/project-files/zombees/polish)

**A background per bonus:** each bonus has `bg_<name>_land.webp` (1920x1080) and `bg_<name>_port.webp` (1080x1920) in `assets/img`: `bg_getbonus`, `bg_day4`, `bg_beekeeper`, `bg_bloom`, `bg_queen`, `bg_laststand` (Swarm Spin plays on the base background). `BG_READY` in `js/ui.js` lists them; a missing file falls back to the shared `bg_bonus`. Day 4 adds a lightning flash. Its tall picture was redrawn on Dec 16 with a calm, dark middle (`day4_port_v2.jpg`), so it no longer needs a darkened band behind the reels. Sources: `/mnt/project-files/zombees/polish/backgrounds/` (2720x1530 and 1530x2720).

**Buy tiles:** each tile in the bonus menu (and its confirm box) shows the background that feature plays on, cut by `art/tools/make_tiles.py` into `tile_<mode>_land.webp` (3:4, from the tall painting) and `tile_<mode>_port.webp` (4:3, from the wide one). Swarm Spin plays on the base background, so its tile shows that. The card art still backs the bonus button and the feature banners.

**Bonus Hunt slider:** the top of the bonus menu holds a slider with four steps (`HUNT` in `js/main.js`, the `bonus_hunt_*` modes). Jessica's honeycomb coin is the handle (`hunt_knob.webp`, 6 frames, turned as it moves) and her honey jar is the picture (`hunt_icon.webp`), both keyed off magenta by `art/tools/key_hunt.py`. Turn on asks to confirm; then every spin plays that mode at bet × its cost, the bet readout turns gold and shows the total, and the bonus button's tag reads OFF. Tapping it, or Turn off in the menu, goes back to base. It can't change mid-round or during autoplay.

**MAX Mutation:** the 1000x all-or-nothing mode (`on_maxAttack` in `js/play.js`, `.maxshow` in `css/game.css`). Its book holds one `maxAttack` event saying which letter broke, or none. The show drops in Jessica's three MAX letters, sends two or three zombees at each in turn (`beeFlight`), and plays the result: a held letter cracks and glows, a broken one shatters with glass, slime and ooze and the round ends at 0. If all three hold, her Hive Queen slams in, breathes, flickers green and drips ooze, then the 15,000x max win plaque counts up over her. The queen is animated in code from one still. Art cut by `art/tools/key_max.py`: `max_letters.webp` (3 letters across, 4 states down: intact, cracked, shattering, broken) and `hive_queen.webp`; the bonus menu card is her MAX card as delivered (already 3:4).

**Bonus background extras:** small moving pieces from Jessica's extras sheet, each shown only in its own bonus background (`EXTRAS` in `js/scene.js`): Day 4 lightning bolts that strike with the sky flash, the Beekeeper's smoker puffing, Bloom flowers swaying, a bee crawling behind frosted glass in Last Stand, and a small Hive Queen flapping. They sit in the right-hand column in landscape and in the bands above and below the reels in portrait. Cut by `art/tools/key_extras.py` into `assets/img/fx/ex_<name>.webp`.

**Symbol win frames:** all 12 symbols play Jessica's hand-drawn frames while their win shows (`SYM_ANIM` in `js/board.js`, strips `assets/img/fx/sa_<SYM>.webp` cut by `art/tools/key_symanim.py`); the still hides and the strip plays in its place with the code glow and shake on top. The radio's signal rings are drawn in code. Bloom, wax, bug spray and flashlight use Jessica's v3 reruns; the spray cloud and frame 2's beam are faded where her box cut them, and the flashlight plays frames 1 and 2 with a code flicker (frame 3 had pink in the rays). Keys and swarm use the first set: the v2 reruns draw different objects from the reel symbols (`python3 key_symanim.py --v2` swaps them in).
- `js/text.js` normal and social-mode strings
- `assets/img/*.webp` keyed art (masters in `../art/png/`), `assets/fonts/Bangers.ttf` (SIL OFL, `OFL.txt`)
- `demo/*.json.gz` demo rounds, rebuilt with `math/stuck_in_gas/make_demo_books.py` after every math run

## Testing

`../tools/fe-headless-test.mjs` loads the page in jsdom and plays every demo round through the real handlers, checking that the total shown equals the book's payout. It does not test how the page looks; check that in a real browser on desktop and phone.

**Studio intro.** `js/intro.js` + `css/intro.css` play the Gremory Studios intro over the loader at start-up. It is a
plain-JS port of the studio's shared intro (XAkenoX/gremory-engine, branch `gremory-intro`,
`packages/gremory-intro/src/GremoryIntro.svelte`): same logo pieces (`assets/img/intro/`), timings and sound
(`assets/audio/gremory-intro-sfx.mp3`, credits in that package's README: Mechvibes key presses, MIT; Kenney clink, CC0).
About 5.6 s, tap skips after 1 s, TAP TO START when the browser holds sound, a short fade with reduced motion. If the
studio package changes, copy its parts and timings across again.

**Bottom bar.** Styled to match the studio's house HUD (XAkenoX/gremory-engine, branch `gremory-main-hud`,
`packages/components-ui-html/src/hud`, theme `gremory`): glass dock with a white neon edge, graffiti BONUS tag,
bet pod, glass icon buttons, and the graffiti spin arrow that turns crimson and spins during a round. Only the look
is shared; the controls and panels are still this game's own. The full studio HUD is Svelte 5 and runs through the
engine's state, so using it as-is means moving this game onto the SvelteKit engine.

**Music.** The base game plays Jessica's base song (`assets/audio/base_loop.mp3`), baked into a seamless 3:07.6 loop
by `art/tools/make_music_loop.py` (the song ends on a fade, so its tail is crossfaded into its opening on the beat)
and played from a decoded Web Audio buffer, so there is no gap at the loop point. It sits under the reel and win
sounds and dips under big wins. The bonus rounds play her bonus song (`assets/audio/bonus_loop.mp3`, a 47.4 s loop
made with `make_music_loop.py --bonus`; the last 4 s of the file are left out because the loop point sits in the
quieter break that best matches the opening). Base and bonus crossfade over 1.6 s when a bonus starts and ends. The
Big/Mega/Epic win screens, the bonus total screen (Big win or more) and the max win play her stinger
(`assets/audio/bigwin_stinger.mp3`, trimmed to 5.8 s and turned down 2.6 dB) once, with the music ducked under it;
with music off they keep the synth fanfare. If a song file can't load, the old step sequencer plays in its place.

**Sound effects.** Jessica's files, trimmed and levelled by `art/tools/make_sfx.py` into `assets/audio/sfx/` (mono,
80 kb/s, 140 KB in all), play a little under the music. Spin start, reel stop (pitched down slightly reel by reel),
Broadcast land (`scatter_radio`, a step higher for each one), anticipation, small win (`small_win_plucks`), Zombee
land and "a Zombee gets in" (`zombee_hit`), button click, the win count-up (`loud_quick_buzzing`: big win and bonus
summary screens, the Bloom multiplier count and the Rescue count; it loops its middle on a long count and fades out
when the count ends), the bonus intro banner (`horror_ambient`, with the music dipped; a guess), every Wild landing
(`honey_drip_landing`: Swarm Breach wilds, Wax Spill and Sticky Wax seals) and the quick win tally in the bar
(`quick_win_tally`), the bonus trigger (`bonus_trigger_creepy`, 3 s: the round holds 2 s for its rise so the bonus
screen flashes on the slam, and the intro sting fades out whatever tail is left so the two don't stack) and the ding
when a count-up lands on its final total (`satisfying_ding`: big win and bonus summary plaques, Bloom and Rescue
counts, also when a double tap skips the count). Still synthesized: symbol win sounds, the bonus ladder rungs and
tier reveals (the ladder still uses the alarm) and the rest.
Any file that fails to load falls back to its synth sound.

None of the audio has been checked by ear in a browser.

**Checked in a real browser (Dec 16, 23:00):** headless Chromium at 1600x900 (an npm-packaged build; the playwright browser download is blocked here). A merged line in `css/game.css` from the 20:18 HUD commit left an `@media` block unclosed, so every rule after it was dropped: all the drawn bitmap lettering (win numbers, plaque titles, banners), the tier ladder and the Bonus Hunt slider styles. Fixed; the bonus total, max win, tier ladder and bonus menu were looked at in screenshots after the fix. Sound is still unchecked by ear.

**MAX Mutation checked in a real browser (Dec 17):** landscape 1600x900 and portrait 900x1600: the letters dropping in, zombees diving at each letter, held letters, a broken letter ending the round at 0, and the Hive Queen with the letters moved below her. Sound unchecked by ear.

**Sky only (Dec 17):** the far-off zombees on the base background sit in `.skylayer`, masked to the painted sky (`assets/img/sky_mask_land.webp` / `_port.webp`, cut by `art/tools/make_sky_mask.py`), so they no longer cross the canopy, the sign or the shop. Dec 29: a few of her clouds drift there again, dusk-tinted and very slow, and moths flutter over the lot (`clouds` and `flutter` in `js/scene.js`). Checked in Chromium, landscape and portrait.

**Title sign (Dec 17):** the "STUCK IN: THE GAS STATION" lettering on the logo's hanging plate is now bigger, light gold with a thick dark outline and a drop shadow (`js/logo.js`), so it reads on the rusty plate. In portrait the logo is 358px tall (was 318), the reels and win line moved down 40px and 22px to make room, and the title sits above the roaming zombee so it flies behind the sign instead of over the lettering. Checked in Chromium at 1600x900, 1080x1920 and a 390x844 phone, base and bonus.
