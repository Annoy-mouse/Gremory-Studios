"""
Fence reachability check (no optimizer needed).

    python3 check_fences.py [books_per_criterion=20000] [seed=1]

For every non-exact fence in game_optimization.build_opt_params() it generates
books for that criterion with run.py (same validate/retry path as the SDK),
then asks: can positive weights on THESE books reach the fence's target mean
(= rtp * hr * cost)?  Exponential-tilt test; prints the tilt strength and the
effective sample size (how many books still carry weight).  UNREACHABLE or a
tiny ESS means: change the fence (hr / rtp) or add books for that criterion.

Needs optimization_program/optimization_config.py importable (math-sdk root on
sys.path) and numpy.  Stubs the rest of the SDK like test_soul.py does.
"""
import sys, random, pathlib, importlib.util
from types import SimpleNamespace
import numpy as np

n = int(sys.argv[1]) if len(sys.argv) > 1 else 20000
seed = int(sys.argv[2]) if len(sys.argv) > 2 else 1
here = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(here))

spec = importlib.util.spec_from_file_location("T", here / "test_soul.py")
T = importlib.util.module_from_spec(spec); spec.loader.exec_module(T)
R = T.R
import game_optimization as G

CAP = R.WINCAP


def tilt(x, target):
    x = np.asarray(x, float)
    if not (x.min() < target < x.max()):
        return None, 0.0, False
    z = x / max(x.mean(), 1e-9)

    def wm(lam):
        a = lam * z; a -= a.max(); w = np.exp(a)
        return (w * x).sum() / w.sum(), w
    lo, hi = -60.0, 60.0
    for _ in range(200):
        mid = (lo + hi) / 2
        if wm(mid)[0] < target: lo = mid
        else: hi = mid
    m, w = wm((lo + hi) / 2)
    return (lo + hi) / 2, (w.sum() ** 2 / (w ** 2).sum()) / len(x), abs(m - target) < 1e-3 * max(1, target)


cfg = R.GameConfig(); gs = R.GameState(cfg)
opt = G.build_opt_params()
bad = 0
for bm in cfg.bet_modes:
    conds = opt[bm.name]["conditions"]
    has_cap = any(c["av_win"] == CAP for c in conds.values() if c.get("av_win"))
    fixed_p = sum(1.0 / c["hr"] for c in conds.values()
                  if isinstance(c.get("hr"), (int, float)))
    for d in bm.distributions:
        c = conds.get(d.criteria)
        if c is None or c.get("av_win") is not None and c.get("hr") is None:
            continue                                  # exact-payout fence
        rng = random.Random(seed); pays = []
        for i in range(n):
            for _ in range(gs.MAX_CRITERION_ATTEMPTS):
                b = gs._play_round(SimpleNamespace(id=i, criteria=d.criteria,
                                                   conditions=d.conditions), rng=rng)
                if gs._round_satisfies(b, d.criteria, d.conditions):
                    break
            pays.append(b.payout_multiplier / 100)
        if has_cap:
            pays = [p for p in pays if p < CAP]
        hr = c["hr"] if isinstance(c.get("hr"), (int, float)) else 1.0 / (1.0 - fixed_p)
        target = c["rtp"] * hr * bm.cost
        lam, ess, ok = tilt(pays, target)
        bad += (not ok)
        print("%-22s %-28s hr=1/%-10.4g target=%9.3f natural=%9.3f median=%8.2f "
              "lambda=%s ESS=%5.1f%%  %s" % (
                  bm.name, d.criteria, hr, target, np.mean(pays), np.median(pays),
                  "n/a" if lam is None else "%.3f" % lam, ess * 100,
                  "OK" if ok else "UNREACHABLE"), flush=True)
print("\nall fences reachable" if not bad else "\n%d fence(s) UNREACHABLE" % bad)
sys.exit(1 if bad else 0)
