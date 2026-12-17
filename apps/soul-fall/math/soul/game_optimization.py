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

WINCAP = 100000.0                # revision 6 (was 250,000x)
MODE_RTP = Decimal("0.964")      # 0.4% above Stake's 96.0% minimum, as a safety margin

# ----------------------------------------------------------------------------
# Base game fences (revision 6).  name -> (1-in-N hit rate, target average win in x bet)
# ----------------------------------------------------------------------------
# Revision 6 moves return from the features into the base game: a wild with a multiplier, and the
# cascade multiplier (seen through cascade chains). Feel fixes (Dec 9 2026): Soul Link rarer and
# richer (1 in 60, about 11x; was 1 in 30 at 8.65x), Soul Tied more often (1 in 300; was 1 in 500),
# fewer sub-1x wins (1 in 14; was 1 in 9) and more 1x-3x wins (1 in 16; was 1 in 26).
# The 1x-3x tier must average at least twice its smallest win (1.1x): the Rust optimizer's
# create_ancestors nudge boosts wins between the smallest win and half the target, and an empty
# range there never converges (seen at 1.84x). It averages about 2.4x.
BASE_FENCES = {
    "base_tiny":      (20,      0.60),     # sub-1x partial refunds (rev 7: was 1 in 14)
    "base_mid":       (140,     5.0),      # mid symbols, small clusters (rev 7: was 1 in 100)
    "base_large":     (600,     13.0),     # (rev 7: was 1 in 400)
    "base_high":      (1000,    26.0),
    "base_wild":      (140,     8.0),      # a wild multiplied a winning cluster
    "base_chain":     (120,     8.0),      # a win cascades into more (rev 7: was 1 in 70)
    "base_blue":      (24,      0.8),      # base Blue Souls (rev 7: was 1 in 17)
    # revision 7: the three base-game moments (PLAN-rev7.md)
    "base_soulfall":  (90,      6.0),      # a soul falls: Angel's Mercy or Demon's Claim
    "base_scales":    (350,     20.0),     # a chain tips the Scales: Blessing or Burning
    "base_rift":      (400,     9.0),      # the Earth row tears open
    # revision 7d: the x500 Wild really pays, inside a 6-7 royal cluster (150x to 1,350x, about 570x)
    "base_wild500":   (50000,   570.0),
    "soul_link":      (60,      11.0),
    "soul_tied":      (300,     32.0),
    "pearly_gates":   (1800,    115.0),
    "river_styx":     (1800,    104.0),
    "six_to_heaven":  (120000,  750.0),
}
# base_low RTP is the residual to MODE_RTP (rev 7: was 16). Rev 7d: 26 (was 23), so the 1x-3x tier
# still averages about 2.4x once the x500 Wild's hit takes its RTP (at 23 it fell to 2.14x and the
# optimizer could not converge)
BASE_LOW_HR = 26.0
BASE_WINCAP_RTP = Decimal("0.025")    # exact 100000x -> 1 in 4,000,000

# ----------------------------------------------------------------------------
# Soul's Choice (revision 6): three tiers at 125x / 250x / 500x, card odds exact (one fence per card,
# hit rate 1 / odds). A card is worth the same in every tier it appears in, so the tiers form one
# ladder: Earth Bound 2.2x, Soul Link 92x, Soul Tied 181x, five Scatters 380x, five Scatters with
# Judgement 720x, Six to Heaven (the 500x tier's top card) the rest of its tier's return.
# ----------------------------------------------------------------------------
CHOICE_ODDS = {
    "souls_choice_125": {"earth_bound": 0.30, "soul_link": 0.30, "soul_tied": 0.30, "five": 0.10},
    "souls_choice_250": {"earth_bound": 0.30, "soul_tied": 0.30, "five": 0.30, "five_judgement": 0.10},
    "souls_choice_500": {"earth_bound": 0.30, "five": 0.30, "five_judgement": 0.30, "six_to_heaven": 0.10},
}
CHOICE_COST = {"souls_choice_125": 125.0, "souls_choice_250": 250.0, "souls_choice_500": 500.0}
CARD_VALUE = {"earth_bound": 2.2, "soul_link": 92.0, "soul_tied": 181.0,
              "five": 380.0, "five_judgement": 720.0}
CHOICE_WINCAP_RTP = {"souls_choice_500": Decimal("0.025"),   # exact 100000x -> 1 in 8,000 at 500x
                     # revision 7c: the lower tiers can reach the max win too, 1 in a million
                     "souls_choice_125": Decimal("0.0008"),
                     "souls_choice_250": Decimal("0.0004")}
CHOICE_RESIDUAL = {"souls_choice_125": "five", "souls_choice_250": "five_judgement",
                   "souls_choice_500": "six_to_heaven"}       # takes the tier's rounding


