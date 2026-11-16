"""
SOUL COLLECTOR - optimizer setup (math rev 2)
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
* Sum of fence RTPs == 0.96 per mode (checked by verify_optimization_input).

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
MODE_RTP = Decimal("0.96")

# ----------------------------------------------------------------------------
# PROPOSED fence table.  name -> (1-in-N hit rate, target average win in x bet)
# ----------------------------------------------------------------------------
BASE_FENCES = {
    "base_tiny":      (6,       0.68),     # sub-1x partial refunds
    "base_mid":       (40,      5.5),      # the 5-6x tier
    "base_large":     (150,     12.5),     # the old mid tier (about 12x)
    "base_high":      (300,     24.0),
    "soul_collect_3": (130,     27.0),
    "soul_collect_4": (1100,    96.0),
    "pearly_gates":   (18000,   300.0),
    "river_styx":     (22000,   280.0),
    "six_to_heaven":  (150000,  450.0),
}
BASE_LOW_HR = 14.0                    # base_low RTP is the residual to 0.96
BASE_WINCAP_RTP = Decimal("0.025")    # exact 250000x  -> 1 in 10,000,000

# Soul's Choice: branch odds are set HERE, by hit rate (exactly 40/27/27/6).
MYSTERY_ODDS = {"souls_choice_nothing": 0.40,
                "souls_choice_pearly_gates": 0.27,
                "souls_choice_river_styx": 0.27,
                "souls_choice_six_to_heaven": 0.06}
MYSTERY_TARGET_MEAN = {                 # x bet, cost 200
    "souls_choice_nothing": 0.055,
    "souls_choice_pearly_gates": 315.332,
    "souls_choice_river_styx": 287.726,
    "souls_choice_six_to_heaven": 485.873,
}
MYSTERY_COST = 200.0

ETERNAL_WINCAP_RTP = Decimal("0.025")   # exact 250000x -> 1 in 20,000 (cost 500)

PARAMETERS = dict(                      # PLACEHOLDERS - not tuned, not verified
    num_show=5000, num_per_fence=10000,
    min_m2m=0.5, max_m2m=10.0,
    pmb_rtp=1.0, sim_trials=5000,
    test_spins=[50, 100, 200], test_weights=[0.3, 0.4, 0.3],
    score_type="rtp",
)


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


def buy_mode(criterion, cost):
    """One fence, whole mode RTP; takes the leftover probability (= all)."""
    return _mode({criterion: _cond(rtp=float(MODE_RTP), hr="x",
                                   search_conditions=_by_criterion(criterion))})


def souls_choice_mode():
    rtps = {k: _r5(MYSTERY_ODDS[k] * MYSTERY_TARGET_MEAN[k] / MYSTERY_COST)
            for k in MYSTERY_ODDS}
    # residual goes to the largest fence so the sum is exactly 0.96
    rtps["souls_choice_pearly_gates"] += MODE_RTP - sum(rtps.values())
    conds = {k: _cond(rtp=float(rtps[k]), hr=1.0 / MYSTERY_ODDS[k],
                      search_conditions=_by_criterion(k))
             for k in MYSTERY_ODDS}
    return _mode(conds)


def eternal_mode():
    return _mode({
        "eternal_soul_collect_wincap": _cond(
            rtp=float(ETERNAL_WINCAP_RTP), av_win=WINCAP,
            search_conditions=WINCAP),
        "eternal_soul_collect": _cond(
            rtp=float(MODE_RTP - ETERNAL_WINCAP_RTP), hr="x",
            search_conditions=_by_criterion("eternal_soul_collect")),
    })


def build_opt_params():
    return {
        "base": base_mode(),
        "soul_collect_3": buy_mode("buy_soul_collect_3", 30.0),
        "soul_collect_4": buy_mode("buy_soul_collect_4", 100.0),
        "souls_choice": souls_choice_mode(),
        "eternal_soul_collect": eternal_mode(),
    }


class OptimizationSetup:
    """Attach opt_params to the game config and validate them."""

    def __init__(self, game_config):
        self.game_config = game_config
        self.game_config.opt_params = build_opt_params()
        verify_optimization_input(self.game_config, self.game_config.opt_params)
