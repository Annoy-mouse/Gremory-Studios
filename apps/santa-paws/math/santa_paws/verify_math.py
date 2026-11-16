"""Replay every published Santa Paws book and check it against SPEC.md, independently of the game code.

Run from the math-sdk folder:   .\\env\\Scripts\\python.exe games/santa_paws/verify_math.py
Checks per book: board rebuilt from reveal/tumbleBoard events; every win recomputed with ADDITIVE Multiplier Wilds;
at most one Multiplier Wild per reel at all times; no Scatters in refills; Scatter limits; mode symbol sets and
multiplier ranges; exactly two opening Multiplier Wilds on different reels (bonus_xdrop / bonus_degen); guaranteed refill
drops (Super / Legendary / Hidden); retriggers only on exactly 3 Scatters; Hidden rounds pay exactly 91,500x; payouts
add up and never pass 91,500x. Then each mode's RTP from its lookup table (must read 96.70% at Studio rounding).
"""

import csv
import io
import json
import math
import os
import sys
from collections import Counter

import zstandard

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from game_config import GameConfig  # noqa: E402

LOWS = {"L1", "L2", "L3", "L4"}


class Fail(Exception):
    pass


def read_books(path):
    with open(path, "rb") as fh:
        reader = zstandard.ZstdDecompressor().stream_reader(fh)
        for line in io.TextIOWrapper(reader, encoding="utf-8"):
            if line.strip():
                yield json.loads(line)


def ways_total_tenths(board, pays):
    """Independent ways evaluation (Multiplier Wilds add along a way). Returns {symbol: (kind, tenths)}."""
    out = {}
    first = {c["name"] for c in board[0]} - {"W", "M", "S"}
    for sym in first:
        a, n, v = [], [], []
        for reel in board:
            plain = sum(1 for c in reel if c["name"] in (sym, "W"))
            mv = sum(c.get("multiplier", 0) for c in reel if c["name"] == "M")
            if plain == 0 and mv == 0:
                break
            a.append(plain)
            v.append(mv)
            n.append(plain + (1 if mv else 0))
        k = len(n)
        pay = pays.get((k, sym), 0)
        if k < 3 or not pay:
            continue
        # brute force over ways for small boards is too slow; use the closed form, cross-checked in tests below
        total = math.prod(a) + sum(v[i] * math.prod(n[j] for j in range(k) if j != i) for i in range(k) if v[i])
        out[sym] = (k, pay * total)
    return out


def brute_force_factor(board, sym, k):
    """Sum over every way of (sum of Multiplier Wild values on it, or 1). Used on a sample to prove the closed form."""
    import itertools

    choices = []
    for reel in board[:k]:
        choices.append([c for c in reel if c["name"] in (sym, "W", "M")])
    total = 0
    for way in itertools.product(*choices):
        mults = [c["multiplier"] for c in way if c["name"] == "M"]
        total += sum(mults) if mults else 1
    return total


