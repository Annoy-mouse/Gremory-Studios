"""Natural weighting for Santa Paws (instead of the SDK's Rust optimizer). Same approach as Samurai Sakura.

The SDK simulates rounds in groups ("criteria"):
  0          paid spin, no win, no bonus          basegame   paid spin with a win, no bonus
  fg3..fg6   3..6 Scatters -> Normal / Super / Legendary / Hidden (in buys: the bought tier)
This script decides how often each group happens and writes library/publish_files/lookUpTable_<mode>_0.csv.

Rules (every mode lands on target_rtp, as close to 96.70% as the weights allow):
  - Normal / Super / Legendary average target_rtp x their buy price in EVERY mode (96.7x / 193.4x / 967x),
    so a naturally triggered bonus is worth exactly what the buy costs x RTP. Hidden keeps its natural average.
  - base / enhancer: each bonus tier happens at its exact natural Scatter odds (binomial, one Scatter per reel,
    Enhancer = any bonus x enhancer_factor). Only the base-game win rate absorbs the rest (factor k, reported).
  - buys: every round is the bought tier.
  - bonus_xdrop / bonus_degen: the zero-win rate stays natural; winning spins are tilted to hit target_rtp.
Inside a group, rounds are tilted smoothly (weight ~ exp(theta * win)) only as far as needed; theta = 0 means
every round in the group is equally likely.
"""

import csv
import math
import os
import random

from game_config import tier_probs

TOTAL_WEIGHT = 10**15


def read_mode(config, mode):
    lut_dir = os.path.join(config.library_path, "lookup_tables")
    payout = {}
    with open(os.path.join(lut_dir, f"lookUpTable_{mode}.csv"), encoding="UTF-8") as f:
        for row in csv.reader(f):
            payout[row[0]] = int(row[2])
    groups = {}
    with open(os.path.join(lut_dir, f"lookUpTableSegmented_{mode}.csv"), encoding="UTF-8") as f:
        for row in csv.reader(f):
            groups.setdefault(row[1], []).append((row[0], payout[row[0]]))
    return groups


def mean(group):
    return sum(c for _, c in group) / len(group) / 100.0


def tilt(group, target):
    """Weights (summing to 1) so the group's average win is `target` (x bet). Returns (weights, theta)."""
    xs = [c / 100.0 for _, c in group]
    lo_x, hi_x = min(xs), max(xs)
    if not (lo_x < target < hi_x):
        raise RuntimeError(f"target {target:.2f}x is outside this group's wins ({lo_x:.2f}..{hi_x:.2f}x)")

    def weights(theta):
        top = max(theta * x for x in xs)
        w = [math.exp(theta * x - top) for x in xs]
        s = sum(w)
        return [v / s for v in w]

    def avg(theta):
        return sum(w * x for w, x in zip(weights(theta), xs))

    lo, hi = -1.0, 1.0
    for _ in range(300):
        mid = (lo + hi) / 2
        if avg(mid) < target:
            lo = mid
        else:
            hi = mid
    theta = (lo + hi) / 2
    return weights(theta), theta


def uniform(group):
    return [1.0 / len(group)] * len(group)


def write_lut(config, mode, parts, cost):
    """parts: list of (group, probability of the group, weights inside it summing to 1)."""
    rows = {}
    for group, prob, inside in parts:
        if prob <= 0 or not group:
            continue
        total = prob * TOTAL_WEIGHT
        for (book_id, cents), w in zip(group, inside):
            rows[book_id] = (max(1, int(round(total * w))), cents)
    path = os.path.join(config.publish_path, f"lookUpTable_{mode}_0.csv")
    with open(path, "w", encoding="UTF-8", newline="") as f:
        for b in sorted(rows, key=int):
            f.write(f"{b},{rows[b][0]},{rows[b][1]}\n")
    w = sum(r[0] for r in rows.values())
    return sum(r[0] * r[1] for r in rows.values()) / w / 100 / cost


def natural_rates(config, mode, spins, seed=2026):
    """Natural P(win and no bonus) and P(no win and no bonus) for a paid spin, played with the game's own rules."""
    from gamestate import GameState

    gs = GameState(config)
    gs.probe_start(mode, seed)
    win = zero = 0
    for _ in range(spins):
        w, s = gs.probe_paid_spin(mode)
        if s >= 3 and mode in ("base", "enhancer"):
            continue
        if w > 0:
            win += 1
        else:
            zero += 1
    return win / spins, zero / spins


