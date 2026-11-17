"""
SOUL COLLECTOR - Stake Engine game entry point  (math rev 2)
=============================================================
Copy to games/soul/run.py in the math-sdk repo, then:
    python3 games/soul/run.py

GEOMETRY (one authoritative location)
-------------------------------------
MAX_ROWS = 14 | MAX_COLS = 7 | MAX_POSITIONS = 98 | EARTH_ROW = 7
    rows 0-6  Heaven (7 rows)
    row  7    Earth centreline (neutral)
    rows 8-13 Hell (6 rows)
Round opens with 30 positions (rows 5-9, cols 0-5).

WINS
----
Orthogonal clusters, minimum MIN_CLUSTER = 6 ("6 matches").
WINCAP = 250000.0 is the SOLE cap, in multiples of the bet.
Cascade multiplier = 1 + wave index, capped at CASCADE_MULT_CAP.
Winning positions unlock their locked neighbours.

SCATTERS
--------
Scatters land ONLY on the opening deal and never move. At most
MAX_SCATTERS = 6 can ever be on the board (extras are replaced by ordinary
symbols). Ladder, six evaluated first:
  3 -> Soul Collect 3   (3 spins, original 30-position grid)
  4 -> Soul Collect 4   (5 spins, inherit grid)
  5 -> centreline route:
         3+ in Heaven            -> Pearly Gates (7 spins)
         3+ in Hell              -> River Styx   (6 spins)
         tie-break (no side 3+)  -> random draw: 40% Pearly Gates (Heaven),
                                    60% River Styx (Hell)
  6 -> Six to Heaven    (8 spins, full 98-position grid)

SOULS
-----
BLUE   0.2x-500x, held          PURPLE +1..+3 spins, held
GOLDEN unlocks 3-10 positions (in Eternal a Golden roll transforms into
       a Blue instead - no unlock)
GREEN  2x-50x on up to 5 held Blues
BLACK  absorbs all held Blues, stores the total, stays held
PRISM  2x-50x whole-feature multiplier, stacks multiplicatively,
       applied once at the end; only in Pearly Gates / River Styx /
       Six to Heaven / Eternal.
There is NO base-game soul event.

MODES (cost in x bet)
---------------------
base 1 | soul_collect_3 30 | soul_collect_4 100 | souls_choice 200 |
eternal_soul_collect 500
souls_choice (Mystery): 40% nothing / 27% Pearly Gates / 27% River Styx /
6% Six to Heaven.  Final odds are set by the optimizer fences
(game_optimization.py), because each branch is its own criterion.

MONEY UNITS IN BOOKS
--------------------
Every amount in an event is an INTEGER in hundredths of a bet
(150 = 1.5x), same as payoutMultiplier.

RTP
---
Quotas below are SIMULATION COVERAGE ONLY. Final RTP, hit rate and feature
frequency come from the optimised lookup-table weights.
"""

import random
from types import SimpleNamespace

from src.config.config import Config
from src.config.betmode import BetMode
from src.config.distributions import Distribution
from src.state.books import Book
from src.state.state import GeneralGameState as BaseGameState

# ---------------------------------------------------------------------------
# GEOMETRY
# ---------------------------------------------------------------------------
MAX_ROWS = 14
MAX_COLS = 7
MAX_POSITIONS = MAX_ROWS * MAX_COLS          # 98
EARTH_ROW = 7

INIT_ROW_LO = EARTH_ROW - 2                  # 5
INIT_ROW_HI = EARTH_ROW + 2                  # 9
INIT_COL_END = 5                             # cols 0..5

MIN_CLUSTER = 6
MAX_CLUSTER = MAX_POSITIONS                  # 98
MAX_SCATTERS = 6
FEATURE_SCATTER_RATE = 0.03    # chance per feature spin that one Scatter lands (upgrade ladder)
LATE_LAND_CHANCE = 0.75        # scheduled (planted) late Scatter: chance per cascade wave
LATE_PLAN = ((0, 0.65), (1, 0.25), (2, 0.10))   # how many trigger Scatters arrive late
TIE_BREAK_PEARLY = 0.40        # 5-scatter tie: 40% Pearly Gates (Heaven), 60% River Styx (Hell)
WINCAP = 250000.0
PAYTABLE_SCALE = 4.60
CASCADE_MULT_CAP = 6

SCATTER = "S"

LOW_SYMBOLS = {"J", "Q", "K", "A"}
MID_SYMBOLS = {"L1", "L2", "M1", "M2"}      # Wings, Pitchfork, Red Book, Purple Book
HIGH_SYMBOLS = {"H1", "H2"}                  # Demon, Angel
ALL_PAYING = LOW_SYMBOLS | MID_SYMBOLS | HIGH_SYMBOLS


def _c(x):
    """x-bet float -> integer hundredths (the unit used in every event)."""
    return int(round(x * 100))


# ---------------------------------------------------------------------------
# PAYTABLE - sizes 6..98 (designer bands + three extension bands)
# ---------------------------------------------------------------------------
# The (5,5) band is retired: size 5 no longer forms a win. Its value stays in
# V84 only so the approved designer table is unchanged.
BANDS = [(5,5),(8,8),(12,12),(13,15),(16,20),(21,25),(26,30),(31,40),
         (41,50),(51,60),(61,70),(71,83),(84,84),
         (85,90),(91,97),(98,98)]

# sizes 6,7,9,10 pay the "8" value; 11 pays the "12" value
SNAP = {6: 8, 7: 8, 9: 8, 10: 8, 11: 12}

V84 = {
    "J":  [0.10,0.25,0.50,0.75,1.25,2,3,5,8,12,18,30,50],
    "Q":  [0.20,0.50,1.00,1.50,2.50,4,6,10,16,25,40,65,100],
    "K":  [0.30,0.60,1.20,1.80,3,5,8,13,20,32,50,80,125],
    "A":  [0.40,0.80,1.60,2.40,4,6.5,10,16,25,40,65,100,160],
    "L1": [0.60,1.20,2.40,3.50,6,10,16,25,40,65,100,160,250],
    "L2": [0.60,1.20,2.40,3.50,6,10,16,25,40,65,100,160,250],
    "M1": [0.80,1.60,3.20,5,8,13,20,32,50,80,125,200,320],
    "M2": [0.80,1.60,3.20,5,8,13,20,32,50,80,125,200,320],
    "H1": [1.20,2.50,5.00,8,13,20,32,50,80,125,200,320,500],
    "H2": [1.20,2.50,5.00,8,13,20,32,50,80,125,200,320,500],
}

# three extension bands, ratios of each symbol's 84-value (flagged for review)
NEW_BAND_RATIOS = [(85, 90, 1.30), (91, 97, 1.60), (98, 98, 1.90)]


def _band_value_table(vals):
    """size -> pre-scale multiplier across 5..98."""
    by_size = {}
    for (lo, hi), v in zip(BANDS[:13], vals):
        for n in range(lo, hi + 1):
            by_size[n] = v
    grid = {n: by_size[SNAP.get(n, n)] for n in range(5, 85)}
    v84 = grid[84]
    for lo, hi, ratio in NEW_BAND_RATIOS:
        for n in range(lo, hi + 1):
            grid[n] = round(v84 * ratio, 2)
    return grid


BANDED_GRID = {sym: _band_value_table(v) for sym, v in V84.items()}


