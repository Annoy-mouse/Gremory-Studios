# Stuck In: The Gas Station (`stuck_in_gas`)

Original 5×4, 20-line slot for Engine. Zombee outbreak, gas station at night, "Survive the Week" day-by-day bonus. Gremory Studios.

## Package

| # | Deliverable | File |
|---|---|---|
| 1 | Concept, art direction, sound, win tiers, bonus buy features, Overrun | `docs/01-concept.md` |
| 2 | Player rules and paytable, RTP and max win per mode | `docs/02-rules-and-paytable.md` |
| 3 | Math model and simulation report | `docs/03-math-report.md` (full tables: `math/stuck_in_gas/library/report.md`) |
| 4 | Front-end plan (Web SDK) | `docs/04-front-end-plan.md` |
| 5 | stake.us social mode | `docs/05-social-mode.md` |
| 6 | Future titles | `docs/06-future-titles.md` |
| 7 | Approval self-check, risks, promo blurb | `docs/07-approval-self-check.md` |
| – | Artist handoff | `READMEART.md` |
| – | Playable front end (standalone page) | `web/` (see `web/README.md`) |
| – | Keyed art masters | `art/png/` (script `art/tools/key_art.py`) |

## Modes

| Mode | Name | Cost | RTP | Max win |
|---|---|---|---|---|
| `base` | Base game | 1x | 96.30% | 5,000x |
| `bonus` | Get Bonus | 100x | 96.30% | 5,000x |
| `day4` | Day 4 Start | 109x | 96.30% | 5,000x |
| `shield` | Beekeeper Bonus | 202x | 96.30% | 5,000x |
| `bloom` | Bloom Season | 230x | 96.30% | 5,000x |
| `breach` | Swarm Spin | 12.5x | 96.30% | 5,000x |

## Layout

- `math/stuck_in_gas/`: the Math SDK game (config, gamestate, events, reels, weighting, report). Setup and run commands: `docs/03-math-report.md` §3.9. Generated `library/` is gitignored.
- Game config for the front end: `soul/games/stuck-in-gas-station.json` → `node soul/cli.mjs build stuck-in-gas-station`. The SvelteKit app doesn't exist yet; create it on a `game/stuck-in-gas-station` branch before `--install`. Until then the playable game is the standalone page in `web/`.
