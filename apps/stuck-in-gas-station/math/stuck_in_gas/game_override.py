"""Per-round state that the SDK's GeneralGameState doesn't reset itself."""

from game_executables import GameExecutables


class GameStateOverride(GameExecutables):
    """Extends the SDK state for this game."""

    def reset_book(self):
        super().reset_book()
        self.breached = []
        self.shield = 0
        self.day = 0
        self.days_survived = 0
        self.overrun_day = None
        self.knock = None
        self.sticky = {}

    def assign_special_sym_function(self):
        self.special_symbol_functions = {"W": [self.assign_wild_mult], "F": [self.assign_bloom_mult]}

    def assign_wild_mult(self, symbol):
        from game_config import WILD_MULTS
        from src.calculations.statistics import get_random_outcome

        symbol.assign_attribute({"multiplier": get_random_outcome(WILD_MULTS[self.gametype])})

    def assign_bloom_mult(self, symbol):
        from game_config import BLOOM_MULTS
        from src.calculations.statistics import get_random_outcome

        table = BLOOM_MULTS[self.gametype]
        if self.gametype == self.config.freegame_type:
            table = self.get_current_distribution_conditions().get("bloom_mults") or table
        symbol.assign_attribute({"multiplier": get_random_outcome(table)})

    def expanding_reels(self):
        from game_config import EXPANDING_REELS

        return EXPANDING_REELS[self.gametype]
