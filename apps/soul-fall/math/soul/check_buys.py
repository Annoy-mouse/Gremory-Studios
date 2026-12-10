"""
SOUL FALL - check the optimised buys against BUY_TARGETS (run after the optimizer)
=======================================================================================
Reads library/publish_files/lookUpTable_<mode>_0.csv and checks, for every feature buy:
  * RTP 96.4%
  * pays back its price on 20-30% of buys
  * a typical (median) buy returns 40-60% of its price
  * the max win is at most 100,000x
and, for each Soul's Choice tier, RTP 96.4% and its card odds (30/30/30/10).
Exit code 1 if any buy misses a target.

    python check_buys.py
"""
import csv
import os
import sys

from game_optimization import BUY_TARGETS, CHOICE_ODDS, WINCAP
from modes import MODE_COST

HERE = os.path.dirname(os.path.abspath(__file__))
PUBLISH = os.path.join(HERE, "library", "publish_files")
COST = {m: MODE_COST[m] for m in BUY_TARGETS}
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
        if abs(s["rtp"] - 0.964) > 0.0005:
            problems.append(f"RTP {s['rtp']*100:.3f}%")
        pb, ty = PAYS_BACK, TYPICAL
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
    failed |= check_choice()
    sys.exit(1 if failed else 0)


def check_choice():
    """Each Soul's Choice tier: RTP, and every card drawn at its odds."""
    import json
    from run import choice_criterion
    failed = False
    for mode, odds in CHOICE_ODDS.items():
        cost = MODE_COST[mode]
        with open(os.path.join(PUBLISH, f"lookUpTable_{mode}_0.csv"), newline="") as f:
            rows = {int(r[0]): (int(r[1]), int(r[2]) / 100.0) for r in csv.reader(f)}
        total = sum(w for w, _ in rows.values())
        rtp = sum(w * p for w, p in rows.values()) / total / cost
        with open(os.path.join(HERE, "library", "forces", f"force_record_{mode}.json")) as f:
            force = json.load(f)
        share = {}
        for e in force:
            keys = {s["name"]: s["value"] for s in e["search"]}
            if "criterion" in keys:
                share[keys["criterion"]] = share.get(keys["criterion"], 0) + sum(
                    rows[i][0] for i in e["bookIds"] if i in rows) / total
        problems = []
        if abs(rtp - 0.964) > 0.0005:
            problems.append(f"RTP {rtp*100:.3f}%")
        parts = []
        for card, p in odds.items():
            got = share.get(choice_criterion(mode, card), 0.0)
            if card == "six_to_heaven":
                got += share.get(choice_criterion(mode, "wincap"), 0.0)
            parts.append(f"{card} {got*100:.1f}%")
            if abs(got - p) > 0.002:
                problems.append(f"{card} drawn {got*100:.2f}% (target {p*100:.0f}%)")
        line = f"{mode:22s} RTP {rtp*100:.2f}%  " + "  ".join(parts)
        print(("FAIL " if problems else "ok   ") + line + ("  <- " + "; ".join(problems) if problems else ""))
        failed |= bool(problems)
    return failed


if __name__ == "__main__":
    main()
