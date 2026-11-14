# Book event schema (front end contract)

Books: one `books_<mode>.jsonl.zst` per mode. Each line is one round. All amounts are integers ×100 (divide by 100 for the multiplier).

| Event | When | Notes |
|---|---|---|
| `reveal` | Initial board | |
| `cascade` | Each tumble step | Removed clusters, refills, win |
| `scatterLanding` | A scatter lands on a refill | `context`: `cascade` \| `feature`; optional `upgrade` block |
| `freegame_trigger` | Feature starts | Includes `tieBreak` for 5-scatter Pearly/River draw |
| `featureSpin` | Each free spin | |

Full field definitions: `SCATTER_EVENTS_REV4.md` from `soul_rev4.zip` (copy into this folder).
