"""
SOUL FALL - optimizer setup 
=============================================
Copy next to run.py (games/soul/game_optimization.py). run.py calls
OptimizationSetup(config) before create_books so config.opt_params exists.

HOW THE FENCES WORK (read from the SDK's Rust optimizer)
--------------------------------------------------------
* One fence per criterion; the fence NAME must equal the criterion name.
* Fences are ordered and exclusive. Exact-payout fences go first:
    wincap  -> exact 250000x   (rtp + av_win; the hit rate is derived)
    zero    -> exact 0x        (no hit rate: it takes the leftover probability)
* Every other fence is (hr, rtp): "1 in hr" of rounds, contributing `rtp`
  to the mode RTP, which fixes its average win = rtp * hr * cost.
* A fence with hr="x" takes the leftover probability (1 - sum of the other
  fences' 1/hr); so does the exact-zero fence. At most ONE leftover fence per
  mode.
* Sum of fence RTPs == MODE_RTP (0.964) per mode (checked by verify_optimization_input).

STATUS
------
Hit rates and RTP splits below are PROPOSED STARTING VALUES sized so every
fence's average win is reachable from the generated books (see
check_fences.py). They are design choices for the game designer to confirm.
The "parameters" blocks are PLACEHOLDERS (SDK-style values), not tuned.
Final RTP / hit rate / max-win frequency are only known after the Rust
optimizer has run and the lookup tables are written.
"""
from decimal import Decimal

try:
    from optimization_program.optimization_config import (
        ConstructConditions, ConstructParameters, ConstructScaling,
        verify_optimization_input)
except ImportError:                                   # pragma: no cover
    from src.config.optimization_config import (      # older SDK layouts
        ConstructConditions, ConstructParameters, ConstructScaling,
        verify_optimization_input)

WINCAP = 250000.0
MODE_RTP = Decimal("0.964")      # 0.4% above Stake's 96.0% minimum, as a safety margin

# ----------------------------------------------------------------------------
# PROPOSED fence table.  name -> (1-in-N hit rate, target average win in x bet)
# ----------------------------------------------------------------------------
# The game is feature-led: Soul Collect 3 comes about 1 spin in 30 and is light (about 8.7x), Pearly
# Gates and River Styx about 1 in 3,800 each, and the base game's own wins are smaller to pay for it.
BASE_FENCES = {
    "base_tiny":      (9,       0.68),     # sub-1x partial refunds
    "base_mid":       (60,      5.5),      # the 5-6x tier
    "base_large":     (300,     12.5),     # about 12x
    "base_high":      (700,     24.0),
    "base_blue":      (10,      0.8),      # base Blue Souls: about 1 spin in 10
    "soul_collect_3": (30,      8.65),     # the frequent feature (its buy costs 20x and lands richer Blue Souls)
    "soul_collect_4": (500,     43.0),     # more often, many small souls
    "pearly_gates":   (1500,    115.0),
    "river_styx":     (1500,    104.0),
    "six_to_heaven":  (150000,  700.0),    # the top feature: clearly more than Pearly Gates
}
BASE_LOW_HR = 26.0                    # base_low RTP is the residual to MODE_RTP
BASE_WINCAP_RTP = Decimal("0.025")    # exact 250000x  -> 1 in 10,000,000

# Soul's Choice: branch odds are set HERE, by hit rate (exactly 40/27/27/6).
MYSTERY_ODDS = {"souls_choice_earth_bound": 0.40,
                "souls_choice_pearly_gates": 0.27,
                "souls_choice_river_styx": 0.27,
                "souls_choice_six_to_heaven": 0.06}
MYSTERY_TARGET_MEAN = {                 # x bet, cost 200
    "souls_choice_earth_bound": 2.26,      # Earth Bound pays its Blue Souls
    "souls_choice_pearly_gates": 104.0,
    "souls_choice_river_styx": 94.1,
    "souls_choice_six_to_heaven": 700.0,    # the top card: about 6.7x Pearly Gates
}
MYSTERY_COST = 100.0