# Rev 3: the two smallest clusters pay a FRACTION of the size-8 value, so a
# 6- or 7-cluster of a low symbol can pay less than the bet (real sub-1x wins).
# Sizes 8 and up are unchanged from the approved designer table.
SMALL_CLUSTER_FACTOR = {6: 0.25, 7: 0.55}


# the (symbol, size) clusters that pay under 1x: used to plant sub-1x wins
def _tiny_menu():
    return [(sym, n) for sym in ("J", "Q", "K", "A") for n in (6, 7)
            if 0 < round(BANDED_GRID[sym][n] * PAYTABLE_SCALE
                         * SMALL_CLUSTER_FACTOR[n], 2) < 1.0]


def _paytable():
    return {(sym, n): min(WINCAP, round(BANDED_GRID[sym][n] * PAYTABLE_SCALE
                                        * SMALL_CLUSTER_FACTOR.get(n, 1.0), 4))
            for sym in BANDED_GRID for n in range(MIN_CLUSTER, MAX_CLUSTER + 1)}


PAYTABLE = _paytable()
TINY_MENU = _tiny_menu()

BASE_5 = {sym: vals[0] for sym, vals in V84.items()}     # strip ordering only

# ---------------------------------------------------------------------------
# REELS
# ---------------------------------------------------------------------------
MAIN_WEIGHTS = {"J": 8, "Q": 8, "K": 8, "A": 7,
                "L1": 6, "L2": 6, "M1": 5, "M2": 5,
                "H1": 4, "H2": 4}
SCAT_WEIGHTS = dict(MAIN_WEIGHTS, **{SCATTER: 1})

NEIGHBOURS = ((-1, 0), (1, 0), (0, -1), (0, 1))

# share of DEAD spins (the "zero" criterion) that are planted teases
ZERO_TEASE_SCATTER = 0.20     # exactly 2 Scatters on the board
ZERO_TEASE_CLUSTER = 0.20     # a 5-cluster, one short of a win

TARGET_RTP = 0.96
BUY_COSTS = {
    "soul_collect_3": 30.0,
    "soul_collect_4": 100.0,
    "souls_choice": 200.0,
    "eternal_soul_collect": 500.0,
}

MYSTERY_BRANCHES = {"nothing": 0.40, "pearly_gates": 0.27,
                    "river_styx": 0.27, "six_to_heaven": 0.06}
MYSTERY_EXPECTED_FEATURE = {"nothing": None,
                            "pearly_gates": "PEARLY_GATES",
                            "river_styx": "RIVER_STYX",
                            "six_to_heaven": "SIX_TO_HEAVEN"}


class SoulDistribution(Distribution):
    def __init__(self, *args, **kwargs):
        # the SDK keeps the quota private; keep our own copy for the quota maths
        self.soul_quota = kwargs.get("quota")
        conditions = dict(kwargs.get("conditions", {}))
        conditions.setdefault("reel_weights", {})
        kwargs["conditions"] = conditions
        super().__init__(*args, **kwargs)


# ---------------------------------------------------------------------------
# GAME CONFIG
# ---------------------------------------------------------------------------
class GameConfig(Config):
    def __init__(self):
        super().__init__()
        self.game_id = "soul"
        self.provider_number = 0
        self.version = "2.0.0"
        self.wincap = WINCAP
        self.rtp = TARGET_RTP
        self.working_name = "Soul Collector"
        self.game_name = "Soul Collector"
        self.win_type = "cluster"
        self.construct_paths()
        self.num_reels = MAX_COLS
        self.num_rows = [MAX_ROWS] * MAX_COLS
        self.paytable = {(size, symbol): value
                         for (symbol, size), value in PAYTABLE.items()}
        self.special_symbols = {"scatter": [SCATTER]}
        self.include_padding = False
        self.symbol_ids = {s: i for i, s in enumerate(
            ["J", "Q", "K", "A", "L1", "L2", "M1", "M2", "H1", "H2", SCATTER])}

        def feat(name, spins, scatters=None, **extra):
            cond = {"force_feature": name, "starting_spins": spins}
            if scatters:
                cond["trigger_scatters"] = scatters
            cond.update(extra)
            return cond

        sc3 = feat("SOUL_COLLECT_3", 3, 3, grid_inherit=False)
        sc4 = feat("SOUL_COLLECT_4", 5, 4, grid_inherit=True)

        # Candidate quotas are SIMULATION COVERAGE ONLY - never RTP claims.
        base_dists = [
            # dead spins: some plain natural boards, some that LOOK close
            # (2 Scatters, or a 5-cluster one short of a win). One criterion,
            # because every tease book pays 0x and the exact-zero fence owns it.
            SoulDistribution(criteria="zero", quota=0.5, win_criteria=0.0,
                             conditions={"payout": 0}),     # quota set below
            # sub-1x wins (a partial refund): low symbols, 6-7 cluster, pays < 1x
            SoulDistribution(criteria="base_tiny", quota=0.0800,
                             conditions={"tier": "low", "force_tier": "low",
                                         "tier_symbols": sorted(LOW_SYMBOLS),
                                         "min_cluster": 6, "max_cluster": 7,
                                         "plant_menu": TINY_MENU,
                                         "exclude_features": True}),
            SoulDistribution(criteria="base_low", quota=0.1000,
                             conditions={"tier": "low", "force_tier": "low",
                                         "tier_symbols": sorted(LOW_SYMBOLS),
                                         "min_cluster": 6, "max_cluster": 12,
                                         "exclude_features": True}),
            # the 5-6x tier: mid symbols, small clusters
            SoulDistribution(criteria="base_mid", quota=0.0700,
                             conditions={"tier": "mid", "force_tier": "mid",
                                         "tier_symbols": sorted(MID_SYMBOLS),
                                         "min_cluster": 6, "max_cluster": 9,
                                         "exclude_features": True}),
            # the old mid tier: mid symbols, larger clusters (about 12x)
            SoulDistribution(criteria="base_large", quota=0.0400,
                             conditions={"tier": "mid", "force_tier": "mid",
                                         "tier_symbols": sorted(MID_SYMBOLS),
                                         "min_cluster": 9, "max_cluster": 16,
                                         "exclude_features": True}),
            SoulDistribution(criteria="base_high", quota=0.0150,
                             conditions={"tier": "high", "force_tier": "high",
                                         "tier_symbols": sorted(HIGH_SYMBOLS),
                                         "min_cluster": 8, "max_cluster": 16,
                                         "exclude_features": True}),
            SoulDistribution(criteria="soul_collect_3", quota=0.0500,
                             conditions=dict(sc3)),
            SoulDistribution(criteria="soul_collect_4", quota=0.0200,
                             conditions=dict(sc4)),
            SoulDistribution(criteria="pearly_gates", quota=0.0120,
                             conditions=feat("PEARLY_GATES", 7, 5,
                                             grid_inherit=True, allow_prism=True)),
            SoulDistribution(criteria="river_styx", quota=0.0120,
                             conditions=feat("RIVER_STYX", 6, 5,
                                             grid_inherit=True, allow_prism=True)),
            SoulDistribution(criteria="six_to_heaven", quota=0.0080,
                             conditions=feat("SIX_TO_HEAVEN", 8, 6,
                                             full_grid=True, grid_inherit=False,
                                             unlocked_positions=MAX_POSITIONS,
                                             allow_prism=True)),
            SoulDistribution(criteria="wincap", quota=0.0003,
                             win_criteria=WINCAP,
                             conditions=feat("SIX_TO_HEAVEN", 8, 6,
                                             force_wincap=True, cap=WINCAP)),
        ]
        # plain dead spins take whatever quota is left (natural boards)
        _rest = round(1.0 - sum(d.soul_quota for d in base_dists[1:]), 6)
        base_dists[0] = SoulDistribution(
            criteria="zero", quota=_rest, win_criteria=0.0,
            conditions={"payout": 0,
                        "tease_mix": {"scatter": ZERO_TEASE_SCATTER,
                                      "cluster": ZERO_TEASE_CLUSTER}})

        def buy_mode(name, dists):
            return BetMode(name=name, cost=BUY_COSTS[name], rtp=self.rtp,
                           max_win=WINCAP, auto_close_disabled=False,
                           is_feature=False, is_buybonus=True,
                           distributions=dists)

        mystery_dists = [
            SoulDistribution(
                criteria="souls_choice_%s" % branch, quota=q,
                conditions={"mystery_buy": True, "mystery_branch": branch})
            for branch, q in MYSTERY_BRANCHES.items()]

        self.bet_modes = [
            BetMode(name="base", cost=1.0, rtp=self.rtp, max_win=WINCAP,
                    auto_close_disabled=False, is_feature=False,
                    is_buybonus=False, distributions=base_dists),
            buy_mode("soul_collect_3", [SoulDistribution(
                criteria="buy_soul_collect_3", quota=1.0, conditions=dict(sc3))]),
            buy_mode("soul_collect_4", [SoulDistribution(
                criteria="buy_soul_collect_4", quota=1.0, conditions=dict(sc4))]),
            buy_mode("souls_choice", mystery_dists),
            buy_mode("eternal_soul_collect", [
                SoulDistribution(
                    criteria="eternal_soul_collect", quota=0.9998,
                    conditions={"force_feature": "ETERNAL_SOUL_COLLECT",
                                "starting_spins": 8, "full_grid": True,
                                "grid_inherit": False,
                                "unlocked_positions": MAX_POSITIONS,
                                "allow_golden_unlock": False,
                                "golden_replacement": "BLUE",
                                "allow_prism": True}),
                SoulDistribution(
                    criteria="eternal_soul_collect_wincap", quota=0.0002,
                    win_criteria=WINCAP,
                    conditions={"force_feature": "ETERNAL_SOUL_COLLECT",
                                "force_wincap": True}),
            ]),
        ]

    def tier_spec(self):
        return {"low": (LOW_SYMBOLS, 6, 7),
                "mid": (MID_SYMBOLS, 6, 7),
                "high": (HIGH_SYMBOLS, 8, 12)}


