"""
SOUL FALL - sort each buy's books into payout bands (run after the books, before the optimizer)
=====================================================================================================
The optimizer only lets a fence pick books by their force-record search keys. To give the buys a
shape (how often a buy pays back its price, what a typical buy returns), every book of a buy is
tagged with a "band" key by its payout as a share of the buy's price, using the bands in
game_optimization.BUY_TARGETS. game_optimization.buy_mode then gives each band its own fence with
its own hit rate, so those shares are hit exactly.

Reads  library/lookup_tables/lookUpTable_<mode>.csv  (book id -> payout, from the simulation)
Writes library/forces/force_record_<mode>.json       (same books, split by band; safe to re-run)

    python band_buys.py            # every buy in BUY_TARGETS and every card in CARD_TARGETS
"""
import csv
import json
import os

from game_optimization import BUY_TARGETS, CARD_TARGETS, band_of

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.join(HERE, "library")


def band_mode(mode, criterion, target):
    payout = {}
    with open(os.path.join(LIB, "lookup_tables", f"lookUpTable_{mode}.csv"), newline="") as f:
        for row in csv.reader(f):
            payout[int(row[0])] = int(row[2]) / 100.0          # x bet
    path = os.path.join(LIB, "forces", f"force_record_{mode}.json")
    with open(path) as f:
        records = json.load(f)

    kept, books = [], []
    for entry in records:
        keys = {s["name"]: s["value"] for s in entry["search"]}
        if keys.get("criterion") == criterion:
            books.extend(entry["bookIds"])             # re-banded below (re-running is safe)
        else:
            kept.append(entry)

    by_band = {}
    for book in books:
        by_band.setdefault(band_of(payout[book] / target["cost"], target), []).append(book)
    for name, ids in sorted(by_band.items()):
        kept.append({"search": [{"name": "criterion", "value": criterion},
                                {"name": "band", "value": name}],
                     "timesTriggered": len(ids), "bookIds": sorted(ids)})
    with open(path, "w") as f:
        json.dump(kept, f)
    total = len(books)
    print(f"{mode}: " + ", ".join(f"{n} {len(by_band.get(n, []))/total*100:.1f}% of books"
                                  for n in target["bands"]))


def main():
    for mode, target in BUY_TARGETS.items():
        band_mode(mode, target["criterion"], target)
    for card, target in CARD_TARGETS.items():          # Soul's Choice feature cards
        band_mode("souls_choice", card, target)


if __name__ == "__main__":
    main()
