"""Weighted statistics for every mode, read from the PUBLISHED files (index.json, lookup tables, books).

    PYTHONPATH=. python games/stuck_in_gas/report.py

Writes library/report.json and library/report.md. Everything is weighted by the published lookup table, so
it is what a player gets, not the raw simulation counts.
"""

import io
import json
import math
import os
from collections import Counter, defaultdict

import zstandard

BANDS = [(0, 0), (0, 1), (1, 2), (2, 5), (5, 10), (10, 20), (20, 50), (50, 100), (100, 250), (250, 500), (500, 1000), (1000, 2500), (2500, 5000), (5000, 10000), (10000, 15000), (15000, 15000)]


def band_name(lo, hi):
    if lo == hi:
        return f"{lo:g}x"
    return f"{lo:g}x to under {hi:g}x"


def in_band(x, lo, hi):
    return x == lo if lo == hi else lo <= x < hi and not (lo == 0 and x == 0)


def read_books(path):
    with open(path, "rb") as f:
        reader = io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(f), encoding="utf-8")
        for line in reader:
            if line.strip():
                yield line


def summarize_book(line):
    """Only bonus and Breach books are parsed in full."""
    out = {"bonus": False, "breach": '"breach"' in line}
    if '"freeSpinTrigger"' not in line:
        return out
    book = json.loads(line)
    out["bonus"] = True
    survived, overrun, knock, rescue, shield_used, first_day = 0, None, None, False, 0, None
    bonus_win = 0
    for e in book["events"]:
        t = e["type"]
        if t == "dayStart" and first_day is None:
            first_day = e["day"]
        elif t == "daySurvived":
            survived = e["day"]
        elif t == "overrun":
            overrun = e["day"]
        elif t == "knock":
            knock = e["outcome"]
        elif t == "rescue":
            rescue = True
        elif t == "shieldUsed":
            shield_used += 1
        elif t == "freeSpinEnd":
            bonus_win = e["amount"] / 100
    out.update(first_day=first_day, survived=survived, overrun=overrun, knock=knock, rescue=rescue, shield_used=shield_used, bonus_win=bonus_win)
    return out


def mode_stats(publish, mode, cost, wincap):
    weights, pays = [], []
    for line in open(os.path.join(publish, f"lookUpTable_{mode}_0.csv")):
        _, w, p = line.strip().split(",")
        weights.append(int(w))
        pays.append(int(p) / 100)
    total = sum(weights)
    prob = [w / total for w in weights]
    mean = sum(q * x for q, x in zip(prob, pays))
    var = sum(q * (x - mean) ** 2 for q, x in zip(prob, pays))
    p_cap = sum(q for q, x in zip(prob, pays) if x >= wincap)
    s = {
        "mode": mode,
        "cost": cost,
        "books": len(pays),
        "distinct_payouts": len(set(pays)),
        "rtp": mean / cost,
        "hit_rate": sum(q for q, x in zip(prob, pays) if x > 0),
        "p_win_at_least_cost": sum(q for q, x in zip(prob, pays) if x >= cost),
        "std_dev": math.sqrt(var) / cost,
        "max_win": max(pays),
        "p_max_win": p_cap,
        "bands": {band_name(lo, hi): sum(q for q, x in zip(prob, pays) if in_band(x, lo, hi)) for lo, hi in BANDS},
    }
    # most likely single outcome (Engine: should not dominate)
    by_pay = defaultdict(float)
    for q, x in zip(prob, pays):
        by_pay[x] += q
    top = max(by_pay.items(), key=lambda kv: kv[1])
    s["most_likely_payout"] = {"payout": top[0], "probability": top[1]}

    # book-level features
    p_bonus = p_breach = 0.0
    bonus_w = 0.0
    bonus_pay = 0.0
    bonus_rows = []
    for q, x, line in zip(prob, pays, read_books(os.path.join(publish, f"books_{mode}.jsonl.zst"))):
        b = summarize_book(line)
        if b["breach"]:
            p_breach += q
        if b["bonus"]:
            p_bonus += q
            bonus_w += q
            bonus_pay += q * x
            bonus_rows.append((q, x, b))
    s["p_breach"] = p_breach
    if bonus_rows:
        s["p_bonus"] = p_bonus
        s["average_bonus_round_payout"] = bonus_pay / bonus_w
        first = min(b["first_day"] for _, _, b in bonus_rows)
        reached = {}
        survived = {}
        for d in range(first, 8):
            reached[d] = sum(q for q, _, b in bonus_rows if b["survived"] >= d - 1 or b["first_day"] == d) / bonus_w
            survived[d] = sum(q for q, _, b in bonus_rows if b["survived"] >= d) / bonus_w
        s["days_reached"] = reached
        s["days_survived"] = survived
        s["overrun_on_day"] = {d: sum(q for q, _, b in bonus_rows if b["overrun"] == d) / bonus_w for d in range(first, 8)}
        s["rescue_rate"] = sum(q for q, _, b in bonus_rows if b["rescue"]) / bonus_w
        s["average_payout_when_rescued"] = sum(q * x for q, x, b in bonus_rows if b["rescue"]) / max(sum(q for q, _, b in bonus_rows if b["rescue"]), 1e-300)
        k = Counter()
        kw = 0.0
        for q, _, b in bonus_rows:
            if b["knock"]:
                k[b["knock"]] += q
                kw += q
        s["knock"] = {o: v / kw for o, v in k.items()} if kw else {}
        s["shield_saves_per_bonus"] = sum(q * b["shield_used"] for q, _, b in bonus_rows) / bonus_w
    return s