def check_book(book, mode, cfg, stats):
    pays = cfg.pay_tenths
    wincap_c = int(cfg.wincap * 100)
    events = book["events"]
    board = None
    kind = None  # bonus tier while in free spins
    gametype = "basegame"
    spin_win_c = 0
    free_spin_wins = []
    last_step_won = False
    scatters_on_reveal = 0
    total_c = 0
    retrigger_pending = False
    for e in events:
        t = e["type"]
        if t == "bonusStart":
            kind = e["bonus"]
            stats["tiers"][kind] += 1
        elif t == "updateFreeSpin":
            if gametype == "freegame":
                free_spin_wins.append(spin_win_c)
            gametype = "freegame"
            spin_win_c = 0
        elif t == "reveal":
            board = [list(r) for r in e["board"]]
            gametype = e["gameType"]
            spin_win_c = 0
            last_step_won = False
            scatters_on_reveal = sum(1 for r in board for c in r if c["name"] == "S")
            per_reel_s = [sum(1 for c in r if c["name"] == "S") for r in board]
            if max(per_reel_s) > 1:
                raise Fail("two Scatters on one reel")
            if gametype == "freegame" and scatters_on_reveal > 3:
                raise Fail("more than 3 Scatters in a bonus")
            ms = [(ri, c) for ri, r in enumerate(board) for c in r if c["name"] == "M"]
            if gametype == "basegame" and mode in ("bonus_xdrop", "bonus_degen"):
                if len(ms) != 2 or len({ri for ri, _ in ms}) != 2:
                    raise Fail("paid feature spin must open with exactly two Multiplier Wilds on different reels")
                if scatters_on_reveal:
                    raise Fail("Scatter in a paid feature spin")
            retrigger_pending = gametype == "freegame" and scatters_on_reveal == 3
        elif t == "winInfo":
            expect = ways_total_tenths(board, pays)
            got = {w["symbol"]: (w["kind"], w["win"]) for w in e["wins"]}
            capped = any(ev["type"] == "wincap" for ev in events)
            if set(got) != set(expect):
                raise Fail(f"winning symbols differ: book {sorted(got)} vs recomputed {sorted(expect)}")
            for sym, (k, tenths) in expect.items():
                if got[sym][0] != k:
                    raise Fail(f"{sym}: kind {got[sym][0]} vs {k}")
                if not capped and got[sym][1] != tenths * 10:
                    raise Fail(f"{sym}: win {got[sym][1]} vs recomputed {tenths * 10}")
                if stats["brute"] < 3000 and any(c["name"] == "M" for r in board[:k] for c in r):
                    if brute_force_factor(board, sym, k) * pays[(k, sym)] != tenths:
                        raise Fail("closed-form ways factor differs from brute force")
                    stats["brute"] += 1
            for w in e["wins"]:
                for p in w["positions"]:
                    if board[p["reel"]][p["row"]]["name"] not in (w["symbol"], "W", "M"):
                        raise Fail("win position holds a non-matching symbol")
            spin_win_c += e["totalWin"]
            last_step_won = e["totalWin"] > 0
            total_c += e["totalWin"]
        elif t == "tumbleBoard":
            exploding = {(p["reel"], p["row"]) for p in e["explodingSymbols"]}
            used_m = [board[r][row] for r, row in exploding if board[r][row]["name"] == "M"]
            stats["used_mults"] += len(used_m)
            new_board = []
            for reel, col in enumerate(board):
                keep = [c for row, c in enumerate(col) if (reel, row) not in exploding]
                new = e["newSymbols"][reel]
                if any(c["name"] == "S" for c in new):
                    raise Fail("Scatter dropped in a refill")
                if len(new) != len(col) - len(keep):
                    raise Fail("refill size mismatch")
                new_board.append(list(new) + keep)
            ctx = kind if gametype == "freegame" else None
            new_m = sum(1 for r in e["newSymbols"] for c in r if c["name"] == "M")
            if ctx in cfg.guaranteed_refill and last_step_won and new_m == 0:
                eligible = [
                    reel for reel in range(1, len(new_board))
                    if e["newSymbols"][reel] and not any(c["name"] == "M" for c in new_board[reel])
                ]
                if eligible:
                    raise Fail(f"{ctx}: guaranteed refill dropped no Multiplier Wild with eligible reels {eligible}")
                stats["guarantee_skipped"] += 1
            board = new_board
        elif t == "freeSpinRetrigger":
            if not retrigger_pending:
                raise Fail("retrigger without exactly 3 Scatters")
            stats["retriggers"] += 1
        elif t == "finalWin":
            if e["amount"] != book["payoutMultiplier"]:
                raise Fail("finalWin differs from payoutMultiplier")

        if board is not None and t in ("reveal", "tumbleBoard"):
            for reel in board:
                if sum(1 for c in reel if c["name"] == "M") > 1:
                    raise Fail("two Multiplier Wilds on one reel")
            names = {c["name"] for reel in board for c in reel}
            mults = [c["multiplier"] for reel in board for c in reel if c["name"] == "M"]
            if any(c["name"] in ("W", "M") for c in board[0]):
                raise Fail("Wild on reel 1")
            ctx = kind if gametype == "freegame" else mode
            if ctx in ("legendary", "bonus_degen", "hidden") and names & LOWS:
                raise Fail(f"{ctx}: A/K/Q/J on the board")
            if ctx == "hidden" and names - {"H1", "H2", "H3", "W", "M", "S"}:
                raise Fail("hidden: symbol outside the top three")
            if ctx in ("hidden", "bonus_degen") and mults and min(mults) < 50:
                raise Fail(f"{ctx}: Multiplier Wild below 50x")
            if mults and (min(mults) < 2 or max(mults) > 1000):
                raise Fail("Multiplier Wild outside 2x-1,000x")

    if gametype == "freegame":
        free_spin_wins.append(spin_win_c)
    if kind == "hidden":
        capped = book["payoutMultiplier"] >= wincap_c
        if not capped:
            raise Fail("Hidden round did not pay its guaranteed 91,500x")
        stats["hidden_total"].append(book["freeGameWins"])
    if book["payoutMultiplier"] > wincap_c:
        raise Fail("payout above the cap")
    if book["payoutMultiplier"] < wincap_c and total_c != book["payoutMultiplier"]:
        raise Fail(f"wins add to {total_c}, payout {book['payoutMultiplier']}")
    if book["payoutMultiplier"] % 10:
        raise Fail("payout not a multiple of 0.1x")


def lut_rtp(path, cost):
    w = c = 0
    with open(path, encoding="UTF-8") as f:
        for row in csv.reader(f):
            w += int(row[1])
            c += int(row[1]) * int(row[2])
    return c / w / 100 / cost


def main():
    cfg = GameConfig()
    pub = cfg.publish_path
    ok = True
    for mode, cost in cfg.math["costs"].items():
        path = os.path.join(pub, f"books_{mode}.jsonl.zst")
        if not os.path.exists(path):
            print(f"{mode}: no books")
            ok = False
            continue
        stats = {"tiers": Counter(), "brute": 0, "used_mults": 0, "guarantee_skipped": 0, "retriggers": 0, "hidden_total": []}
        n = fails = 0
        for book in read_books(path):
            n += 1
            try:
                check_book(book, mode, cfg, stats)
            except Fail as err:
                fails += 1
                if fails <= 5:
                    print(f"  FAIL {mode} book {book['id']}: {err}")
        rtp = lut_rtp(os.path.join(pub, f"lookUpTable_{mode}_0.csv"), float(cost))
        studio = math.floor(rtp * 1e4 + 0.5) / 1e4
        rtp_ok = abs(studio - cfg.rtp) < 1e-9
        ok = ok and fails == 0 and rtp_ok
        extra = f", tiers {dict(stats['tiers'])}" if stats["tiers"] else ""
        if stats["retriggers"]:
            extra += f", retriggers {stats['retriggers']}"
        if stats["guarantee_skipped"]:
            extra += f", guaranteed drops skipped (no eligible reel) {stats['guarantee_skipped']}"
        print(f"{mode:14} {n:7} books, {fails} failures, RTP {rtp:.6%} -> Studio {studio:.2%} "
              f"{'OK' if rtp_ok else 'WRONG'}, brute-force way checks {stats['brute']}{extra}")
    print("ALL CHECKS PASS" if ok else "CHECKS FAILED")
    sys.exit(0 if ok else 1)


if __name__ == "__main__":
    main()
