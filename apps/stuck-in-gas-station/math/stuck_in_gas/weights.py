"""Writes the published lookup tables (library/publish_files/lookUpTable_<mode>_0.csv) from the books.

The SDK's own optimizer is not used. Weights keep every outcome at its NATURAL probability:

  * Bonus Hunt modes (Dec 16): exactly the base game's probabilities with the trigger chance times N (5, 10, 20, 40).
  * Base game and Swarm Spin: the bonus trigger chance is computed exactly from the BR0 strips (one Scatter
    per reel at most, reels independent). Books from the "basegame" criterion (non-trigger spins, drawn
    as they land) share 1 - P(trigger) evenly; trigger books share P(trigger).
  * Max-win books: the "wincap" criterion only adds variety to how the 5,000x can happen. All books that pay
    the max win share the max-win chance the NATURAL bonus books show for it (the fraction of "freegame"
    books that reached 5,000x), so adding them changes no probability.
  * Then one small correction brings each mode to exactly the target RTP: a multiplicative tilt
    w * exp(lambda * min(x, 50 * cost)) on the non-max-win books (x = payout). lambda is near zero; the
    report prints it and the largest weight change it caused.

  * Big-win frequency (Dec 16, for the 15,000x cap): the SDK's risk checks allow at most 5% of rounds at
    5,000x or more and 1% at 10,000x or more. Where a mode's natural odds go over (Last Stand, the 1000x
    max-win bonus, is the only one), those books are scaled down together to just under the limit (4.75% /
    0.95%) before the tilt, and the two steps are repeated until both hold. The report prints the factor.

Weights are integers summing to about 2^52.
"""

import csv
import json
import math
import os
from collections import Counter

TARGET_RTP = 0.963
SCALE = 2**52


def trigger_probability(config):
    """P(3+ Scatters) on BR0, exact."""
    p = [sum(1 for s in strip if s == "S") * 4 / len(strip) for strip in config.reels["BR0"]]
    n = len(p)
    dist = [1.0] + [0.0] * n
    for q in p:
        dist = [dist[k] * (1 - q) + (dist[k - 1] * q if k else 0) for k in range(n + 1)]
    return sum(dist[3:])


def read_mode(config, mode):
    lib = config.library_path
    rows = list(csv.reader(open(os.path.join(lib, "lookup_tables", f"lookUpTable_{mode}.csv"))))
    seg = list(csv.reader(open(os.path.join(lib, "lookup_tables", f"lookUpTableSegmented_{mode}.csv"))))
    assert len(rows) == len(seg)
    books = []
    for (bid, _, pay), (sid, crit, _, _) in zip(rows, seg):
        assert bid == sid
        books.append((int(bid), int(pay), crit))
    return books


def natural_probs(config, mode, books, cap_fraction_fallback=None):
    cap = int(config.wincap * 100)
    crit_count = Counter(c for _, _, c in books)
    free = [p for _, p, c in books if c == "freegame"]
    cap_fraction = sum(1 for p in free if p >= cap) / max(len(free), 1)
    if cap_fraction == 0 and cap_fraction_fallback:
        cap_fraction = cap_fraction_fallback
    # Bonus Hunt modes: the same base game with the trigger chance multiplied (game_config.BONUS_HUNT)
    from game_config import BONUS_HUNT
    p_trigger = trigger_probability(config) * BONUS_HUNT.get(mode, 1) if crit_count.get("basegame") else 1.0
    n_cap = sum(1 for _, p, _ in books if p >= cap)
    n_free = sum(1 for _, p, c in books if c == "freegame" and p < cap)
    probs = []
    for _, p, c in books:
        if p >= cap:
            probs.append(p_trigger * cap_fraction / n_cap)
        elif c == "freegame":
            probs.append(p_trigger * (1 - cap_fraction) / n_free)
        elif c == "basegame":
            probs.append((1 - p_trigger) / crit_count["basegame"])
        else:
            raise RuntimeError(f"{mode}: wincap book {c} below the cap")
    return probs, {"p_trigger": p_trigger, "cap_fraction": cap_fraction, "n_cap": n_cap}


def tilt(probs, pays, cost, cap):
    """Solve lambda so that the mode's RTP is exactly TARGET_RTP."""
    clip = 50 * cost * 100

    def rtp(lam):
        w = [q * (math.exp(lam * min(x, clip) / 100) if x < cap else 1.0) for q, x in zip(probs, pays)]
        tot = sum(w)
        return sum(wi * x for wi, x in zip(w, pays)) / tot / 100 / cost, w

    lo, hi = -0.05 / cost, 0.05 / cost
    for _ in range(80):
        mid = (lo + hi) / 2
        r, _ = rtp(mid)
        if r < TARGET_RTP:
            lo = mid
        else:
            hi = mid
    lam = (lo + hi) / 2
    r, w = rtp(lam)
    return lam, r, w


