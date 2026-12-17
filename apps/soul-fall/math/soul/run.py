"""
SOUL FALL - Stake Engine game entry point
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
WINCAP = 100000.0 is the SOLE cap, in multiples of the bet (revision 6; was 250,000x).
Revision 6 adds the wild (x2/x3/x5) and the cascade multiplier (x1, x2, x3, x5, x8): see FINAL.md.
Winning positions unlock their locked neighbours.

SCATTERS
--------
Scatters land on the opening deal and on cascade refills, and never move. At most
MAX_SCATTERS = 6 can ever be on the board (extras are replaced by ordinary
symbols). Ladder, six evaluated first:
  3 -> Soul Collect 3   (5 spins, original 30-position grid)
  4 -> Soul Collect 4   (7 spins, inherit grid)
  5 -> centreline route:
         3+ in Heaven            -> Pearly Gates (8 spins)
         3+ in Hell              -> River Styx   (7 spins)
         tie-break (no side 3+)  -> random draw: 40% Pearly Gates (Heaven),
                                    60% River Styx (Hell)
  6 -> Six to Heaven    (9 spins, full 98-position grid)

SOULS
-----
BLUE   0.2x-500x, held          PURPLE (Hourglass) +1..+2 spins, rare (a retrigger), held
GOLDEN unlocks 3-10 positions (in Eternal a Golden roll transforms into
       a Blue instead - no unlock)
GREEN  2x-50x on up to 5 held Blues
BLACK  comes more often when the board is crowded; absorbs all held Blues, stores the total, stays held
PRISM  2x-50x whole-feature multiplier, stacks multiplicatively,
       applied once at the end; only in Pearly Gates / River Styx /
       Six to Heaven / Eternal.
BASE BLUE SOULS (criterion base_blue only): a Blue Soul lands like a
symbol (deal or cascade) on any open cell, pays its value (0.2x-50x) at once,
unlocks the 2-3 nearest locked cells, and stays put until the spin ends (it is
fixed like a Scatter and never part of a cluster).

THE 7TH COLUMN opens ONLY in Six to Heaven. Everywhere else the board is six
columns wide (84 cells at most): clusters, Blue Souls, Golden Souls, Pearly
Gates, River Styx and Eternal never open it.

PEARLY GATES opens every row above Earth (rows 0-6) at the feature start;
RIVER STYX opens every row below Earth (rows 8-13).

EARTH BOUND (Soul's Choice miss): only the Earth row (6 cells) is open, 3 spins,
Blue Souls only (no Hourglass, no specials); the row's Blue Souls pay at the end.

JUDGEMENT: on a feature's last spin, about 1 in 6.5 features (a second
time after Mercy about 1 in 50), the scales weigh the Blue Souls in Heaven
against those in Hell by value, Heaven with a slight edge. Heaven -> Mercy:
+2 or +3 spins. Hell -> Damnation: every held Blue Soul x2 or x3. Not in Earth
Bound.

MODES (cost in x bet), revision 6: modes.py is the list the checks read
---------------------
base 1 | enhancer_3 2 | enhancer_5 3 | enhancer_7 4 | enhancer_10 5.5 |
enhancer_max 8 | soul_link 20 | soul_tied 80 | eternal_soul_collect 500 |
souls_choice_125 125 | souls_choice_250 250 | souls_choice_500 500
(the enhancers: the base game with every feature 3x / 5x / 7x / 10x / 15x as likely;
soul_link and soul_tied were soul_collect_3 and soul_collect_4)
Each Soul's Choice tier draws one of four cards (odds 30/30/30/10, see FINAL.md);
final odds are set by the optimizer fences (game_optimization.py).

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
OPEN_COLS = 6                                # the 7th column (index 6) opens ONLY in Six to Heaven
WIDE_POSITIONS = MAX_ROWS * OPEN_COLS        # 84: everything except the 7th column

MIN_CLUSTER = 6
MAX_CLUSTER = MAX_POSITIONS                  # 98
MAX_SCATTERS = 6
FEATURE_SCATTER_RATE = 0.03    # chance per feature spin that one Scatter lands (upgrade ladder)
# Soul Collect 3 is the frequent, light feature (about 1 spin in 30), so its upgrades are rarer:
# an upgrade is worth far more than the feature itself and would otherwise be most of its value.
FEATURE_SCATTER_RATES = {"SOUL_COLLECT_3": 0.004}
LATE_LAND_CHANCE = 0.75        # scheduled (planted) late Scatter: chance per cascade wave
LATE_PLAN = ((0, 0.42), (1, 0.40), (2, 0.18))   # how many trigger Scatters arrive late (about 30% of features land one late)
TIE_BREAK_PEARLY = 0.40        # 5-scatter tie: 40% Pearly Gates (Heaven), 60% River Styx (Hell)
WINCAP = 100000.0              # revision 6: at Stake's risk line (was 250,000x)
PAYTABLE_SCALE = 5.50
# Revision 6: each cascade in a spin raises the multiplier on that cascade's cluster wins
# (x1, x2, x3, x5, then x8 for every later cascade). It resets every spin.
CASCADE_MULTS = (1, 2, 3, 5, 8)
CASCADE_MULT_CAP = CASCADE_MULTS[-1]

# --- the wild (revision 6) -------------------------------------------------------------------------
# A wild lands like a symbol on open cells (deal and cascade refills), falls like one, and stands in
# for every paying symbol in a cluster (never a Scatter or a soul). Each wild carries a multiplier;
# a cluster's pay is multiplied by the SUM of its wilds' multipliers. On the board a wild is "W2",
# "W3" or "W5" (the number is its multiplier). A wild can join clusters of two symbols at once.
WILD_MULTS = (2, 3, 5)
WILD_MULT_W = (70, 22, 8)
# every Wild a board can show: the dealt ones (WILD_MULTS) plus the moments' bigger ones. x10 comes
# from the bought moments (a Claim, a Blessing); x100 only on a moment spin's max win (revision 7c)
JACKPOT_WILD = 500
WILDS = {"W%d" % m: m for m in (*WILD_MULTS, 10, JACKPOT_WILD)}
WILD_CHANCE = 0.008            # chance a dealt or refilled cell is a wild (about 1 deal in 4 has one)

# --- cascade chains (revision 6) ---------------------------------------------------------------------
# Left alone, only about 1 win in 45 cascades into a second win (the refills are small), so the
# cascade multiplier would hardly ever show. The base_chain tier plants follow-up clusters in the
# freshly dropped cells (never in cells already on the board), so x2, x3, x5 and x8 really appear.
# extra waves -> weight
CHAIN_WAVES = ((1, 0.55), (2, 0.27), (3, 0.12), (4, 0.06))
CHAIN_SIZES = (6, 7)

# --- revision 7: three base-game moments, each inside one spin (nothing carries over) ----------
# THE SOUL FALL: a soul falls down one column. It stops in Heaven (Angel's Mercy: the column's
# royals become one mid or high symbol) or falls through the Earth row into Hell (Demon's Claim:
# the column's Hell cells become wilds, all with one multiplier).
SOUL_FALL_CLAIM = 0.40                     # share of Soul Falls that fall through into Hell
SOUL_FALL_CLAIM_MULTS = ((2, 0.8), (3, 0.2))
# THE SCALES: every win in a spin's cascade chain tips the scales toward its side. Heaven's symbols
# (the gold book, the sword, the Angel) tip toward Heaven, Hell's (the red book, the whip, the
# Demon) toward Hell; a royal win tips toward the side most of its cells are on (above or below
# the Earth row). When one side holds SCALES_TIP wins, Judgement falls once: Heaven's Blessing
# drops wilds, Hell's Burning burns every royal away and new symbols fall in.
HEAVEN_SYMBOLS = {"L1", "M2", "H1"}
HELL_SYMBOLS = {"L2", "M1", "H2"}
SCALES_TIP = 3
SCALES_BLESSING = ((2, 0.6), (3, 0.3), (4, 0.1))       # x2 wilds Heaven drops
SCALES_WAVES = ((2, 0.75), (3, 0.25))                    # planted chain for base_scales rounds
# THE RIFT: the Earth row tears open and each of its symbols is copied into the open cells
# directly above and below it. base_rift plants a run of one symbol on the Earth row first.
RIFT_RUN = ((2, 0.30), (3, 0.30), (4, 0.20), (5, 0.12), (6, 0.08))
RIFT_SYMBOL_W = {**{s: 2 for s in ("J", "Q", "K", "A")},
                 **{s: 3 for s in ("L1", "L2", "M1", "M2")}, "H1": 1, "H2": 1}
# revision 7b: the three moments as one-spin buys (Jessica, 2026-12-15: "feature buys for soul fall,
# scales and rift", round prices with stronger moments). Each buy is one base spin where its moment
# always happens and always pays; the optimizer sets how often each outcome comes.
MOMENT_BUYS = {"soul_fall_spin": 25.0, "rift_spin": 50.0, "scales_spin": 100.0}
# revision 7c (Jessica, 2026-12-16: "add a max win to these as well and one more buy for max or
# nothing"). Every mode can now reach the 100,000x cap. A moment spin's max win comes from the moment
# itself: its Wilds are x100 (JACKPOT_WILD) and the round replays until it reaches the cap.
# MAX OR NOTHING: one soul falls; it stops in Heaven (100,000x) or falls into Hell (nothing).
MAX_OR_NOTHING = {"max_or_nothing": 2000.0}
RIFT_JACKPOT_RUN = (2, 3)
JACKPOT_CLUSTER = (22, 26)          # cells of the max win's planted top-symbol cluster             # x100 Wilds the Earth row starts with on a Rift max win
# the bought Soul Fall: two souls fall, in two columns; bigger Claims, longer Mercies
SOUL_FALL_BUY_FALLS = 2
SOUL_FALL_BUY_CLAIM_MULTS = ((2, 0.45), (3, 0.35), (5, 0.15), (10, 0.05))
SOUL_FALL_BUY_MERCY_RUN = 3
# the bought Rift: a longer run, mostly mid and high symbols, copied two rows up and two down
RIFT_BUY_RUN = ((3, 0.25), (4, 0.30), (5, 0.25), (6, 0.20))
RIFT_BUY_SYMBOL_W = {**{s: 1 for s in ("J", "Q", "K", "A")},
                     **{s: 3 for s in ("L1", "L2", "M1", "M2")}, "H1": 2, "H2": 2}
RIFT_BUY_REACH = 2
# the bought Scales: always tips; Heaven's Blessing drops 3-6 wilds at x3 / x5 / x10, Hell burns twice
SCALES_BUY_WAVES = ((3, 0.5), (4, 0.5))
SCALES_BUY_WILDS = ((3, 0.35), (4, 0.30), (5, 0.20), (6, 0.15))
SCALES_BUY_MULTS = ((2, 0.30), (3, 0.40), (5, 0.22), (10, 0.08))
SCALES_BUY_BURNS = 2
ZERO_TEASE_SOULFALL = 0.075   # dead spins that show a Soul Fall that wins nothing (about 1 spin in 18)

BASE_SOUL = "BS"               # a base-game Blue Soul on the board (fixed, never clusters)
FIXED = {"S", BASE_SOUL}       # cells that never fall in a cascade


def is_wild(sym):
    return sym in WILDS
BASE_BLUE_STEPS = [0.2, 0.5, 1, 2, 5, 10, 20, 50]
BASE_BLUE_STEPS_W = [420, 300, 170, 80, 22, 6, 1.5, 0.3]
BASE_BLUE_DEAL = ((1, 0.78), (2, 0.18), (3, 0.04))   # souls on the opening deal
BASE_BLUE_CASCADE = 0.18       # chance a cascade lands one more soul
BASE_BLUE_UNLOCK = (2, 3)      # nearest locked cells each soul opens

EARTH_BOUND_SPINS = 3
JUDGEMENT_RATE = 1 / 6.5       # per feature, on its last spin
JUDGEMENT_REFIRE = 1 / 50      # a second (third ...) Judgement after Mercy
HEAVEN_EDGE = 1.10             # Heaven's value counts 10% more on the scales
MERCY_SPINS = ((2, 0.6), (3, 0.4))
DAMNATION_MULT = ((2, 0.75), (3, 0.25))

# --- max-win rounds (the "wincap" criteria) ------------------------------------------------------
# A max-win round is a real feature played "hot": the usual Blue, Golden and Hourglass Souls, Greens,
# Blacks, Prisms, late Scatters and Judgement, with richer odds, replayed until it reaches the cap
# without overshooting it absurdly (so the board you see is roughly the board that paid). Each round
# picks a flavour, so max wins build up in different ways: a chain of Prisms, one giant Prism, a
# storm of Greens, a Judgement finish, or a long round kept alive by Hourglasses and Black Souls.
# A round only counts if it shows its flavour (WINCAP_FLAVOUR_SHOWS), and the flavour is picked
# once per round, so the mix of max wins follows the shares below.
# Every max-win round pays exactly WINCAP, so none of this changes RTP or hit rates.
WINCAP_FEATURES = (("SIX_TO_HEAVEN", 0.5), ("PEARLY_GATES", 0.25), ("RIVER_STYX", 0.25))  # base game
WINCAP_MAX_OVERSHOOT = 4.0     # the uncapped win may be at most 4x the cap
WINCAP_ATTEMPTS = 4000         # replays allowed to find one
WINCAP_MIN_SOUL_KINDS = 3      # every max win shows at least three kinds of soul
# blue values are drawn from BLUE_STEPS [0.2, 0.5, 1, 2, 5, 10, 25, 50, 100, 250, 500]
_HOT_BLUE = [60, 80, 110, 120, 110, 90, 60, 35, 14, 4, 1.2]
_RICH_BLUE = [30, 45, 70, 90, 100, 100, 80, 55, 28, 9, 3]
WINCAP_FLAVOURS = {
    # name: (share, overrides). Keys: blue_w, purple_share, prism_rate, prism_w (over PRISM_STEPS
    # [2, 3, 5, 8, 12, 20, 30, 50]), green_cut, green_w (over GREEN_STEPS, same steps), green_targets,
    # judgement_rate
    "prism_chain": (0.25, {"blue_w": _HOT_BLUE, "prism_rate": 0.10,
                           "prism_w": [10, 30, 60, 60, 40, 15, 5, 2]}),
    "giant_prism": (0.15, {"blue_w": _RICH_BLUE, "prism_rate": 0.035,
                           "prism_w": [5, 5, 10, 15, 20, 30, 35, 25]}),
    "green_storm": (0.25, {"blue_w": _HOT_BLUE, "green_cut": 0.45, "green_targets": 8,
                           "green_w": [80, 120, 120, 90, 50, 25, 10, 4], "prism_rate": 0.05,
                           "prism_w": [40, 60, 60, 30, 10, 3, 1, 0.5]}),
    "judgement": (0.15, {"blue_w": _RICH_BLUE, "judgement_rate": 1.0, "prism_rate": 0.06,
                         "prism_w": [30, 50, 60, 40, 20, 6, 2, 1],
                         "green_w": [200, 160, 100, 50, 20, 8, 3, 1]}),
    "long_haul": (0.20, {"blue_w": _HOT_BLUE, "purple_share": 0.045, "prism_rate": 0.06,
                         "prism_w": [30, 50, 60, 45, 25, 8, 3, 1],
                         "green_w": [200, 160, 100, 50, 20, 8, 3, 1]}),
}



def _events(book, kind, orb=None):
    return [e for e in book.events if e["type"] == kind and (orb is None or e.get("orb") == orb)]


WINCAP_FLAVOUR_SHOWS = {
    "prism_chain": lambda b: len(_events(b, "soul", "PRISM")) >= 2,
    "giant_prism": lambda b: any(e["multiplier"] >= 20 for e in _events(b, "soul", "PRISM")),
    "green_storm": lambda b: len(_events(b, "soul", "GREEN")) >= 5,
    "judgement": lambda b: bool(_events(b, "judgement")),
    "long_haul": lambda b: len(_events(b, "featureSpin")) >= 16,
}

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
    # Stake's RGS only accepts payouts in steps of 0.1x (10 in book units), so every pay is a
    # whole number of tenths, and never less than 0.1x
    return {(sym, n): min(WINCAP, max(0.1, round(BANDED_GRID[sym][n] * PAYTABLE_SCALE
                                                 * SMALL_CLUSTER_FACTOR.get(n, 1.0), 1)))
            for sym in BANDED_GRID for n in range(MIN_CLUSTER, MAX_CLUSTER + 1)}


PAYTABLE = _paytable()
TINY_MENU = _tiny_menu()
# the 1x-3x tier plants only clusters that pay 1x-3x (any 6-8 low cluster averaged about 3.8x,
# too far above the tier's 1.84x for the optimizer to find enough books below it)
LOW_MENU = [(sym, n) for sym in sorted(LOW_SYMBOLS) for n in range(6, 13)
            if 1.0 <= PAYTABLE[(sym, n)] <= 3.0]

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
ZERO_TEASE_SCATTER = 0.0      # revision 6: no planted two-Scatter teases; natural boards give
                              # about 1 dead spin in 14 with two Scatters (was 1 in 9)
ZERO_TEASE_CLUSTER = 0.20     # a 5-cluster, one short of a win
# revision 7d (Jessica, Dec 16 2026: bait the x500 Wild "so people know it exists"): a dead spin that shows
# a x500 Wild somewhere it can't reach a winning cluster. About 1 base spin in 80.
ZERO_TEASE_WILD500 = 0.02

TARGET_RTP = 0.964          # 0.4% above Stake's 96.0% minimum, as a safety margin
BUY_COSTS = {
    "soul_link": 20.0,          # Soul Link (3 Scatters); the bought one lands richer Blue Souls
    "soul_tied": 80.0,          # Soul Tied (4 Scatters)
    "eternal_soul_collect": 500.0,
    "souls_choice_125": 125.0,
    "souls_choice_250": 250.0,
    "souls_choice_500": 500.0,
    **MOMENT_BUYS,
    **MAX_OR_NOTHING,
}

# BONUS ENHANCERS: the base game with every feature (and the max win) exactly k times as likely,
# at a round price, as Pragmatic's Ante Bets and Hacksaw's Bonushunt do. The base game's own wins
# keep their sizes and land more or less often, so the mode still returns TARGET_RTP
# (game_optimization.enhancer_base_scale). name -> (k, cost in x bet).
# Revision 6: five slider steps (like Fun-Guy's), shown 3x / 5x / 7x / 10x / MAX. name -> (k, price).
# Prices keep the base game's own wins coming about as often as in the base game (1.0-1.1 times).
ENHANCERS = {
    "enhancer_3": (3, 2.0),
    "enhancer_5": (5, 3.0),
    "enhancer_7": (7, 4.0),
    "enhancer_10": (10, 5.5),
    "enhancer_max": (15, 8.0),   # MAX: a feature about every 3 spins
}
ENHANCED_CRITERIA = ("soul_link", "soul_tied", "pearly_gates",
                     "river_styx", "six_to_heaven", "wincap")


def enhancer_criterion(mode, crit):
    """Criterion names must be unique across modes: <mode>__<base criterion>."""
    return "%s__%s" % (mode, crit)


def _dist_criteria(d):
    return d.get_criteria() if hasattr(d, "get_criteria") else d.criteria


def _dist_conditions(d):
    return dict(getattr(d, "_conditions", None) or getattr(d, "conditions", {}))


def base_criterion(crit):
    return crit.split("__", 1)[1] if "__" in crit else crit


# SOUL'S CHOICE (revision 6): three tiers, each a card draw. The odds are exact (optimizer fences).
#   "five" = five Scatters: Pearly Gates or River Styx, as the Scatters' sides decide
#   "five_judgement" = the same, and Judgement is certain on its last spin
CHOICE_TIERS = {
    "souls_choice_125": {"earth_bound": 0.30, "soul_link": 0.30, "soul_tied": 0.30, "five": 0.10},
    "souls_choice_250": {"earth_bound": 0.30, "soul_tied": 0.30, "five": 0.30, "five_judgement": 0.10},
    "souls_choice_500": {"earth_bound": 0.30, "five": 0.30, "five_judgement": 0.30, "six_to_heaven": 0.10},
}
MYSTERY_BRANCHES = {b for t in CHOICE_TIERS.values() for b in t}
MYSTERY_EXPECTED_FEATURE = {"earth_bound": ("EARTH_BOUND",),
                            "soul_link": ("SOUL_COLLECT_3",),
                            "soul_tied": ("SOUL_COLLECT_4",),
                            "five": ("PEARLY_GATES", "RIVER_STYX"),
                            "five_judgement": ("PEARLY_GATES", "RIVER_STYX"),
                            "six_to_heaven": ("SIX_TO_HEAVEN",)}
MYSTERY_TRIGGER = {"soul_link": "SOUL_COLLECT_3", "soul_tied": "SOUL_COLLECT_4",
                   "six_to_heaven": "SIX_TO_HEAVEN"}
CHOICE_WINCAP_BRANCHES = ("five_judgement", "six_to_heaven")   # how the 500x tier's max wins open
# revision 7c: every tier has max wins, opened by its biggest cards
CHOICE_WINCAP_BRANCHES_BY_TIER = {"souls_choice_125": ("five",),
                                  "souls_choice_250": ("five", "five_judgement"),
                                  "souls_choice_500": CHOICE_WINCAP_BRANCHES}


def choice_criterion(mode, branch):
    return "%s_%s" % (mode, branch)


def parse_choice(crit):
    """'souls_choice_250_five' -> ('souls_choice_250', 'five'); None for anything else."""
    for mode in CHOICE_TIERS:
        if crit.startswith(mode + "_"):
            return mode, crit[len(mode) + 1:]
    return None


def _tilt(weights, t):
    """Shift a value ladder's weights toward its top end (t > 1) or bottom (t < 1)."""
    return [w * t ** i for i, w in enumerate(weights)]


