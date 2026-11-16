"""Santa Paws board rules: cell-by-cell boards, Multiplier Wild placement, additive ways, tumble refills.

Board layout: self.board[reel][row], row 0 at the top. 6 reels x 4 rows.
- Paying symbols and the regular Wild (W) come from the context's symbol weights. Wilds never land on reel 1.
- Multiplier Wilds (M) are never drawn from weights; they are placed: a sampled count, on distinct eligible
  reels (reels 2-6 with no M showing), at a random new cell. At most one M per reel, in every mode.
- Scatters (S) only land on the opening grid of a spin (at most one per reel), never in refills.
"""

import random

from src.executables.executables import Executables

WILDS = ("W", "M")


def weighted_table(weights: dict, exclude=()):
    names = [s for s, w in weights.items() if float(w) > 0 and s not in exclude]
    cum, total = [], 0.0
    for s in names:
        total += float(weights[s])
        cum.append(total)
    return names, cum


class GameCalculations(Executables):
    """Board generation and win evaluation for Santa Paws."""

    # ---- context ---------------------------------------------------------------------------------

    def context(self) -> str:
        """Which weight set applies: the bonus tier in free spins, otherwise the paid mode."""
        if self.gametype == self.config.freegame_type:
            return self.bonus_kind
        if self.betmode in ("enhancer", "bonus_xdrop", "bonus_degen"):
            return self.betmode
        return "base"  # base game, and the trigger spin of every bonus buy

    def build_tables(self):
        """Cumulative weight tables per context (reel 1 without wilds), built once."""
        m = self.config.math
        self._sym_tables = {}
        for ctx, weights in m["symbol_weights"].items():
            self._sym_tables[ctx] = (weighted_table(weights, exclude=WILDS + ("S",)), weighted_table(weights, exclude=("M", "S")))
        self._mult_tables = {}
        for ctx, weights in m["mult_weights"].items():
            vals = [v for v, w in zip(self.config.mult_values, weights) if float(w) > 0]
            ws = [float(w) for w in weights if float(w) > 0]
            self._mult_tables[ctx] = (vals, ws)
        self._drop_tables = {}
        for key in ("mult_drop_open", "mult_drop_refill"):
            for ctx, table in m[key].items():
                self._drop_tables[(key, ctx)] = ([int(k) for k in table], [float(v) for v in table.values()])

    def draw_symbol_name(self, reel: int, ctx: str) -> str:
        tables = self._sym_tables[ctx]
        names, cum = tables[0] if reel == 0 else tables[1]
        return random.choices(names, cum_weights=cum)[0]

    def draw_mult_value(self, ctx: str) -> int:
        vals, ws = self._mult_tables[ctx]
        return random.choices(vals, weights=ws)[0]

    def draw_drop_count(self, key: str, ctx: str) -> int:
        table = self._drop_tables.get((key, ctx))
        if table is None:
            return 0
        return random.choices(table[0], weights=table[1])[0]

    def make_mult(self, ctx: str, value: int = None):
        sym = self.create_symbol("M")
        sym.multiplier = int(value if value is not None else self.draw_mult_value(ctx))
        return sym

    # ---- Multiplier Wild placement -------------------------------------------------------------------

    def reel_has_mult(self, reel: int) -> bool:
        return any(s.name == "M" for s in self.board[reel])

    def place_mults(self, count: int, cells_by_reel: dict, ctx: str, values=None) -> list:
        """Put up to `count` Multiplier Wilds on distinct eligible reels.
        cells_by_reel: {reel: [rows that may be replaced]}. Eligible = reel 2-6, no M showing, a free cell.
        Returns the (reel, row) positions used."""
        eligible = [r for r, rows in cells_by_reel.items() if r > 0 and rows and not self.reel_has_mult(r)]
        count = min(count, len(eligible))
        placed = []
        for i, reel in enumerate(random.sample(eligible, count)):
            row = random.choice(cells_by_reel[reel])
            value = values[i] if values else None
            self.board[reel][row] = self.make_mult(ctx, value)
            placed.append((reel, row))
        return placed

    # ---- opening grid ------------------------------------------------------------------------------

    def draw_grid(self, ctx: str, scatter_reels=(), opening_mults: int = None, mult_values=None) -> None:
        """Fill the board for a new spin. scatter_reels: reels that show one Scatter.
        opening_mults: exact number of Multiplier Wilds (None = sample from mult_drop_open)."""
        rows = self.config.num_rows
        self.board = [[self.create_symbol(self.draw_symbol_name(r, ctx)) for _ in range(rows[r])] for r in range(self.config.num_reels)]
        for r in scatter_reels:
            self.board[r][random.randrange(rows[r])] = self.create_symbol("S")
        if opening_mults is None:
            opening_mults = self.draw_drop_count("mult_drop_open", ctx)
        if opening_mults:
            cells = {r: [i for i, s in enumerate(self.board[r]) if s.name != "S"] for r in range(self.config.num_reels)}
            self.place_mults(opening_mults, cells, ctx, mult_values)
        self.get_special_symbols_on_board()

    # ---- ways evaluation (Multiplier Wilds ADD along a way) -----------------------------------------

    def evaluate_ways(self) -> dict:
        """Ways wins, left to right from reel 1, 3+ reels. For one symbol X over k reels:
        a_r = X and plain Wilds on reel r, v_r = the Multiplier Wild value on reel r (if any), n_r = all matches.
        Every way pays pay(X,k) x (sum of the Multiplier Wild values on it, or 1 if it has none), so the total is
        pay x (prod a_r + sum_r v_r * prod_{s != r} n_s). Integer tenths of the bet throughout (exact 0.1x steps)."""
        board = self.board
        wins = []
        total_tenths = 0
        first = {s.name for s in board[0] if s.name not in WILDS and s.name != "S"}
        for sym in sorted(first):
            a, n, v, positions = [], [], [], []
            for reel in range(self.config.num_reels):
                plain, mval, pos = 0, 0, []
                for row, s in enumerate(board[reel]):
                    if s.name == sym or s.name == "W":
                        plain += 1
                        pos.append({"reel": reel, "row": row})
                    elif s.name == "M":
                        mval = s.multiplier
                        pos.append({"reel": reel, "row": row})
                if plain == 0 and mval == 0:
                    break
                a.append(plain)
                v.append(mval)
                n.append(plain + (1 if mval else 0))
                positions += pos
            kind = len(n)
            pay = self.config.pay_tenths.get((kind, sym), 0)
            if kind < 3 or pay == 0:
                continue
            ways = 1
            plain_ways = 1
            for i in range(kind):
                ways *= n[i]
                plain_ways *= a[i]
            mult_sum = 0
            for i in range(kind):
                if v[i]:
                    others = 1
                    for j in range(kind):
                        if j != i:
                            others *= n[j]
                    mult_sum += v[i] * others
            factor = plain_ways + mult_sum  # sum over all ways of each way's multiplier
            win_tenths = pay * factor
            total_tenths += win_tenths
            wins.append(
                {
                    "symbol": sym,
                    "kind": kind,
                    "win": win_tenths / 10,
                    "positions": positions,
                    "meta": {
                        "ways": ways,
                        "multipliers": [x for x in v if x],
                        "waysFactor": factor,
                        "winWithoutMult": pay * ways / 10,
                    },
                }
            )
        return {"totalWin": total_tenths / 10, "wins": wins, "tenths": total_tenths}

    # ---- tumble -------------------------------------------------------------------------------------

    def tumble_refill(self, ctx: str, guaranteed: bool) -> None:
        """Remove every symbol that took part in a win, drop the rest, refill from the top (no Scatters),
        then add Multiplier Wilds to the new cells. Fills self.new_symbols_from_tumble for the event."""
        exploding = {(p["reel"], p["row"]) for w in self.win_data["wins"] for p in w["positions"]}
        rows = self.config.num_rows
        new_cells = {}
        self.new_symbols_from_tumble = [[] for _ in range(self.config.num_reels)]
        for reel in range(self.config.num_reels):
            keep = [s for row, s in enumerate(self.board[reel]) if (reel, row) not in exploding]
            k = rows[reel] - len(keep)
            new = [self.create_symbol(self.draw_symbol_name(reel, ctx)) for _ in range(k)]
            self.board[reel] = new + keep
            new_cells[reel] = list(range(k))
        count = self.draw_drop_count("mult_drop_refill", ctx)
        if guaranteed:
            count = max(count, 1)
        self.place_mults(count, new_cells, ctx)
        for reel in range(self.config.num_reels):
            self.new_symbols_from_tumble[reel] = [self.board[reel][row] for row in new_cells[reel]]
        self.get_special_symbols_on_board()