ETERNAL_WINCAP_RTP = Decimal("0.025")   # exact 250000x -> 1 in 20,000 (cost 500)

PARAMETERS = dict(                      # PLACEHOLDERS - not tuned, not verified
    num_show=5000, num_per_fence=10000,
    min_m2m=0.5, max_m2m=10.0,
    pmb_rtp=1.0, sim_trials=5000,
    test_spins=[50, 100, 200], test_weights=[0.3, 0.4, 0.3],
    score_type="rtp",
)


# ----------------------------------------------------------------------------
# BUY TARGETS: how each feature buy should feel, set here and hit by the optimizer.
# Every buy's books are sorted into payout bands by band_buys.py (payout as a share of the buy's
# price), and each band gets its own fence, so these shares are exact:
#   * pays back its price on 25% of buys (target range 20-30%; was 3-5% for Soul Collect 3 and 4)
#   * a typical buy returns 40-60% of its price: 45% of buys land under 40% of the price and 60%
#     under 60%, so the median sits in the 40-60% band
#   * the max win stays 250,000x; the books themselves are unchanged
# name -> (from x price, to x price, share of buys, average x price). The band whose average is None
# takes what is left of the RTP (its average is worked out and must fall inside the band).
# ----------------------------------------------------------------------------
INF = float("inf")
_BANDS = {
    "under_40":  (0.0, 0.4, 0.45, None),   # the leftover band: RTP left over, average derived
    "40_to_60":  (0.4, 0.6, 0.15, 0.50),
    "60_to_100": (0.6, 1.0, 0.15, 0.78),
    "pays_back": (1.0, INF, 0.25, 2.70),
}
# Soul Collect 4's buy (80x, Nov 22 2026): its rare big Green Soul hits lift its average to about 78x,
# so at 80x it takes the classic band shape below with little reweighting.
BUY_TARGETS = {
    "soul_collect_3": {"criterion": "buy_soul_collect_3", "cost": 20.0, "bands": _BANDS},
    "soul_collect_4": {"criterion": "buy_soul_collect_4", "cost": 80.0, "bands": _BANDS},
    "eternal_soul_collect": {"criterion": "eternal_soul_collect", "cost": 500.0, "bands": _BANDS},
}
# Soul's Choice keeps its card odds (MYSTERY_ODDS). Each feature card is banded inside its own odds.
# Steady (Nov 22 2026): a Pearly Gates card pays back 30% of the time and a River Styx card 28%, at
# 1.9x the price when they do; with the 40% Earth Bound card and Six to Heaven (about 7x the price,
# always pays back) the whole buy pays back on about 22% of buys and a typical buy returns about
# half its price. The 60-100% band takes each card's leftover RTP.
_PEARLY_CARD_BANDS = {
    "under_60":  (0.0, 0.6, 0.30, 0.45),
    "60_to_100": (0.6, 1.0, 0.40, None),
    "pays_back": (1.0, INF, 0.30, 1.90),
}
_RIVER_CARD_BANDS = {
    "under_60":  (0.0, 0.6, 0.30, 0.45),
    "60_to_100": (0.6, 1.0, 0.42, None),
    "pays_back": (1.0, INF, 0.28, 1.90),
}
_SIX_CARD_BANDS = {
    "all": (0.0, INF, 1.00, None),
}
CARD_TARGETS = {
    "souls_choice_pearly_gates": {"criterion": "souls_choice_pearly_gates", "cost": MYSTERY_COST,
                                  "bands": _PEARLY_CARD_BANDS},
    "souls_choice_river_styx": {"criterion": "souls_choice_river_styx", "cost": MYSTERY_COST,
                                "bands": _RIVER_CARD_BANDS},
    "souls_choice_six_to_heaven": {"criterion": "souls_choice_six_to_heaven", "cost": MYSTERY_COST,
                                   "bands": _SIX_CARD_BANDS},
}