# Richness profiles: the same feature played richer where its price asks for it (Soul's Choice
# keeps its 125x / 250x / 500x prices, Jessica's call, so the features inside are worth more there).
# blue_tilt / green_tilt shift the value ladders up; souls adds souls a spin; extra_spins adds spins.
# Values are calibrated so each card's average lands near its target (calibrate_profiles.py).
CHOICE_PROFILES = {
    "souls_choice_125": {
        "earth_bound": {},
        "soul_link": {"extra_spins": 1, "blue_tilt": 2.312, "green_tilt": 1.52},
        "soul_tied": {"blue_tilt": 1.412, "green_tilt": 1.188},
        "five": {"blue_tilt": 1.23, "green_tilt": 1.109},
    },
    "souls_choice_250": {
        "earth_bound": {},
        "soul_tied": {"blue_tilt": 1.412, "green_tilt": 1.188},
        "five": {"blue_tilt": 1.23, "green_tilt": 1.109},
        "five_judgement": {"judgement_rate": 1.0, "blue_tilt": 1.316, "green_tilt": 1.147},
    },
    "souls_choice_500": {
        "earth_bound": {},
        "five": {"blue_tilt": 1.23, "green_tilt": 1.109},
        "five_judgement": {"judgement_rate": 1.0, "blue_tilt": 1.316, "green_tilt": 1.147},
        "six_to_heaven": {"blue_tilt": 1.349, "green_tilt": 1.161},
    },
}


