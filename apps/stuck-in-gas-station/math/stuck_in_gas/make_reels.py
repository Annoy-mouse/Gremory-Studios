"""Writes the reel strips in reels/ from the counts below. Run it after changing a count.

Strips are built from fixed symbol counts and shuffled with a fixed seed, so the CSVs are reproducible.
Rules enforced while shuffling:
  - Scatters (S) on one reel are at least 4 stops apart, so a reel never shows two at once (4 rows),
    except in BRT (below): there reel 3 carries one extra Scatter two stops after another (the "pair").

BRT is BR0 plus that pair. It is only used to draw the board of a spin that triggers the bonus (Scatter
tiers, Dec 16): it lets 6 Scatters land. Normal base spins and the trigger chance use BR0.
  - Swarm (Z) never stacks more than 2 high, so one reel shows at most 2 Swarm.

    python make_reels.py          (from this folder or the SDK root)
"""

import os
import random

HERE = os.path.dirname(os.path.abspath(__file__))
ROWS = 4
PAYING = ["H1", "H2", "H3", "H4", "L1", "L2", "L3", "L4"]

# Weights for the paying symbols, per strip family (filled up to the strip length after the specials).
BASE_WEIGHTS = {"H1": 5, "H2": 6, "H3": 7, "H4": 8, "L1": 12, "L2": 13, "L3": 14, "L4": 15}
FREE_WEIGHTS = {"H1": 6, "H2": 7, "H3": 8, "H4": 9, "L1": 12, "L2": 12, "L3": 13, "L4": 13}
WCAP_WEIGHTS = {"H1": 10, "H2": 4, "H3": 3, "H4": 3, "L1": 2, "L2": 2, "L3": 2, "L4": 2}

# Base strip length (Dec 16: 108 -> 112, so the trigger is a little rarer now that 4-6 Scatters open
# bigger bonuses).
BASE_LEN = int(os.environ.get('BASE_LEN', 112))

# Beeswax Wilds per free-spin reel. Sticky Wax (Dec 16) makes each one worth more, so fewer land.
FREE_W = 1

# Per reel: (length, {special: count})
STRIPS = {
    # Base game. 2 Scatters per reel. Trigger chance is in weights.py (exact from these strips).
    "BR0": [
        (BASE_LEN, {"S": 2, "W": 2, "F": 2}),
        (BASE_LEN, {"S": 2, "W": 1, "F": 2}),
        (BASE_LEN, {"S": 2, "W": 1, "F": 2}),
        (BASE_LEN, {"S": 2, "W": 1, "F": 2}),
        (BASE_LEN, {"S": 2, "W": 2, "F": 2}),
    ],
    # Survive the Week, Days 1-3: the horde is thin.
    "FR_EARLY": [
        (80, {"W": FREE_W, "Z": 2, "F": 2}),
        (80, {"W": FREE_W, "Z": 2, "F": 2}),
        (80, {"W": FREE_W, "Z": 2, "F": 2}),
        (80, {"W": FREE_W, "Z": 2, "F": 2}),
        (80, {"W": FREE_W, "Z": 2, "F": 2}),
    ],
    # Days 4-5: more of them.
    "FR_MID": [
        (80, {"W": FREE_W, "Z": 3, "F": 2}),
        (80, {"W": FREE_W, "Z": 3, "F": 2}),
        (80, {"W": FREE_W, "Z": 3, "F": 2}),
        (80, {"W": FREE_W, "Z": 3, "F": 2}),
        (80, {"W": FREE_W, "Z": 3, "F": 2}),
    ],
    # Days 6-7: the horde is at the glass.
    "FR_LATE": [
        (80, {"W": FREE_W, "Z": 4, "F": 2}),
        (80, {"W": FREE_W, "Z": 4, "F": 2}),
        (80, {"W": FREE_W, "Z": 4, "F": 2}),
        (80, {"W": FREE_W, "Z": 4, "F": 2}),
        (80, {"W": FREE_W, "Z": 4, "F": 2}),
    ],
    # Max-win books only (the "wincap" distribution): the same symbols, no Horde, heavy Barricades.
    "FRWCAP": [
        (40, {"W": 8, "F": 4}),
        (40, {"W": 6, "F": 4}),
        (40, {"W": 6, "F": 4}),
        (40, {"W": 6, "F": 4}),
        (40, {"W": 8, "F": 4}),
    ],
}

FAMILY_WEIGHTS = {"BR0": BASE_WEIGHTS, "FRWCAP": WCAP_WEIGHTS}


def counts_for(length, specials, weights):
    """Fixed specials, then paying symbols in proportion to weights (largest remainder)."""
    rest = length - sum(specials.values())
    total = sum(weights.values())
    exact = {s: rest * w / total for s, w in weights.items()}
    counts = {s: int(v) for s, v in exact.items()}
    short = rest - sum(counts.values())
    for s in sorted(exact, key=lambda s: -(exact[s] - counts[s]))[:short]:
        counts[s] += 1
    counts.update(specials)
    assert sum(counts.values()) == length
    return counts


def ok(strip):
    n = len(strip)
    for i, s in enumerate(strip):
        if s == "S" and any(strip[(i + k) % n] == "S" for k in range(1, ROWS)):
            return False
        if s == "Z" and all(strip[(i + k) % n] == "Z" for k in range(1, 3)):
            return False
    return True


def build(name, reel, length, specials, weights):
    rng = random.Random(f"{name}-{reel}")
    pool = [s for s, c in counts_for(length, specials, weights).items() for _ in range(c)]
    for _ in range(10000):
        rng.shuffle(pool)
        if ok(pool):
            return list(pool)
    raise RuntimeError(f"could not place symbols on {name} reel {reel}")


def with_pair(strip):
    """A copy with the paying symbol two stops after one Scatter turned into a Scatter (no third one near)."""
    strip, n = list(strip), len(strip)
    for i in range(n):
        j = (i + 2) % n
        near = [strip[(j + k) % n] == "S" for k in range(-3, 4) if (j + k) % n not in (i, j)]
        if strip[i] == "S" and strip[j] in PAYING and not any(near):
            strip[j] = "S"
            return strip
    raise RuntimeError("no room for the Scatter pair")


def main():
    os.makedirs(os.path.join(HERE, "reels"), exist_ok=True)
    for name, reels in STRIPS.items():
        weights = FAMILY_WEIGHTS.get(name, FREE_WEIGHTS)
        strips = [build(name, r, length, specials, weights) for r, (length, specials) in enumerate(reels)]
        write(name, strips)
        if name == "BR0":
            write("BRT", [with_pair(s) if r == 2 else s for r, s in enumerate(strips)])


def write(name, strips):
    if True:
        rows = max(len(s) for s in strips)
        # The SDK reads one CSV row per stop; strips of one set must be the same length.
        assert all(len(s) == rows for s in strips), name
        with open(os.path.join(HERE, "reels", f"{name}.csv"), "w", encoding="utf-8") as f:
            for i in range(rows):
                f.write(",".join(s[i] for s in strips) + "\n")
        print(f"reels/{name}.csv  {len(strips)} reels x {rows} stops")


if __name__ == "__main__":
    main()
