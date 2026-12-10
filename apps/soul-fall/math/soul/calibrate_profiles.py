"""
Calibrate the Soul's Choice richness profiles (run.CHOICE_PROFILES).

Each card in a tier must average its target (game_optimization._choice_targets()) so the tier
returns 96.4% of its price at the card odds. The optimizer can trim a little, but a card whose own
books average far from the target would have to be bent hard (a few huge books carrying it, or the
big ones thrown away). So each card's profile is tuned until its books' trimmed average (top 0.5%
left out: they are rare and noisy) sits at the target.

One knob per card: blue_tilt = t, green_tilt = sqrt(t). Bisection on t.

    python games/soul/calibrate_profiles.py            # from the SDK root; prints a CHOICE_PROFILES block
"""
import math
import random
import sys
from types import SimpleNamespace

sys.path.insert(0, "games/soul")
import run                                          # noqa: E402
from game_optimization import _choice_targets       # noqa: E402

SIMS = 3000
TRIM = 0.005


def trimmed_mean(gs, crit, cond, profile, sims=SIMS, seed=11):
    cond = dict(cond, profile=profile)
    rng = random.Random(seed)
    pays = []
    for i in range(sims):
        book = gs.validated_round(SimpleNamespace(id=i, criteria=crit, conditions=cond), rng=rng)
        pays.append(book.payout_multiplier / 100)
    pays.sort()
    keep = pays[:int(len(pays) * (1 - TRIM))]
    return sum(keep) / len(keep), sum(pays) / len(pays)


def profile_for(t, extra):
    p = dict(extra)
    if t != 1.0:
        p["blue_tilt"] = round(t, 3)
        p["green_tilt"] = round(math.sqrt(t), 3)
    return p


def main():
    CHOICE_TARGET_MEAN = _choice_targets()
    cfg = run.GameConfig()
    gs = run.GameState(cfg)
    out = {}
    for mode, odds in run.CHOICE_TIERS.items():
        out[mode] = {}
        for branch in odds:
            crit = run.choice_criterion(mode, branch)
            extra = {k: v for k, v in run.CHOICE_PROFILES[mode][branch].items()
                     if k not in ("blue_tilt", "green_tilt")}
            if branch == "earth_bound":
                out[mode][branch] = extra
                continue
            target = CHOICE_TARGET_MEAN[crit]
            cond = {"mystery_buy": True, "mystery_branch": branch, "choice_tier": mode}
            lo, hi = 0.0, math.log(4.0)
            m0, _ = trimmed_mean(gs, crit, cond, profile_for(1.0, extra))
            if m0 >= target:                      # already rich enough: thin it instead
                lo, hi = math.log(0.4), 0.0
            for _ in range(9):
                mid = (lo + hi) / 2
                m, _ = trimmed_mean(gs, crit, cond, profile_for(math.exp(mid), extra))
                if m < target:
                    lo = mid
                else:
                    hi = mid
            t = math.exp((lo + hi) / 2)
            m, full = trimmed_mean(gs, crit, cond, profile_for(t, extra), sims=SIMS * 2, seed=99)
            print(f"{crit:34s} target {target:8.1f}  t {t:5.3f}  trimmed {m:8.1f}  mean {full:8.1f}",
                  flush=True)
            out[mode][branch] = profile_for(t, extra)
    print("\nCHOICE_PROFILES = {")
    for mode, cards in out.items():
        print(f'    "{mode}": {{')
        for branch, p in cards.items():
            print(f'        "{branch}": {p!r},')
        print("    },")
    print("}")


if __name__ == "__main__":
    main()
