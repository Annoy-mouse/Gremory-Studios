# Rev 4 - late Scatters (new event: `scatterLanding`)

Scatters can now land on cascade refills (base game) and inside Soul Collect features.
Once landed a Scatter is fixed. Hard cap: 6 per round (opening ones included).

## scatterLanding, context "cascade"  (sent right AFTER that wave's `cascade` event)
{ "type":"scatterLanding", "context":"cascade", "cascadeIndex":0,
  "positions":[[r,c],...],            // the NEW Scatters (the cascade board already contains them)
  "scatterCount":3,                   // running total on the board
  "heavenScatterCount":1, "earthScatterCount":1, "hellScatterCount":1 }

The feature is decided when the cascade chain ends: `freegame_trigger` is sent as before,
with the FINAL scatterCount / Heaven / Hell split and `tieBreak`.

## scatterLanding, context "feature"  (sent right after that `featureSpin`)
{ "type":"scatterLanding", "context":"feature", "spin":2,
  "positions":[[r,c]], "scatterCount":4, "heavenScatterCount":..,"earthScatterCount":..,"hellScatterCount":..,
  "upgrade": null | {
      "from":"SOUL_COLLECT_3", "to":"SOUL_COLLECT_4", "tieBreak":false,
      "addedSpins":2, "remainingSpins":6,
      "fullGrid":false, "openedPositions":[[r,c],...],   // Pearly Gates: Heaven's cells, River Styx: Hell's, Six to Heaven: the rest of the grid
      "unlockedPositions":30 } }

Ladder: 3->4 (+2 spins, same grid), 4->5 (Pearly Gates +2 / River Styx +1; 3+ Heaven/Hell rule,
otherwise 40/60 tie-break; Pearly Gates opens Heaven, River Styx opens Hell), 5->6 (Six to Heaven, +1 from Pearly / +2 from River, full 98-cell grid: the only feature that opens the 7th column; every trigger and upgrade event carries `columns`, 7 here and 6 everywhere else).
Spins added: 3->4 +2, 4->Pearly Gates +2, 4->River Styx +1, Pearly Gates->6 +1, River Styx->6 +2. Held souls stay. The landed Scatter occupies its cell.
Six to Heaven and Eternal Soul Collect never receive landings (6 is the cap; Eternal is fixed).
Buy modes: no late landings in the base cascade (the purchase is fixed); in-feature upgrades still apply
except Eternal.

Books: `freegame_trigger` always describes the feature that TRIGGERED. Criteria (and optimizer fences) use
that triggered feature, so an upgraded round pays more than its fence's typical win.
