"""Santa Paws overrides of the SDK game state: boards per mode/criteria, repeat rules, Hidden hit-spin snapshots."""

import random

from game_executables import GameExecutables


def bonus_start_event(gs) -> None:
    """Which bonus tier starts (normal / super / legendary / hidden). The front end uses it for the intro."""
    gs.book.add_event({"index": len(gs.book.events), "type": "bonusStart", "bonus": gs.bonus_kind, "totalFs": gs.tot_fs})


class GameStateOverride(GameExecutables):

    def reset_book(self):
        super().reset_book()
        self.reel_positions = [0] * self.config.num_reels
        self.bonus_kind = None
        self.tumble_win = 0.0
        self.new_symbols_from_tumble = [[] for _ in range(self.config.num_reels)]
        if not hasattr(self, "_sym_tables"):
            self.build_tables()

    def assign_special_sym_function(self):
        # Multiplier Wild values are set when the symbol is placed (game_calculations.make_mult).
        self.special_symbol_functions = {}

    # ---- opening grids ------------------------------------------------------------------------------

    def natural_scatter_reels(self, q: float) -> list:
        return [r for r in range(self.config.num_reels) if random.random() < q]

    def draw_paid_board(self) -> None:
        """Opening grid of a paid spin, following the round's criteria:
        fgN   -> exactly N Scatters on N different reels (a bonus trigger, or a bonus buy);
        0 / basegame in base or enhancer -> natural Scatters, drawn again until fewer than 3;
        bonus_xdrop / bonus_degen -> no Scatters and exactly two Multiplier Wilds on different reels."""
        cond = self.get_current_distribution_conditions()
        ctx = self.context()
        if self.betmode in ("bonus_xdrop", "bonus_degen"):
            self.draw_grid(ctx, scatter_reels=(), opening_mults=2)
            return
        if cond.get("scatter_count"):
            n = int(cond["scatter_count"])
            self.draw_grid(ctx, scatter_reels=random.sample(range(self.config.num_reels), n))
            return
        q = self.config.scatter_q[ctx]
        reels = self.natural_scatter_reels(q)
        while len(reels) >= 3:
            reels = self.natural_scatter_reels(q)
        self.draw_grid(ctx, scatter_reels=reels)

    def draw_free_board(self) -> None:
        """Opening grid of a free spin: each reel shows a Scatter with scatter_reel_free, never more than 3."""
        reels = self.natural_scatter_reels(self.config.scatter_q_free)
        if len(reels) > 3:
            reels = random.sample(reels, 3)
        self.draw_grid(self.bonus_kind, scatter_reels=reels)

    # ---- free spin awards (no padding rows on this board) ----------------------------------------------

    def update_freespin_amount(self, scatter_key: str = "scatter") -> None:
        from src.events.events import fs_trigger_event

        self.tot_fs = self.config.freespin_triggers[self.gametype][self.count_special_symbols(scatter_key)]
        fs_trigger_event(self, include_padding_index=False, basegame_trigger=True, freegame_trigger=False)

    def update_fs_retrigger_amt(self, scatter_key: str = "scatter") -> None:
        from src.events.events import fs_trigger_event

        self.tot_fs += self.config.freespin_triggers[self.gametype][self.count_special_symbols(scatter_key)]
        fs_trigger_event(self, include_padding_index=False, basegame_trigger=False, freegame_trigger=True)

    # ---- repeat rules -------------------------------------------------------------------------------

    def check_repeat(self):
        super().check_repeat()
        if self.repeat is False and self.criteria == "basegame" and (self.final_win == 0 or self.triggered_freegame):
            self.repeat = True  # zero wins belong to criteria "0"; bonuses to fgN

    # ---- snapshot / restore (kept for tools that replay part of a round) -------------------------------

    def snapshot(self) -> dict:
        wm = self.win_manager
        return {
            "events": len(self.book.events),
            "running": wm.running_bet_win,
            "spin": wm.spin_win,
            "base": wm.basegame_wins,
            "free": wm.freegame_wins,
            "fs": self.fs,
            "tot_fs": self.tot_fs,
            "cap": self.wincap_triggered,
        }

    def restore(self, snap: dict) -> None:
        wm = self.win_manager
        del self.book.events[snap["events"]:]
        wm.running_bet_win = snap["running"]
        wm.spin_win = snap["spin"]
        wm.basegame_wins = snap["base"]
        wm.freegame_wins = snap["free"]
        self.fs = snap["fs"]
        self.tot_fs = snap["tot_fs"]
        self.wincap_triggered = snap["cap"]