# ---------------------------------------------------------------------------
# GAME STATE
# ---------------------------------------------------------------------------
class GameState(BaseGameState):
    """One paid round per call. The SDK drives this across the whole distribution."""

    # Soul value ranges
    BLUE_LO, BLUE_HI = 0.2, 500.0
    BLUE_STEPS = [0.2, 0.5, 1, 2, 5, 10, 25, 50, 100, 250, 500]
    BLUE_STEPS_W = [400, 280, 180, 100, 55, 25, 12, 5, 2, 1, 1]
    SOUL_COLLECT_3_BLUE_STEPS_W = [600, 400, 220, 110, 45, 18, 7, 3, 1, 0.25, 0.05]
    SOUL_COLLECT_4_BLUE_STEPS_W = [600, 400, 220, 110, 50, 25, 12, 5, 2, 0.5, 0.1]

    GREEN_LO, GREEN_HI = 2.0, 50.0
    GREEN_STEPS = [2, 3, 5, 8, 12, 20, 30, 50]
    GREEN_STEPS_W = [500, 220, 80, 30, 10, 5, 2, 1]
    SOUL_COLLECT_3_GREEN_STEPS_W = [900, 180, 35, 8, 2, 0.5, 0.1, 0.01]
    SOUL_COLLECT_4_GREEN_STEPS_W = [700, 250, 80, 30, 10, 3, 0.5, 0.1]
    GREEN_TARGETS_MAX = 5

    PURPLE_LO, PURPLE_HI = 1, 3
    GOLD_LO, GOLD_HI = 3, 10

    PRISM_LO, PRISM_HI = 2.0, 50.0
    PRISM_STEPS = [2, 3, 5, 8, 12, 20, 30, 50]
    PRISM_STEPS_W = [700, 220, 60, 20, 8, 3, 2, 1]
    PRISM_RATE = 0.025

    # Per-spin roll after landings: PRISM < .025 (prism features only),
    # GREEN .10-.22 (prism features) or 0-.22 (others), BLACK .22-.30
    GREEN_CUT, BLACK_CUT, PRISM_QUIET_CUT = 0.22, 0.30, 0.10

    PRISM_FEATURES = {"PEARLY_GATES", "RIVER_STYX", "SIX_TO_HEAVEN",
                      "ETERNAL_SOUL_COLLECT"}
    FULL_GRID_FEATURES = {"SIX_TO_HEAVEN", "ETERNAL_SOUL_COLLECT"}

    # Fixed Scatter spots used by Mystery (all inside the 30-position start grid)
    MYSTERY_SPOTS = {
        "pearly_gates": [(5, 0), (5, 1), (6, 2), (7, 3), (8, 4)],
        "river_styx":   [(5, 0), (7, 1), (8, 2), (9, 3), (9, 4)],
        "six_to_heaven": [(5, 0), (5, 1), (6, 2), (7, 3), (8, 4), (9, 5)],
    }

    # Fallback fixed spots for forced Scatter plants
    FEATURE_SPOTS = {
        "SOUL_COLLECT_3": [(5, 1), (6, 2), (8, 3)],
        "SOUL_COLLECT_4": [(5, 0), (6, 2), (8, 3), (9, 5)],
        "PEARLY_GATES":   [(5, 0), (5, 1), (6, 2), (8, 3), (9, 5)],
        "RIVER_STYX":     [(5, 0), (6, 1), (8, 2), (9, 3), (8, 4)],
        "SIX_TO_HEAVEN":  [(5, 0), (5, 1), (6, 2), (8, 3), (9, 4), (9, 5)],
    }
    FEATURE_SCATTERS = {"SOUL_COLLECT_3": 3, "SOUL_COLLECT_4": 4,
                        "PEARLY_GATES": 5, "RIVER_STYX": 5, "SIX_TO_HEAVEN": 6}

    STARTING_SPINS = {
        "SIX_TO_HEAVEN": 8, "ETERNAL_SOUL_COLLECT": 8,
        "SOUL_COLLECT_4": 5, "SOUL_COLLECT_3": 3,
        "PEARLY_GATES": 7, "RIVER_STYX": 6,
    }

    MAX_CRITERION_ATTEMPTS = 12

    def __init__(self, config):
        super().__init__(config)
        self.config = config
        self.paytable = PAYTABLE

    def assign_special_sym_function(self):
        self.special_symbol_functions = {}

    def run_freespin(self):
        raise RuntimeError("Soul features are resolved within run_spin().")

    def run_sims(self, betmode_copy_list, betmode, sim_to_criteria,
                 total_threads, total_repeats, num_sims, thread_index,
                 repeat_count, compress=True, write_event_list=True,
                 simulation_seeds=None):
        # The SDK keeps this sidecar list across modes on a reused game state.
        if simulation_seeds is None:
            simulation_seeds = []
        self._payout_ints = []
        return super().run_sims(
            betmode_copy_list, betmode, sim_to_criteria, total_threads,
            total_repeats, num_sims, thread_index, repeat_count, compress,
            write_event_list, simulation_seeds)

    # -- geometry helpers ----------------------------------------------
    def _initial_mask(self):
        mask = [[False] * MAX_COLS for _ in range(MAX_ROWS)]
        for r in range(INIT_ROW_LO, INIT_ROW_HI + 1):
            for c in range(0, INIT_COL_END + 1):
                mask[r][c] = True
        return mask

    @staticmethod
    def _zone(row):
        if row < EARTH_ROW:
            return "HEAVEN"
        if row == EARTH_ROW:
            return "EARTH"
        return "HELL"

    @staticmethod
    def _full_mask():
        return [[True] * MAX_COLS for _ in range(MAX_ROWS)]

    @staticmethod
    def _count_open(mask):
        return sum(1 for row in mask for v in row if v)

    @staticmethod
    def _snapshot(board, mask):
        """14x7 copy of the board; locked positions are None."""
        return [[board[r][c] if mask[r][c] else None for c in range(MAX_COLS)]
                for r in range(MAX_ROWS)]

    def _strip(self, weights):
        return [s for s, n in sorted(weights.items(),
                         key=lambda kv: -BASE_5.get(kv[0], 0.0))
                for _ in range(n)]

    def _deal(self, mask, rng, weights):
        strip = self._strip(weights)
        board = [[None] * MAX_COLS for _ in range(MAX_ROWS)]
        for r in range(MAX_ROWS):
            for c in range(MAX_COLS):
                if mask[r][c]:
                    board[r][c] = rng.choice(strip)
        return board

    @staticmethod
    def _scatter_cells(board, mask):
        return [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                if mask[r][c] and board[r][c] == SCATTER]

    def _clear_scatters(self, board, mask, rng):
        strip = self._strip(MAIN_WEIGHTS)
        for r, c in self._scatter_cells(board, mask):
            board[r][c] = rng.choice(strip)

    def _cap_scatters(self, board, mask, rng):
        """Never more than MAX_SCATTERS on the board."""
        cells = self._scatter_cells(board, mask)
        if len(cells) > MAX_SCATTERS:
            strip = self._strip(MAIN_WEIGHTS)
            for r, c in rng.sample(cells, len(cells) - MAX_SCATTERS):
                board[r][c] = rng.choice(strip)

    def _paid_size(self, n):
        """The paid size IS the physical cluster size. Nothing is clamped."""
        return min(max(n, MIN_CLUSTER), MAX_CLUSTER)

    def _cascade_mult(self, wave_index):
        return min(CASCADE_MULT_CAP, 1 + wave_index)

    # -- clusters -------------------------------------------------------
    def _clusters(self, board, mask):
        visited = [[False] * MAX_COLS for _ in range(MAX_ROWS)]
        out = []
        for r in range(MAX_ROWS):
            for c in range(MAX_COLS):
                if not mask[r][c] or visited[r][c]:
                    continue
                sym = board[r][c]
                if not sym or sym == SCATTER:
                    continue
                visited[r][c] = True
                q, cells = [(r, c)], [(r, c)]
                while q:
                    cr, cc = q.pop(0)
                    for dr, dc in NEIGHBOURS:
                        nr, nc = cr + dr, cc + dc
                        if (0 <= nr < MAX_ROWS and 0 <= nc < MAX_COLS
                                and mask[nr][nc] and not visited[nr][nc]
                                and board[nr][nc] == sym):
                            visited[nr][nc] = True
                            q.append((nr, nc))
                            cells.append((nr, nc))
                if len(cells) >= MIN_CLUSTER:
                    out.append({"symbol": sym,
                                "cluster_size": len(cells),
                                "positions": cells})
        return out

    def _classify(self, clusters):
        """Round tier = symbol group of the best winning cluster (any size)."""
        tier = 0
        for cl in clusters:
            s = cl["symbol"]
            if s in HIGH_SYMBOLS:
                return 3
            if s in MID_SYMBOLS:
                tier = max(tier, 2)
            elif s in LOW_SYMBOLS:
                tier = max(tier, 1)
        return tier

    def _unlock(self, mask, positions):
        opened = []
        for wr, wc in positions:
            for dr, dc in NEIGHBOURS:
                nr, nc = wr + dr, wc + dc
                if (0 <= nr < MAX_ROWS and 0 <= nc < MAX_COLS and not mask[nr][nc]):
                    mask[nr][nc] = True
                    opened.append((nr, nc))
        return opened

    def _cascade(self, board, mask, rng, weights, natural_scatter=False):
        """Gravity refill. Scatters are FIXED: they never fall, never move,
        never duplicate. Everything else in the column compresses downward
        around them and fresh symbols fill from the top.

        With natural_scatter=True a fresh cell may also land a Scatter (same
        odds as the opening deal) while fewer than MAX_SCATTERS are on the
        board. Returns (fresh_cells, landed_scatters)."""
        plain = self._strip(weights)
        strip = self._strip(SCAT_WEIGHTS) if natural_scatter else plain
        count = len(self._scatter_cells(board, mask))
        fresh_cells, landed = [], []
        for c in range(MAX_COLS):
            rows = [r for r in range(MAX_ROWS)
                    if mask[r][c] and board[r][c] != SCATTER]
            survivors = [board[r][c] for r in rows if board[r][c] is not None]
            fresh = []
            for _ in range(len(rows) - len(survivors)):
                x = rng.choice(strip)
                if x == SCATTER:
                    if count >= MAX_SCATTERS:
                        x = rng.choice(plain)
                    else:
                        count += 1
                fresh.append(x)
            column = fresh + survivors
            for i, r in enumerate(rows):
                board[r][c] = column[i]
            for i in range(len(fresh)):
                fresh_cells.append((rows[i], c))
                if fresh[i] == SCATTER:
                    landed.append((rows[i], c))
        return fresh_cells, landed

    # -- Soul Collect ---------------------------------------------------
    def _blue_weights_for(self, feature):
        if feature == "SOUL_COLLECT_3":
            return self.SOUL_COLLECT_3_BLUE_STEPS_W
        if feature == "SOUL_COLLECT_4":
            return self.SOUL_COLLECT_4_BLUE_STEPS_W
        return self.BLUE_STEPS_W

    def _green_weights_for(self, feature):
        if feature == "SOUL_COLLECT_3":
            return self.SOUL_COLLECT_3_GREEN_STEPS_W
        if feature == "SOUL_COLLECT_4":
            return self.SOUL_COLLECT_4_GREEN_STEPS_W
        return self.GREEN_STEPS_W

    def _land_soul(self, orb, pos, rng, held, mask, book, feature,
                   force_cap, spins_left, seq, allow_golden):
        """Land one BLUE / PURPLE / GOLDEN soul. Returns (spins_left, seq).
        (GREEN, BLACK and PRISM are never landed - they come from the
        per-spin roll in _soul_feature.)"""
        if orb == "GOLDEN":
            locked = [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                      if not mask[r][c]]
            if allow_golden and len(locked) >= self.GOLD_LO:
                n = rng.randint(self.GOLD_LO, self.GOLD_HI)
                opened = rng.sample(locked, min(n, len(locked)))
                for (r, c) in opened:
                    mask[r][c] = True
                held[pos] = {"orb": "GOLDEN", "value": None, "opened": len(opened)}
                book.add_event({"index": seq, "type": "soul", "orb": "GOLDEN",
                                "position": [pos[0], pos[1]],
                                "opened": len(opened),
                                "positions": [[r, c] for r, c in opened],
                                "remainingSpins": spins_left})
                return spins_left, seq + 1
            if not allow_golden:                 # Eternal: Golden becomes Blue
                book.add_event({"index": seq, "type": "golden_replace",
                                "position": [pos[0], pos[1]],
                                "replacementOrb": "BLUE"})
                seq += 1
            orb = "BLUE"

        if orb == "BLUE":
            v = (self.BLUE_HI if force_cap else
                 rng.choices(self.BLUE_STEPS,
                             weights=self._blue_weights_for(feature), k=1)[0])
            held[pos] = {"orb": "BLUE", "value": round(float(v), 2)}
            book.add_event({"index": seq, "type": "soul", "orb": "BLUE",
                            "position": [pos[0], pos[1]], "value": _c(v),
                            "remainingSpins": spins_left})
            return spins_left, seq + 1

        if orb == "PURPLE":
            add = rng.randint(self.PURPLE_LO, self.PURPLE_HI)
            held[pos] = {"orb": "PURPLE", "value": None, "spins": add}
            spins_left += add
            book.add_event({"index": seq, "type": "soul", "orb": "PURPLE",
                            "position": [pos[0], pos[1]],
                            "addedSpins": add, "remainingSpins": spins_left})
            return spins_left, seq + 1

        raise RuntimeError("Unknown landed orb type: %r" % (orb,))

    @staticmethod
    def _first_free(mask, held):
        return next(((r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                     if mask[r][c] and (r, c) not in held), None)

    def _soul_feature(self, rng, feature, spins, book, inherit_mask=None,
                      force_cap=False, seq=0, scatter_pos=None):
        """
        One reusable Soul Collect state machine for natural AND bought features.
        Returns (feature_total_x_bet, seq).
        """
        if feature in self.FULL_GRID_FEATURES:
            mask = self._full_mask()
        elif feature == "SOUL_COLLECT_3":
            mask = self._initial_mask()          # always the original 30
        elif inherit_mask is not None:
            mask = [row[:] for row in inherit_mask]
        else:
            mask = self._initial_mask()

        scatters = list(scatter_pos) if scatter_pos is not None else None
        held = {}
        collected = 0.0           # Black Soul banked totals
        spins_left = spins
        guard = 0

        while spins_left > 0 and guard < 80:
            guard += 1
            spins_left -= 1
            book.add_event({"index": seq, "type": "featureSpin",
                            "spin": guard, "remainingSpins": spins_left})
            seq += 1

            # --- a late Scatter may land and UPGRADE the feature ---------------
            if (scatters is not None and len(scatters) < MAX_SCATTERS
                    and not force_cap and feature != "ETERNAL_SOUL_COLLECT"
                    and rng.random() < FEATURE_SCATTER_RATE):
                cells = [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                         if mask[r][c] and (r, c) not in held
                         and (r, c) not in scatters]
                if cells:
                    spot = rng.choice(cells)
                    scatters.append(spot)
                    held[spot] = {"orb": "SCATTER", "value": None}
                    a_, b_, n_ = self._centreline_split(scatters)
                    ev = {"index": seq, "type": "scatterLanding",
                          "context": "feature", "spin": guard,
                          "positions": [[spot[0], spot[1]]],
                          "scatterCount": len(scatters),
                          "heavenScatterCount": a_, "earthScatterCount": n_,
                          "hellScatterCount": b_, "upgrade": None}
                    new_feature = self._trigger_from(scatters, rng)
                    if new_feature and new_feature != feature:
                        add = max(0, self._starting_spins(new_feature)
                                  - self._starting_spins(feature))
                        opened = []
                        if self._opens_full_grid(new_feature):
                            opened = [[r, c] for r in range(MAX_ROWS)
                                      for c in range(MAX_COLS) if not mask[r][c]]
                            mask = self._full_mask()
                        spins_left += add
                        ev["upgrade"] = {
                            "from": feature, "to": new_feature,
                            "tieBreak": self._is_tie(scatters),
                            "addedSpins": add, "remainingSpins": spins_left,
                            "fullGrid": self._opens_full_grid(new_feature),
                            "openedPositions": opened,
                            "unlockedPositions": self._count_open(mask)}
                        feature = new_feature
                        book.final_feature = feature
                    book.add_event(ev)
                    seq += 1

            allow_prism = feature in self.PRISM_FEATURES
            allow_golden = feature != "ETERNAL_SOUL_COLLECT"

            # --- land 1-3 souls on open, unoccupied positions ---------------
            free = [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                    if mask[r][c] and (r, c) not in held]
            if free:
                for pos in rng.sample(free, min(len(free), rng.randint(1, 3))):
                    roll_o = 0.0 if force_cap else rng.random()
                    orb = "BLUE" if roll_o < 0.72 else (
                        "PURPLE" if roll_o < 0.86 else "GOLDEN")
                    spins_left, seq = self._land_soul(
                        orb, pos, rng, held, mask, book, feature,
                        force_cap, spins_left, seq, allow_golden)

            # --- one special roll per spin -----------------------------------
            if force_cap:
                prism_count = sum(1 for o in held.values() if o["orb"] == "PRISM")
                roll = 0.0 if allow_prism and prism_count < 2 else 1.0
            else:
                roll = rng.random()

            if allow_prism and roll < self.PRISM_RATE:
                pm = (int(self.PRISM_HI) if force_cap else
                      rng.choices(self.PRISM_STEPS,
                                  weights=self.PRISM_STEPS_W, k=1)[0])
                spot = self._first_free(mask, held)
                if spot:
                    held[spot] = {"orb": "PRISM", "value": None, "prism": int(pm)}
                    book.add_event({"index": seq, "type": "soul", "orb": "PRISM",
                                    "position": [spot[0], spot[1]],
                                    "multiplier": int(pm),
                                    "remainingSpins": spins_left})
                    seq += 1

            elif allow_prism and roll < self.PRISM_QUIET_CUT:
                pass

            elif roll < self.GREEN_CUT:
                eligible = [p for p, o in held.items() if o["orb"] == "BLUE"]
                if eligible:
                    m = rng.choices(self.GREEN_STEPS,
                                    weights=self._green_weights_for(feature), k=1)[0]
                    targets = rng.sample(eligible, min(self.GREEN_TARGETS_MAX,
                                                       len(eligible)))
                    affected = []
                    for t in targets:
                        before = held[t]["value"]
                        held[t]["value"] = round(before * m, 2)
                        affected.append({"position": [t[0], t[1]],
                                         "before": _c(before),
                                         "after": _c(held[t]["value"])})
                    spot = self._first_free(mask, held)
                    if spot:
                        held[spot] = {"orb": "GREEN", "value": None, "mult": m}
                    book.add_event({"index": seq, "type": "soul", "orb": "GREEN",
                                    "position": [spot[0], spot[1]] if spot else None,
                                    "multiplier": m,
                                    "targets": [[t[0], t[1]] for t in targets],
                                    "affectedSouls": affected,
                                    "remainingSpins": spins_left})
                    seq += 1

            elif roll < self.BLACK_CUT:
                values = [o["value"] for o in held.values()
                          if o["orb"] == "BLUE" and o["value"]]
                if values:
                    absorbed = round(sum(values), 2)
                    collected = min(WINCAP, round(collected + absorbed, 2))
                    freed = []
                    for p, o in list(held.items()):
                        if o["orb"] == "BLUE":
                            freed.append([p[0], p[1]])
                            del held[p]
                    spot = (freed[0][0], freed[0][1]) if freed else None
                    if spot:
                        held[spot] = {"orb": "BLACK", "value": None,
                                      "absorbed": absorbed}
                    book.add_event({"index": seq, "type": "soul", "orb": "BLACK",
                                    "position": [spot[0], spot[1]] if spot else None,
                                    "collected": _c(absorbed),
                                    "reopened": freed,
                                    "storedValue": _c(absorbed),
                                    "remainingSpins": spins_left})
                    seq += 1

        # --- resolve ---------------------------------------------------------
        remaining = round(sum(o["value"] for o in held.values()
                              if o["orb"] == "BLUE" and o["value"]), 2)
        win_before_prism = round(collected + remaining, 2)

        prisms = [o["prism"] for o in held.values() if o["orb"] == "PRISM"]
        combined = 1
        for m in prisms:
            combined *= m                    # multiplicative, never additive
        win_after_prism = round(win_before_prism * combined, 2)
        capped = round(min(WINCAP, win_after_prism), 2)

        book.add_event({"index": seq, "type": "prism_resolution",
                        "featureWinBeforePrism": _c(win_before_prism),
                        "prismMultipliers": prisms,
                        "combinedPrismMultiplier": combined,
                        "featureWinAfterPrism": _c(win_after_prism),
                        "cappedFeatureWin": _c(capped)})
        return capped, seq + 1

    # -- Scatter routing --------------------------------------------------
    def _centreline_split(self, pos):
        above = sum(1 for r, _ in pos if r < EARTH_ROW)
        below = sum(1 for r, _ in pos if r > EARTH_ROW)
        neutral = sum(1 for r, _ in pos if r == EARTH_ROW)
        return above, below, neutral

    def _is_tie(self, pos):
        """True for a 5-Scatter layout where neither side has 3+."""
        if len(pos) != 5:
            return False
        above, below, _ = self._centreline_split(pos)
        return above < 3 and below < 3

    def _trigger_from(self, pos, rng=None):
        """
        Natural Scatter ladder, SIX first (never more than six can land).

          3 -> SOUL_COLLECT_3     4 -> SOUL_COLLECT_4     6 -> SIX_TO_HEAVEN
          5 -> 3+ Heaven -> PEARLY_GATES, 3+ Hell -> RIVER_STYX, otherwise
               TIE-BREAK (no side has 3+): random draw from `rng`,
               TIE_BREAK_PEARLY (40%) Pearly Gates, else River Styx (60%).
        """
        n = len(pos)
        if n >= 6:
            return "SIX_TO_HEAVEN"
        if n == 5:
            above, below, _ = self._centreline_split(pos)
            if above >= 3:
                return "PEARLY_GATES"
            if below >= 3:
                return "RIVER_STYX"
            if rng is None:
                raise ValueError("5-Scatter tie-break needs an rng")
            return ("PEARLY_GATES" if rng.random() < TIE_BREAK_PEARLY
                    else "RIVER_STYX")
        if n == 4:
            return "SOUL_COLLECT_4"
        if n == 3:
            return "SOUL_COLLECT_3"
        return None

    def _starting_spins(self, feature):
        return self.STARTING_SPINS.get(feature, 0)

    def _opens_full_grid(self, feature):
        return feature in self.FULL_GRID_FEATURES

    # -- Mystery Buy (Soul's Choice) ---------------------------------------
    def _select_mystery_branch(self, rng):
        """Select the branch once, by MYSTERY_BRANCHES weights."""
        roll, acc = rng.random(), 0.0
        for branch, p in MYSTERY_BRANCHES.items():
            acc += p
            if roll < acc:
                return branch
        return "six_to_heaven"

    def _mystery_buy(self, rng, board, mask, branch=None):
        """
        Returns (selected_branch, forced_feature).

        Every natural Scatter is removed first, so the selected branch is the
        ONLY thing that decides the feature: 'nothing' can never trigger a
        feature, and a planted branch can never be pushed to another route by
        stray Scatters.
        """
        branch = branch or self._select_mystery_branch(rng)
        if branch not in MYSTERY_BRANCHES:
            raise RuntimeError("Unknown Mystery branch: %r" % (branch,))
        self._clear_scatters(board, mask, rng)
        if branch == "nothing":
            return branch, None
        positions = self.MYSTERY_SPOTS[branch]
        for r, c in positions:
            board[r][c] = SCATTER
        feature = self._trigger_from(positions)
        if feature != MYSTERY_EXPECTED_FEATURE[branch]:
            raise RuntimeError("Mystery branch %r routed to %r, expected %r"
                               % (branch, feature, MYSTERY_EXPECTED_FEATURE[branch]))
        return branch, feature

    # -- forced Scatter plants -------------------------------------------
    def _plant_feature(self, board, mask, rng, feature, n_open=None,
                       avoid=(), clear=True):
        """Clear natural Scatters, then plant exactly the Scatters that route
        to `feature`. Positions are random inside the open grid (this also
        exercises the 5-Scatter tie-break); fixed spots are the fallback.
        With n_open < the feature's count only n_open Scatters are planted now
        (the rest arrive late, see _play_round) and routing is checked when
        the last one lands."""
        if clear:
            self._clear_scatters(board, mask, rng)
        n = self.FEATURE_SCATTERS.get(feature)
        if not n:
            return
        open_cells = [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                      if mask[r][c] and (r, c) not in avoid]
        if n_open is not None and n_open < n:
            for r, c in rng.sample(open_cells, n_open):
                board[r][c] = SCATTER
            return
        spots = None
        for _ in range(60):
            cand = rng.sample(open_cells, n)
            if self._trigger_from(cand, rng) == feature:
                spots = cand
                break
        if spots is None:
            spots = self.FEATURE_SPOTS[feature]
        for r, c in spots:
            board[r][c] = SCATTER

    # -- one paid round --------------------------------------------------
    def _play_round(self, sim, rng=None):
        rng = rng or random.Random()
        crit = getattr(sim, "criteria", "") or ""
        cond = getattr(sim, "conditions", {}) or {}

        book = Book(book_id=getattr(sim, "id", 0), criteria=crit)
        mask = self._initial_mask()
        board = self._deal(mask, rng, SCAT_WEIGHTS)
        self._cap_scatters(board, mask, rng)

        # "zero" books are plain natural deals (rejected unless they pay nothing
        # and trigger nothing), so dead spins look like real boards.
        if cond.get("force_tier"):
            self._plant_tier(board, mask, rng, cond["force_tier"], cond)

        tease = cond.get("tease")
        mix = cond.get("tease_mix")
        if tease is None and mix:                  # per-book random tease type
            roll = rng.random()
            if roll < mix.get("scatter", 0.0):
                tease = "scatter"
            elif roll < mix.get("scatter", 0.0) + mix.get("cluster", 0.0):
                tease = "cluster"
        if tease == "scatter":
            # exactly two Scatters: one short of any feature
            self._clear_scatters(board, mask, rng)
            open_cells = [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                          if mask[r][c]]
            for r, c in rng.sample(open_cells, 2):
                board[r][c] = SCATTER
        elif tease == "cluster":
            # a connected 5-cluster of a mid/high symbol: one short of a win
            self._plant_tier(board, mask, rng, "high",
                             {"tier_symbols": sorted(MID_SYMBOLS | HIGH_SYMBOLS),
                              "min_cluster": 5, "max_cluster": 5})

        forced_feature = cond.get("force_feature")
        mystery_selected = None
        feature = None
        pending_late = 0
        # natural late Scatters only in plain rounds; planted features may
        # schedule some of their trigger Scatters to land on later waves
        late_natural = not (forced_feature or cond.get("mystery_buy"))
        if cond.get("mystery_buy"):
            mystery_selected, feature = self._mystery_buy(
                rng, board, mask, cond.get("mystery_branch"))
        elif forced_feature:
            feature = forced_feature
            n_trig = self.FEATURE_SCATTERS.get(feature)
            if (n_trig and not cond.get("force_wincap")
                    and not crit.startswith("buy_")):
                roll, acc = rng.random(), 0.0
                for j, p in LATE_PLAN:
                    acc += p
                    if roll < acc:
                        pending_late = min(j, n_trig)
                        break
            if pending_late:
                # guarantee a first cascade wave: a tiny low-symbol win
                self._clear_scatters(board, mask, rng)
                self._plant_tier(board, mask, rng, "low",
                                 {"plant_menu": TINY_MENU})
                keep = {p for cl in self._clusters(board, mask)
                        for p in cl["positions"]}
                self._plant_feature(board, mask, rng, feature,
                                    n_open=n_trig - pending_late,
                                    avoid=keep, clear=False)
            else:
                self._plant_feature(board, mask, rng, feature)

        total, tier, seq = 0.0, 0, 0

        if mystery_selected is not None:
            book.add_event({"index": seq, "type": "mystery_selection",
                            "selectedBranch": mystery_selected})
            seq += 1

        scatter_pos = self._scatter_cells(board, mask)
        book.add_event({"index": seq, "type": "reveal",
                        "board": self._snapshot(board, mask),
                        "scatterPositions": [[r, c] for r, c in scatter_pos],
                        "unlockedPositions": self._count_open(mask)})
        seq += 1

        # --- cascades ---------------------------------------------------
        for wave in range(80):
            clusters = self._clusters(board, mask)
            if not clusters:
                break
            cm = self._cascade_mult(wave)
            win_cells, wins, raw_wave = [], [], 0.0
            for cl in clusters:
                size = cl["cluster_size"]
                raw = self.paytable[(cl["symbol"], self._paid_size(size))]
                paid = round(raw * cm, 2)
                raw_wave += raw
                win_cells.extend(cl["positions"])
                wins.append({"symbol": cl["symbol"], "kind": size,
                             "win": _c(paid), "rawWin": _c(raw),
                             "positions": [[r, c] for r, c in cl["positions"]],
                             "meta": {}})
            raw_wave = round(raw_wave, 2)
            tier = max(tier, self._classify(clusters))
            total = round(total + raw_wave * cm, 2)

            book.add_event({"index": seq, "type": "winInfo",
                            "cascadeIndex": wave,
                            "cascadeMultiplier": cm,
                            "rawTotalWin": _c(raw_wave),
                            "wins": wins,
                            "totalWin": _c(raw_wave * cm),
                            "runningRoundPayout": _c(min(WINCAP, total))})
            seq += 1

            opened = self._unlock(mask, win_cells)
            if opened:
                book.add_event({"index": seq, "type": "unlock",
                                "positions": [[r, c] for r, c in opened],
                                "unlockedPositions": self._count_open(mask)})
                seq += 1
            for r, c in win_cells:
                board[r][c] = None
            fresh_cells, landed = self._cascade(
                board, mask, rng, MAIN_WEIGHTS, natural_scatter=late_natural)
            if pending_late and fresh_cells and rng.random() < LATE_LAND_CHANCE:
                for _ in range(rng.randint(1, pending_late)):
                    cur = self._scatter_cells(board, mask)
                    cands = [p for p in fresh_cells
                             if board[p[0]][p[1]] != SCATTER]
                    rng.shuffle(cands)
                    completes = pending_late == 1
                    chosen = None
                    for p in cands:
                        if (not completes
                                or self._trigger_from(cur + [p], rng) == feature):
                            chosen = p
                            break
                    if chosen is None:
                        break
                    board[chosen[0]][chosen[1]] = SCATTER
                    landed.append(chosen)
                    pending_late -= 1
            book.add_event({"index": seq, "type": "cascade",
                            "cascadeIndex": wave,
                            "removed": [[r, c] for r, c in win_cells],
                            "board": self._snapshot(board, mask)})
            seq += 1
            if landed:
                now = self._scatter_cells(board, mask)
                a_, b_, n_ = self._centreline_split(now)
                book.add_event({"index": seq, "type": "scatterLanding",
                                "context": "cascade",
                                "cascadeIndex": wave,
                                "positions": [[r, c] for r, c in landed],
                                "scatterCount": len(now),
                                "heavenScatterCount": a_,
                                "earthScatterCount": n_,
                                "hellScatterCount": b_})
                seq += 1
            if total >= WINCAP:
                total = WINCAP
                break

        base_total = total

        # --- scatter ladder (Scatters are fixed, so this is the opening count)
        pos = self._scatter_cells(board, mask)
        if feature is None:
            feature = self._trigger_from(pos, rng)

        # A naturally valid trigger is NEVER suppressed. If this round was
        # assigned a base criterion, the validator rejects it afterwards.
        if feature and total < WINCAP:
            spins = self._starting_spins(feature)
            above, below, neutral = self._centreline_split(pos)
            trigger_event = {"index": seq, "type": "freegame_trigger",
                             "feature": feature,
                             "scatterCount": len(pos),
                             "heavenScatterCount": above,
                             "earthScatterCount": neutral,
                             "hellScatterCount": below,
                             "tieBreak": self._is_tie(pos),
                             "startingSpins": spins,
                             "remainingSpins": spins,
                             "fullGrid": self._opens_full_grid(feature),
                             "unlockedPositions": self._count_open(mask)}
            if mystery_selected:
                trigger_event["mystery_selected"] = mystery_selected
            book.add_event(trigger_event)
            seq += 1
            book.final_feature = feature
            feat_total, seq = self._soul_feature(
                rng, feature, spins, book, inherit_mask=mask,
                force_cap=cond.get("force_wincap", False), seq=seq,
                scatter_pos=(list(pos) if feature != "ETERNAL_SOUL_COLLECT"
                             and not cond.get("force_wincap") else None))
            total = round(total + feat_total, 2)

        total = min(WINCAP, max(0.0, round(total, 2)))
        payout = _c(total)

        book.add_event({"index": seq, "type": "setTotalWin", "amount": payout})
        book.add_event({"index": seq + 1, "type": "finalWin", "amount": payout})
        book.payout_multiplier = payout
        book.criteria = crit
        book.tier = ["none", "low", "mid", "high"][tier]
        book.triggered_feature = feature            # the feature that TRIGGERED
        book.late_unmet = pending_late > 0
        if not hasattr(book, "final_feature"):
            book.final_feature = feature
        book.mystery_selected_branch = mystery_selected
        book.trigger_scatters = len(pos)
        book.triggering_spins = self._starting_spins(feature) if feature else 0
        book.open_tiles = self._count_open(mask)
        book.basegame_payout = min(base_total, total)
        book.freegame_payout = max(0.0, total - book.basegame_payout)
        return book

    def run_spin(self, sim, simulation_seed=None):
        self.reset_seed(sim, seed_override=simulation_seed)
        conditions = self.get_current_distribution_conditions()
        round_spec = SimpleNamespace(
            id=sim, criteria=self.criteria, conditions=conditions)
        seed = sim if simulation_seed is None else simulation_seed
        rng = random.Random(seed + 1)
        result = None

        for _ in range(self.MAX_CRITERION_ATTEMPTS):
            self.reset_book()
            candidate = self._play_round(round_spec, rng=rng)
            if self._round_satisfies(candidate, self.criteria, conditions):
                result = candidate
                break

        if result is None:
            raise RuntimeError(
                "Unable to generate a valid book for criterion %r after %d attempts"
                % (self.criteria, self.MAX_CRITERION_ATTEMPTS))

        self.book = Book(book_id=sim, criteria=self.criteria)
        self.book.events = result.events
        total_win = result.payout_multiplier / 100.0
        base_win = min(result.basegame_payout, total_win)
        free_win = max(0.0, total_win - base_win)

        self.win_manager.update_spinwin(base_win)
        self.win_manager.update_gametype_wins(self.config.basegame_type)
        self.win_manager.reset_spin_win()
        self.win_manager.update_spinwin(free_win)
        self.win_manager.update_gametype_wins(self.config.freegame_type)
        self.update_final_win()

        record_data = {"criterion": self.criteria}
        selected_branch = getattr(result, "mystery_selected_branch", None)
        if selected_branch is not None:
            record_data["mystery_selected_branch"] = selected_branch
        self.record(record_data)

        self.imprint_wins()

    # -- tier plants ---------------------------------------------------------
    def _plant_tier(self, board, mask, rng, tier, cond=None):
        """Overwrite ONE connected shape on the natural deal with a cluster of
        a random symbol from the tier, random size in the tier's range. The
        rest of the board stays the natural random deal (no filler pattern)."""
        cond = cond or {}
        spec_syms, spec_lo, spec_hi = self.config.tier_spec()[tier]
        syms = sorted(cond.get("tier_symbols") or spec_syms)
        lo = cond.get("min_cluster", spec_lo)
        hi = cond.get("max_cluster", spec_hi)
        menu = cond.get("plant_menu")
        if menu:                       # explicit (symbol, size) choices
            sym, size = rng.choice(menu)
        else:
            sym = rng.choice(syms)
            size = rng.randint(lo, hi)
        open_cells = [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                      if mask[r][c]]
        shape = [rng.choice(open_cells)]
        taken = set(shape)
        while len(shape) < size:
            frontier = sorted({(r + dr, c + dc) for r, c in shape
                               for dr, dc in NEIGHBOURS
                               if 0 <= r + dr < MAX_ROWS and 0 <= c + dc < MAX_COLS
                               and mask[r + dr][c + dc]
                               and (r + dr, c + dc) not in taken})
            nxt = rng.choice(frontier)
            shape.append(nxt)
            taken.add(nxt)
        for r, c in shape:
            board[r][c] = sym
        # keep the planted cluster at its exact size: neighbours that happen to
        # match the symbol are re-rolled to something else
        others = [x for x in self._strip(MAIN_WEIGHTS) if x != sym]
        for r, c in shape:
            for dr, dc in NEIGHBOURS:
                rr, cc = r + dr, c + dc
                if (0 <= rr < MAX_ROWS and 0 <= cc < MAX_COLS and mask[rr][cc]
                        and (rr, cc) not in taken and board[rr][cc] == sym):
                    board[rr][cc] = rng.choice(others)

    # -- criterion validation --------------------------------------------
    def _round_satisfies(self, book, crit, cond):
        """Post-round validation. Mismatched rounds are RETRIED, never mutated."""
        feature = getattr(book, "triggered_feature", None)
        capped = int(round(WINCAP * 100))

        if getattr(book, "late_unmet", False):     # a scheduled Scatter never landed
            return False
        if crit == "zero":
            return book.payout_multiplier == 0 and feature is None
        if crit == "wincap":
            return book.payout_multiplier >= capped
        if crit == "six_to_heaven":
            return feature == "SIX_TO_HEAVEN" and book.payout_multiplier > 0
        if crit in ("soul_collect_3", "soul_collect_4",
                    "buy_soul_collect_3", "buy_soul_collect_4"):
            want = int(crit.rsplit("_", 1)[1])
            # a feature must never pay 0x (a purchase least of all)
            return (feature == "SOUL_COLLECT_%d" % want
                    and book.payout_multiplier > 0
                    and getattr(book, "trigger_scatters", 0) == want
                    and getattr(book, "triggering_spins", 0)
                        == self._starting_spins(feature))
        if crit in ("pearly_gates", "river_styx"):
            return feature == crit.upper() and book.payout_multiplier > 0
        if crit.startswith("souls_choice_"):
            branch = crit[len("souls_choice_"):]
            ok = (getattr(book, "mystery_selected_branch", None) == branch
                  and feature == MYSTERY_EXPECTED_FEATURE.get(branch, "?"))
            if branch != "nothing":                    # a feature never pays 0x
                ok = ok and book.payout_multiplier > 0
            return ok
        if crit == "eternal_soul_collect":
            return feature == "ETERNAL_SOUL_COLLECT" and book.payout_multiplier > 0
        if crit == "eternal_soul_collect_wincap":
            return (feature == "ETERNAL_SOUL_COLLECT"
                    and book.payout_multiplier >= capped)

        # base criteria are MUTUALLY EXCLUSIVE with any feature round
        if crit in ("base_tiny", "base_low", "base_mid", "base_large", "base_high"):
            if feature is not None:
                return False
            tier = getattr(book, "tier", None)
            pay = book.payout_multiplier
            if crit == "base_tiny":                    # a partial refund
                return tier == "low" and 0 < pay < 100
            if crit == "base_low":                     # 1x and up
                return tier == "low" and pay >= 100
            if crit in ("base_mid", "base_large"):
                return tier == "mid" and pay >= 100
            return tier == "high"
        return True

    def validated_round(self, sim, rng=None):
        crit = getattr(sim, "criteria", "") or ""
        cond = getattr(sim, "conditions", {}) or {}
        for _ in range(self.MAX_CRITERION_ATTEMPTS):
            book = self._play_round(sim, rng=rng)
            if self._round_satisfies(book, crit, cond):
                return book
        book.criterion_unsatisfied = True
        return book


# ---------------------------------------------------------------------------
# ENTRY POINT
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    from src.state.run_sims import create_books

    from game_optimization import OptimizationSetup   # sits next to run.py

    config = GameConfig()
    OptimizationSetup(config)      # attaches + verifies config.opt_params
    gamestate = GameState(config)

    num_sim_args = {mode.get_name(): 100000 for mode in config.bet_modes}
    num_sim_args["base"] = 200000

    create_books(gamestate, config, num_sim_args, batch_size=10000,
                 threads=1, compress=True, profiling=False)
    print("Books written to library/publish_files/")