def apply_natural_weights(config, target_modes, probe_spins=400000):
    m = config.math
    target = float(m["target_rtp"])
    costs = {k: float(v) for k, v in m["costs"].items()}
    tier_target = {3: target * costs["bonus_normal"], 4: target * costs["bonus_super"], 5: target * costs["bonus_epic"]}
    groups_by_mode = {mode: read_mode(config, mode) for mode in target_modes}
    report = [f"tier averages: Normal {tier_target[3]:.2f}x, Super {tier_target[4]:.2f}x, Legendary {tier_target[5]:.2f}x, Hidden natural"]
    results = {}

    def tier_part(groups, n, prob, label):
        g = groups[f"fg{n}"]
        if n in tier_target:
            w, theta = tilt(g, tier_target[n])
            avg = tier_target[n]
        else:
            w, theta, avg = uniform(g), 0.0, mean(g)
        report.append(
            f"  {label} fg{n}: {len(g)} rounds, natural avg {mean(g):.1f}x -> {avg:.1f}x (theta {theta:+.2e}), "
            f"min {min(c for _, c in g) / 100:.1f}x, max {max(c for _, c in g) / 100:.1f}x"
        )
        return (g, prob, w), avg

    for mode in target_modes:
        groups = groups_by_mode[mode]
        cost = costs[mode]
        if mode in config.buy_modes:
            n = config.buy_modes[mode]
            part, _ = tier_part(groups, n, 1.0, mode)
            rtp = write_lut(config, mode, [part], cost)
            report.append(f"{mode}: RTP {rtp:.6%}")
        elif mode in ("base", "enhancer"):
            p = tier_probs(config.scatter_q[mode], config.num_reels)
            parts, bonus_rtp = [], 0.0
            for n in sorted(config.bonus_tiers):
                part, avg = tier_part(groups, n, p[n], mode)
                parts.append(part)
                bonus_rtp += p[n] * avg
            p_bg0, _ = natural_rates(config, mode, probe_spins)
            m_bg = mean(groups["basegame"])
            k = (target * cost - bonus_rtp) / (p_bg0 * m_bg)
            p_bg = p_bg0 * k
            p_bonus = sum(p[n] for n in config.bonus_tiers)
            p_zero = 1 - p_bg - p_bonus
            if not (0.85 < k < 1.15 and 0 < p_zero < 1):
                raise RuntimeError(
                    f"{mode}: base-game wins would need a {100 * (k - 1):+.1f}% change to reach the target RTP; "
                    f"re-tune {mode} weights in math_settings.json (probe.py shows the natural numbers)"
                )
            parts = [(groups["0"], p_zero, uniform(groups["0"])), (groups["basegame"], p_bg, uniform(groups["basegame"]))] + parts
            rtp = write_lut(config, mode, parts, cost)
            report.append(
                f"{mode}: RTP {rtp:.6%}, any bonus 1 in {1 / p_bonus:.1f} (Normal 1 in {1 / p[3]:,.0f}, Super 1 in {1 / p[4]:,.0f}, "
                f"Legendary 1 in {1 / p[5]:,.0f}, Hidden 1 in {1 / p[6]:,.0f}), base-game win rate {p_bg:.4f} "
                f"(natural {p_bg0:.4f}, {100 * (k - 1):+.2f}%), bonus RTP share {bonus_rtp / (target * cost):.1%}"
            )
        else:  # bonus_xdrop / bonus_degen: natural zero rate, winning spins tilted
            p_win0, p_zero0 = natural_rates(config, mode, probe_spins // 4)
            need = target * cost / p_win0
            w, theta = tilt(groups["basegame"], need)
            parts = [(groups["0"], p_zero0, uniform(groups["0"])), (groups["basegame"], p_win0, w)]
            rtp = write_lut(config, mode, parts, cost)
            report.append(
                f"{mode}: RTP {rtp:.6%}, zero-win rate {p_zero0:.4f} (natural), winning spins natural avg "
                f"{mean(groups['basegame']):.1f}x -> {need:.1f}x (theta {theta:+.2e})"
            )
        results[mode] = rtp

    print("\nNatural weighting:")
    for line in report:
        print("  " + line)
    lo, hi = min(results.values()), max(results.values())
    print(f"  RTP range over modes: {lo:.6%} .. {hi:.6%} (Studio rounds to 4 decimals: "
          f"{', '.join(f'{k} {math.floor(v * 1e4 + 0.5) / 1e4:.2%}' for k, v in results.items())})\n")
    return results
