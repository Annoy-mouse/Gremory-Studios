# 6. Future titles: the Stuck In series

The TikTok format works because each part is a new place with the same rules: "Day 1. You're stuck in a ___." The series does the same. Each episode is **its own separate game**, with its own Engine submission, math version, art, sound, name and tile, released one after another like new parts.

## What carries over, and what must not

Engine is strict about reuse. The FAQ lists "a reskin, or the same assets or math reused across games or studios" as grounds to lock an approval thread for 7 days up to permanently, and "the game must change significantly before it's resubmitted". So the series shares **code and a format**, never assets or a copied math file:

| Shared across episodes (fine) | New in every episode (required) |
|---|---|
| The front-end engine: book-event handlers, Day counter, Swarm meter, Knock and Overrun scene framework, buy menu, replay, social strings framework | Every image, animation, Spine rig, sound and music track |
| The math *codebase* (gamestate, weights, report, checks) | A **different math model**: grid or win type, its own symbol set and pays, a new signature mechanic, its own day rules, its own bet modes |
| The narration format ("Day 1. You're stuck in…") and the Survive-the-Week bonus *idea* | A new threat, a new Day 4 event, a new finale, new modes and names |
| soul templates and validation | A new soul game file, `gameID`, app and branch (`game/stuck-in-<place>`) |

The Gas Station already isn't the first anything: it's Gremory's own engine. Later episodes should each look and play noticeably differently, as reviewers judge originality and "depth of gameplay".

## Episode plan

| # | Title | Threat | Grid / pays | Signature mechanic | Day 4 event | Finale |
|---|---|---|---|---|---|---|
| 1 | **Zombee** (Stuck In: The Gas Station) | Zombees | 5x4, 20 lines | Expanding Beeswax Wilds, Blighted Bloom multipliers, Swarm Breach | Knock at the Door | Rescue helicopter (x2) |
| 2 | **Stuck In: The Airport Hotel** | Sleepwalkers (guests who won't wake up) | 6x5 ways | Floors: the board grows a row each day survived (5 → 8 rows) | Room service cart left in the hall | Shuttle bus to the runway |
| 3 | **Stuck In: The Shopping Mall** | Mannequins that move when you're not looking | 7x7 cluster, cascading | "Freeze" cells: a mannequin that lands is locked until a cluster explodes next to it | The PA system turns on | Escape through the parking garage |
| 4 | **Stuck In: The Supermarket** | Fog rolling through the aisles | 5x5 lines with stacked aisles | Shelf collect: grocery symbols fill a shopping list; a full list awards a "Supply Run" respin | The freezer door opens | Truck through the loading dock |
| 5 | **Stuck In: The Suburban House** | Something in the walls | 6x4 ways | Rooms: each day moves to a new room with its own reel set and modifier | Doorbell camera shows a stranger | Neighbours' basement bunker |

Each threat stays non-gory, comic-book and adult-only, with no recognisable film, show or game references. Fog, mannequins and sleepwalkers are generic folklore, not franchise imagery. Each title gets its own trademark and Stake name search before production (FAQ: names must not be confusingly similar to an existing Stake game).

## Release rhythm and placement

- Engine: a publisher with no live games can have one game in approval; after the first goes live, up to five (FAQ).
- New Releases takes one game per team per week (the first release of the release week), so space episodes at least a week apart, and ideally 6–8 weeks for the TikTok "next part" rhythm.
- Every episode ends its bonus summary with a "Next time: Stuck In…" teaser card, without dates (release dates can't be scheduled or promised).
- Players can follow the studio on Stake; followers are emailed on every launch.
- Math can't change after release and names are fixed once live, so lock both before each episode ships.