TAIL_LIMITS = ((10_000, 0.0095), (5_000, 0.0475))  # (win in base bets, highest share of rounds)


def tail_shares(w, pays):
    tot = sum(w)
    return {lvl: sum(wi for wi, x in zip(w, pays) if x >= lvl * 100) / tot for lvl, _ in TAIL_LIMITS}


def fit(probs, pays, cost, cap):
    """Tilt to the target RTP, trimming the big-win tail where a risk limit would be broken."""
    trim = {lvl: 1.0 for lvl, _ in TAIL_LIMITS}
    for _ in range(40):
        q = [p * math.prod(trim[lvl] for lvl, _ in TAIL_LIMITS if x >= lvl * 100) for p, x in zip(probs, pays)]
        lam, r, w = tilt(q, pays, cost, cap)
        sh = tail_shares(w, pays)
        over = [(lvl, lim) for lvl, lim in TAIL_LIMITS if sh[lvl] > lim * 1.0005]
        if not over:
            return lam, r, w, trim
        lvl, lim = over[0]
        t = sh[lvl]
        trim[lvl] *= lim * (1 - t) / (t * (1 - lim))
    raise RuntimeError("could not meet the big-win limits")


def main(config):
    out = {}
    base_cap_fraction = None
    for bm in config.bet_modes:
        mode, cost = bm.get_name(), bm.get_cost()
        path = os.path.join(config.library_path, "lookup_tables", f"lookUpTable_{mode}.csv")
        if not os.path.exists(path):
            continue
        books = read_mode(config, mode)
        if mode == "max_mutation":
            # 15,000x or nothing: the win share alone sets the RTP; no tilt and no tail trim (Jessica, Dec 16)
            cap = int(config.wincap * 100)
            p_win = TARGET_RTP * cost / config.wincap
            n_win = sum(1 for _, p, _ in books if p >= cap); n_lose = len(books) - n_win
            assert all(p in (0, cap) for _, p, _ in books)
            w = [p_win / n_win if p >= cap else (1 - p_win) / n_lose for _, p, _ in books]
            ints = [max(1, round(wi * SCALE)) for wi in w]
            with open(os.path.join(config.publish_path, f"lookUpTable_{mode}_0.csv"), "w", encoding="utf-8") as f:
                for (bid, pay, _), wi in zip(books, ints):
                    f.write(f"{bid},{wi},{pay}\n")
            rtp = sum(wi * p for wi, (_, p, _) in zip(ints, books)) / sum(ints) / 100 / cost
            out[mode] = {"books": len(books), "natural_rtp": rtp, "final_rtp": rtp, "win_chance": p_win,
                         "note": "15,000x or nothing; win share set directly; fails 2 risk checks by design"}
            print(f"{mode}: {len(books)} books  win chance {p_win:.4%} (1 in {1/p_win:.1f})  RTP {rtp:.4%}")
            continue
        probs, info = natural_probs(config, mode, books, base_cap_fraction)
        if mode == "base":
            base_cap_fraction = info["cap_fraction"]
        pays = [p for _, p, _ in books]
        natural_rtp = sum(q * x for q, x in zip(probs, pays)) / sum(probs) / 100 / cost
        lam, final_rtp, w, trim = fit(probs, pays, cost, int(config.wincap * 100))
        tot = sum(w)
        ints = [max(1, round(wi / tot * SCALE)) for wi in w]
        changes = [wi / q for wi, q in zip(w, probs)]
        norm = tot / sum(probs)
        with open(os.path.join(config.publish_path, f"lookUpTable_{mode}_0.csv"), "w", encoding="utf-8") as f:
            for (bid, pay, _), wi in zip(books, ints):
                f.write(f"{bid},{wi},{pay}\n")
        out[mode] = {
            "books": len(books),
            "natural_rtp": natural_rtp,
            "final_rtp": final_rtp,
            "lambda": lam,
            "largest_weight_change": max(abs(c / norm - 1) for c in changes),
            "tail_trim": {f"{lvl}x+": round(f, 4) for lvl, f in trim.items() if f != 1.0},
            "natural_tail": {f"{lvl}x+": s for lvl, s in tail_shares(probs, pays).items()},
            **info,
        }
        print(f"{mode}: {len(books)} books  natural RTP {natural_rtp:.4%}  ->  {final_rtp:.4%}  (lambda {lam:.3e})")
    with open(os.path.join(config.library_path, "weights_summary.json"), "w") as f:
        json.dump(out, f, indent=2)
    return out


if __name__ == "__main__":
    import sys

    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    from game_config import GameConfig

    main(GameConfig())
