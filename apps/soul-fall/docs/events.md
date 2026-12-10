# Book event schema (front end contract)

Books: one `books_<mode>.jsonl.zst` per mode. Each line is one round. All amounts are integers ×100 (divide by 100 for the multiplier).

| Event | When | Notes |
|---|---|---|
| `reveal` | Initial board | |
| `cascade` | Each tumble step | Removed clusters, refills, win |
| `scatterLanding` | A scatter lands on a refill | `context`: `cascade` \| `feature`; optional `upgrade` block |
| `freegame_trigger` | Feature starts | Includes `tieBreak` for 5-scatter Pearly/River draw |
| `featureSpin` | Each free spin | |

Full field definitions for the Scatter events: [SCATTER_EVENTS.md](SCATTER_EVENTS.md). The other events are defined in `math/soul/run.py`.