def fmt_odds(p):
    return "never" if p <= 0 else f"1 in {1 / p:,.0f}" if p < 0.1 else f"{p:.2%}"


def to_markdown(stats):
    lines = ["# Simulation report: Zombee: Stuck In: The Gas Station", "", "Weighted by the published lookup tables. Generated by report.py.", ""]
    lines += ["| Mode | Cost | RTP | Hit rate | Std dev | Max win | Max win odds | Books |", "|---|---|---|---|---|---|---|---|"]
    for s in stats:
        lines.append(f"| {s['mode']} | {s['cost']:g}x | {s['rtp']:.4%} | {fmt_odds(s['hit_rate'])} | {s['std_dev']:.2f} | {s['max_win']:,.0f}x | {fmt_odds(s['p_max_win'])} | {s['books']:,} |")
    for s in stats:
        lines += ["", f"## {s['mode']}", ""]
        if s["mode"] in ("base", "swarm_spin") or s["mode"].startswith("bonus_hunt"):
            lines.append(f"- Bonus triggers: {fmt_odds(s.get('p_bonus', 0))} rounds; Swarm Breach: {fmt_odds(s['p_breach'])} rounds")
        lines.append(f"- Pays at least its cost: {s['p_win_at_least_cost']:.2%} of rounds; distinct payouts: {s['distinct_payouts']:,}; most likely payout {s['most_likely_payout']['payout']:g}x at {s['most_likely_payout']['probability']:.2%}")
        if "average_bonus_round_payout" in s:
            lines.append(f"- Average round payout when the bonus plays: {s['average_bonus_round_payout']:.2f}x; Rescue: {s['rescue_rate']:.2%} of bonuses (average {s['average_payout_when_rescued']:.1f}x)")
            lines.append("- Knock at the Door: " + ", ".join(f"{k} {v:.1%}" for k, v in sorted(s["knock"].items())))
            lines += ["", "| Day | Reached | Survived | Overrun on this day |", "|---|---|---|---|"]
            for d in s["days_reached"]:
                lines.append(f"| {d} | {s['days_reached'][d]:.2%} | {s['days_survived'][d]:.2%} | {s['overrun_on_day'][d]:.2%} |")
        lines += ["", "| Win range (x bet) | Chance |", "|---|---|"]
        for name, p in s["bands"].items():
            lines.append(f"| {name} | {fmt_odds(p) if p else '-'} |")
    return "\n".join(lines) + "\n"


def main(config):
    publish = config.publish_path
    index = json.load(open(os.path.join(publish, "index.json")))
    stats = []
    for m in index["modes"]:
        print("report:", m["name"])
        stats.append(mode_stats(publish, m["name"], m["cost"], config.wincap))
    json.dump(stats, open(os.path.join(config.library_path, "report.json"), "w"), indent=2)
    md = to_markdown(stats)
    open(os.path.join(config.library_path, "report.md"), "w").write(md)
    print(md)
    return stats


if __name__ == "__main__":
    import sys

    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from game_config import GameConfig

    main(GameConfig())
