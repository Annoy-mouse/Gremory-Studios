# Zombee (Stuck In: The Gas Station): playable front end

A standalone page: open `index.html` from any static web server (it uses ES modules and `fetch`, so `file://` won't work).

```sh
cd apps/stuck-in-gas-station/web && python3 -m http.server 8080   # then http://localhost:8080/
```

## Modes (chosen from the URL)

| URL | Mode |
|---|---|
| `?sessionID=…&rgs_url=…&lang=…&currency=…` | Real play against the Stake RGS (`/wallet/authenticate`, `/wallet/play`, `/wallet/end-round` only when the round pays, `/wallet/balance`) |
| `?replay=true&rgs_url=…&game=…&version=…&mode=…&event=…&amount=…` | Replay of one real Stake round (`/bet/replay/…`), with PLAY / PLAY AGAIN |
| no session | Demo: rounds drawn by weight from `demo/<mode>.json.gz`, a stratified sample of the real published books; 10,000.00 demo balance kept in the browser |
| `&social=true` | stake.us wording (no restricted words), GC/SC with no "$" |
| `&test=1` | exposes `window.__sitgsTest` for the headless test |

## Files

- `js/main.js` app controller, costs (`COSTS` must match the math's `index.json`), paytable, boot, layout fit
- `js/net.js` RGS, replay and demo clients
- `js/play.js` one handler per book event (the round's animation script)
- `js/board.js` reels, seals (Wild, Wax Spill, Sticky Wax), lines
- `js/ui.js` HUD, buy menu, autoplay, menu, rules
- `js/fx.js` particles, banners, bee, shake
- `js/audio.js` synthesized sound (Web Audio, no files), one sound per paying symbol
- `js/music.js` synthesized base and bonus music loops (placeholder-grade), Music on/off in the menu
- `js/burst.js` coin and ooze bursts on the win screens (canvas)
- `js/scene.js` moving scenery over the backgrounds (lights, neon sign, ooze, clouds, distant zombees, dust, lantern, swinging bulb)
- `js/logo.js` SVG title logo, a placeholder until the hand-lettered logo replaces it
- `js/text.js` normal and social-mode strings
- `assets/img/*.webp` keyed art (masters in `../art/png/`), `assets/fonts/Bangers.ttf` (SIL OFL, `OFL.txt`)
- `demo/*.json.gz` demo rounds, rebuilt with `math/stuck_in_gas/make_demo_books.py` after every math run

## Testing

`../tools/fe-headless-test.mjs` loads the page in jsdom and plays every demo round through the real handlers, checking that the total shown equals the book's payout. It does not test how the page looks; check that in a real browser on desktop and phone.
