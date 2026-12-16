"""Stuck In: The Gas Station (working title "Day One: Outbreak"), the Zombee outbreak.
Game configuration for the Engine Math SDK.

5x4 lines game, 20 fixed lines. Beeswax Wild (W) carries x1-x10 and expands (reels 2-4 in the base game,
every reel in the bonus). Blighted Bloom (F) carries x2-x100: on a winning spin all Blooms add up and multiply
the spin win; on a losing spin they do nothing. Emergency Broadcast Scatter (S), 3+ start "Survive the Week".
Base feature "Swarm Breach" turns random symbols into Wilds for one spin.
Bonus: up to 7 Days of 3 free spins, a Day multiplier, Zombee Swarm symbols (Z) that end the run at 3 in one
Day, a Day 4 "Knock at the Door" reveal decided by the round's result, and a Rescue that doubles the bonus win.

A line win = line pay x (sum of Wild multipliers on the line, at least 1); the spin's line wins are then
x (sum of Blooms on screen, if any) x the Day multiplier.
"""

import os
from src.config.config import Config
from src.config.distributions import Distribution
from src.config.betmode import BetMode

# Everything a designer tunes is here, in one place.
DAY_MULTIPLIERS = {1: 1, 2: 2, 3: 3, 4: 4, 5: 6, 6: 8, 7: 10}
SPINS_PER_DAY = 3
HORDE_LIMIT = 3  # Horde symbols in one Day that end the run ("Overrun")
LAST_DAY = 7
RESCUE_MULTIPLIER = 2  # surviving Day 7 doubles everything won in the bonus
EXPANDING_REELS = {"basegame": (1, 2, 3), "freegame": (0, 1, 2, 3, 4)}  # 0-based reels where Wilds expand

# Extra wilds (added Dec 16).
# Wax Spill (base game): when a landed Beeswax Wild seals reel 2, 3 or 4, the wax can spill onto one
# neighbouring reel (left or right, picked at random) and seal it too, with the same multiplier.
SPILL_CHANCE = 0.04
# Sticky Wax (Survive the Week): a sealed reel stays sealed for the rest of that Day, keeping its multiplier
# (a higher Wild landing on it later raises it). It keeps blocking Swarms. All Wax melts when a new Day starts.
STICKY_WAX = True

# Multiplier values (value: weight), per game type. Wilds: an expanded reel keeps the highest landed value.
WILD_MULTS = {
    "basegame": {1: 66, 2: 22, 3: 8, 5: 4},
    "freegame": {1: 68, 2: 21, 3: 7.5, 5: 3, 10: 0.5},
}
BLOOM_MULTS = {
    "basegame": {2: 60, 3: 25, 5: 10, 10: 4, 25: 1},
    "freegame": {2: 68, 3: 24, 5: 8, 10: 3, 25: 0.7, 50: 0.18, 100: 0.035},
}
DAY_REELS = {1: "FR_EARLY", 2: "FR_EARLY", 3: "FR_EARLY", 4: "FR_MID", 5: "FR_MID", 6: "FR_LATE", 7: "FR_LATE"}

# Day 4 "Knock at the Door": the round's result decides what is behind the door. The player makes no choice.
KNOCK_ODDS = {"stay": 50, "survivor": 35, "zombie": 15}

# Breach (base game): zombie hands burst through the glass and turn 3-6 symbols into Wilds for that spin.
BREACH_CHANCE = 1 / 25
BREACH_COUNT = {3: 50, 4: 30, 5: 15, 6: 5}

# Swarm Spin (mode "breach"): one base spin that always breaches, with more Wilds.
SWARM_SPIN_COUNT = {4: 40, 5: 30, 6: 20, 7: 10}

# Bloom Season (mode "bloom"): a Bloom on every bonus spin, drawn from this richer table.
BLOOM_SEASON_MULTS = {2: 45, 3: 28, 5: 14, 10: 8, 25: 3.5, 50: 1.2, 100: 0.3}

# Natural ratio of 3:4:5 Scatters on BR0 (8/108 = 7.41% per reel, bonus 1 in 275.8), used when a trigger board is forced.
SCATTER_ODDS = {3: 34846, 4: 1394, 5: 22}


