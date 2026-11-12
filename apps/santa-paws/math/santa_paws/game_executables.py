"""Santa Paws spin flow: evaluate -> pay (capped) -> tumble -> repeat, with the SDK's standard events."""

from game_calculations import GameCalculations
from src.events.events import (
    reveal_event,
    tumble_board_event,
    update_tumble_win_event,
    win_info_event,
    set_win_event,
    set_total_event,
)


class GameExecutables(GameCalculations):

    def pay_step(self) -> float:
        """Evaluate the current board and pay it. The step that reaches the cap pays only the room left
        (wins scaled to fit) and the round ends. Returns the step win."""
        wd = self.evaluate_ways()
        room = round(self.config.wincap - self.win_manager.running_bet_win, 1)
        capped = wd["totalWin"] > 0 and wd["totalWin"] >= room
        if capped:
            k = room / wd["totalWin"]
            for w in wd["wins"]:
                w["win"] = round(w["win"] * k, 1)
            wd["totalWin"] = room
        self.win_data = wd
        if wd["totalWin"] > 0:
            self.win_manager.update_spinwin(wd["totalWin"])
            if capped:  # land exactly on the cap so the wincap check fires
                self.win_manager.running_bet_win = float(self.config.wincap)
            self.tumble_win = round(self.tumble_win + wd["totalWin"], 1)
            win_info_event(self, include_padding_index=False)
            update_tumble_win_event(self)
            self.evaluate_wincap()
        return wd["totalWin"]

    def play_tumble_chain(self) -> None:
        """Reveal, then pay and tumble until a step has no win (or the cap is reached)."""
        ctx = self.context()
        self.tumble_win = 0.0
        reveal_event(self)
        win = self.pay_step()
        guaranteed = ctx in self.config.guaranteed_refill
        while win > 0 and not self.wincap_triggered:
            self.tumble_refill(ctx, guaranteed)
            tumble_board_event(self)
            win = self.pay_step()
        if self.win_manager.spin_win > 0:
            set_win_event(self)
        set_total_event(self)

    def count_scatters(self) -> int:
        return sum(1 for reel in self.board for s in reel if s.name == "S")
