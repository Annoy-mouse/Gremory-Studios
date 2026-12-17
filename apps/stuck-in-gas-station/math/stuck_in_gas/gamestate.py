"""One paid round of Stuck In: The Gas Station. Every outcome, the Day 4 Knock included, is decided here."""

import random
from game_override import GameStateOverride
from game_config import (
    DAY_MULTIPLIERS,
    SPINS_PER_DAY,
    HORDE_LIMIT,
    LAST_DAY,
    RESCUE_MULTIPLIER,
    DAY_REELS,
    SPILL_CHANCE,
    STICKY_WAX,
    TIERS,
    MAX_BREAK_AT,
)
from game_events import (
    breach_event,
    expand_event,
    bloom_event,
    day_start_event,
    knock_event,
    horde_event,
    shield_event,
    overrun_event,
    day_survived_event,
    rescue_event,
    scatter_win_event,
    tier_event,
    max_attack_event,
)
from src.calculations.lines import Lines
from src.calculations.statistics import get_random_outcome
from src.events.events import (
    reveal_event,
    set_win_event,
    set_total_event,
    fs_trigger_event,
    update_freespin_event,
    win_info_event,
)


class GameState(GameStateOverride):
    """Base game, Breach, and Survive the Week."""

    def run_spin(self, sim, simulation_seed=None):
        self.reset_seed(sim)
        self.repeat = True
        while self.repeat:
            self.reset_book()
            conditions = self.get_current_distribution_conditions()
            if conditions.get("max_attack"):
                self.run_max_attack(conditions)
                self.evaluate_finalwin()
                self.check_repeat()
                continue
            # Buy modes and trigger books: a board with 3+ Scatters. Base books: no trigger.
            self.draw_board(emit_event=True)
            if conditions.get("breach_chance", 0) > 0:
                self.try_breach(conditions)
            self.expand_barricades()
            self.evaluate_lines()

            if conditions["force_freegame"]:
                count = self.count_special_symbols("scatter")
                # The Scatter count picks the bonus when spun into; a bought bonus is fixed by its mode.
                keys = ("tier", "bonus", "start_shields", "bloom_every_spin", "bloom_chance", "bloom_mults")
                self.bonus = dict(TIERS[count]) if conditions.get("use_tiers") else {k: conditions[k] for k in keys if k in conditions}
                self.pay_scatters()
                tier_event(self, self.bonus["tier"], self.bonus["bonus"], count)
                self.record({"tier": self.bonus["tier"], "gametype": self.gametype})
                self.tot_fs = SPINS_PER_DAY * (LAST_DAY - conditions["start_day"] + 1)
                fs_trigger_event(self, basegame_trigger=True, freegame_trigger=False)
                self.record({"kind": self.count_special_symbols("scatter"), "symbol": "scatter", "gametype": self.gametype})
                self.run_freespin()

            self.evaluate_finalwin()
            self.check_repeat()
        self.imprint_wins()

    def run_max_attack(self, conditions):
        """MAX Mutation: the swarm hits M, then A, then X. Each hit either cracks the tile (it holds) or breaks it.
        All three hold: the Hive Queen rises and the round pays the 15,000x cap. Otherwise it pays nothing."""
        win = conditions["force_wincap"]
        broken = None if win else get_random_outcome(conditions.get("break_at", MAX_BREAK_AT))
        max_attack_event(self, broken)
        self.record({"max_attack": "win" if win else f"break_{broken}", "gametype": self.gametype})
        if win:
            self.win_manager.reset_spin_win()
            self.win_manager.update_spinwin(self.config.wincap)
            set_win_event(self)
        set_total_event(self)
        self.win_manager.update_gametype_wins(self.gametype)

    # ---- base game -------------------------------------------------------------------------------------------

    def try_breach(self, conditions):
        """Swarm Breach: zombees smash through the glass and turn 3-6 symbols into Wilds (with their own
        multipliers) for this spin only. Swarm Spin (mode "swarm_spin") always breaches, with 4-7 Wilds."""
        if random.random() >= conditions["breach_chance"]:
            return
        count = get_random_outcome(conditions["breach_count"])
        cells = [
            (reel, row)
            for reel in range(self.config.num_reels)
            for row in range(self.config.num_rows[reel])
            if self.board[reel][row].name not in ("W", "S", "F")
        ]
        chosen = sorted(random.sample(cells, min(count, len(cells))))
        for reel, row in chosen:
            self.board[reel][row] = self.create_symbol("W")
        self.get_special_symbols_on_board()
        self.breached = chosen
        breach_event(self, chosen, [self.board[r][w].get_attribute("multiplier") for r, w in chosen])
        self.record({"breach": len(chosen), "gametype": self.gametype})

    def expand_barricades(self):
        """A landed Beeswax Wild seals its whole reel (reels 2-4 in the base game, any reel in the bonus) and the
        reel keeps the highest Wild multiplier that landed on it. Breach Wilds don't expand. Scatters and Blooms
        stay on top. In Survive the Week a sealed reel also blocks any Swarm on it.

        Extra wilds: Wax Spill (base game) can carry a seal to one neighbouring reel; Sticky Wax (Survive the
        Week) keeps a reel sealed for the rest of the Day."""
        breached = set(self.breached)
        free = self.gametype == self.config.freegame_type
        seal = {}  # reel -> multiplier
        for reel in self.expanding_reels():
            landed = [sym.get_attribute("multiplier") for row, sym in enumerate(self.board[reel]) if sym.name == "W" and (reel, row) not in breached]
            if free and STICKY_WAX and reel in self.sticky:
                landed.append(self.sticky[reel])
            if landed:
                seal[reel] = max(landed)
        sticky = sorted(r for r in seal if free and r in self.sticky)
        spills = []
        if not free and SPILL_CHANCE > 0:
            for reel in sorted(seal):
                if random.random() >= SPILL_CHANCE:
                    continue
                to = random.choice([n for n in (reel - 1, reel + 1) if 0 <= n < self.config.num_reels])
                if to in seal:
                    continue
                on_reel = [sym.get_attribute("multiplier") for sym in self.board[to] if sym.name == "W"]
                seal[to] = max([seal[reel]] + on_reel)
                spills.append({"from": reel, "to": to})
        reels, blocked, mults = [], [], []
        for reel in sorted(seal):
            mult = seal[reel]
            for row, sym in enumerate(self.board[reel]):
                if sym.name in ("S", "F"):
                    continue
                if sym.name == "Z":
                    blocked.append({"reel": reel, "row": row})
                wild = self.create_symbol("W")
                wild.assign_attribute({"multiplier": mult})
                self.board[reel][row] = wild
            reels.append(reel)
            mults.append(mult)
            if free and STICKY_WAX:
                self.sticky[reel] = mult
        if reels:
            self.get_special_symbols_on_board()
            expand_event(self, reels, blocked, mults, sticky, spills)
            if spills:
                self.record({"spill": len(spills), "gametype": self.gametype})
        return reels

    def evaluate_lines(self):
        """Line wins (Wild multipliers on each line add up, then x the Day multiplier), then Blooms."""
        self.win_data = Lines.get_lines(
            self.board, self.config, multiplier_method="combined", global_multiplier=self.global_multiplier
        )
        for w in self.win_data["wins"]:
            w["win"] = round(w["win"], 2)
        line_total = round(sum(w["win"] for w in self.win_data["wins"]), 2)
        self.win_data["totalWin"] = line_total
        Lines.record_lines_wins(self)
        if line_total > 0:
            win_info_event(self)
            blooms = [
                {"reel": reel, "row": row, "multiplier": self.board[reel][row].get_attribute("multiplier")}
                for reel in range(self.config.num_reels)
                for row in range(self.config.num_rows[reel])
                if self.board[reel][row].name == "F"
            ]
            total = line_total
            if blooms:
                bloom_sum = sum(b["multiplier"] for b in blooms)
                total = round(line_total * bloom_sum, 2)
                bloom_event(self, blooms, bloom_sum, line_total, total)
                self.record({"bloom": bloom_sum, "gametype": self.gametype})
            self.win_manager.update_spinwin(total)
            self.evaluate_wincap()
            set_win_event(self)
        set_total_event(self)
        self.win_manager.update_gametype_wins(self.gametype)

    def pay_scatters(self):
        count = self.count_special_symbols("scatter")
        pay = self.config.scatter_pays.get(count, 0)
        if pay:
            self.win_manager.reset_spin_win()
            self.win_manager.update_spinwin(pay)
            scatter_win_event(self, count, pay)
            self.win_manager.update_gametype_wins(self.gametype)
            set_total_event(self)

    # ---- Survive the Week ------------------------------------------------------------------------------------

    def run_freespin(self):
        conditions = self.get_current_distribution_conditions()
        self.reset_fs_spin()
        # Shields stop one Overrun each: one from the start in Beekeeper Bonus, one from a Survivor at the door.
        self.shield = int(self.bonus.get("start_shields", 0))
        if self.shield:
            shield_event(self, 0, gained=True)
        self.days_survived = conditions["start_day"] - 1
        self.overrun_day = None
        self.knock = None

        for day in range(conditions["start_day"], LAST_DAY + 1):
            self.day = day
            self.global_multiplier = DAY_MULTIPLIERS[day]
            day_start_event(self, day, self.global_multiplier, SPINS_PER_DAY)
            self.sticky = {}  # Sticky Wax melts at the start of every Day
            horde = 0
            if day == 4:
                # Knock at the Door: a reveal, not a choice. The outcome is part of this round's result.
                self.knock = get_random_outcome(conditions["knock"])
                knock_event(self, self.knock)
                self.record({"knock": self.knock, "gametype": self.gametype})
                if self.knock == "survivor":
                    self.shield += 1
                elif self.knock == "zombie":
                    horde = 1
                    horde_event(self, day, horde, [])

            for _ in range(SPINS_PER_DAY):
                self.fs += 1
                update_freespin_event(self)
                self.win_manager.reset_spin_win()
                self.draw_day_board(conditions, day)
                # a Bloom planted on every spin (Bloom Season, Hive Queen, Last Stand) or on some spins (bloom_chance)
                if self.bonus.get("bloom_every_spin") or random.random() < self.bonus.get("bloom_chance", 0):
                    self.plant_bloom()
                reveal_event(self)
                self.expand_barricades()
                landed = [p for p in self.special_syms_on_board["horde"]]
                if landed:
                    horde += len(landed)
                    horde_event(self, day, horde, landed)
                self.evaluate_lines()
                if self.wincap_triggered:
                    break
                if horde >= HORDE_LIMIT:
                    if self.shield:
                        self.shield -= 1
                        horde = 0
                        shield_event(self, day)
                        self.record({"shield": "used", "gametype": self.gametype})
                    else:
                        self.overrun_day = day
                        overrun_event(self, day, self.fs)
                        self.record({"overrun": day, "gametype": self.gametype})
                        break
            if self.wincap_triggered or self.overrun_day:
                break
            self.days_survived = day
            day_survived_event(self, day)

        if self.days_survived == LAST_DAY and not self.wincap_triggered:
            self.global_multiplier = 1
            bonus_win = self.win_manager.freegame_wins
            rescue = round(bonus_win * (RESCUE_MULTIPLIER - 1), 2)
            self.win_manager.reset_spin_win()
            self.win_manager.update_spinwin(rescue)
            rescue_event(self, bonus_win, rescue)
            self.win_manager.update_gametype_wins(self.gametype)
            self.evaluate_wincap()
            set_total_event(self)
            self.record({"rescue": "yes", "gametype": self.gametype})

        self.record({"days": self.days_survived, "gametype": self.gametype})
        self.end_freespin()

    def plant_bloom(self):
        """Bloom Season: one Blighted Bloom is guaranteed on every bonus spin (on a paying symbol's cell), part of
        the board the player sees land. Its value comes from Bloom Season's richer Bloom table."""
        cells = [
            (reel, row)
            for reel in range(self.config.num_reels)
            for row in range(self.config.num_rows[reel])
            if self.board[reel][row].name not in ("W", "S", "F", "Z")
        ]
        if not any(self.board[r][w].name == "F" for r in range(self.config.num_reels) for w in range(self.config.num_rows[r])):
            reel, row = random.choice(cells)
            self.board[reel][row] = self.create_symbol("F")
            self.get_special_symbols_on_board()

    def draw_day_board(self, conditions, day):
        self.breached = []
        strip = conditions["day_reels"] or DAY_REELS[day]
        self.force_board_from_reelstrips(strip, {})
        self.get_special_symbols_on_board()
