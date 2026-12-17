"""Zombee (subtitle "Stuck In: The Gas Station"; working title "Day One: Outbreak"), the Zombee outbreak.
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
    "freegame": {1: 70.5, 2: 20.5, 3: 6.8, 5: 2.3, 10: 0.32},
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

# Swarm Spin (mode "swarm_spin"): one base spin that always breaches, with more Wilds.
SWARM_SPIN_COUNT = {5: 30, 6: 30, 7: 25, 8: 15}

# Bloom Season (mode "bloom"): a Bloom on every bonus spin, drawn from this richer table.
BLOOM_SEASON_MULTS = {2: 45, 3: 28, 5: 14, 10: 8, 25: 3.5, 50: 1.2, 100: 0.3}

# Scatter tiers (Dec 16): how many Scatters land picks the bonus. 3 Basic, 4 Super, 5 Epic, 6 Hidden.
# Six Scatters can land because reel 3 carries one pair of Scatters two stops apart (see make_reels.py).
# The tier split among triggers is set by design (the reels only decide WHETHER the bonus triggers):
TIER_ODDS = {3: 890, 4: 82, 5: 22, 6: 6}
# Bonus Hunt (Dec 16, Jessica chose these steps): the base game with every bonus N times as likely, on one slider
# in the Bonus menu, on until switched off (like Fun-Guy's Bonus Hunt). Same reels and same bonuses as the base
# game; only the trigger chance changes (weights.py multiplies the exact BR0 trigger chance by N). Each mode's
# cost is set so its natural return is about 96.3%; weights.py's small tilt makes it exact.
BONUS_HUNT = {"bonus_hunt_5": 5, "bonus_hunt_10": 10, "bonus_hunt_20": 20, "bonus_hunt_40": 40}
# Natural cost from the base books (base natural return 98.7% at 1x): 2.669x, 4.724x, 8.833x, 17.052x; rounded.
BONUS_HUNT_COST = {"bonus_hunt_5": 2.7, "bonus_hunt_10": 4.7, "bonus_hunt_20": 8.8, "bonus_hunt_40": 17.0}

# The Hidden bonus, Hive Queen: Bloom on every spin from an even richer table, and two Shields.
QUEEN_BLOOM_MULTS = {2: 40, 3: 28, 5: 16, 10: 9, 25: 4.5, 50: 1.8, 100: 0.6}
# Last Stand (mode "last_stand", Dec 16): the max-win bonus, priced at 1000x and built for the best shot at the
# 15,000x cap. Three Shields from the start and a Bloom on every free spin from the richest table of all.
LAST_STAND_MULTS = {2: 35, 3: 27, 5: 17, 10: 11, 25: 6, 50: 2.4, 100: 0.9}
LAST_STAND = {"tier": "laststand", "bonus": "laststand", "start_shields": 3, "bloom_every_spin": True, "bloom_mults": LAST_STAND_MULTS}
# MAX Mutation (mode "max_mutation", Dec 16, Jessica: "Always the MAX, that's the point", 1000x): one bought round
# that pays exactly the 15,000x cap or nothing. The zombee swarm attacks the M, A and X tiles in turn; if all three
# hold, the zombee mutates into the Hive Queen and the round pays the cap. No reels are spun. Win chance is set by
# weights.py to give 96.3%: 0.963 x 1000 / 15000 = 6.42% (about 1 in 15.6). Jessica accepted (Dec 16) that this
# fails two of the SDK's risk checks (big-win frequency, tail liability), which lowers the game's bet template.
# MAX_BREAK_AT: on a losing round, which letter breaks (M, A, X), as relative odds: most break early.
MAX_MUTATION_COST = 1000.0
MAX_BREAK_AT = {0: 45, 1: 35, 2: 20}
# Day 4 Start (mode "day_4_start"): from Day 4, with a Bloom planted on some free spins (from the usual bonus table).
DAY4_START = {"tier": "basic", "bonus": "day4", "bloom_chance": 0.33}
TIERS = {
    3: {"tier": "basic", "bonus": "week"},
    4: {"tier": "super", "bonus": "shield", "start_shields": 1, "bloom_chance": 0.5},
    5: {"tier": "epic", "bonus": "bloom", "start_shields": 1, "bloom_every_spin": True, "bloom_mults": BLOOM_SEASON_MULTS},
    6: {"tier": "hidden", "bonus": "queen", "start_shields": 2, "bloom_every_spin": True, "bloom_mults": QUEEN_BLOOM_MULTS},
}

class GameConfig(Config):
    """Zombee: Stuck In: The Gas Station."""

    def __init__(self):
        super().__init__()
        self.game_id = "stuck_in_gas"
        self.provider_number = 0
        self.provider_name = "gremory_studios"
        self.working_name = "Zombee: Stuck In: The Gas Station"
        self.game_name = "Zombee: Stuck In: The Gas Station"
        self.wincap = 15000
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
        self.scatter_pays = {3: 1, 4: 5, 5: 25, 6: 50}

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

        # 3-6 Scatters start a bonus; the count picks its tier (TIERS). There are no retriggers.
        self.freespin_triggers = {self.basegame_type: {k: SPINS_PER_DAY * LAST_DAY for k in TIERS}}
        self.anticipation_triggers = {self.basegame_type: 2}

        reels = ["BR0", "BRT", "FR_EARLY", "FR_MID", "FR_LATE", "FRWCAP"]
        self.reels = {r: self.read_reels_csv(os.path.join(self.reels_path, f"{r}.csv")) for r in reels}
        self.padding_reels = {self.basegame_type: self.reels["BR0"], self.freegame_type: self.reels["FR_EARLY"]}

        base_reels = {self.basegame_type: {"BR0": 1}, self.freegame_type: {"FR_EARLY": 1}}
        # A spin that triggers the bonus draws its board from BRT (BR0 + one Scatter pair on reel 3), so 6 can land.
        trigger_reels = {self.basegame_type: {"BRT": 1}, self.freegame_type: {"FR_EARLY": 1}}

        def bonus_conditions(start_day, wincap=False, breach=(0, BREACH_COUNT), scatters=None, **extra):
            # Spun into (scatters=None): the tier comes from the Scatter count. Bought: a fixed count and bonus.
            return {
                "reel_weights": trigger_reels,
                "day_reels": "FRWCAP" if wincap else None,
                "scatter_triggers": TIER_ODDS if scatters is None else {scatters: 1},
                "use_tiers": scatters is None,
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

        def max_conditions(win):
            return {"reel_weights": base_reels, "max_attack": True, "break_at": MAX_BREAK_AT,
                    "force_wincap": win, "force_freegame": False}

        def buy(name, cost, scatters, start_day=1, wincap_quota=0.002, **extra):
            return BetMode(
                name=name,
                cost=cost,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=False,
                is_buybonus=True,
                distributions=[
                    Distribution(criteria="wincap", quota=wincap_quota, win_criteria=self.wincap, conditions=bonus_conditions(start_day, wincap=True, scatters=scatters, **extra)),
                    Distribution(criteria="freegame", quota=1 - wincap_quota, conditions=bonus_conditions(start_day, scatters=scatters, **extra)),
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
            # Bonus Hunt 5x / 10x / 20x / 40x: the base game, every bonus N times as likely (see BONUS_HUNT).
            # More of the books are bonus rounds (40%) so the bonus is well sampled at the higher trigger chance.
            *[
                BetMode(
                    name=hunt,
                    cost=BONUS_HUNT_COST[hunt],
                    rtp=self.rtp,
                    max_win=self.wincap,
                    auto_close_disabled=False,
                    is_feature=True,
                    is_buybonus=False,
                    distributions=[
                        Distribution(criteria="wincap", quota=0.001, win_criteria=self.wincap, conditions=bonus_conditions(1, wincap=True, breach=base_breach)),
                        Distribution(criteria="freegame", quota=0.4, conditions=bonus_conditions(1, breach=base_breach)),
                        Distribution(criteria="basegame", quota=0.599, conditions=base_conditions(base_breach)),
                    ],
                )
                for hunt in BONUS_HUNT
            ],
            # Get Bonus: the Basic bonus (3 Scatters), Survive the Week from Day 1.
            buy("get_bonus", 100.0, 3, wincap_quota=0.001, **TIERS[3]),
            # Day 4 Start: from Day 4 (x4), the Knock at the Door first (3 Scatters on the trigger board).
            buy("day_4_start", 125.0, 3, start_day=4, **DAY4_START),
            # Beekeeper Bonus: the Super bonus (4 Scatters), from Day 1 with one Shield (stops one Overrun).
            buy("beekeeper_bonus", 250.0, 4, **TIERS[4]),
            # Bloom Season: the Epic bonus (5 Scatters), a Blighted Bloom on every bonus spin, richer Bloom values.
            buy("bloom_season", 500.0, 5, **TIERS[5]),
            # The Hidden bonus (6 Scatters, Hive Queen) is never for sale: it can only be spun into.
            # Last Stand: the max-win bonus (6 Scatters on the trigger board), 3 Shields, richest Blooms every spin.
            buy("last_stand", 1000.0, 6, wincap_quota=0.004, **LAST_STAND),
            # MAX Mutation: 15,000x or nothing (see MAX_MUTATION_COST). Books only record which letter breaks;
            # weights.py sets the win share. Quotas here only set how many books of each kind are made.
            BetMode(
                name="max_mutation",
                cost=MAX_MUTATION_COST,
                rtp=self.rtp,
                max_win=self.wincap,
                auto_close_disabled=False,
                is_feature=False,
                is_buybonus=True,
                distributions=[
                    Distribution(criteria="wincap", quota=0.1, win_criteria=self.wincap, conditions=max_conditions(True)),
                    Distribution(criteria="lose", quota=0.9, win_criteria=0.0, conditions=max_conditions(False)),
                ],
            ),
            # Swarm Spin: one base-game spin with a guaranteed 4-7 Wild Swarm Breach (Scatters can still trigger).
            BetMode(
                name="swarm_spin",
                cost=20.0,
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
