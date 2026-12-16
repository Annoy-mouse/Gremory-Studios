# Book event schema (front end contract)

Books: one `books_<mode>.jsonl.zst` per mode. Each line is one round. All amounts are integers ×100 (divide by 100 for the multiplier).

| Event | When | Notes |
|---|---|---|
| `reveal` | Initial board | |
| `cascade` | Each tumble step | Removed clusters, refills, win |
| `scatterLanding` | A scatter lands on a refill | `context`: `cascade` \| `feature`; optional `upgrade` block |
| `freegame_trigger` | Feature starts | Includes `tieBreak` for 5-scatter Pearly/River draw |
| `featureSpin` | Each free spin | |
| `soulFall` | Rev 7, base game: after `reveal`, before the first win | A soul falls down `column` along `path` to `stopRow`. `outcome` `mercy` (stops in Heaven): the column's royals become `upgradeTo`; `claim` (falls into Hell): the column's Hell cells become `W<multiplier>`. `positions`: the changed cells; `board`: the board after. Also shown on some dead spins (a tease: nothing wins) |
| `scales` | Rev 7, base game: once a spin, after the `cascade` in which one side reached 3 wins | `side` `heaven` \| `hell`, the wins per side (`heaven`, `hell`), `cascadeIndex`. `effect` `blessing`: x2 wilds at `positions`; `burning`: the royals at `removed` burn away and new symbols fall in. `board`: the board after |
| `rift` | Rev 7, base game: after `reveal` | The Earth row (`row`) tears open: each of its symbols is copied into the open cells above and below it (`positions`). `board`: the board after |

Full field definitions for the Scatter events: [SCATTER_EVENTS.md](SCATTER_EVENTS.md). The other events are defined in `math/soul/run.py`; the revision 7 moments are described in [math/PLAN-rev7.md](../math/PLAN-rev7.md).
