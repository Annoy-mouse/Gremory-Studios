# Zombee: Stuck In: The Gas Station (`stuck_in_gas`)

The game's full name is **Zombee: Stuck In: The Gas Station**, used for the listing, the game config and the rules; the logo shows *Stuck In: The Gas Station* under Zombee (renamed 16 Dec 2026). The folder, game ID `stuck_in_gas` and branch keep the old name.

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
| `base` | Base | 1x | 96.30% | 15,000x |
| `bonus_hunt_5` | Bonus Hunt 5x (slider) | 2.7x | 96.30% | 15,000x |
| `bonus_hunt_10` | Bonus Hunt 10x (slider) | 4.7x | 96.30% | 15,000x |
| `bonus_hunt_20` | Bonus Hunt 20x (slider) | 8.8x | 96.30% | 15,000x |
| `bonus_hunt_40` | Bonus Hunt 40x (slider) | 17x | 96.30% | 15,000x |
| `get_bonus` | Get Bonus | 100x | 96.30% | 15,000x |
| `day_4_start` | Day 4 Start | 125x | 96.30% | 15,000x |
| `beekeeper_bonus` | Beekeeper Bonus | 250x | 96.30% | 15,000x |
| `bloom_season` | Bloom Season | 500x | 96.30% | 15,000x |
| `last_stand` | Last Stand (max-win bonus) | 1000x | 96.30% | 15,000x |
| `max_mutation` | MAX Mutation (all or nothing) | 1000x | 96.30% | 15,000x |
| `swarm_spin` | Swarm Spin | 20x | 96.30% | 15,000x |

The four Bonus Hunt modes are one slider in the bonus menu: normal spins with the bonus 5, 10, 20 or 40 times as likely (about 1 in 61, 31, 15 or 8 spins), on until the player switches it off. They are `feature: true` modes (not buys), like Fun-Guy's Bonus Hunt.

The mode ids are the names players see in the bonus menu, rules and replay window, as Stake asks. They were renamed on Dec 16 from bonus/day4/shield/bloom/maxwin/breach without rerunning the math: if your `library/` was built before then, run `python3 games/stuck_in_gas/rename_modes.py` from the math SDK once. It renames the files and the names in index.json and the configs, and prints the SHA-256 of every book and lookup table to show they are unchanged.

MAX Mutation (Dec 16) is all or nothing: the swarm attacks the M, A and X; if all three hold the Zombee mutates into the Hive Queen and the round pays 15,000x, otherwise it pays nothing. It wins about 1 in 15.6 (6.42%), which is 96.30%.

MAX Mutation fails 2 of the SDK's 6 risk-check groups (tail liability: 96.3% of its return comes from 10,000x+ wins, limit 80%; big win frequency: 6.42% of rounds reach 5,000x and 10,000x, limits 5% and 1%). That does not block submission, but it lowers the game's max base bet template from $500 to **$250**. Jessica accepted this on Dec 16 to keep the mode.

## Layout

- `math/stuck_in_gas/`: the Math SDK game (config, gamestate, events, reels, weighting, report). Setup and run commands: `docs/03-math-report.md` §3.9. Generated `library/` is gitignored.
- Game config for the front end: `soul/games/stuck-in-gas-station.json` → `node soul/cli.mjs build stuck-in-gas-station`. The SvelteKit app doesn't exist yet; create it on a `game/stuck-in-gas-station` branch before `--install`. Until then the playable game is the standalone page in `web/`.