def band_of(share_of_price, target):
    """The band a payout (as a share of the buy's price) falls in."""
    for name, (lo, hi, _share, _avg) in target["bands"].items():
        if lo <= share_of_price < hi:
            return name
    raise ValueError(share_of_price)


def banded_fences(target, rtp_available, odds=None):
    """One fence per band, named <criterion>_<band>. With odds=None (a whole buy) the band whose
    average is None also takes the leftover probability and is named after the criterion (the SDK
    checks that every distribution criterion has a fence). With odds (a Soul's Choice card) every
    band gets an exact hit rate inside the card's odds; the leftover-RTP band is named after the
    card."""
    crit = target["criterion"]
    derived = next(n for n, b in target["bands"].items() if b[3] is None)
    fences, used = {}, Decimal(0)
    for name, (_lo, _hi, share, avg) in target["bands"].items():
        if name == derived:
            continue
        rtp = _r5((odds or 1.0) * share * avg)
        used += rtp
        fences[f"{crit}_{name}"] = _cond(rtp=float(rtp), hr=1.0 / ((odds or 1.0) * share),
                                          search_conditions={"criterion": crit, "band": name})
    lo, hi, share, _ = target["bands"][derived]
    left = rtp_available - used
    left_avg = float(left) / ((odds or 1.0) * share)
    assert lo <= left_avg < hi, f"{crit}: the {derived} band would need an average of {left_avg:.3f}x its price"
    hr = "x" if odds is None else 1.0 / (odds * share)
    fences[crit] = _cond(rtp=float(left), hr=hr, search_conditions={"criterion": crit, "band": derived})
    return fences


def _r5(x):
    return Decimal(str(x)).quantize(Decimal("0.00001"))


def _by_criterion(name):
    return {"criterion": name}


def _cond(**kw):
    return ConstructConditions(**kw).return_dict()


def _params():
    return ConstructParameters(**PARAMETERS).return_dict()


def _mode(conditions):
    return {"conditions": conditions,
            "scaling": ConstructScaling([]).return_dict(),
            "parameters": _params()}


def base_mode():
    rtps = {k: _r5(m / hr) for k, (hr, m) in BASE_FENCES.items()}
    low = MODE_RTP - BASE_WINCAP_RTP - sum(rtps.values())
    conds = {
        "wincap": _cond(rtp=float(BASE_WINCAP_RTP), av_win=WINCAP,
                        search_conditions=WINCAP),
        "zero": _cond(rtp=0, av_win=0, search_conditions=0),
        "base_low": _cond(rtp=float(low), hr=BASE_LOW_HR,
                          search_conditions=_by_criterion("base_low")),
    }
    for name, (hr, _m) in BASE_FENCES.items():
        conds[name] = _cond(rtp=float(rtps[name]), hr=hr,
                            search_conditions=_by_criterion(name))
    return _mode(conds)


def buy_mode(mode):
    """A feature buy, shaped by BUY_TARGETS (one fence per payout band)."""
    return _mode(banded_fences(BUY_TARGETS[mode], MODE_RTP))


def souls_choice_mode():
    rtps = {k: _r5(MYSTERY_ODDS[k] * MYSTERY_TARGET_MEAN[k] / MYSTERY_COST)
            for k in MYSTERY_ODDS}
    # residual goes to the largest fence so the sum is exactly MODE_RTP
    rtps["souls_choice_pearly_gates"] += MODE_RTP - sum(rtps.values())
    conds = {}
    for k in MYSTERY_ODDS:
        if k in CARD_TARGETS:      # a feature card: banded inside its odds
            conds.update(banded_fences(CARD_TARGETS[k], rtps[k], odds=MYSTERY_ODDS[k]))
        else:                      # the Earth Bound card
            conds[k] = _cond(rtp=float(rtps[k]), hr=1.0 / MYSTERY_ODDS[k],
                             search_conditions=_by_criterion(k))
    return _mode(conds)