def _choice_fence_table(mode):
    """card criterion -> (probability, average win in x bet); the residual card balances the RTP."""
    cost = Decimal(str(CHOICE_COST[mode]))
    wincap_rtp = CHOICE_WINCAP_RTP.get(mode, Decimal(0))
    wincap_p = float(wincap_rtp) * float(cost) / WINCAP
    out, used = {}, wincap_rtp
    for card, p in CHOICE_ODDS[mode].items():
        if card == CHOICE_RESIDUAL[mode]:
            continue
        out[card] = (p, CARD_VALUE[card])
        used += _r5(Decimal(str(p * CARD_VALUE[card])) / cost)
    card = CHOICE_RESIDUAL[mode]
    p = CHOICE_ODDS[mode][card] - wincap_p
    left = MODE_RTP - used
    out[card] = (p, float(left * cost) / p)
    return out


def _choice_targets():
    from run import choice_criterion
    t = {}
    for mode in CHOICE_ODDS:
        for card, (_p, avg) in _choice_fence_table(mode).items():
            t[choice_criterion(mode, card)] = avg
    return t


ETERNAL_WINCAP_RTP = Decimal("0.025")   # exact 100000x -> 1 in 8,000 (cost 500)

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
#   * the max win is 100,000x (revision 6); the books themselves are unchanged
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
    "soul_link": {"criterion": "buy_soul_link", "cost": 20.0, "bands": _BANDS},
    "soul_tied": {"criterion": "buy_soul_tied", "cost": 80.0, "bands": _BANDS},
    "eternal_soul_collect": {"criterion": "eternal_soul_collect", "cost": 500.0, "bands": _BANDS},
    "soul_fall_spin": {"criterion": "buy_soul_fall", "cost": 25.0, "bands": _BANDS},
    "rift_spin": {"criterion": "buy_rift", "cost": 50.0, "bands": _BANDS},
    "scales_spin": {"criterion": "buy_scales", "cost": 100.0, "bands": _BANDS},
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


# revision 7c: every buy can reach the max win. RTP of the exact 100000x fence, sized for 1 in a
# million buys: rtp = 100000 / 1,000,000 / cost = 0.1 / cost.
BUY_WINCAP_RTP = {"soul_link": Decimal("0.005"),        # 1 in 1,000,000 at 20x
                  "soul_fall_spin": Decimal("0.004"),  # at 25x
                  "rift_spin": Decimal("0.002"),        # at 50x
                  "scales_spin": Decimal("0.001")}       # at 100x
MAX_OR_NOTHING_COST = 2000.0


def buy_mode(mode):
    """A feature buy, shaped by BUY_TARGETS (one fence per payout band), with its exact max-win
    fence first when it has one."""
    target = BUY_TARGETS[mode]
    if mode not in BUY_WINCAP_RTP:
        return _mode(banded_fences(target, MODE_RTP))
    return _mode({
        f"{target['criterion']}_wincap": _cond(
            rtp=float(BUY_WINCAP_RTP[mode]), av_win=WINCAP, search_conditions=WINCAP),
        **banded_fences(target, MODE_RTP - BUY_WINCAP_RTP[mode]),
    })


def max_or_nothing_mode():
    """Max or Nothing (revision 7c): exactly 100000x or exactly 0. The max win takes the whole RTP,
    so it comes 1 in 2000 / (100000 * 0.964) ~ 1 in 52 buys."""
    return _mode({
        "max_or_nothing_heaven": _cond(rtp=float(MODE_RTP), av_win=WINCAP, search_conditions=WINCAP),
        "max_or_nothing_hell": _cond(rtp=0, av_win=0, search_conditions=0),
    })


def souls_choice_mode(mode):
    """One fence per card, at the card's exact odds; the 500x tier also has its exact max win."""
    from run import choice_criterion
    conds = {}
    if mode in CHOICE_WINCAP_RTP:
        conds[choice_criterion(mode, "wincap")] = _cond(
            rtp=float(CHOICE_WINCAP_RTP[mode]), av_win=WINCAP, search_conditions=WINCAP)
    cost = Decimal(str(CHOICE_COST[mode]))
    for card, (p, avg) in _choice_fence_table(mode).items():
        crit = choice_criterion(mode, card)
        conds[crit] = _cond(rtp=float(_r5(Decimal(str(p * avg)) / cost)), hr=1.0 / p,
                            search_conditions=_by_criterion(crit))
    # rounding: the residual card absorbs it so the fences sum to exactly MODE_RTP
    resid = choice_criterion(mode, CHOICE_RESIDUAL[mode])
    total = sum(Decimal(str(c["rtp"])) for c in conds.values())
    conds[resid]["rtp"] = float(Decimal(str(conds[resid]["rtp"])) + MODE_RTP - total)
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
ENHANCED_FENCES = ("soul_link", "soul_tied", "pearly_gates", "river_styx", "six_to_heaven")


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
        **{n: enhancer_mode(n, k, c) for n, (k, c) in _enhancers().items()},
        "soul_link": buy_mode("soul_link"),
        "soul_tied": buy_mode("soul_tied"),
        "soul_fall_spin": buy_mode("soul_fall_spin"),
        "rift_spin": buy_mode("rift_spin"),
        "scales_spin": buy_mode("scales_spin"),
        "max_or_nothing": max_or_nothing_mode(),
        "eternal_soul_collect": eternal_mode(),
        **{m: souls_choice_mode(m) for m in CHOICE_ODDS},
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
