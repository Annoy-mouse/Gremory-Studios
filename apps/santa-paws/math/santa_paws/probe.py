"""Quick natural statistics for tuning math_settings.json (no books written).

Run from the math-sdk folder:
    python games/santa_paws/probe.py                 # every mode and tier, default counts
    python games/santa_paws/probe.py spins=200000 bonuses=2000
Prints, per paid mode: average spin win, hit rate, Scatter odds; per bonus tier: average, spread, top win;
and an estimate of each mode's RTP before weighting (natural_weights.py makes every mode exactly target_rtp).
"""

import os
import statistics
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from game_config import GameConfig, tier_probs  # noqa: E402
from gamestate import GameState  # noqa: E402


def arg(name, default):
    for a in sys.argv:
        if a.startswith(name + "="):
            return int(float(a.split("=", 1)[1]))
    return default


def probe_spins(gs, mode, n, seed=1):
    gs.probe_start(mode, seed)
    total, hits, nonbonus_hit, nonbonus_win = 0.0, 0, 0, 0.0
    wins = []
    for _ in range(n):
        w, s = gs.probe_paid_spin(mode)
        total += w
        wins.append(w)
        if w > 0:
            hits += 1
        if s < 3:
            nonbonus_win += w
            if w > 0:
                nonbonus_hit += 1
    return {
        "avg": total / n,
        "hit": hits / n,
        "nonbonus_avg": nonbonus_win / n,
        "nonbonus_hit": nonbonus_hit / n,
        "max": max(wins),
        "zero": wins.count(0) / n,
    }


def probe_bonus(gs, kind, n, seed=7):
    gs.probe_start("base", seed)
    xs = [gs.probe_bonus(kind) for _ in range(n)]
    return {
        "avg": sum(xs) / n,
        "median": statistics.median(xs),
        "max": max(xs),
        "min": min(xs),
        "capped": sum(1 for x in xs if x >= gs.config.wincap) / n,
    }


def main():
    cfg = GameConfig()
    gs = GameState(cfg)
    m = cfg.math
    target = cfg.rtp
    spins = arg("spins", 50000)
    bonuses = arg("bonuses", 400)
    only = [a.split("=", 1)[1].split(",") for a in sys.argv if a.startswith("only=")]
    only = only[0] if only else None
    t0 = time.time()

    tiers = {}
    for n, kind in sorted(cfg.bonus_tiers.items()):
        if only and kind not in only:
            continue
        cnt = max(20, bonuses // (4 if kind == "hidden" else 1))
        tiers[kind] = probe_bonus(gs, kind, cnt)
        t = tiers[kind]
        print(f"bonus {kind:9} n={cnt:5}: avg {t['avg']:10.1f}x  median {t['median']:9.1f}x  "
              f"min {t['min']:8.1f}x  max {t['max']:9.1f}x  capped {t['capped']:.2%}")

    targets = {"normal": target * m["costs"]["bonus_normal"], "super": target * m["costs"]["bonus_super"],
               "legendary": target * m["costs"]["bonus_epic"]}
    for kind, tval in targets.items():
        if kind in tiers:
            print(f"  {kind}: needs {tval:.1f}x (buy price x RTP); natural {tiers[kind]['avg']:.1f}x "
                  f"({100 * (tiers[kind]['avg'] / tval - 1):+.1f}%)")

    for mode in ("base", "enhancer", "bonus_xdrop", "bonus_degen"):
        if only and mode not in only:
            continue
        s = probe_spins(gs, mode, spins if mode in ("base", "enhancer") else max(2000, spins // 10))
        cost = m["costs"][mode]
        line = (f"{mode:9} cost {cost:5}: spin avg {s['avg']:8.3f}x  hit {s['hit']:.3f}  zero {s['zero']:.3f}  "
                f"max {s['max']:9.1f}x  spin RTP {s['avg'] / cost:.4f}")
        if mode in ("base", "enhancer") and len(tiers) == 4:
            q = cfg.scatter_q[mode]
            p = tier_probs(q, cfg.num_reels)
            bonus = sum(p[n] * (targets[k] if k in targets else tiers[k]["avg"]) for n, k in cfg.bonus_tiers.items())
            est = (s["nonbonus_avg"] + bonus) / cost
            line += (f"\n           q={q:.4f}, bonus 1 in {1 / sum(p[n] for n in cfg.bonus_tiers):.0f} "
                     f"(N 1/{1 / p[3]:.0f}, S 1/{1 / p[4]:,.0f}, L 1/{1 / p[5]:,.0f}, H 1/{1 / p[6]:,.0f}); "
                     f"non-bonus wins {s['nonbonus_avg']:.4f}x + bonuses {bonus:.4f}x -> RTP est {est:.4f} "
                     f"(target {target}); base-win scale needed {((target * cost - bonus) / s['nonbonus_avg'] - 1) * 100:+.1f}%")
        print(line)
    print(f"({time.time() - t0:.0f}s)")


if __name__ == "__main__":
    main()
