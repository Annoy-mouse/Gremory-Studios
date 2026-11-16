"""One Santa Paws round (SPEC.md): a paid spin with tumbles, then the bonus it triggers (if any).

3 / 4 / 5 / 6 Scatters -> Normal / Super / Legendary / Hidden, 10 free spins each. In a bonus at most 3 Scatters
show; exactly 3 retrigger the same tier (+5). Hidden is the guaranteed max-win bonus: its rounds always end on the
91,500x cap (game_config.py publishes only Hidden rounds that reach it). Every round is capped at 91,500x.
"""

import random

from game_override import GameStateOverride, bonus_start_event


class GameState(GameStateOverride):

    def run_spin(self, sim, simulation_seed=None):
        self.reset_seed(sim)
        self.repeat = True
        while self.repeat:
            self.reset_book()
            self.draw_paid_board()
            self.play_tumble_chain()
            self.win_manager.update_gametype_wins(self.gametype)
            n = self.count_scatters()
            if n >= 3 and not self.wincap_triggered and self.betmode not in ("bonus_xdrop", "bonus_degen"):
                if self.get_current_distribution_conditions()["force_freegame"]:
                    self.bonus_kind = self.config.bonus_tiers[n]
                    self.run_freespin_from_base()
                else:
                    self.repeat = True  # never happens: non-bonus criteria draw fewer than 3 Scatters
            self.evaluate_finalwin()
            self.check_repeat()
        self.imprint_wins()

    def play_free_spin(self) -> None:
        self.update_freespin()
        self.draw_free_board()
        self.play_tumble_chain()
        if self.count_scatters() == 3 and not self.wincap_triggered:
            self.update_fs_retrigger_amt()
        self.win_manager.update_gametype_wins(self.gametype)

    def run_freespin(self):
        self.reset_fs_spin()
        self.run_freespin_body()

    def run_freespin_body(self):
        bonus_start_event(self)
        while self.fs < self.tot_fs and not self.wincap_triggered:
            self.play_free_spin()
        self.end_freespin()

    # ---- natural probes (tuning and natural_weights.py; no criteria, books are thrown away) -------------

    def probe_start(self, betmode: str, seed: int) -> None:
        self.betmode = betmode
        self.criteria = "probe"
        random.seed(seed)
        self.reset_book()

    def probe_paid_spin(self, betmode: str) -> tuple:
        """One natural paid spin: returns (spin win, Scatter count). Bonuses are not played."""
        self.reset_book()
        ctx = self.context()
        if betmode in ("bonus_xdrop", "bonus_degen"):
            self.draw_grid(ctx, opening_mults=2)
        else:
            self.draw_grid(ctx, scatter_reels=self.natural_scatter_reels(self.config.scatter_q[ctx]))
        self.play_tumble_chain()
        return self.win_manager.spin_win, self.count_scatters()

    def probe_bonus(self, kind: str) -> float:
        """One natural bonus of the given tier (10 spins, retriggers, Hidden hit spin). Returns its total."""
        self.reset_book()
        self.bonus_kind = kind
        self.reset_fs_spin()
        self.tot_fs = self.config.freespin_triggers[self.config.basegame_type][3]
        self.run_freespin_body()
        return self.win_manager.freegame_wins
