"""Fast tuning loop: plays rounds in memory with NATURAL odds (no forced criteria, no book files).

    PYTHONPATH=<sdk> python games/stuck_in_gas/tune.py base 200000
    PYTHONPATH=<sdk> python games/stuck_in_gas/tune.py bonus 20000
    PYTHONPATH=<sdk> python games/stuck_in_gas/tune.py day_4_start 20000

Base: every spin is drawn from BR0, so the trigger rate is the real one. Prints RTP split, hit rate,
trigger rate, Breach rate, and for the bonus: average payout, days reached and Knock outcomes.
"""

import os
import sys
import statistics
from collections import Counter

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from game_config import GameConfig  # noqa: E402
from gamestate import GameState  # noqa: E402


class Natural(GameState):
    """Same rules, but the base game is not forced either way: whatever the reels show is played."""

    def draw_board(self, emit_event=True, trigger_symbol="scatter"):
        if self.betmode in ("base", "swarm_spin"):
            self.create_board_reelstrips()
            from src.events.events import reveal_event

            reveal_event(self)
        else:
            super().draw_board(emit_event, trigger_symbol)

    def check_repeat(self):
        self.repeat = False

    def imprint_wins(self):
        self.temp_wins = []


def main():
    mode = sys.argv[1]
    n = int(sys.argv[2])
    config = GameConfig()
    gs = Natural(config)
    gs.betmode = mode
    gs.criteria = "basegame" if mode in ("base", "swarm_spin") else "freegame"
    cost = {bm.get_name(): bm.get_cost() for bm in config.bet_modes}[mode]

    wins, base_part, free_part = [], 0.0, 0.0
    triggers, breaches, hits = 0, 0, 0
    days = Counter()
    knocks = Counter()
    bonus_wins = []
    overrun_day = Counter()
    for sim in range(n):
        gs.reset_seed(sim + 10_000_000 + int(sys.argv[3]) * 1_000_000 if len(sys.argv) > 3 else sim + 10_000_000)
        gs.reset_book()
        conditions = GameState.get_current_distribution_conditions(gs)
        gs.draw_board(emit_event=True)
        trig = gs.count_special_symbols("scatter") >= 3 if mode in ("base", "swarm_spin") else True
        if mode in ("base", "swarm_spin"):
            gs.try_breach(conditions)
            if gs.breached:
                breaches += 1
        gs.expand_barricades()
        gs.evaluate_lines()
        if trig:
            triggers += 1
            gs.pay_scatters()
            from game_config import TIERS
            keys = ('tier', 'bonus', 'start_shields', 'bloom_every_spin', 'bloom_chance', 'bloom_mults')
            gs.bonus = dict(TIERS[gs.count_special_symbols('scatter')]) if mode in ('base', 'swarm_spin') else {k: conditions[k] for k in keys if k in conditions}
            start = conditions.get("start_day", 1) if mode not in ("base", "swarm_spin") else 1
            gs.tot_fs = 3 * (8 - start)
            gs._start = start
            gs.run_freespin_natural(start)
            days[gs.days_survived] += 1
            knocks[gs.knock] += 1
            if gs.overrun_day:
                overrun_day[gs.overrun_day] += 1
            bonus_wins.append(min(gs.win_manager.freegame_wins, config.wincap))
        total = min(gs.win_manager.running_bet_win, config.wincap)
        wins.append(total)
        base_part += min(gs.win_manager.basegame_wins, config.wincap)
        free_part += min(gs.win_manager.freegame_wins, config.wincap)
        hits += total > 0

    rtp = sum(wins) / n / cost
    print(f"mode {mode}  rounds {n}  cost {cost}x")
    print(f"RTP {rtp:.4%}  (base game {base_part / n / cost:.4%}, bonus {free_part / n / cost:.4%})")
    print(f"hit rate 1 in {n / max(hits, 1):.2f}   std dev {statistics.pstdev(wins) / cost:.2f}   max {max(wins):.2f}x")
    for lvl in (5000, 10000):
        print(f"P(>= {lvl:,}x) {sum(w >= lvl for w in wins) / n:.4%}", end="   ")
    print(f"max win hits {sum(w >= config.wincap for w in wins)} (1 in {n / max(sum(w >= config.wincap for w in wins), 1):,.0f})")
    if mode in ("base", "swarm_spin"):
        print(f"bonus 1 in {n / max(triggers, 1):.1f}   breach 1 in {n / max(breaches, 1):.1f}")
    if bonus_wins:
        print(f"average bonus win {statistics.mean(bonus_wins):.2f}x   median {statistics.median(bonus_wins):.2f}x")
        tot = sum(days.values())
        print("days survived:", {d: f"{days[d] / tot:.3%}" for d in sorted(days)})
        print("overrun on day:", {d: f"{overrun_day[d] / tot:.3%}" for d in sorted(overrun_day)})
        print("knock:", {k: f"{v / tot:.2%}" for k, v in knocks.items()})


def run_freespin_natural(self, start_day):
    free = [d for d in self.get_current_betmode().get_distributions() if d.get_criteria() == "freegame"]
    if free:
        conditions = dict(free[0]._conditions)
    else:  # base mode: take the bonus rules from the base mode's trigger distribution
        conditions = dict([d for d in self.get_betmode("base").get_distributions() if d.get_criteria() == "freegame"][0]._conditions)
    conditions["start_day"] = start_day
    conditions["day_reels"] = None
    self._nat = conditions
    orig = self.get_current_distribution_conditions
    self.get_current_distribution_conditions = lambda: self._nat
    try:
        GameState.run_freespin(self)
    finally:
        self.get_current_distribution_conditions = orig


Natural.run_freespin_natural = run_freespin_natural

if __name__ == "__main__":
    main()
