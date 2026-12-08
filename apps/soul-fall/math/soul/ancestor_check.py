"""
Python port of the Rust optimizer's create_ancestors() feasibility loop.

    python3 ancestor_check.py [seed=1] [max_iters=100000]

For every non-exact fence of the BASE mode it generates books at the REAL quota
(200,000 base books), then replays the optimizer's candidate generator and
reports whether it finds the sqrt(num_pigs)=100 candidates above AND 100 below
the fence's target average win, and after how many iterations. The real run
gives up after 1,000,000 iterations.
"""
import sys, random, pathlib, importlib.util, time
from types import SimpleNamespace
import numpy as np

seed = int(sys.argv[1]) if len(sys.argv) > 1 else 1
max_iters = int(sys.argv[2]) if len(sys.argv) > 2 else 100000
here = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(here))
spec = importlib.util.spec_from_file_location("T", here / "test_soul.py")
T = importlib.util.module_from_spec(spec); spec.loader.exec_module(T)
R = T.R
import game_optimization as G

NUM_PIGS = 10000          # num_per_fence / threads
NEED = int(NUM_PIGS ** 0.5)
MAX_TRIAL_DIST = 15


def create_ancestors(wins, avg_win, seed, max_iters):
    rng = np.random.default_rng(seed)
    wins = np.asarray(wins, float)
    min_w, max_w = wins.min(), wins.max()
    pos = neg = 0
    extras = []                       # (lo, hi, scale)
    added = False
    std_weight, go_down = 70.0, False
    n09 = NUM_PIGS ** 0.9
    for it in range(1, max_iters + 1):
        std_weight = min(std_weight * (1 + (-1 if go_down else 1) / n09), 400.0)
        if abs(std_weight - 400) < 1e-5: go_down = True
        std_weight = max(std_weight, 20.0)
        if abs(std_weight - 20) < 1e-5: go_down = False
        v_n = int(rng.integers(5, MAX_TRIAL_DIST + 1))
        if it % 2 == 0:
            amps = rng.integers(1, 15, v_n).astype(float)
            v = rng.random(v_n)
            mus = avg_win * (1 - v * 0.25) * (rng.integers(5, 16, v_n) / 10.0)
            stds = rng.random(v_n) * 30 * rng.random(v_n) * std_weight
        else:
            v = rng.random(v_n); r2 = rng.random(v_n)
            mus = np.maximum(v * avg_win + 0.01 * r2 * max_w, min_w)
            stds = rng.random(v_n) * std_weight
            amps = rng.random(v_n)
        stds = np.maximum(stds, 1e-12)
        rw = rng.random()
        rnd = 1.0 + (rng.integers(-100, 101, len(wins)) / 100.0) * rw
        g = 1.0 + 20000.0 * (1.0 / np.sqrt(stds[None, :] * 6.28)) * np.power(
            2.71, -0.5 * ((wins[:, None] - mus[None, :]) / stds[None, :]) ** 2)
        w = amps[None, :] * g
        for lo, hi, sc in extras:
            m = (wins >= lo) & (wins <= hi)
            w[m, :] *= sc
        w = w * rnd[:, None]
        tot = w.sum(1)
        s = tot.sum()
        rtp = (tot * wins).sum() / s if s > 0 else 0.0
        if rtp > avg_win and pos < NEED: pos += 1
        elif rtp < avg_win and neg < NEED: neg += 1
        if pos >= NEED and not added:
            added = True
            extras += [(min_w, avg_win / 2, 150.0), (avg_win / 2, max_w, 0.0001)]
        if neg >= NEED and not added:
            added = True
            extras += [(avg_win * 2, max_w, 50.0), (min_w, avg_win, 0.0001)]
        if pos >= NEED and neg >= NEED:
            return it, pos, neg
    return None, pos, neg


cfg = R.GameConfig(); gs = R.GameState(cfg)
opt = G.build_opt_params()["base"]["conditions"]
base = [b for b in cfg.bet_modes if b.name == "base"][0]
rows = []
t0 = time.time()
for d in base.distributions:
    c = opt.get(d.criteria)
    if c is None or (c.get("av_win") is not None and c.get("hr") is None):
        continue
    n = int(round(d.soul_quota * 200000))
    rng = random.Random(seed); pays = set()
    for i in range(n):
        for _ in range(gs.MAX_CRITERION_ATTEMPTS):
            b = gs._play_round(SimpleNamespace(id=i, criteria=d.criteria,
                                               conditions=d.conditions), rng=rng)
            if gs._round_satisfies(b, d.criteria, d.conditions):
                break
        pays.add(b.payout_multiplier / 100)
    hr = c["hr"] if isinstance(c.get("hr"), (int, float)) else None
    target = c["rtp"] * hr
    wins = sorted(pays)
    it, pos, neg = create_ancestors(wins, target, seed, max_iters)
    ok = it is not None
    rows.append(ok)
    print("%-16s books %6d  unique wins %4d  min %7.2f max %9.2f  target %7.2f  "
          "-> %s" % (d.criteria, n, len(wins), wins[0], wins[-1], target,
                     ("OK after %d iterations" % it) if ok else
                     "FAILED (pos %d, neg %d after %d)" % (pos, neg, max_iters)))
print("\\nALL FENCES BUILD" if all(rows) else "\\nSOME FENCES DO NOT BUILD", "(%.0fs)" % (time.time() - t0))
