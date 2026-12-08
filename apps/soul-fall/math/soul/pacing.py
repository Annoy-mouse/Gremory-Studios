"""
Pacing report from the OPTIMIZED lookup tables (and the base books).

    python games\\soul\\pacing.py

Shows, per mode, how often each win size is hit, the hit rate, and (base mode)
how many dead spins are teases (exactly 2 Scatters on the board).
"""
import csv, io, json, os
try:
    import zstandard
except ImportError:                                    # pragma: no cover
    zstandard = None

BASE = os.path.join("games", "soul", "library", "publish_files")
COST = {"base": 1, "soul_collect_3": 20, "soul_collect_4": 80,
        "souls_choice": 100, "eternal_soul_collect": 500,
        "bonus_enhancer_3": 2, "bonus_enhancer_5": 3}
EDGES = [0.0, 1.0, 2.0, 5.0, 20.0, 100.0, 1000.0, float("inf")]
NAMES = ["under 1x", "1x - 2x", "2x - 5x", "5x - 20x", "20x - 100x",
         "100x - 1,000x", "1,000x and up"]


def load(mode):
    rows = []
    with open(os.path.join(BASE, "lookUpTable_%s_0.csv" % mode)) as f:
        for r in csv.reader(f):
            rows.append((int(r[0]), int(r[1]), int(r[2]) / 100.0))
    return rows


def one_in(p):
    return "never" if p <= 0 else "1 in %s" % format(round(1 / p, 1 if 1 / p < 100 else 0), ",")


def table(mode):
    rows = load(mode)
    tot = sum(w for _, w, _ in rows)
    cost = COST[mode]
    # pay as a multiple of what the player PAID (the bet, or the buy price)
    print("\n=== %s (%s) ===" % (mode, "x the bet" if cost == 1 else "x the %dx buy price" % cost))
    hit = sum(w for _, w, x in rows if x > 0) / tot
    print("hit rate %.2f%%  (%s)" % (hit * 100, one_in(hit)))
    print("  %-18s %9s  %s" % ("win size", "share", "how often"))
    p0 = sum(w for _, w, x in rows if x == 0) / tot
    print("  %-18s %8.3f%%  %s" % ("0x (no win)", p0 * 100, one_in(p0)))
    for k, name in enumerate(NAMES):
        lo, hi = EDGES[k], EDGES[k + 1]
        p = sum(w for _, w, x in rows if x > 0 and lo <= x / cost < hi) / tot
        print("  %-18s %8.3f%%  %s" % (name, p * 100, one_in(p)))
    return rows, tot


for m in COST:
    table(m)

# dead spins that are scatter teases (base books carry the scatter positions)
if zstandard is not None:
    rows = {i: (w, x) for i, w, x in load("base")}
    tot0 = two = 0
    path = os.path.join(BASE, "books_base.jsonl.zst")
    with open(path, "rb") as fh:
        for line in io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(fh), encoding="utf-8"):
            b = json.loads(line)
            w, x = rows[b["id"]]
            if x == 0:
                tot0 += w
                reveal = next(e for e in b["events"] if e["type"] == "reveal")
                if len(reveal.get("scatterPositions", [])) == 2:
                    two += w
    print("\nDead spins that show exactly 2 Scatters: %.1f%% of all dead spins" % (100.0 * two / tot0))