class GameConfig(Config):
    """Stuck In: The Gas Station."""

    def __init__(self):
        super().__init__()
        self.game_id = "stuck_in_gas"
        self.provider_number = 0
        self.provider_name = "gremory_studios"
        self.working_name = "Stuck In: The Gas Station"
        self.game_name = "Stuck In: The Gas Station"
        self.wincap = 5000
        self.win_type = "lines"
        self.rtp = 0.963
        self.construct_paths()

        self.num_reels = 5
        self.num_rows = [4] * self.num_reels

        # Pays are multiples of the total bet (20 lines), paid left to right on adjacent reels.
        # Beeswax Wilds substitute for every paying symbol but have no pay of their own.
        # Every pay is a whole number of tenths (the SDK verifier's 0.1x step), and every multiplier is whole.
        self.paytable = {
            (5, "H1"): 7.5, (4, "H1"): 2, (3, "H1"): 0.5,
            (5, "H2"): 5, (4, "H2"): 1.5, (3, "H2"): 0.4,
            (5, "H3"): 4, (4, "H3"): 1, (3, "H3"): 0.3,
            (5, "H4"): 3, (4, "H4"): 0.8, (3, "H4"): 0.3,
            (5, "L1"): 1.5, (4, "L1"): 0.4, (3, "L1"): 0.2,
            (5, "L2"): 1.2, (4, "L2"): 0.3, (3, "L2"): 0.1,
            (5, "L3"): 1, (4, "L3"): 0.2, (3, "L3"): 0.1,
            (5, "L4"): 0.8, (4, "L4"): 0.2, (3, "L4"): 0.1,
        }
        # Scatter pays (any position, multiples of the total bet), paid when the bonus triggers.
        self.scatter_pays = {3: 1, 4: 5, 5: 25}

        self.paylines = {
            1: [0, 0, 0, 0, 0],
            2: [1, 1, 1, 1, 1],
            3: [2, 2, 2, 2, 2],
            4: [3, 3, 3, 3, 3],
            5: [0, 1, 2, 1, 0],
            6: [3, 2, 1, 2, 3],
            7: [1, 0, 0, 0, 1],
            8: [2, 3, 3, 3, 2],
            9: [0, 1, 0, 1, 0],
            10: [3, 2, 3, 2, 3],
            11: [1, 2, 1, 2, 1],
            12: [2, 1, 2, 1, 2],
            13: [0, 0, 1, 0, 0],
            14: [3, 3, 2, 3, 3],
            15: [1, 1, 0, 1, 1],
            16: [2, 2, 3, 2, 2],
            17: [1, 1, 2, 1, 1],
            18: [2, 2, 1, 2, 2],
            19: [0, 1, 1, 1, 0],
            20: [3, 2, 2, 2, 3],
        }

        self.include_padding = True
        self.special_symbols = {"wild": ["W"], "scatter": ["S"], "horde": ["Z"], "multiplier": ["W", "F"], "bloom": ["F"]}

        # 3, 4 or 5 Scatters all start Survive the Week at Day 1. There are no retriggers.
        self.freespin_triggers = {self.basegame_type: {3: SPINS_PER_DAY * LAST_DAY, 4: SPINS_PER_DAY * LAST_DAY, 5: SPINS_PER_DAY * LAST_DAY}}
        self.anticipation_triggers = {self.basegame_type: 2}

        reels = ["BR0", "FR_EARLY", "FR_MID", "FR_LATE", "FRWCAP"]
        self.reels = {r: self.read_reels_csv(os.path.join(self.reels_path, f"{r}.csv")) for r in reels}
        self.padding_reels = {self.basegame_type: self.reels["BR0"], self.freegame_type: self.reels["FR_EARLY"]}

        base_reels = {self.basegame_type: {"BR0": 1}, self.freegame_type: {"FR_EARLY": 1}}

        def bonus_conditions(start_day, wincap=False, breach=(0, BREACH_COUNT), **extra):
            return {
                "reel_weights": base_reels,
                "day_reels": "FRWCAP" if wincap else None,
                "scatter_triggers": SCATTER_ODDS,
                "start_day": start_day,
                "knock": KNOCK_ODDS,
                "breach_chance": breach[0],
                "breach_count": breach[1],
                "force_wincap": wincap,
                "force_freegame": True,
                **extra,
            }

        def base_conditions(breach):
            return {
                "reel_weights": base_reels,
                "breach_chance": breach[0],
                "breach_count": breach[1],
                "force_wincap": False,
                "force_freegame": False,
            }

        def buy(name, cost, start_day=1, wincap_quota=0.002, **extra):
            return BetMode(
                name=name,
                cost=cost,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=False,
                is_buybonus=True,
                distributions=[
                    Distribution(criteria="wincap", quota=wincap_quota, win_criteria=self.wincap, conditions=bonus_conditions(start_day, wincap=True, **extra)),
                    Distribution(criteria="freegame", quota=1 - wincap_quota, conditions=bonus_conditions(start_day, **extra)),
                ],
            )

        base_breach = (BREACH_CHANCE, BREACH_COUNT)
        swarm_breach = (1.0, SWARM_SPIN_COUNT)

        self.bet_modes = [
            BetMode(
                name="base",
                cost=1.0,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=True,
                is_buybonus=False,
                distributions=[
                    Distribution(criteria="wincap", quota=0.001, win_criteria=self.wincap, conditions=bonus_conditions(1, wincap=True, breach=base_breach)),
                    Distribution(criteria="freegame", quota=0.2, conditions=bonus_conditions(1, breach=base_breach)),
                    Distribution(criteria="basegame", quota=0.799, conditions=base_conditions(base_breach)),
                ],
            ),
            # Get Bonus: Survive the Week from Day 1.
            buy("bonus", 100.0, wincap_quota=0.001),
            # Day 4 Start: from Day 4 (x4), the Knock at the Door first.
            buy("day4", 109.0, start_day=4),
            # Beekeeper Bonus: from Day 1 with one Shield (stops one Overrun).
            buy("shield", 202.0, start_shields=1),
            # Bloom Season: from Day 1, a Blighted Bloom on every bonus spin, richer Bloom values.
            buy("bloom", 230.0, bloom_every_spin=True, bloom_mults=BLOOM_SEASON_MULTS),
            # Swarm Spin: one base-game spin with a guaranteed 4-7 Wild Swarm Breach (Scatters can still trigger).
            BetMode(
                name="breach",
                cost=12.5,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=False,
                is_buybonus=True,
                distributions=[
                    Distribution(criteria="wincap", quota=0.001, win_criteria=self.wincap, conditions=bonus_conditions(1, wincap=True, breach=swarm_breach)),
                    Distribution(criteria="freegame", quota=0.05, conditions=bonus_conditions(1, breach=swarm_breach)),
                    Distribution(criteria="basegame", quota=0.949, conditions=base_conditions(swarm_breach)),
                ],
            ),
        ]