class SoulDistribution(Distribution):
    def __init__(self, *args, **kwargs):
        # the SDK keeps the quota private; keep our own copy for the quota maths
        self.soul_quota = kwargs.get("quota")
        self._sf_criteria = kwargs.get("criteria")
        conditions = dict(kwargs.get("conditions", {}))
        self._sf_conditions = dict(conditions)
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
        self.provider_name = "gremory_studios"   # matches soul's game file (providerName)
        self.provider_number = 0
        self.version = "3.0.0"
        self.wincap = WINCAP
        self.rtp = TARGET_RTP
        self.working_name = "Soul Fall"
        self.game_name = "Soul Fall"
        self.win_type = "cluster"
        self.construct_paths()
        self.num_reels = MAX_COLS
        self.num_rows = [MAX_ROWS] * MAX_COLS
        self.paytable = {(size, symbol): value
                         for (symbol, size), value in PAYTABLE.items()}
        self.special_symbols = {"scatter": [SCATTER], "soul": [BASE_SOUL], "wild": sorted(WILDS),
                                "multiplier": sorted(WILDS)}
        self.include_padding = False
        self.symbol_ids = {s: i for i, s in enumerate(
            ["J", "Q", "K", "A", "L1", "L2", "M1", "M2", "H1", "H2", SCATTER, BASE_SOUL,
             *sorted(WILDS, key=WILDS.get)])}

        def feat(name, spins, scatters=None, **extra):
            cond = {"force_feature": name, "starting_spins": spins}
            if scatters:
                cond["trigger_scatters"] = scatters
            cond.update(extra)
            return cond

        sc3 = feat("SOUL_COLLECT_3", 5, 3, grid_inherit=False)
        sc4 = feat("SOUL_COLLECT_4", 7, 4, grid_inherit=True)

        # Candidate quotas are SIMULATION COVERAGE ONLY - never RTP claims.
        base_dists = [
            # dead spins: some plain natural boards, some that LOOK close
            # (2 Scatters, or a 5-cluster one short of a win). One criterion,
            # because every tease book pays 0x and the exact-zero fence owns it.
            SoulDistribution(criteria="zero", quota=0.5, win_criteria=0.0,
                             conditions={"payout": 0}),     # quota set below
            # sub-1x wins (a partial refund): low symbols, 6-7 cluster, pays < 1x
            SoulDistribution(criteria="base_tiny", quota=0.0600,
                             conditions={"tier": "low", "force_tier": "low",
                                         "tier_symbols": sorted(LOW_SYMBOLS),
                                         "min_cluster": 6, "max_cluster": 7,
                                         "plant_menu": TINY_MENU,
                                         "exclude_features": True}),
            SoulDistribution(criteria="base_low", quota=0.0800,
                             conditions={"tier": "low", "force_tier": "low",
                                         "tier_symbols": sorted(LOW_SYMBOLS),
                                         "min_cluster": 6, "max_cluster": 8,
                                         "plant_menu": LOW_MENU,
                                         "exclude_features": True}),
            # the 5-6x tier: mid symbols, small clusters
            SoulDistribution(criteria="base_mid", quota=0.0600,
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
            # base Blue Souls: a soul pays at once and opens the board
            SoulDistribution(criteria="base_blue", quota=0.1000,
                             conditions={"base_blue": True}),
            # a wild in a winning cluster: the base game's visible upside (wild x cascade multipliers)
            SoulDistribution(criteria="base_wild", quota=0.0400,
                             conditions={"tier": "mid", "force_tier": "mid",
                                         "tier_symbols": sorted(ALL_PAYING),
                                         "min_cluster": 6, "max_cluster": 9,
                                         "plant_wilds": (1, 2),
                                         "exclude_features": True}),
            # a win that cascades into more wins: the cascade multiplier climbs (x2, x3, x5, x8)
            SoulDistribution(criteria="base_chain", quota=0.0600,
                             conditions={"tier": "low", "force_tier": "low",
                                         "tier_symbols": sorted(LOW_SYMBOLS | MID_SYMBOLS),
                                         "min_cluster": 6, "max_cluster": 7,
                                         "chain": CHAIN_WAVES,
                                         "chain_symbols": sorted(LOW_SYMBOLS | MID_SYMBOLS),
                                         "exclude_features": True}),
            # revision 7: the three base-game moments
            SoulDistribution(criteria="base_soulfall", quota=0.0500,
                             conditions={"soul_fall": True}),
            SoulDistribution(criteria="base_scales", quota=0.0200,
                             conditions={"tier": "low", "force_tier": "low",
                                         "tier_symbols": sorted(LOW_SYMBOLS),
                                         "min_cluster": 6, "max_cluster": 7,
                                         "chain": SCALES_WAVES,
                                         "scales_plant": True,
                                         "exclude_features": True}),
            SoulDistribution(criteria="base_rift", quota=0.0150,
                             conditions={"rift": True}),
            # revision 7d: the very rare real x500 Wild hit, inside a 6-7 royal cluster
            SoulDistribution(criteria="base_wild500", quota=0.0030,
                             conditions={"tier": "low", "force_tier": "low",
                                         "tier_symbols": sorted(LOW_SYMBOLS),
                                         "min_cluster": 6, "max_cluster": 7,
                                         "plant_jackpot_wild": True,
                                         "exclude_features": True}),
            SoulDistribution(criteria="soul_link", quota=0.0500,
                             conditions=dict(sc3)),
            SoulDistribution(criteria="soul_tied", quota=0.0250,
                             conditions=dict(sc4)),
            SoulDistribution(criteria="pearly_gates", quota=0.0120,
                             conditions=feat("PEARLY_GATES", 8, 5,
                                             grid_inherit=True, allow_prism=True)),
            SoulDistribution(criteria="river_styx", quota=0.0120,
                             conditions=feat("RIVER_STYX", 7, 5,
                                             grid_inherit=True, allow_prism=True)),
            SoulDistribution(criteria="six_to_heaven", quota=0.0080,
                             conditions=feat("SIX_TO_HEAVEN", 9, 6,
                                             full_grid=True, grid_inherit=False,
                                             unlocked_positions=MAX_POSITIONS,
                                             allow_prism=True)),
            SoulDistribution(criteria="wincap", quota=0.0003,
                             win_criteria=WINCAP,
                             conditions=feat("SIX_TO_HEAVEN", 9, 6,
                                             force_wincap=True, cap=WINCAP)),
        ]
        # plain dead spins take whatever quota is left (natural boards)
        _rest = round(1.0 - sum(d.soul_quota for d in base_dists[1:]), 6)
        base_dists[0] = SoulDistribution(
            criteria="zero", quota=_rest, win_criteria=0.0,
            conditions={"payout": 0,
                        "tease_mix": {"scatter": ZERO_TEASE_SCATTER,
                                      "cluster": ZERO_TEASE_CLUSTER,
                                      "soulfall": ZERO_TEASE_SOULFALL,
                                      "wild500": ZERO_TEASE_WILD500}})

        def buy_mode(name, dists):
            return BetMode(name=name, cost=BUY_COSTS[name], rtp=self.rtp,
                           max_win=WINCAP, auto_close_disabled=False,
                           is_feature=False, is_buybonus=True,
                           distributions=dists)

        def enhancer_mode(name, k, cost):
            dists = []
            for d in base_dists[1:]:
                crit = _dist_criteria(d)
                # quotas are simulation coverage only: features get more books, capped so the
                # base game's own books keep their share (the fences set the real odds)
                q = d.soul_quota * (min(k, 4) if crit in ENHANCED_CRITERIA else 1)
                kw = {"criteria": enhancer_criterion(name, crit),
                      "quota": round(q, 6), "conditions": _dist_conditions(d)}
                if crit == "wincap":
                    kw["win_criteria"] = WINCAP
                dists.append(SoulDistribution(**kw))
            rest = round(1.0 - sum(d.soul_quota for d in dists), 6)
            dists.insert(0, SoulDistribution(
                criteria=enhancer_criterion(name, "zero"), quota=rest,
                win_criteria=0.0, conditions=_dist_conditions(base_dists[0])))
            return BetMode(name=name, cost=cost, rtp=self.rtp, max_win=WINCAP,
                           auto_close_disabled=False, is_feature=True,
                           is_buybonus=False, distributions=dists)

        def choice_mode(name):
            dists = [SoulDistribution(
                criteria=choice_criterion(name, branch), quota=q,
                conditions={"mystery_buy": True, "mystery_branch": branch,
                            "choice_tier": name,
                            "profile": dict(CHOICE_PROFILES[name][branch])})
                for branch, q in CHOICE_TIERS[name].items()]
            # every tier also shows max wins (revision 7c; the 500x tier since revision 6), taken
            # from the last card's book coverage
            dists[-1] = SoulDistribution(
                criteria=dists[-1]._sf_criteria, quota=round(list(CHOICE_TIERS[name].values())[-1] - 0.002, 6),
                conditions=dists[-1]._sf_conditions)
            dists.append(SoulDistribution(
                criteria=choice_criterion(name, "wincap"), quota=0.002, win_criteria=WINCAP,
                conditions={"mystery_buy": True, "mystery_branch": None,
                            "choice_tier": name, "force_wincap": True,
                            "wincap_branches": CHOICE_WINCAP_BRANCHES_BY_TIER[name]}))
            return buy_mode(name, dists)

        self.bet_modes = [
            BetMode(name="base", cost=1.0, rtp=self.rtp, max_win=WINCAP,
                    auto_close_disabled=False, is_feature=False,
                    is_buybonus=False, distributions=base_dists),
            *[enhancer_mode(n, k, c) for n, (k, c) in ENHANCERS.items()],
            buy_mode("soul_link", [
                SoulDistribution(criteria="buy_soul_link", quota=0.9993,
                                 conditions=dict(sc3, rich_blues=True)),
                SoulDistribution(criteria="buy_soul_link_wincap", quota=0.0007, win_criteria=WINCAP,
                                 conditions=dict(sc3, rich_blues=True, force_wincap=True))]),
            buy_mode("soul_tied", [SoulDistribution(
                criteria="buy_soul_tied", quota=1.0, conditions=dict(sc4))]),
            buy_mode("eternal_soul_collect", [
                SoulDistribution(
                    criteria="eternal_soul_collect", quota=0.998,
                    conditions={"force_feature": "ETERNAL_SOUL_COLLECT",
                                "starting_spins": 10, "full_grid": True,   # the six columns
                                "grid_inherit": False,
                                "unlocked_positions": WIDE_POSITIONS,
                                "allow_golden_unlock": False,
                                "golden_replacement": "BLUE",
                                "allow_prism": True}),
                SoulDistribution(
                    criteria="eternal_soul_collect_wincap", quota=0.002,
                    win_criteria=WINCAP,
                    conditions={"force_feature": "ETERNAL_SOUL_COLLECT",
                                "force_wincap": True}),
            ]),
            *[choice_mode(n) for n in CHOICE_TIERS],
            # revision 7b: the moment buys, one boosted base spin each
            *[buy_mode(name, [
                SoulDistribution(criteria=crit, quota=0.998, conditions=c),
                # revision 7c: the moment's own max win (x100 Wilds), replayed to the cap
                SoulDistribution(criteria=crit + "_wincap", quota=0.002, win_criteria=WINCAP,
                                 conditions=dict(c, jackpot=True))])
              for name, crit, c in (
                ("soul_fall_spin", "buy_soul_fall",
                 {"soul_fall": True, "boost": True, "exclude_features": True}),
                ("rift_spin", "buy_rift",
                 {"rift": True, "boost": True, "exclude_features": True}),
                ("scales_spin", "buy_scales",
                 {"tier": "low", "force_tier": "low",
                  "tier_symbols": sorted(LOW_SYMBOLS),
                  "min_cluster": 6, "max_cluster": 7,
                  "chain": SCALES_BUY_WAVES, "scales_plant": True,
                  "boost": True, "exclude_features": True}))],
            # revision 7c: MAX OR NOTHING, one soul decides (book coverage; the optimizer sets the odds)
            buy_mode("max_or_nothing", [
                SoulDistribution(criteria="max_or_nothing_heaven", quota=0.5, win_criteria=WINCAP,
                                 conditions={"max_or_nothing": True, "verdict": "heaven"}),
                SoulDistribution(criteria="max_or_nothing_hell", quota=0.5, win_criteria=0.0,
                                 conditions={"max_or_nothing": True, "verdict": "hell"})]),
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
    # far fewer 500x souls, many more small ones (features last, small values keep landing)
    BLUE_STEPS_W = [520, 360, 210, 100, 42, 16, 6, 2, 0.6, 0.15, 0.04]
    # Earth Bound (the Soul's Choice miss) keeps the values it has always had
    EARTH_BOUND_BLUE_STEPS_W = [700, 450, 230, 100, 35, 12, 4, 1.5, 0.4, 0.06, 0.01]
    # Soul Collect 3 is light and frequent: mostly small souls, and the big ones are very rare
    SOUL_COLLECT_3_BLUE_STEPS_W = [600, 520, 260, 60, 10, 1.6, 0.35, 0.08, 0.02, 0.003, 0.0004]   # fewer duds, fewer spikes
    # the BOUGHT Soul Collect 3 (20x): same feature, richer Blue Souls (about twice the base average)
    SOUL_COLLECT_3_BUY_BLUE_STEPS_W = [350, 420, 330, 140, 40, 9, 2, 0.5, 0.12, 0.02, 0.003]
    # Soul Collect 4 / Pearly Gates / River Styx: many small souls (busy boards, modest pays) so they
    # can come far more often
    SOUL_COLLECT_4_BLUE_STEPS_W = [1000, 520, 220, 80, 24, 8, 2.5, 0.8, 0.2, 0.04, 0.006]
    ZONE_FEATURE_BLUE_STEPS_W = [800, 500, 260, 110, 40, 14, 5, 1.6, 0.45, 0.08, 0.015]
    # the big features (Pearly Gates, River Styx, Six to Heaven, Eternal): more mid values, still few 500x
    BIG_FEATURE_BLUE_STEPS_W = [400, 320, 230, 130, 60, 25, 10, 3.5, 1, 0.2, 0.05]
    # Six to Heaven is the top feature and pays clearly more than Pearly Gates: richer souls
    SIX_TO_HEAVEN_BLUE_STEPS_W = [300, 300, 250, 170, 95, 45, 18, 6, 1.6, 0.3, 0.07]

    GREEN_LO, GREEN_HI = 2.0, 50.0
    GREEN_STEPS = [2, 3, 5, 8, 12, 20, 30, 50]
    GREEN_STEPS_W = [500, 220, 80, 30, 10, 5, 2, 1]
    SOUL_COLLECT_3_GREEN_STEPS_W = [900, 180, 35, 8, 2, 0.5, 0.1, 0.01]
    SOUL_COLLECT_4_GREEN_STEPS_W = [700, 250, 80, 30, 10, 3, 0.5, 0.1]
    GREEN_TARGETS_MAX = 5

    PURPLE_LO, PURPLE_HI = 1, 2        # the Hourglass is a rare retrigger, +1 or +2 spins
    PURPLE_SHARE = 0.03                # 3% of landed souls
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

    # generous starting spins, because the Hourglass is a rare retrigger
    STARTING_SPINS = {
        "SIX_TO_HEAVEN": 9, "ETERNAL_SOUL_COLLECT": 10,
        "SOUL_COLLECT_4": 7, "SOUL_COLLECT_3": 5,
        "PEARLY_GATES": 8, "RIVER_STYX": 7,
        "EARTH_BOUND": EARTH_BOUND_SPINS,
    }

    # souls landed per spin scale with the feature's board (more open cells, more souls)
    SOULS_PER_SPIN = {
        "SOUL_COLLECT_3": (1, 3), "SOUL_COLLECT_4": (3, 7),
        "PEARLY_GATES": (5, 10), "RIVER_STYX": (5, 10),
        "SIX_TO_HEAVEN": (6, 10), "ETERNAL_SOUL_COLLECT": (6, 10),
    }

    MAX_CRITERION_ATTEMPTS = 40     # the cascade multiplier and wilds push more rounds out of a tier

    def __init__(self, config):
        super().__init__(config)
        self.config = config
        self.paytable = PAYTABLE
        self._jackpot = False
        self._jackpot_sym = None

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
    def _wide_mask():
        """Every cell except the 7th column (84 cells): Eternal's board."""
        return [[c < OPEN_COLS for c in range(MAX_COLS)] for _ in range(MAX_ROWS)]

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

    @staticmethod
    def _wild(rng):
        return "W%d" % rng.choices(WILD_MULTS, weights=WILD_MULT_W, k=1)[0]

    def _maybe_wild(self, sym, rng):
        """A dealt or refilled cell becomes a wild WILD_CHANCE of the time (never over a Scatter)."""
        if sym != SCATTER and rng.random() < WILD_CHANCE:
            return self._wild(rng)
        return sym

    def _deal(self, mask, rng, weights):
        strip = self._strip(weights)
        board = [[None] * MAX_COLS for _ in range(MAX_ROWS)]
        for r in range(MAX_ROWS):
            for c in range(MAX_COLS):
                if mask[r][c]:
                    board[r][c] = self._maybe_wild(rng.choice(strip), rng)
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
        return CASCADE_MULTS[min(wave_index, len(CASCADE_MULTS) - 1)]

    # -- clusters -------------------------------------------------------
    def _clusters(self, board, mask):
        """Orthogonal clusters of one paying symbol, wilds standing in for it. A cluster needs at
        least one real symbol; a wild can belong to clusters of different symbols. Each cluster
        carries its wilds' multiplier (their sum, 1 without wilds)."""
        out = []
        for sym in sorted({board[r][c] for r in range(MAX_ROWS) for c in range(MAX_COLS)
                           if mask[r][c] and board[r][c] in ALL_PAYING}):
            visited = set()
            for r in range(MAX_ROWS):
                for c in range(MAX_COLS):
                    if not mask[r][c] or board[r][c] != sym or (r, c) in visited:
                        continue
                    visited.add((r, c))
                    q, cells = [(r, c)], [(r, c)]
                    while q:
                        cr, cc = q.pop()
                        for dr, dc in NEIGHBOURS:
                            nr, nc = cr + dr, cc + dc
                            if (0 <= nr < MAX_ROWS and 0 <= nc < MAX_COLS and mask[nr][nc]
                                    and (nr, nc) not in visited
                                    and (board[nr][nc] == sym or is_wild(board[nr][nc]))):
                                visited.add((nr, nc))
                                q.append((nr, nc))
                                cells.append((nr, nc))
                    if len(cells) >= MIN_CLUSTER:
                        cells.sort()
                        wilds = [WILDS[board[a][b]] for a, b in cells if is_wild(board[a][b])]
                        out.append({"symbol": sym,
                                    "cluster_size": len(cells),
                                    "positions": cells,
                                    "wild_multiplier": sum(wilds) if wilds else 1,
                                    "wilds": len(wilds)})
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
                if (0 <= nr < MAX_ROWS and 0 <= nc < OPEN_COLS and not mask[nr][nc]):
                    mask[nr][nc] = True
                    opened.append((nr, nc))
        return opened

    def _cascade(self, board, mask, rng, weights, natural_scatter=False):
        """Gravity refill. Scatters (and base Blue Souls) are FIXED: they never fall, never move,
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
                    if mask[r][c] and board[r][c] not in FIXED]
            survivors = [board[r][c] for r in rows if board[r][c] is not None]
            fresh = []
            for _ in range(len(rows) - len(survivors)):
                x = rng.choice(strip)
                if x == SCATTER:
                    if count >= MAX_SCATTERS:
                        x = rng.choice(plain)
                    else:
                        count += 1
                fresh.append(self._maybe_wild(x, rng))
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
            if getattr(self, "_rich_blues", False):
                return self.SOUL_COLLECT_3_BUY_BLUE_STEPS_W
            return self.SOUL_COLLECT_3_BLUE_STEPS_W
        if feature == "SOUL_COLLECT_4":
            return self.SOUL_COLLECT_4_BLUE_STEPS_W
        if feature == "EARTH_BOUND":
            return self.EARTH_BOUND_BLUE_STEPS_W
        if feature == "SIX_TO_HEAVEN":
            return self.SIX_TO_HEAVEN_BLUE_STEPS_W
        if feature in ("PEARLY_GATES", "RIVER_STYX"):
            return self.ZONE_FEATURE_BLUE_STEPS_W
        if feature in self.PRISM_FEATURES:
            return self.BIG_FEATURE_BLUE_STEPS_W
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
            locked = [(r, c) for r in range(MAX_ROWS) for c in range(OPEN_COLS)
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
            v = rng.choices(self.BLUE_STEPS,
                            weights=_tilt(self._hot("blue_w") or self._blue_weights_for(feature),
                                          self._hot("blue_tilt") or 1.0),
                            k=1)[0]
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

    @staticmethod
    def _zone_rows(feature):
        """Rows a feature opens in full: Pearly Gates = Heaven, River Styx = Hell."""
        if feature == "PEARLY_GATES":
            return range(0, EARTH_ROW)
        if feature == "RIVER_STYX":
            return range(EARTH_ROW + 1, MAX_ROWS)
        return range(0)

    def _feature_mask(self, feature, inherit_mask=None):
        """(mask, opened) a feature starts on. `opened` = cells it opens over the
        round's board (Pearly Gates / River Styx open their whole zone)."""
        if feature == "SIX_TO_HEAVEN":             # the only feature that opens the 7th column
            return self._full_mask(), []
        if feature in self.FULL_GRID_FEATURES:     # Eternal: every cell of the six columns
            return self._wide_mask(), []
        if feature == "SOUL_COLLECT_3":
            return self._initial_mask(), []
        if feature == "EARTH_BOUND":
            mask = [[r == EARTH_ROW and c < OPEN_COLS for c in range(MAX_COLS)]
                    for r in range(MAX_ROWS)]
            return mask, []
        mask = ([row[:] for row in inherit_mask] if inherit_mask is not None
                else self._initial_mask())
        opened = []
        for r in self._zone_rows(feature):
            for c in range(OPEN_COLS):
                if not mask[r][c]:
                    mask[r][c] = True
                    opened.append((r, c))
        return mask, opened

    def _judgement(self, rng, held, book, seq, spins_left):
        """The scales weigh Heaven's Blue Souls against Hell's by value. Returns
        (spins_left, seq) or None if there was nothing to weigh."""
        heaven = round(sum(o["value"] for (r, _), o in held.items()
                           if o["orb"] == "BLUE" and o["value"] and r < EARTH_ROW), 2)
        hell = round(sum(o["value"] for (r, _), o in held.items()
                         if o["orb"] == "BLUE" and o["value"] and r > EARTH_ROW), 2)
        if not heaven and not hell:
            return None
        ev = {"index": seq, "type": "judgement",
              "heavenValue": _c(heaven), "hellValue": _c(hell)}
        if heaven * HEAVEN_EDGE >= hell:
            add = rng.choices([a for a, _ in MERCY_SPINS],
                              weights=[w for _, w in MERCY_SPINS], k=1)[0]
            spins_left += add
            ev.update({"verdict": "mercy", "addedSpins": add,
                       "remainingSpins": spins_left})
        else:
            m = rng.choices([a for a, _ in DAMNATION_MULT],
                            weights=[w for _, w in DAMNATION_MULT], k=1)[0]
            affected = []
            for p, o in held.items():
                if o["orb"] == "BLUE" and o["value"]:
                    before = o["value"]
                    o["value"] = round(min(WINCAP, before * m), 2)
                    affected.append({"position": [p[0], p[1]],
                                     "before": _c(before), "after": _c(o["value"])})
            ev.update({"verdict": "damnation", "multiplier": m,
                       "affectedSouls": affected, "remainingSpins": spins_left})
        book.add_event(ev)
        return spins_left, seq + 1

    def _soul_feature(self, rng, feature, spins, book, inherit_mask=None,
                      force_cap=False, seq=0, scatter_pos=None, start_mask=None):
        """
        One reusable Soul Collect state machine for natural AND bought features.
        Returns (feature_total_x_bet, seq).
        """
        if start_mask is not None:
            mask = [row[:] for row in start_mask]
        else:
            mask, _ = self._feature_mask(feature, inherit_mask)

        scatters = list(scatter_pos) if scatter_pos is not None else None
        held = {}
        collected = 0.0           # Black Soul banked totals
        spins_left = spins
        guard = 0
        judged = 0
        earth_bound = feature == "EARTH_BOUND"

        while spins_left > 0 and guard < 80:
            guard += 1
            spins_left -= 1
            book.add_event({"index": seq, "type": "featureSpin",
                            "spin": guard, "remainingSpins": spins_left})
            seq += 1

            # --- a late Scatter may land and UPGRADE the feature ---------------
            if (scatters is not None and len(scatters) < MAX_SCATTERS
                    and feature != "ETERNAL_SOUL_COLLECT"
                    and rng.random() < FEATURE_SCATTER_RATES.get(feature, FEATURE_SCATTER_RATE)):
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
                        add = self._upgrade_spins(feature, new_feature)
                        opened = []
                        if self._opens_full_grid(new_feature):
                            opened = [[r, c] for r in range(MAX_ROWS)
                                      for c in range(MAX_COLS) if not mask[r][c]]
                            mask = self._full_mask()
                        else:                    # Pearly Gates / River Styx open their zone
                            mask, zone_opened = self._feature_mask(new_feature, mask)
                            opened = [[r, c] for r, c in zone_opened]
                        spins_left += add
                        ev["upgrade"] = {
                            "from": feature, "to": new_feature,
                            "tieBreak": self._is_tie(scatters),
                            "addedSpins": add, "remainingSpins": spins_left,
                            "fullGrid": self._opens_full_grid(new_feature),
                            "columns": MAX_COLS if new_feature == "SIX_TO_HEAVEN" else OPEN_COLS,
                            "openedPositions": opened,
                            "unlockedPositions": self._count_open(mask)}
                        feature = new_feature
                        book.final_feature = feature
                    book.add_event(ev)
                    seq += 1

            allow_prism = feature in self.PRISM_FEATURES
            allow_golden = feature != "ETERNAL_SOUL_COLLECT"

            free = [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                    if mask[r][c] and (r, c) not in held]
            if earth_bound:
                # Earth Bound: 0-2 Blue Souls a spin on the Earth row, nothing else;
                # the last spin always lands one if the row is still empty
                n = rng.choices([0, 1, 2], weights=[0.35, 0.45, 0.20], k=1)[0]
                if spins_left == 0 and not held:
                    n = max(n, 1)
                for pos in rng.sample(free, min(len(free), n)):
                    spins_left, seq = self._land_soul(
                        "BLUE", pos, rng, held, mask, book, "EARTH_BOUND",
                        False, spins_left, seq, False)
                continue

            # --- land 1-3 souls on open, unoccupied positions ---------------
            if free:
                lo, hi = self.SOULS_PER_SPIN.get(feature, (1, 3))
                lo, hi = lo + (self._hot("souls") or 0), hi + (self._hot("souls") or 0)
                for pos in rng.sample(free, min(len(free), rng.randint(lo, hi))):
                    roll_o = rng.random()
                    purple = self._hot("purple_share") or self.PURPLE_SHARE
                    orb = "BLUE" if roll_o < 0.86 - purple else (
                        "PURPLE" if roll_o < 0.86 else "GOLDEN")
                    spins_left, seq = self._land_soul(
                        orb, pos, rng, held, mask, book, feature,
                        force_cap, spins_left, seq, allow_golden)

            # --- one special roll per spin -----------------------------------
            prism_rate = self._hot("prism_rate") or self.PRISM_RATE
            green_cut = self._hot("green_cut") or self.GREEN_CUT
            # a hot round's wider Green band pushes the Black band up by the same amount
            black_cut = self.BLACK_CUT + (green_cut - self.GREEN_CUT)
            roll = rng.random()
            # The Black Soul comes when the board is crowded: if fewer cells are free than
            # the next spin could fill, and spins remain, this spin's special is a Black
            # Soul. It banks every Blue Soul and reopens their cells, so the board never
            # sits full with spins still to play.
            room = sum(1 for r in range(MAX_ROWS) for c in range(MAX_COLS)
                       if mask[r][c] and (r, c) not in held)
            if (spins_left > 0 and not earth_bound
                    and room < self.SOULS_PER_SPIN.get(feature, (1, 3))[1]
                    and any(o["orb"] == "BLUE" and o["value"] for o in held.values())):
                roll = (green_cut + black_cut) / 2

            if allow_prism and roll < prism_rate:
                pm = rng.choices(self.PRISM_STEPS,
                                 weights=self._hot("prism_w") or self.PRISM_STEPS_W, k=1)[0]
                spot = self._first_free(mask, held)
                if spot:
                    held[spot] = {"orb": "PRISM", "value": None, "prism": int(pm)}
                    book.add_event({"index": seq, "type": "soul", "orb": "PRISM",
                                    "position": [spot[0], spot[1]],
                                    "multiplier": int(pm),
                                    "remainingSpins": spins_left})
                    seq += 1

            elif allow_prism and roll < max(self.PRISM_QUIET_CUT, prism_rate):
                pass

            elif roll < green_cut:
                eligible = [p for p, o in held.items() if o["orb"] == "BLUE"]
                if eligible:
                    m = rng.choices(self.GREEN_STEPS,
                                    weights=_tilt(self._hot("green_w") or self._green_weights_for(feature),
                                                  self._hot("green_tilt") or 1.0),
                                    k=1)[0]
                    targets = rng.sample(eligible, min(self._hot("green_targets")
                                                       or self.GREEN_TARGETS_MAX, len(eligible)))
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

            elif roll < black_cut:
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

            # --- Judgement on the last spin -----------------------------------
            if spins_left == 0:
                rate = (self._hot("judgement_rate") or JUDGEMENT_RATE) if not judged \
                    else JUDGEMENT_REFIRE
                if rng.random() < rate:
                    out = self._judgement(rng, held, book, seq, spins_left)
                    if out:
                        spins_left, seq = out
                        judged += 1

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
        book.uncapped_feature_win = win_after_prism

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

    # spins a late Scatter adds when it moves the feature up the ladder
    UPGRADE_SPINS = {
        ("SOUL_COLLECT_3", "SOUL_COLLECT_4"): 2,
        ("SOUL_COLLECT_4", "PEARLY_GATES"): 2,
        ("SOUL_COLLECT_4", "RIVER_STYX"): 1,
        ("PEARLY_GATES", "SIX_TO_HEAVEN"): 1,
        ("RIVER_STYX", "SIX_TO_HEAVEN"): 2,
    }

    def _upgrade_spins(self, old, new):
        if (old, new) in self.UPGRADE_SPINS:
            return self.UPGRADE_SPINS[(old, new)]
        return max(0, self._starting_spins(new) - self._starting_spins(old))

    def _opens_full_grid(self, feature):
        return feature in self.FULL_GRID_FEATURES

    # -- Soul's Choice (three tiers) -----------------------------------------
    @staticmethod
    def _select_mystery_branch(rng, tier="souls_choice_125"):
        """Draw a card by the tier's odds (the optimizer fences make the odds exact)."""
        odds = CHOICE_TIERS[tier]
        roll, acc = rng.random(), 0.0
        for branch, p in odds.items():
            acc += p
            if roll < acc:
                return branch
        return list(odds)[-1]

    def _mystery_buy(self, rng, board, mask, branch=None, tier="souls_choice_125"):
        """
        Returns (selected_branch, feature).

        Every natural Scatter is removed first, so the drawn card alone decides the feature:
        Earth Bound has no Scatters; Soul Link 3, Soul Tied 4 and Six to Heaven 6; the "five"
        cards plant five Scatters anywhere on the opening board, and their sides decide Pearly
        Gates or River Styx (with the 40/60 draw on a tie).
        """
        branch = branch or self._select_mystery_branch(rng, tier)
        if branch not in MYSTERY_BRANCHES:
            raise RuntimeError("Unknown Soul's Choice card: %r" % (branch,))
        self._clear_scatters(board, mask, rng)
        if branch == "earth_bound":            # the miss: Earth Bound, no Scatters
            return branch, "EARTH_BOUND"
        if branch in ("five", "five_judgement"):
            cells = [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS) if mask[r][c]]
            positions = rng.sample(cells, 5)
            for r, c in positions:
                board[r][c] = SCATTER
            feature = self._trigger_from(positions, rng)
        else:
            feature = MYSTERY_TRIGGER[branch]
            self._plant_feature(board, mask, rng, feature, clear=False)
            feature = self._trigger_from(self._scatter_cells(board, mask), rng)
        if feature not in MYSTERY_EXPECTED_FEATURE[branch]:
            raise RuntimeError("Soul's Choice card %r routed to %r" % (branch, feature))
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

    # -- base Blue Souls (criterion base_blue) ------------------------------
    def _base_soul(self, rng, board, mask, pos, book, seq, total):
        """A base Blue Soul at `pos` (already on the board as BASE_SOUL): it pays
        its value at once and opens the 2-3 nearest locked cells, which are dealt
        fresh symbols (no Scatters). It stays put until the spin ends.
        Returns (total, seq)."""
        v = rng.choices(BASE_BLUE_STEPS, weights=BASE_BLUE_STEPS_W, k=1)[0]
        total = round(min(WINCAP, total + v), 2)
        locked = [(r, c) for r in range(MAX_ROWS) for c in range(OPEN_COLS)
                  if not mask[r][c]]
        rng.shuffle(locked)
        locked.sort(key=lambda p: abs(p[0] - pos[0]) + abs(p[1] - pos[1]))
        opened = locked[:rng.randint(*BASE_BLUE_UNLOCK)]
        strip = self._strip(MAIN_WEIGHTS)
        for r, c in opened:
            mask[r][c] = True
            board[r][c] = rng.choice(strip)
        book.add_event({"index": seq, "type": "baseSoul",
                        "position": [pos[0], pos[1]], "value": _c(v),
                        "unlocked": [[r, c] for r, c in opened],
                        "board": self._snapshot(board, mask),
                        "unlockedPositions": self._count_open(mask),
                        "runningRoundPayout": _c(total)})
        book.base_souls = getattr(book, "base_souls", 0) + 1
        return total, seq + 1

    # -- one paid round --------------------------------------------------
    def _hot(self, key):
        """A max-win round's override for `key` (None outside max-win rounds: use the normal odds)."""
        return getattr(self, "_hot_profile", {}).get(key)

    def _wincap_ok(self, book):
        return (book.payout_multiplier >= int(round(WINCAP * 100))
                and getattr(book, "uncapped_feature_win", WINCAP) <= WINCAP * WINCAP_MAX_OVERSHOOT)

    def _play_round(self, sim, rng=None):
        """One round. Max-win rounds are replayed (a flavour and, in the base game, a starting
        feature picked each time) until one reaches the cap without overshooting it absurdly."""
        rng = rng or random.Random()
        cond = getattr(sim, "conditions", {}) or {}
        if cond.get("jackpot"):
            # a moment spin's max win: replay the boosted spin (x100 Wilds) until it reaches the cap
            book = None
            for attempt in range(WINCAP_ATTEMPTS):
                book = self._play_round_once(sim, rng)
                if self._wincap_ok(book):
                    book.wincap_attempts = attempt + 1
                    break
            return book
        if not cond.get("force_wincap"):
            self._hot_profile = dict(cond.get("profile") or {})
            try:
                return self._play_round_once(sim, rng)
            finally:
                self._hot_profile = {}
        names = list(WINCAP_FLAVOURS)
        flavour = rng.choices(names, weights=[WINCAP_FLAVOURS[n][0] for n in names], k=1)[0]
        book = None
        try:
          tried = []
          while True:
            self._hot_profile = WINCAP_FLAVOURS[flavour][1]
            found = False
            for attempt in range(WINCAP_ATTEMPTS):
                c = dict(cond)
                if c.get("wincap_branches"):                    # a Soul's Choice max win
                    c["mystery_branch"] = rng.choice(c["wincap_branches"])
                if c.get("force_feature") == "SIX_TO_HEAVEN":   # the base game's max win
                    c["force_feature"] = rng.choices([f for f, _ in WINCAP_FEATURES],
                                                     weights=[w for _, w in WINCAP_FEATURES], k=1)[0]
                spec = SimpleNamespace(id=getattr(sim, "id", 0),
                                       criteria=getattr(sim, "criteria", ""), conditions=c)
                book = self._play_round_once(spec, rng)
                if (self._wincap_ok(book) and WINCAP_FLAVOUR_SHOWS[flavour](book)
                        and len({e["orb"] for e in _events(book, "soul")}) >= WINCAP_MIN_SOUL_KINDS):
                    book.wincap_flavour = flavour
                    book.wincap_attempts = attempt + 1
                    found = True
                    break
            # revision 7c: a flavour that cannot reach the cap from this mode's feature (Soul
            # Link's Soul Collect 3) hands over to another flavour instead of giving up
            tried.append(flavour)
            rest = [n for n in names if n not in tried]
            if found or not rest:
                break
            flavour = rng.choices(rest, weights=[WINCAP_FLAVOURS[n][0] for n in rest], k=1)[0]
        finally:
            self._hot_profile = {}
        return book

    def _play_round_once(self, sim, rng):
        crit = getattr(sim, "criteria", "") or ""
        cond = getattr(sim, "conditions", {}) or {}

        book = Book(book_id=getattr(sim, "id", 0), criteria=crit)
        self._jackpot = bool(cond.get("jackpot"))
        self._jackpot_sym = None   # a moment spin's max win (revision 7c)
        if cond.get("max_or_nothing"):
            return self._max_or_nothing(book, rng, cond)
        boost = bool(cond.get("boost"))   # a bought moment (MOMENT_BUYS): the stronger version
        if cond.get("scales_plant"):     # base_scales: one side's symbols (and royals) chain up
            heaven = rng.random() < 0.5 or bool(cond.get("jackpot"))   # a max win is a Blessing
            side = sorted((HEAVEN_SYMBOLS | HELL_SYMBOLS) & MID_SYMBOLS
                          & (HEAVEN_SYMBOLS if heaven else HELL_SYMBOLS))
            cond = dict(cond, tier_symbols=side, chain_symbols=side)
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
            elif roll < (mix.get("scatter", 0.0) + mix.get("cluster", 0.0)
                         + mix.get("soulfall", 0.0)):
                tease = "soulfall"
            elif roll < (mix.get("scatter", 0.0) + mix.get("cluster", 0.0)
                         + mix.get("soulfall", 0.0) + mix.get("wild500", 0.0)):
                tease = "wild500"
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
        elif tease == "wild500":
            # a x500 Wild where it joins no winning cluster: seen, never paid (the round still has to
            # pay nothing, or it is retried)
            cells = [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                     if mask[r][c] and board[r][c] != SCATTER and not is_wild(board[r][c])]
            rng.shuffle(cells)
            for r, c in cells[:24]:
                was = board[r][c]
                board[r][c] = "W%d" % JACKPOT_WILD
                if not self._clusters(board, mask):
                    break
                board[r][c] = was

        base_blue = bool(cond.get("base_blue"))
        deal_souls = []
        if base_blue:
            n = rng.choices([k for k, _ in BASE_BLUE_DEAL],
                            weights=[w for _, w in BASE_BLUE_DEAL], k=1)[0]
            cells = [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                     if mask[r][c] and board[r][c] != SCATTER]
            for r, c in rng.sample(cells, n):
                board[r][c] = BASE_SOUL
                deal_souls.append((r, c))

        forced_feature = cond.get("force_feature")
        mystery_selected = None
        feature = None
        pending_late = 0
        # natural late Scatters only in plain rounds; planted features may
        # schedule some of their trigger Scatters to land on later waves
        late_natural = not (forced_feature or cond.get("mystery_buy") or base_blue)
        if cond.get("mystery_buy"):
            mystery_selected, feature = self._mystery_buy(
                rng, board, mask, cond.get("mystery_branch"),
                cond.get("choice_tier") or "souls_choice_125")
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
        book.base_souls = 0
        chain_left = 0
        if cond.get("chain"):
            chain_left = rng.choices([k for k, _ in cond["chain"]],
                                     weights=[w for _, w in cond["chain"]], k=1)[0]
        book.chain_planned = chain_left

        if mystery_selected is not None:
            book.add_event({"index": seq, "type": "mystery_selection",
                            "tier": int(BUY_COSTS[cond.get("choice_tier") or "souls_choice_125"]),
                            "selectedBranch": mystery_selected,
                            # the card face shown: the feature the card opens
                            "card": ("five" if mystery_selected in ("five", "five_judgement")
                                     else mystery_selected),
                            "judgement": mystery_selected == "five_judgement"})
            seq += 1

        if cond.get("rift"):
            self._plant_rift_run(board, mask, rng, boost)
        fall_plans = []
        if cond.get("soul_fall") or tease == "soulfall":
            # a winning Soul Fall sets up a near-cluster beside its column; a tease does not.
            # Bought: two souls, in two different columns
            used = set()
            for _ in range(SOUL_FALL_BUY_FALLS if boost else 1):
                fall_plans.append(self._plan_soul_fall(board, mask, rng, setup=bool(cond.get("soul_fall")),
                                                       boost=boost, avoid=used))
                used.add(fall_plans[-1]["column"])

        scatter_pos = self._scatter_cells(board, mask)
        book.add_event({"index": seq, "type": "reveal",
                        "board": self._snapshot(board, mask),
                        "scatterPositions": [[r, c] for r, c in scatter_pos],
                        "unlockedPositions": self._count_open(mask)})
        seq += 1
        for pos in deal_souls:
            total, seq = self._base_soul(rng, board, mask, pos, book, seq, total)
        if cond.get("rift"):
            seq = self._rift(board, mask, book, seq, RIFT_BUY_REACH if boost else 1)
        for plan in fall_plans:
            seq = self._soul_fall(board, mask, plan, book, seq)
        # the Scales weigh every base-game spin's wins (never a bought feature's opening board)
        scales_on = (not (cond.get("mystery_buy") or crit.startswith(("buy_", "eternal")))
                     or bool(cond.get("scales_plant")))
        pans = {"heaven": 0, "hell": 0}
        judged = False

        # --- cascades ---------------------------------------------------
        for wave in range(80):
            clusters = self._clusters(board, mask)
            if not clusters and scales_on and not judged:
                # revision 7c: Judgement waits until the chain has stopped (every match paid);
                # its Wilds or its Burning can then start a new chain
                side = max(("heaven", "hell"), key=lambda k: (pans[k], k == "heaven"))
                if pans[side] >= SCALES_TIP:
                    judged = True
                    seq = self._judge_scales(board, mask, rng, book, seq, side, pans, wave, boost)
                    clusters = self._clusters(board, mask)
            if not clusters:
                break
            cm = self._cascade_mult(wave)
            win_cells, wins, raw_wave = [], [], 0.0
            for cl in clusters:
                size = cl["cluster_size"]
                raw = self.paytable[(cl["symbol"], self._paid_size(size))]
                wm = cl.get("wild_multiplier", 1)
                paid = round(raw * wm * cm, 2)
                raw_wave += raw * wm
                win_cells.extend(cl["positions"])
                wins.append({"symbol": cl["symbol"], "kind": size,
                             "win": _c(paid), "rawWin": _c(raw),
                             "positions": [[r, c] for r, c in cl["positions"]],
                             "meta": {"wildMultiplier": wm, "cascadeMultiplier": cm,
                                      "wilds": cl.get("wilds", 0)}})
                book.wild_win = getattr(book, "wild_win", False) or wm > 1
                book.wild500_win = getattr(book, "wild500_win", False) or wm >= JACKPOT_WILD
            # a wild shared by two clusters is removed (and unlocks) once
            win_cells = sorted(set(win_cells))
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
            if chain_left > 0:
                if self._plant_chain(board, mask, rng, fresh_cells,
                                     cond.get("chain_symbols") or sorted(LOW_SYMBOLS)):
                    chain_left -= 1
                else:
                    chain_left = 0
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
            new_soul = None
            if base_blue and fresh_cells and rng.random() < BASE_BLUE_CASCADE:
                cands = [p for p in fresh_cells if board[p[0]][p[1]] not in FIXED]
                if cands:
                    new_soul = rng.choice(cands)
                    board[new_soul[0]][new_soul[1]] = BASE_SOUL
            book.add_event({"index": seq, "type": "cascade",
                            "cascadeIndex": wave,
                            "removed": [[r, c] for r, c in win_cells],
                            "board": self._snapshot(board, mask)})
            seq += 1
            if new_soul:
                total, seq = self._base_soul(rng, board, mask, new_soul, book, seq, total)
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
            if scales_on and not judged:      # each win weighs on its side's pan
                for cl in clusters:
                    side = self._side_of(cl["positions"], cl["symbol"])
                    if side:
                        pans[side] += 1
            if total >= WINCAP:
                book.uncapped_feature_win = total   # _wincap_ok: no absurd overshoot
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
            spins = self._starting_spins(feature) + (self._hot("extra_spins") or 0)
            above, below, neutral = self._centreline_split(pos)
            start_mask, zone_opened = self._feature_mask(feature, mask)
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
                             # the 7th column opens only in Six to Heaven
                             "columns": MAX_COLS if feature == "SIX_TO_HEAVEN" else OPEN_COLS,
                             # Pearly Gates opens Heaven, River Styx opens Hell
                             "openedPositions": [[r, c] for r, c in zone_opened],
                             "earthOnly": feature == "EARTH_BOUND",
                             "unlockedPositions": self._count_open(start_mask)}
            if mystery_selected:
                trigger_event["mystery_selected"] = mystery_selected
            book.add_event(trigger_event)
            seq += 1
            book.final_feature = feature
            self._rich_blues = bool(cond.get("rich_blues"))
            feat_total, seq = self._soul_feature(
                rng, feature, spins, book, inherit_mask=mask,
                force_cap=cond.get("force_wincap", False), seq=seq,
                scatter_pos=(list(pos) if feature not in ("ETERNAL_SOUL_COLLECT", "EARTH_BOUND")
                             else None),
                start_mask=start_mask)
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

    # -- cascade chains -----------------------------------------------------
    def _component(self, board, mask, start, sym):
        seen, stack = {start}, [start]
        while stack:
            r, c = stack.pop()
            for dr, dc in NEIGHBOURS:
                nr, nc = r + dr, c + dc
                if (0 <= nr < MAX_ROWS and 0 <= nc < MAX_COLS and mask[nr][nc]
                        and (nr, nc) not in seen
                        and (board[nr][nc] == sym or is_wild(board[nr][nc]))):
                    seen.add((nr, nc))
                    stack.append((nr, nc))
        return seen

    # -- revision 7: the Soul Fall, the Scales, the Rift ---------------------
    @staticmethod
    def _side_of(positions, symbol=None):
        """The pan a win tips: its symbol's side, or for a royal the side most of its cells are on
        (None if even)."""
        if symbol in HEAVEN_SYMBOLS:
            return "heaven"
        if symbol in HELL_SYMBOLS:
            return "hell"
        up = sum(1 for r, _ in positions if r < EARTH_ROW)
        down = sum(1 for r, _ in positions if r > EARTH_ROW)
        if up == down:
            return None
        return "heaven" if up > down else "hell"

    def _plan_soul_fall(self, board, mask, rng, setup, boost=False, avoid=()):
        """Choose the Soul Fall's column, outcome and symbol before the deal is shown. With setup,
        the cells beside the column are dealt so the Mercy or the Claim can complete a cluster.
        boost (the bought Soul Fall): bigger Claim multipliers, a longer Mercy."""
        cols = [c for c in range(OPEN_COLS) if any(mask[r][c] for r in range(MAX_ROWS))]
        c = rng.choice([x for x in cols if x not in avoid] or cols)
        rows = [r for r in range(MAX_ROWS) if mask[r][c]]
        claim = rng.random() < SOUL_FALL_CLAIM or self._jackpot
        near = [board[r][cc] for r in rows for cc in (c - 1, c + 1)
                if 0 <= cc < MAX_COLS and mask[r][cc]]
        if claim:
            mults = SOUL_FALL_BUY_CLAIM_MULTS if boost else SOUL_FALL_CLAIM_MULTS
            mult = rng.choices([m for m, _ in mults], weights=[w for _, w in mults], k=1)[0]
            if self._jackpot:              # a bought Soul Fall's max win: the Claim's Wilds are x100
                mult = JACKPOT_WILD
            target = [r for r in rows if r > EARTH_ROW]
            sym = rng.choice(sorted(HIGH_SYMBOLS if self._jackpot else ALL_PAYING))
            if self._jackpot:              # both souls of a max win claim for the same symbol
                self._jackpot_sym = self._jackpot_sym or sym
                sym = self._jackpot_sym
        else:
            mult = None
            heaven = [r for r in rows if r < EARTH_ROW] or rows[:1]
            # Mercy picks the symbol that most of the neighbouring cells already show
            cands = sorted(MID_SYMBOLS | HIGH_SYMBOLS)
            w = [(near.count(x) * 2 + 0.5) * (0.5 if x in HIGH_SYMBOLS else 1.0) for x in cands]
            sym = rng.choices(cands, weights=w, k=1)[0]
            k = min(SOUL_FALL_BUY_MERCY_RUN if boost else 3, len(rows))
            start = rng.randint(0, len(rows) - k)
            target = rows[start:start + k]
        if setup:
            if not claim:               # the block the Mercy turns: royals in the column
                for r in target:
                    if board[r][c] not in FIXED:
                        board[r][c] = rng.choice(sorted(LOW_SYMBOLS))
            side = [cc for cc in (c - 1, c + 1) if 0 <= cc < OPEN_COLS]
            cc = rng.choice(side)
            for r in target + ([target[0] - 1] if claim else []):
                if 0 <= r < MAX_ROWS and mask[r][cc] and board[r][cc] not in FIXED:
                    board[r][cc] = sym
        if self._jackpot and claim:
            hell = [(r, c) for r in target]
            self._grow_jackpot(board, mask, rng, sym, hell, keep=hell)
        stop = rows[-1] if claim else rng.choice(
            [r for r in rows if r < EARTH_ROW] or rows[:1])
        return {"column": c, "rows": rows, "claim": claim, "mult": mult,
                "upgrade": None if claim else sym, "stop": stop}

    def _soul_fall(self, board, mask, plan, book, seq):
        """A soul falls down one column: Mercy (stops in Heaven) or Claim (falls into Hell)."""
        c, rows, claim, stop = plan["column"], plan["rows"], plan["claim"], plan["stop"]
        mult, upgrade = plan["mult"], plan["upgrade"]
        changed = []
        if claim:
            for r in rows:
                if r > EARTH_ROW and board[r][c] not in FIXED:
                    board[r][c] = "W%d" % mult
                    changed.append((r, c))
        else:
            for r in rows:
                if board[r][c] in LOW_SYMBOLS:
                    board[r][c] = upgrade
                    changed.append((r, c))
        book.add_event({"index": seq, "type": "soulFall",
                        "column": c,
                        "path": [[r, c] for r in rows if r <= stop],
                        "stopRow": stop,
                        "outcome": "claim" if claim else "mercy",
                        "upgradeTo": upgrade,
                        "multiplier": mult,
                        "positions": [[r, cc] for r, cc in changed],
                        "board": self._snapshot(board, mask)})
        return seq + 1

    def _judge_scales(self, board, mask, rng, book, seq, side, pans, wave, boost=False):
        """Judgement on the Scales: Heaven blesses the board with wilds, Hell burns the royals.
        boost (the bought Scales): more wilds at bigger multipliers; Hell burns twice."""
        event = {"index": seq, "type": "scales", "side": side,
                 "heaven": pans["heaven"], "hell": pans["hell"], "cascadeIndex": wave}
        if side == "heaven":
            cells = [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                     if mask[r][c] and board[r][c] in ALL_PAYING]
            counts = SCALES_BUY_WILDS if boost else SCALES_BLESSING
            n = rng.choices([k for k, _ in counts], weights=[w for _, w in counts], k=1)[0]
            mult = (rng.choices([m for m, _ in SCALES_BUY_MULTS],
                                weights=[w for _, w in SCALES_BUY_MULTS], k=1)[0] if boost else 2)
            if self._jackpot:              # a bought Scales' max win: six x100 Wilds
                n, mult = max(c for c, _ in counts), JACKPOT_WILD
            chosen = sorted(rng.sample(cells, min(n, len(cells))))
            for r, c in chosen:
                board[r][c] = "W%d" % mult
            event.update({"effect": "blessing", "multiplier": mult,
                          "positions": [[r, c] for r, c in chosen]})
        else:
            burned = []
            for _ in range(SCALES_BUY_BURNS if boost else 1):
                now = [(r, c) for r in range(MAX_ROWS) for c in range(MAX_COLS)
                       if mask[r][c] and board[r][c] in LOW_SYMBOLS]
                for r, c in now:
                    board[r][c] = None
                self._cascade(board, mask, rng, MAIN_WEIGHTS)
                burned += now
            event.update({"effect": "burning",
                          "removed": [[r, c] for r, c in burned]})
        event["board"] = self._snapshot(board, mask)
        book.add_event(event)
        return seq + 1

    def _grow_jackpot(self, board, mask, rng, sym, seeds, keep=()):
        """A moment spin's max win: grow one connected block of sym out from the seed cells,
        so the x500 Wilds land inside a cluster big enough to reach the cap. keep: cells left
        alone (where the Wilds go)."""
        size = rng.randint(*JACKPOT_CLUSTER)
        keep = set(keep)
        q = [cell for cell in seeds]
        seen = set(q)
        grown = 0
        while q and grown < size:
            r, c = q.pop(rng.randrange(len(q)))
            if (r, c) not in keep and board[r][c] not in FIXED:
                board[r][c] = sym
                grown += 1
            for dr, dc in NEIGHBOURS:
                nr, nc = r + dr, c + dc
                if 0 <= nr < MAX_ROWS and 0 <= nc < MAX_COLS and mask[nr][nc] and (nr, nc) not in seen:
                    seen.add((nr, nc))
                    q.append((nr, nc))

    def _plant_rift_run(self, board, mask, rng, boost=False):
        """base_rift: a run of one symbol on the Earth row, so the copied rows connect.
        boost (the bought Rift): a longer run, mostly mid and high symbols."""
        cols = [c for c in range(MAX_COLS) if mask[EARTH_ROW][c]]
        runs = RIFT_BUY_RUN if boost else RIFT_RUN
        k = rng.choices([n for n, _ in runs], weights=[w for _, w in runs], k=1)[0]
        k = min(k, len(cols))
        start = rng.randint(0, len(cols) - k)
        sw = RIFT_BUY_SYMBOL_W if boost else RIFT_SYMBOL_W
        sym = rng.choices(sorted(sw), weights=[sw[x] for x in sorted(sw)], k=1)[0]
        for c in cols[start:start + k]:
            if board[EARTH_ROW][c] not in FIXED:
                board[EARTH_ROW][c] = sym
        if self._jackpot:                  # a bought Rift's max win: x100 Wilds in the run
            run = [c for c in cols[start:start + k] if board[EARTH_ROW][c] not in FIXED]
            wild_cols = rng.sample(run, min(len(run), rng.choice(RIFT_JACKPOT_RUN)))
            for c in wild_cols:
                board[EARTH_ROW][c] = "W%d" % JACKPOT_WILD
            top = rng.choice(sorted(HIGH_SYMBOLS))
            for c in run:
                if c not in wild_cols:
                    board[EARTH_ROW][c] = top
            self._grow_jackpot(board, mask, rng, top, [(EARTH_ROW, c) for c in run],
                               keep=[(EARTH_ROW, c) for c in wild_cols])

    def _rift(self, board, mask, book, seq, reach=1):
        """The Earth row tears open: each paying symbol on it is copied into the open cells
        directly above and below (never over a Scatter or a soul); reach rows each way."""
        copied = []
        for c in range(MAX_COLS):
            src = board[EARTH_ROW][c] if mask[EARTH_ROW][c] else None
            if src not in ALL_PAYING:
                continue
            for r in [EARTH_ROW - d for d in range(1, reach + 1)] + [EARTH_ROW + d for d in range(1, reach + 1)]:
                if 0 <= r < MAX_ROWS and mask[r][c] and board[r][c] not in FIXED:
                    board[r][c] = src
                    copied.append((r, c))
        book.add_event({"index": seq, "type": "rift", "row": EARTH_ROW,
                        "positions": [[r, c] for r, c in copied],
                        "board": self._snapshot(board, mask)})
        return seq + 1

    def _plant_chain(self, board, mask, rng, fresh, symbols):
        """Make the cells that just dropped in complete a new cluster (CHAIN_SIZES), so the next
        cascade wins again. Only fresh cells change; cells already on the board keep their symbols.
        Returns False if the fresh cells cannot hold one."""
        fresh = [p for p in fresh if board[p[0]][p[1]] in ALL_PAYING]
        if len(fresh) < 2:
            return False
        fresh_set = set(fresh)
        target = rng.choice(CHAIN_SIZES)
        for _ in range(12):
            sym = rng.choice(symbols)
            start = rng.choice(fresh)
            saved = {p: board[p[0]][p[1]] for p in fresh}
            board[start[0]][start[1]] = sym
            while True:
                comp = self._component(board, mask, start, sym)
                if len(comp) >= target:
                    return True
                grow = sorted({(r + dr, c + dc) for r, c in comp for dr, dc in NEIGHBOURS
                               if (r + dr, c + dc) in fresh_set
                               and board[r + dr][c + dc] != sym})
                if not grow:
                    break
                p = rng.choice(grow)
                board[p[0]][p[1]] = sym
            for p, v in saved.items():                 # undo and try another symbol / start
                board[p[0]][p[1]] = v
        return False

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
        # base_wild500: one of the cluster's cells is the x500 Wild (never the whole cluster)
        if cond.get("plant_jackpot_wild"):
            r, c = rng.choice(shape)
            board[r][c] = "W%d" % JACKPOT_WILD
        # base_wild: one or two of the cluster's cells are wilds (never all of it)
        if cond.get("plant_wilds"):
            lo_w, hi_w = cond["plant_wilds"]
            for r, c in rng.sample(shape, min(len(shape) - 1, rng.randint(lo_w, hi_w))):
                board[r][c] = self._wild(rng)
        # keep the planted cluster at its exact size: neighbours that happen to
        # match the symbol (or are wilds) are re-rolled to something else
        others = [x for x in self._strip(MAIN_WEIGHTS) if x != sym]
        for r, c in shape:
            for dr, dc in NEIGHBOURS:
                rr, cc = r + dr, c + dc
                if (0 <= rr < MAX_ROWS and 0 <= cc < MAX_COLS and mask[rr][cc]
                        and (rr, cc) not in taken
                        and (board[rr][cc] == sym or is_wild(board[rr][cc]))):
                    board[rr][cc] = rng.choice(others)

    # -- criterion validation --------------------------------------------
    def _max_or_nothing(self, book, rng, cond):
        """MAX OR NOTHING (revision 7c): a quiet board (no win, no feature), then one soul falls
        down one column. It stops in Heaven (the max win, WINCAP) or falls into Hell (nothing)."""
        mask = self._initial_mask()
        for _ in range(200):
            board = self._deal(mask, rng, SCAT_WEIGHTS)
            if not self._clusters(board, mask) and len(self._scatter_cells(board, mask)) < 3:
                break
        heaven = cond.get("verdict") == "heaven"
        book.add_event({"index": 0, "type": "reveal",
                        "board": self._snapshot(board, mask),
                        "scatterPositions": [[r, c] for r, c in self._scatter_cells(board, mask)],
                        "unlockedPositions": self._count_open(mask)})
        cols = [c for c in range(OPEN_COLS) if any(mask[r][c] for r in range(MAX_ROWS))]
        c = rng.choice(cols)
        rows = [r for r in range(MAX_ROWS) if mask[r][c]]
        stop = rng.choice([r for r in rows if r < EARTH_ROW] or rows[:1]) if heaven else rows[-1]
        payout = _c(WINCAP) if heaven else 0
        book.add_event({"index": 1, "type": "maxOrNothing",
                        "column": c,
                        "path": [[r, c] for r in rows if r <= stop],
                        "stopRow": stop,
                        "outcome": "heaven" if heaven else "hell",
                        "amount": payout})
        book.add_event({"index": 2, "type": "setTotalWin", "amount": payout})
        book.add_event({"index": 3, "type": "finalWin", "amount": payout})
        book.payout_multiplier = payout
        book.tier = "none"
        book.triggered_feature = book.final_feature = None
        book.late_unmet = False
        book.mystery_selected_branch = None
        book.trigger_scatters = len(self._scatter_cells(board, mask))
        book.triggering_spins = 0
        book.open_tiles = self._count_open(mask)
        book.basegame_payout = WINCAP if heaven else 0.0
        book.freegame_payout = 0.0
        return book

    def _round_satisfies(self, book, crit, cond):
        """Post-round validation. Mismatched rounds are RETRIED, never mutated."""
        crit = base_criterion(crit)
        feature = getattr(book, "triggered_feature", None)
        capped = int(round(WINCAP * 100))

        if getattr(book, "late_unmet", False):     # a scheduled Scatter never landed
            return False
        if crit == "zero":
            return book.payout_multiplier == 0 and feature is None
        if crit == "wincap":
            return self._wincap_ok(book)
        if crit == "six_to_heaven":
            return feature == "SIX_TO_HEAVEN" and book.payout_multiplier > 0
        if crit in ("soul_link", "soul_tied", "buy_soul_link", "buy_soul_tied"):
            want = 3 if crit.endswith("soul_link") else 4
            # a feature must never pay 0x (a purchase least of all)
            return (feature == "SOUL_COLLECT_%d" % want
                    and book.payout_multiplier > 0
                    and getattr(book, "trigger_scatters", 0) == want
                    and getattr(book, "triggering_spins", 0)
                        == self._starting_spins(feature))
        if crit in ("pearly_gates", "river_styx"):
            return feature == crit.upper() and book.payout_multiplier > 0
        choice = parse_choice(crit)
        if choice:
            _mode, branch = choice
            if branch == "wincap":
                return (self._wincap_ok(book)
                        and getattr(book, "mystery_selected_branch", None)
                            in CHOICE_WINCAP_BRANCHES_BY_TIER[_mode])
            ok = (getattr(book, "mystery_selected_branch", None) == branch
                  and feature in MYSTERY_EXPECTED_FEATURE.get(branch, ()))
            if branch == "five_judgement":
                ok = ok and bool(_events(book, "judgement"))
            return ok and 0 < book.payout_multiplier < int(round(WINCAP * 100))
        if crit == "eternal_soul_collect":
            return feature == "ETERNAL_SOUL_COLLECT" and book.payout_multiplier > 0
        if crit == "eternal_soul_collect_wincap":
            return feature == "ETERNAL_SOUL_COLLECT" and self._wincap_ok(book)

        judged = bool(_events(book, "scales"))
        # revision 7c: max wins in the buys that had none, and Max or Nothing
        if crit == "max_or_nothing_heaven":
            return book.payout_multiplier == capped and bool(_events(book, "maxOrNothing"))
        if crit == "max_or_nothing_hell":
            return book.payout_multiplier == 0 and bool(_events(book, "maxOrNothing"))
        if crit == "buy_soul_link_wincap":
            return feature == "SOUL_COLLECT_3" and self._wincap_ok(book)
        if crit == "buy_soul_fall_wincap":
            return (feature is None and len(_events(book, "soulFall")) == SOUL_FALL_BUY_FALLS
                    and self._wincap_ok(book))
        if crit == "buy_rift_wincap":
            return feature is None and bool(_events(book, "rift")) and self._wincap_ok(book)
        if crit == "buy_scales_wincap":
            return feature is None and judged and self._wincap_ok(book)
        # the moment buys: one spin, the moment always happens, always pays, never a feature
        if crit == "buy_soul_fall":
            return (feature is None and len(_events(book, "soulFall")) == SOUL_FALL_BUY_FALLS
                    and 0 < book.payout_multiplier < capped)
        if crit == "buy_rift":
            return (feature is None and bool(_events(book, "rift"))
                    and 0 < book.payout_multiplier < capped)
        if crit == "buy_scales":
            return feature is None and judged and 0 < book.payout_multiplier < capped
        if crit == "base_soulfall":
            return (feature is None and bool(_events(book, "soulFall"))
                    and book.payout_multiplier > 0)
        if crit == "base_scales":                  # the chain tipped the Scales
            return feature is None and judged and book.payout_multiplier > 0
        if crit == "base_rift":
            return (feature is None and bool(_events(book, "rift"))
                    and book.payout_multiplier > 0)
        # every other base tier is a spin without Judgement on the Scales
        if crit.startswith("base_") and judged:
            return False
        if crit == "base_blue":
            return (feature is None and getattr(book, "base_souls", 0) > 0
                    and book.payout_multiplier > 0)
        if crit == "base_chain":                   # the planted chain really cascaded
            waves = sum(1 for e in book.events if e["type"] == "winInfo")
            return (feature is None and book.payout_multiplier > 0
                    and waves >= getattr(book, "chain_planned", 0) + 1 >= 2)
        if crit == "base_wild500":                 # the x500 Wild really paid
            return (feature is None and getattr(book, "wild500_win", False)
                    and 0 < book.payout_multiplier < capped)
        if crit == "base_wild":                    # a wild multiplied a winning cluster
            return (feature is None and getattr(book, "wild_win", False)
                    and not getattr(book, "wild500_win", False)
                    and book.payout_multiplier > 0)

        # base criteria are MUTUALLY EXCLUSIVE with any feature round
        if crit in ("base_tiny", "base_low", "base_mid", "base_large", "base_high"):
            if feature is not None or getattr(book, "wild_win", False):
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
# SIMULATION COUNTS (revision 6): as low as the optimizer and the rare outcomes allow, so every
# published books file stays under GitHub's 100 MB limit. Set from a trial run's bytes per book.
# ---------------------------------------------------------------------------
SIMS = {                                   # trial bytes/book -> file size at this count
    "base": 300000,                         # ~235 B  -> ~70 MB
    **{name: 150000 for name in ENHANCERS},  # ~490 B  -> ~74 MB
    "soul_link": 150000,                    # ~335 B  -> ~50 MB
    "soul_tied": 80000,                     # ~945 B  -> ~76 MB
    "eternal_soul_collect": 40000,          # ~1.8 kB -> ~72 MB
    "souls_choice_125": 80000,              # ~605 B  -> ~48 MB
    "souls_choice_250": 60000,              # ~910 B  -> ~55 MB
    "souls_choice_500": 50000,              # ~1.1 kB -> ~55 MB
    "soul_fall_spin": 60000,
    "rift_spin": 60000,
    "scales_spin": 60000,
    "max_or_nothing": 20000,                # two kinds of book; the optimizer sets the 1-in-52 odds
}


# ---------------------------------------------------------------------------
# ENTRY POINT
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    from src.state.run_sims import create_books

    from game_optimization import OptimizationSetup   # sits next to run.py

    config = GameConfig()
    OptimizationSetup(config)      # attaches + verifies config.opt_params
    gamestate = GameState(config)

    import sys
    num_sim_args = dict(SIMS)
    args = sys.argv[1:]
    if "--modes" in args:                 # regenerate some modes only: --modes base,enhancer_3
        i = args.index("--modes")
        keep = args[i + 1].split(",")
        num_sim_args = {m: n for m, n in num_sim_args.items() if m in keep}
        del args[i:i + 2]
    if args:                              # a trial run: python run.py 2000
        num_sim_args = {m: int(args[0]) for m in num_sim_args}

    # SOUL_THREADS: how many processes write books (default 2; more is faster on a free machine)
    create_books(gamestate, config, num_sim_args, batch_size=10000,
                 threads=int(__import__("os").environ.get("SOUL_THREADS", "2")),
                 compress=True, profiling=False)
    print("Books written to library/publish_files/")
