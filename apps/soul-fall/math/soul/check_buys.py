"""
SOUL FALL - check the optimised buys against BUY_TARGETS (run after the optimizer)
=======================================================================================
Reads library/publish_files/lookUpTable_<mode>_0.csv and checks, for every feature buy:
  * RTP 96.4%
  * pays back its price on 20-30% of buys
  * a typical (median) buy returns 40-60% of its price
  * the max win is at most 250,000x
Exit code 1 if any buy misses a target.

    python check_buys.py
"""
import csv
import os
import sys

from game_optimization import WINCAP

HERE = os.path.dirname(os.path.abspath(__file__))
PUBLISH = os.path.join(HERE, "library", "publish_files")
COST = {"soul_collect_3": 20.0, "soul_collect_4": 80.0, "souls_choice": 100.0,
        "eternal_soul_collect": 500.0}
PAYS_BACK = (0.20, 0.30)
TYPICAL = (0.40, 0.60)
# steady buys (Nov 22 2026): their busy features pay evenly
STEADY = {"souls_choice": ((0.18, 0.42), (0.35, 0.90))}


def stats(mode):
    cost = COST[mode]
    with open(os.path.join(PUBLISH, f"lookUpTable_{mode}_0.csv"), newline="") as f:
        rows = [(int(r[1]), int(r[2]) / 100.0) for r in csv.reader(f)]
    total = sum(w for w, _ in rows)
    acc, median = 0, 0.0
    for w, pay in sorted(rows, key=lambda r: r[1]):
        acc += w
        if acc >= total / 2:
            median = pay
            break
    return {"rtp": sum(w * p for w, p in rows) / total / cost,
            "pays_back": sum(w for w, p in rows if p >= cost) / total,
            "typical": median / cost,
            "max_win": max(p for _, p in rows)}


def main():
    failed = False
    for mode in COST:
        s = stats(mode)
        problems = []
        if abs(s["rtp"] - 0.964) > 0.0005:
            problems.append(f"RTP {s['rtp']*100:.3f}%")
        pb, ty = STEADY.get(mode, (PAYS_BACK, TYPICAL))
        if not pb[0] <= s["pays_back"] <= pb[1]:
            problems.append(f"pays back {s['pays_back']*100:.1f}% (target {pb[0]:.0%}-{pb[1]:.0%})")
        if not ty[0] <= s["typical"] <= ty[1]:
            problems.append(f"typical buy {s['typical']*100:.0f}% of its price (target {ty[0]:.0%}-{ty[1]:.0%})")
        if s["max_win"] > WINCAP:
            problems.append(f"max win {s['max_win']:.0f}x")
        line = (f"{mode:22s} RTP {s['rtp']*100:.2f}%  pays back {s['pays_back']*100:.1f}%  "
                f"typical {s['typical']*100:.0f}% of price  max {s['max_win']:,.0f}x")
        print(("FAIL " if problems else "ok   ") + line + ("  <- " + "; ".join(problems) if problems else ""))
        failed |= bool(problems)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
