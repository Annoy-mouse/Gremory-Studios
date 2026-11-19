"""
SOUL COLLECTOR - check the optimised buys against BUY_TARGETS (run after the optimizer)
=======================================================================================
Reads library/publish_files/lookUpTable_<mode>_0.csv and checks, for every feature buy:
  * RTP 96.3%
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
COST = {"soul_collect_3": 30.0, "soul_collect_4": 100.0, "souls_choice": 200.0,
        "eternal_soul_collect": 500.0}
PAYS_BACK = (0.20, 0.30)
TYPICAL = (0.40, 0.60)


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
        if abs(s["rtp"] - 0.963) > 0.0005:
            problems.append(f"RTP {s['rtp']*100:.3f}%")
        if not PAYS_BACK[0] <= s["pays_back"] <= PAYS_BACK[1]:
            problems.append(f"pays back {s['pays_back']*100:.1f}% (target 20-30%)")
        if not TYPICAL[0] <= s["typical"] <= TYPICAL[1]:
            problems.append(f"typical buy {s['typical']*100:.0f}% of its price (target 40-60%)")
        if s["max_win"] > WINCAP:
            problems.append(f"max win {s['max_win']:.0f}x")
        line = (f"{mode:22s} RTP {s['rtp']*100:.2f}%  pays back {s['pays_back']*100:.1f}%  "
                f"typical {s['typical']*100:.0f}% of price  max {s['max_win']:,.0f}x")
        print(("FAIL " if problems else "ok   ") + line + ("  <- " + "; ".join(problems) if problems else ""))
        failed |= bool(problems)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