def eternal_mode():
    """The exact max-win fence first, then the payout bands of BUY_TARGETS."""
    return _mode({
        "eternal_soul_collect_wincap": _cond(
            rtp=float(ETERNAL_WINCAP_RTP), av_win=WINCAP,
            search_conditions=WINCAP),
        **banded_fences(BUY_TARGETS["eternal_soul_collect"], MODE_RTP - ETERNAL_WINCAP_RTP),
    })


# BONUS ENHANCERS: the base fences with every feature fence (and the max win) exactly k times as
# likely. The base game's own wins keep their averages and come base_scale times as often, so the
# round price (run.ENHANCERS) still returns MODE_RTP. base_low takes the rounding.
ENHANCED_FENCES = ("soul_collect_3", "soul_collect_4", "pearly_gates", "river_styx", "six_to_heaven")


def _base_rtps():
    return {k: _r5(m / hr) for k, (hr, m) in BASE_FENCES.items()}


def enhancer_base_scale(k, cost):
    """How often the base game's own wins come, relative to the base game."""
    r = _base_rtps()
    feat = sum(r[n] for n in ENHANCED_FENCES) + BASE_WINCAP_RTP
    rest = MODE_RTP - feat                            # base wins + base_low at cost 1
    f = (MODE_RTP * Decimal(str(cost)) - k * feat) / rest
    assert f > Decimal("0.2"), f"{k}x features at {cost}x leaves almost no base-game wins"
    return f


def _enhancer_rtps(k, cost):
    """Every enhancer fence's RTP except base_low, and its hit rate."""
    cost_d, f, r = Decimal(str(cost)), enhancer_base_scale(k, cost), _base_rtps()
    out = {"wincap": (_r5(BASE_WINCAP_RTP * k / cost_d), None)}
    for name, (hr, _m) in BASE_FENCES.items():
        mult = Decimal(k) if name in ENHANCED_FENCES else f
        out[name] = (_r5(r[name] * mult / cost_d), hr / float(mult))
    return out


def enhancer_rtp_left(k, cost):
    """RTP left for base_low once every other fence is set."""
    return MODE_RTP - sum(v for v, _ in _enhancer_rtps(k, cost).values())


def enhancer_mode(name, k, cost):
    from run import enhancer_criterion as ec
    rtps = _enhancer_rtps(k, cost)
    f = float(enhancer_base_scale(k, cost))
    conds = {
        ec(name, "wincap"): _cond(rtp=float(rtps["wincap"][0]), av_win=WINCAP,
                                  search_conditions=WINCAP),
        ec(name, "zero"): _cond(rtp=0, av_win=0, search_conditions=0),
        ec(name, "base_low"): _cond(rtp=float(enhancer_rtp_left(k, cost)), hr=BASE_LOW_HR / f,
                                    search_conditions=_by_criterion(ec(name, "base_low"))),
    }
    for fence in BASE_FENCES:
        rtp, hr = rtps[fence]
        conds[ec(name, fence)] = _cond(rtp=float(rtp), hr=hr,
                                       search_conditions=_by_criterion(ec(name, fence)))
    return _mode(conds)


def build_opt_params():
    return {
        "base": base_mode(),
        "soul_collect_3": buy_mode("soul_collect_3"),
        "soul_collect_4": buy_mode("soul_collect_4"),
        "souls_choice": souls_choice_mode(),
        "eternal_soul_collect": eternal_mode(),
        **{n: enhancer_mode(n, k, c) for n, (k, c) in _enhancers().items()},
    }


def _enhancers():
    from run import ENHANCERS
    return ENHANCERS


class OptimizationSetup:
    """Attach opt_params to the game config and validate them."""

    def __init__(self, game_config):
        self.game_config = game_config
        self.game_config.opt_params = build_opt_params()
        verify_optimization_input(self.game_config, self.game_config.opt_params)
