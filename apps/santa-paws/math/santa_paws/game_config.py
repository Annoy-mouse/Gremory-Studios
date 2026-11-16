"""Santa Paws - Stake Engine Math SDK game config.

Every number comes from math_settings.json (the single source of truth). Edit that file, not this one.
Rules: SPEC.md. 6 reels x 4 rows, 4,096 ways, tumbles, Multiplier Wilds that add along a way.
"""

import json
import os
from math import comb

from src.config.betmode import BetMode
from src.config.config import Config
from src.config.distributions import Distribution

HERE = os.path.dirname(os.path.abspath(__file__))


def load_settings():
    with open(os.path.join(HERE, "math_settings.json"), "r", encoding="UTF-8") as f:
        return json.load(f)


def tier_probs(q, reels=6):
    """P(exactly n Scatters) on an opening grid where each reel holds one Scatter with chance q."""
    return {n: comb(reels, n) * q**n * (1 - q) ** (reels - n) for n in range(reels + 1)}


def solve_scatter_q(entry_rate, reels=6):
    """Per-reel Scatter chance giving P(3 or more Scatters) = entry_rate."""
    lo, hi = 0.0, 1.0
    for _ in range(200):
        mid = (lo + hi) / 2
        p = sum(v for n, v in tier_probs(mid, reels).items() if n >= 3)
        lo, hi = (mid, hi) if p < entry_rate else (lo, mid)
    return (lo + hi) / 2


class GameConfig(Config):
    """Santa Paws configuration (singleton, like the SDK examples)."""

    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super().__new__(cls)
        return cls._instance

    def __init__(self):
        super().__init__()
        m = load_settings()
        self.math = m
        self.game_id = "santa_paws"
        self.provider_number = 0
        self.provider_name = "gremory_studios"
        self.game_name = "Santa Paws"
        self.working_name = "Santa Paws"
        self.wincap = float(m["wincap"])
        self.win_type = "ways"
        self.rtp = float(m["target_rtp"])
        self.construct_paths()

        self.num_reels = int(m["reels"])
        self.num_rows = [int(m["rows"])] * self.num_reels
        self.include_padding = False

        # pay table: (kind, symbol) -> x base bet per way
        self.paytable = {}
        for sym, pays in m["pays"].items():
            for kind, value in pays.items():
                if float(value) > 0:
                    self.paytable[(int(kind), sym)] = float(value)
        # the same pays in tenths of the bet, so every win is an exact integer (multiples of 0.1x)
        self.pay_tenths = {}
        for (kind, sym), value in self.paytable.items():
            tenths = round(value * 10)
            assert abs(tenths - value * 10) < 1e-9, f"{sym} x{kind} pays {value}: must be a multiple of 0.1"
            self.pay_tenths[(kind, sym)] = tenths

        self.special_symbols = {"wild": ["W", "M"], "scatter": ["S"], "multiplier": ["M"]}

        self.mult_values = [int(v) for v in m["mult_values"]]
        self.guaranteed_refill = set(m["guaranteed_refill"])
        self.bonus_tiers = {int(k): v for k, v in m["bonus_tiers"].items()}
        self.buy_modes = {k: int(v) for k, v in m["buy_modes"].items()}
        fs = m["free_spins"]
        self.freespin_triggers = {
            self.basegame_type: {n: int(fs["start"]) for n in self.bonus_tiers},
            self.freegame_type: {3: int(fs["retrigger"])},
        }

        # Scatter chance per reel on an opening grid: base, and the Enhancer (any bonus x enhancer_factor)
        self.base_bonus_rate = float(m["base_bonus_rate"])
        self.enhancer_bonus_rate = self.base_bonus_rate * float(m["enhancer_factor"])
        self.scatter_q = {
            "base": solve_scatter_q(self.base_bonus_rate, self.num_reels),
            "enhancer": solve_scatter_q(self.enhancer_bonus_rate, self.num_reels),
        }
        self.scatter_q_free = float(m["scatter_reel_free"])

        # Boards are drawn cell by cell from symbol weights (game_calculations.py). These strips are only
        # the padding the SDK writes into the front-end config.
        strip = []
        for sym, w in m["symbol_weights"]["base"].items():
            strip += [sym] * max(1, int(round(float(w))))
        self.reels = {"BR0": [list(strip) for _ in range(self.num_reels)]}
        self.padding_reels[self.basegame_type] = self.reels["BR0"]
        self.padding_reels[self.freegame_type] = self.reels["BR0"]

        reel_w = {self.basegame_type: {"BR0": 1}, self.freegame_type: {"BR0": 1}}

        def cond(force_freegame=False, n=None, **extra):
            c = {"reel_weights": reel_w, "force_freegame": force_freegame, "force_wincap": False}
            if n is not None:
                c["scatter_count"] = n
            c.update(extra)
            return c

        def mode(name, is_feature, is_buybonus, dists):
            return BetMode(
                name=name,
                cost=float(m["costs"][name]),
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=is_feature,
                is_buybonus=is_buybonus,
                distributions=dists,
            )

        def tier(n, quota):
            # Hidden (6 Scatters) is the guaranteed max-win bonus: only rounds ending on the cap are kept
            win = self.wincap if self.bonus_tiers[n] == "hidden" else None
            return Distribution(criteria=f"fg{n}", quota=quota, win_criteria=win, conditions=cond(True, n))

        def spin_groups(zero, win):
            return [
                Distribution(criteria="0", quota=zero, win_criteria=0.0, conditions=cond()),
                Distribution(criteria="basegame", quota=win, conditions=cond()),
            ]

        # Quotas only set how many rounds of each kind are simulated. How often each kind really happens
        # is set afterwards by natural_weights.py (natural Scatter odds, every mode at target_rtp).
        self.bet_modes = [
            mode("base", True, False, spin_groups(0.3, 0.45) + [tier(3, 0.15), tier(4, 0.06), tier(5, 0.03), tier(6, 0.01)]),
            mode("enhancer", True, False, spin_groups(0.25, 0.4) + [tier(3, 0.2), tier(4, 0.09), tier(5, 0.045), tier(6, 0.015)]),
            mode("bonus_normal", False, True, [tier(3, 1.0)]),
            mode("bonus_super", False, True, [tier(4, 1.0)]),
            mode("bonus_epic", False, True, [tier(5, 1.0)]),
            mode("bonus_xdrop", False, True, spin_groups(0.4, 0.6)),
            mode("bonus_degen", False, True, spin_groups(0.4, 0.6)),
        ]
