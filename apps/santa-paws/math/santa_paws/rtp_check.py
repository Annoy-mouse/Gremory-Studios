"""Play the PUBLISHED Santa Paws math the way Stake's RGS does and measure the RTP.

Run from the math-sdk folder:
    .\\env\\Scripts\\python.exe games/santa_paws/rtp_check.py              # 10,000,000 rounds per mode
    .\\env\\Scripts\\python.exe games/santa_paws/rtp_check.py spins=1e6    # quicker

For every mode, rounds are drawn from library/publish_files/lookUpTable_<mode>_0.csv with the published weights
(exactly how the RGS picks a book), and the average payout / cost is reported with a 95% confidence range.
The exact RTP is the weighted average over the whole table; the drawn RTP must agree with it (|z| < 3.29).
Volatile modes (base, Enhancer: Hidden pays 91,500x about 1 in 18.9 M / 1 in 602 k) need very many rounds for a
tight range, so their range is wide even at 10 M rounds; that is expected, not a fault.
"""

import csv
import math
import os
import sys
import time

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from game_config import GameConfig  # noqa: E402


def arg(name, default):
    for a in sys.argv:
        if a.startswith(name + "="):
            return int(float(a.split("=", 1)[1]))
    return default


def load_lut(path):
    w, x = [], []
    with open(path, encoding="UTF-8") as f:
        for row in csv.reader(f):
            w.append(int(row[1]))
            x.append(int(row[2]))
    return np.array(w, dtype=np.float64), np.array(x, dtype=np.float64) / 100.0


def main():
    cfg = GameConfig()
    spins = arg("spins", 10_000_000)
    chunk = 1_000_000
    rng = np.random.default_rng(arg("seed", 20261112))
    target = cfg.rtp
    print(f"Drawing {spins:,} rounds per mode from the published lookup tables (seed {arg('seed', 20261112)})\n")
    print(f"{'mode':14} {'cost':>6} {'exact RTP':>11} {'drawn RTP':>11} {'95% range':>21} {'z':>6} {'agrees':>7} "
          f"{'hit rate':>9} {'top win drawn':>14} {'max-win rounds':>15}")
    all_ok = True
    for mode, cost in cfg.math["costs"].items():
        t0 = time.time()
        w, x = load_lut(os.path.join(cfg.publish_path, f"lookUpTable_{mode}_0.csv"))
        p = w / w.sum()
        exact = float((p * x).sum() / cost)
        sd = math.sqrt(float((p * x * x).sum()) - (exact * cost) ** 2) / cost
        cdf = np.cumsum(p)
        cdf[-1] = 1.0
        total = 0.0
        hits = 0
        top = 0.0
        capped = 0
        done = 0
        while done < spins:
            n = min(chunk, spins - done)
            idx = np.searchsorted(cdf, rng.random(n), side="right")
            got = x[idx]
            total += float(got.sum())
            hits += int((got > 0).sum())
            top = max(top, float(got.max()))
            capped += int((got >= cfg.wincap).sum())
            done += n
        drawn = total / spins / cost
        half = 1.96 * sd / math.sqrt(spins)
        z = (drawn - exact) / (sd / math.sqrt(spins))
        # a fair draw lands within |z| < 3.29 99.9% of the time (95% bands would flag one of 7 modes ~30% of runs)
        ok = abs(z) < 3.29 and abs(math.floor(exact * 1e4 + 0.5) / 1e4 - target) < 1e-9
        all_ok = all_ok and ok
        print(f"{mode:14} {cost:>6,} {exact:>11.4%} {drawn:>11.4%} {drawn - half:>10.2%}-{drawn + half:<9.2%} "
              f"{z:>+6.2f} {'yes' if ok else 'NO':>7} {hits / spins:>9.1%} {top:>13,.1f}x {capped:>15,}   ({time.time() - t0:.0f}s)")
    print(f"\nExact RTP = weighted average over the whole published table (what Stake computes at publish time).")
    print("Drawn RTP = average of the rounds drawn above; 95% range = drawn +/- 1.96 x SD / sqrt(rounds).")
    print("z = (drawn - exact) / standard error. 'agrees' = |z| < 3.29 (99.9%) and the exact RTP reads 96.70%.")
    print("RESULT: " + ("every mode's drawn RTP agrees with its exact 96.70% RTP" if all_ok else "CHECK FAILED"))
    sys.exit(0 if all_ok else 1)


if __name__ == "__main__":
    main()
