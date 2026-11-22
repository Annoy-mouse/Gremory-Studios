"""
KITSUNE - optimizer setup 
=============================================
Copy next to run.py (games/kitsune/game_optimization.py). run.py calls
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
MODE_RTP = Decimal("0.964")      # 0.4% above Stake's 96.0% minimum

# ----------------------------------------------------------------------------
# PROPOSED fence table.  name -> (1-in-N hit rate, target average win in x bet)
# ----------------------------------------------------------------------------
# The game is feature-led: Soul Collect 3 (Foxfire) comes about 1 spin in 40 at about 12x, Pearly Gates
# and River Styx about 1 in 3,800 each, and the base game's own wins are smaller to pay for it.
BASE_FENCES = {
    "base_tiny":      (9,       0.68),     # sub-1x partial refunds
    "base_mid":       (60,      5.5),      # the 5-6x tier
    "base_large":     (300,     12.5),     # about 12x
    "base_high":      (700,     24.0),
    "base_blue":      (10,      0.8),      # base Blue Souls: about 1 spin in 10
    "soul_collect_3": (40,      12.0),     # Kitsune: 1 in 40; the natural one is weighted lighter than the 20x buy (about 19.3x)
    "soul_collect_4": (1100,    95.0),
    "pearly_gates":   (3800,    292.0),
    "river_styx":     (3800,    262.0),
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
    "souls_choice_pearly_gates": 292.0,
    "souls_choice_river_styx": 262.0,
    "souls_choice_six_to_heaven": 700.0,    # the top card: about 2.4x Pearly Gates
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
BUY_TARGETS = {
    "soul_collect_3": {"criterion": "buy_soul_collect_3", "cost": 20.0, "bands": _BANDS},
    "soul_collect_4": {"criterion": "buy_soul_collect_4", "cost": 100.0, "bands": _BANDS},
    "eternal_soul_collect": {"criterion": "eternal_soul_collect", "cost": 500.0, "bands": _BANDS},
}
# Soul's Choice keeps its card odds (MYSTERY_ODDS). Each feature card is banded inside its own odds,
# so that with the 40% Earth Bound card the whole buy still pays back about 25% of the time and a
# typical buy returns 40-60% of its price: 15% of feature cards land under 40% of the price.
_CARD_BANDS = {                          # from the books (a feature card rarely pays under 40%)
    "under_40":  (0.0, 0.4, 0.05, 0.33),
    "40_to_60":  (0.4, 0.6, 0.15, 0.50),
    "60_to_100": (0.6, 1.0, 0.38, 0.78),
    "pays_back": (1.0, INF, 0.42, None),   # takes the card's leftover RTP
}
_SIX_CARD_BANDS = {                      # Six to Heaven almost never pays under 60% of the price
    "under_60":  (0.0, 0.6, 0.05, 0.52),
    "60_to_100": (0.6, 1.0, 0.38, 0.80),
    "pays_back": (1.0, INF, 0.57, None),
}
CARD_TARGETS = {
    card: {"criterion": card, "cost": 200.0,
           "bands": _SIX_CARD_BANDS if card.endswith("six_to_heaven") else _CARD_BANDS}
    for card in ("souls_choice_pearly_gates", "souls_choice_river_styx", "souls_choice_six_to_heaven")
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


def build_opt_params():
    return {
        "base": base_mode(),
        "soul_collect_3": buy_mode("soul_collect_3"),
        "soul_collect_4": buy_mode("soul_collect_4"),
        "souls_choice": souls_choice_mode(),
        "eternal_soul_collect": eternal_mode(),
    }


class OptimizationSetup:
    """Attach opt_params to the game config and validate them."""

    def __init__(self, game_config):
        self.game_config = game_config
        self.game_config.opt_params = build_opt_params()
        verify_optimization_input(self.game_config, self.game_config.opt_params)
